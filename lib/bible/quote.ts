/**
 * Wraps verse text in quotation marks for display, unless the text already begins or ends
 * with one (as verses inside a speech do). Doubling them up reads as an error.
 */
export function quoteVerse(text: string): string {
  const trimmed = text.trim();
  return /^["“‘'«]|["”’'»]$/.test(trimmed) ? trimmed : `“${trimmed}”`;
}
