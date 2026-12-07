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
