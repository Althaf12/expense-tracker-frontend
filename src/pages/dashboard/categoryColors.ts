/**
 * A colour per spending category. Names are taken in alphabetical order, so a category keeps its
 * colour however the list is sorted or filtered. The validated series palette has eight colours;
 * any categories beyond that are grey.
 */
export function categoryColors(names: string[]): Map<string, string> {
  const unique = [...new Set(names)].sort((a, b) => a.localeCompare(b))
  return new Map(unique.map((name, i) => [name, i < 8 ? `var(--series-${i + 1})` : 'var(--text-3)']))
}
