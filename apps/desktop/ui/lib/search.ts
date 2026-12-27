/** Keeps items that contain every typed word, with labels that start with the text first. */
export function matching<T extends { label: string; group: string }>(items: readonly T[], text: string): T[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return [...items];
  const found = items.filter((i) => words.every((w) => `${i.label} ${i.group}`.toLowerCase().includes(w)));
  const starts = (i: T) => i.label.toLowerCase().startsWith(first);
  return [...found.filter(starts), ...found.filter((i) => !starts(i))];
}
