/**
 * Starts text with a capital letter. Web addresses are left alone, because a
 * capital would look wrong and some paths care about case.
 */
export function capitaliseFirst(value: string): string {
  if (/^\s*(https?:|www\.)/i.test(value)) return value;
  return value.replace(/^(\s*)(\p{Ll})/u, (_match, space: string, letter: string) => space + letter.toLocaleUpperCase());
}
