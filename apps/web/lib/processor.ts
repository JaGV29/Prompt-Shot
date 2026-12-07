export type TemplateSelection = { id: string; name: string; content: string; characterName?: string | null };
export type DetectedPlaceholder = {
  key: string;
  name: string;
  occurrences: number;
  usesContent: boolean;
  usesCharacterName: boolean;
};

export function placeholderKey(name: string): string {
  return name.trim().normalize('NFC').toLowerCase();
}

export function searchKey(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

// Both character variants share the same fragment selection.
function parseTag(text: string) {
  const name = text.trim();
  const isCharacterName = /^character\s*::\s*name$/i.test(name);
  return { key: isCharacterName ? 'character' : placeholderKey(name), name: isCharacterName ? name.split('::')[0].trim() : name, isCharacterName };
}

// Match complete, non-nested {{name}} tags on one line. Leave malformed text alone.
const tagPattern = () => /(?<!\{)\{\{([^{}\r\n]+)\}\}(?!\})/g;

export function detectPlaceholders(template: string): DetectedPlaceholder[] {
  const found = new Map<string, DetectedPlaceholder>();
  for (const match of template.matchAll(tagPattern())) {
    const tag = parseTag(match[1]);
    if (!tag.name) continue;
    const existing = found.get(tag.key);
    if (existing) {
      existing.occurrences += 1;
      existing.usesContent ||= !tag.isCharacterName;
      existing.usesCharacterName ||= tag.isCharacterName;
    } else found.set(tag.key, { key: tag.key, name: tag.name, occurrences: 1, usesContent: !tag.isCharacterName, usesCharacterName: tag.isCharacterName });
  }
  return [...found.values()];
}

export function isPlaceholderResolved(placeholder: DetectedPlaceholder, selection?: TemplateSelection): boolean {
  return !!selection && (!placeholder.usesContent || !!selection.content.trim()) && (!placeholder.usesCharacterName || !!selection.characterName?.trim());
}

export function retainSelections(template: string, selections: ReadonlyMap<string, TemplateSelection>): Map<string, TemplateSelection> {
  const keys = new Set(detectPlaceholders(template).map(placeholder => placeholder.key));
  return new Map([...selections].filter(([key]) => keys.has(key)));
}

export function processTemplate(template: string, selections: ReadonlyMap<string, TemplateSelection>): string {
  return template.replace(tagPattern(), (original: string, name: string) => {
    if (!name.trim()) return original;
    const tag = parseTag(name);
    const selection = selections.get(tag.key);
    const value = tag.isCharacterName ? selection?.characterName : selection?.content;
    return value?.trim() ? value : 'EMPTY';
  });
}


export type PromptLine = { id: string; text: string; ending: string };
export type LineSelections = ReadonlyMap<string, ReadonlyMap<string, TemplateSelection>>;
let nextLineId = 0;

// Keep physical line endings separate so processing never changes blank lines or CRLF.
export function reconcilePromptLines(previous: readonly PromptLine[], template: string): PromptLine[] {
  const parts = template.split(/(\r\n|\n|\r)/);
  const next = [];
  for (let index = 0; index < parts.length; index += 2) {
    next.push({ id: '', text: parts[index], ending: parts[index + 1] ?? '' });
  }
  let prefix = 0;
  while (prefix < previous.length && prefix < next.length && previous[prefix].text === next[prefix].text) {
    next[prefix].id = previous[prefix].id;
    prefix += 1;
  }
  let oldEnd = previous.length - 1;
  let newEnd = next.length - 1;
  while (oldEnd >= prefix && newEnd >= prefix && previous[oldEnd].text === next[newEnd].text) {
    next[newEnd].id = previous[oldEnd].id;
    oldEnd -= 1; newEnd -= 1;
  }
  // A normal edit keeps its line's choices. Ambiguous splits/merges start unselected.
  if (oldEnd - prefix === newEnd - prefix) {
    for (let index = prefix; index <= newEnd; index += 1) next[index].id = previous[index].id;
  }
  return next.map(line => ({ ...line, id: line.id || `prompt-line-${++nextLineId}` }));
}

export function detectPromptGroups(lines: readonly PromptLine[]) {
  return lines.flatMap((line, index) => line.text.trim() ? [{
    lineId: line.id,
    sourceLine: index + 1,
    placeholders: detectPlaceholders(line.text),
  }] : []).map((group, index) => ({ ...group, number: index + 1 }));
}

export function retainLineSelections(lines: readonly PromptLine[], selections: LineSelections): Map<string, Map<string, TemplateSelection>> {
  const retained = new Map<string, Map<string, TemplateSelection>>();
  for (const line of lines) {
    const existing = selections.get(line.id);
    if (!existing) continue;
    const choices = retainSelections(line.text, existing);
    if (choices.size) retained.set(line.id, choices);
  }
  return retained;
}

export function processPromptLines(lines: readonly PromptLine[], selections: LineSelections): string {
  return lines.map(line => processTemplate(line.text, selections.get(line.id) ?? new Map()) + line.ending).join('');
}
