import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectPlaceholders, isPlaceholderResolved, placeholderKey, processTemplate, retainSelections, searchKey } from '../lib/processor.ts';

const choice = content => ({ id: 'fragment-1', name: 'Zelda', content });

test('detects each placeholder once, in order, with the number of occurrences', () => {
  assert.deepEqual(detectPlaceholders('{{style}}, {{ character }}, {{STYLE}}, {{expression}}, {{character}}'), [
    { key: 'style', name: 'style', occurrences: 2, usesContent: true, usesCharacterName: false },
    { key: 'character', name: 'character', occurrences: 2, usesContent: true, usesCharacterName: false },
    { key: 'expression', name: 'expression', occurrences: 1, usesContent: true, usesCharacterName: false },
  ]);
});

test('normalizes case and Unicode in placeholder names without discarding accents', () => {
  assert.equal(placeholderKey(' A\u0301NIMO '), 'ánimo');
  assert.equal(processTemplate('{{ÁNIMO}} / {{ a\u0301nimo }}', new Map([['ánimo', choice('happy')]])), 'happy / happy');
  assert.notEqual(placeholderKey('ánimo'), placeholderKey('animo'));
});

test('replaces every missing or blank selection with the exact literal EMPTY', () => {
  const selected = new Map([['style', choice('')], ['expression', choice(' \n\t')]]);
  assert.equal(processTemplate('{{style}}, {{character}}, {{expression}}, {{unknown}}', selected), 'EMPTY, EMPTY, EMPTY, EMPTY');
});

test('uses a selection for all occurrences of its type and preserves the surrounding prompt', () => {
  const template = '  {{style}}, ({{character}}:1.2)\n{{character}}, <lora:test:0.8>  ';
  const selections = new Map([['style', choice('masterpiece,best quality')], ['character', choice('zelda,the legend of zelda')]]);
  assert.equal(processTemplate(template, selections), '  masterpiece,best quality, (zelda,the legend of zelda:1.2)\nzelda,the legend of zelda, <lora:test:0.8>  ');
  assert.equal(template, '  {{style}}, ({{character}}:1.2)\n{{character}}, <lora:test:0.8>  ');
  assert.equal(selections.size, 2);
});

test('treats fragment content literally, including replacement symbols and other tags', () => {
  const literal = '  $& $1 $$ \n{{style}}  ';
  assert.equal(processTemplate('{{character}} / {{style}}', new Map([['character', choice(literal)]])), literal + ' / EMPTY');
});

test('leaves plain text, single braces and malformed tags unchanged', () => {
  const template = 'sunset, {style}, {{style, {{ }}, {{}}, {{{style}}}, {{line\nbreak}}';
  assert.deepEqual(detectPlaceholders(template), []);
  assert.equal(processTemplate(template, new Map()), template);
  assert.equal(processTemplate('', new Map()), '');
});

test('drops removed placeholder selections without changing retained selections', () => {
  const selections = new Map([['style', choice('masterpiece')], ['character', choice('zelda')]]);
  const retained = retainSelections('{{ CHARACTER }}, forest', selections);
  assert.deepEqual([...retained.keys()], ['character']);
  assert.equal(retained.get('character').content, 'zelda');
  assert.equal(selections.size, 2);
  assert.equal(processTemplate('{{style}}', retainSelections('forest', selections)), 'EMPTY');
});

test('supports names with spaces, punctuation, and object prototype names', () => {
  const selections = new Map([['art style', choice('watercolor')], ['a.b', choice('dots')], ['__proto__', choice('safe')]]);
  assert.equal(processTemplate('{{art style}}, {{a.b}}, {{__proto__}}, {{constructor}}', selections), 'watercolor, dots, safe, EMPTY');
});

test('searches names without case or accent sensitivity', () => {
  assert.ok(searchKey('Escena del océano').includes(searchKey('OCÉANO')));
  assert.ok(searchKey('ZÉLDA').includes(searchKey('zelda')));
  assert.equal(searchKey('  SUMIA  '), 'sumia');
});


test('detects character::name as the character type, even without a content tag', () => {
  assert.deepEqual(detectPlaceholders('{{character::name}}'), [
    { key: 'character', name: 'character', occurrences: 1, usesContent: false, usesCharacterName: true },
  ]);
  assert.deepEqual(detectPlaceholders('{{ character :: name }}, {{CHARACTER}}, {{character::NAME}}'), [
    { key: 'character', name: 'character', occurrences: 3, usesContent: true, usesCharacterName: true },
  ]);
});

test('uses the character name and content of the same selected fragment independently', () => {
  const selections = new Map([['character', { id: 'zelda', name: 'Zelda in the forest', content: 'zelda, blonde hair, blue eyes', characterName: 'Princess Zelda' }]]);
  assert.equal(processTemplate('{{character::name}}: {{character}}. {{CHARACTER::NAME}}', selections), 'Princess Zelda: zelda, blonde hair, blue eyes. Princess Zelda');
});

test('uses EMPTY for missing character names without falling back to fragment name or prompt content', () => {
  for (const characterName of [undefined, null, '', '  \n\t']) {
    const selections = new Map([['character', { ...choice('prompt content'), characterName }]]);
    assert.equal(processTemplate('{{character::name}} / {{character}}', selections), 'EMPTY / prompt content');
  }
  assert.equal(processTemplate('{{character::name}}', new Map()), 'EMPTY');
});

test('can use a character name even when the temporary prompt content has been cleared', () => {
  const selection = { ...choice(''), characterName: 'Sumia' };
  const nameOnly = detectPlaceholders('{{character::name}}')[0];
  const both = detectPlaceholders('{{character::name}} {{character}}')[0];
  assert.equal(isPlaceholderResolved(nameOnly, selection), true);
  assert.equal(isPlaceholderResolved(both, selection), false);
  assert.equal(isPlaceholderResolved(nameOnly, { ...selection, characterName: null }), false);
  assert.equal(processTemplate('{{character::name}} / {{character}}', new Map([['character', selection]])), 'Sumia / EMPTY');
});

test('keeps the same selection when editing a content tag into a character name tag', () => {
  const selections = new Map([['character', { ...choice('zelda prompt'), characterName: 'Zelda' }]]);
  const retained = retainSelections('{{character::name}}', selections);
  assert.equal(retained.get('character').characterName, 'Zelda');
  assert.equal(processTemplate('{{character::name}}', retained), 'Zelda');
});

test('preserves literal characters in character names and does not expand names recursively', () => {
  const characterName = '$& $1 {{style}}';
  assert.equal(processTemplate('{{character::name}}', new Map([['character', { ...choice('prompt'), characterName }]])), characterName);
});

test('does not interpret unrelated type modifiers as character names', () => {
  const selections = new Map([['style', choice('masterpiece')], ['character', { ...choice('prompt'), characterName: 'Zelda' }]]);
  assert.equal(processTemplate('{{style::name}}, {{character::unknown}}, {{character}}', selections), 'EMPTY, EMPTY, prompt');
});
