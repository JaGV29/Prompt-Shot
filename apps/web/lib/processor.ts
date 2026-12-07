export type TemplateSelection = { id: string; name: string; content: string };
export type DetectedPlaceholder = { key: string; name: string; occurrences: number };

export function placeholderKey(name: string): string {
  return name.trim().normalize('NFC').toLowerCase();
}

export function searchKey(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

// Match complete, non-nested {{name}} tags on one line. Leave malformed text alone.
const tagPattern = () => /(?<!\{)\{\{([^{}\r\n]+)\}\}(?!\})/g;

export function detectPlaceholders(template: string): DetectedPlaceholder[] {
  const found = new Map<string, DetectedPlaceholder>();
  for (const match of template.matchAll(tagPattern())) {
    const name = match[1].trim();
    if (!name) continue;
    const key = placeholderKey(name);
    const existing = found.get(key);
    if (existing) existing.occurrences += 1;
    else found.set(key, { key, name, occurrences: 1 });
  }
  return [...found.values()];
}

export function retainSelections(template: string, selections: ReadonlyMap<string, TemplateSelection>): Map<string, TemplateSelection> {
  const keys = new Set(detectPlaceholders(template).map(placeholder => placeholder.key));
  return new Map([...selections].filter(([key]) => keys.has(key)));
}

export function processTemplate(template: string, selections: ReadonlyMap<string, TemplateSelection>): string {
  return template.replace(tagPattern(), (original: string, name: string) => {
    if (!name.trim()) return original;
    const content = selections.get(placeholderKey(name))?.content;
    return content?.trim() ? content : 'EMPTY';
  });
}
