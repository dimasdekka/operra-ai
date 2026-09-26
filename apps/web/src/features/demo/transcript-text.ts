/** Voice deltas are spoken words, unlike whitespace-preserving LLM tokens. */
export function appendSpokenWord(previous: string, word: string): string {
  if (!word) return previous;
  if (!previous) return word;
  if (/\s$/.test(previous) || /^\s/.test(word)) return previous + word;
  // Keep punctuation and split English contractions attached to their word.
  if (/^[.,!?;:%)\]}…]/.test(word) || /^['’](?:s|t|re|ve|ll|d|m)\b/i.test(word) || /[(\[{“]$/.test(previous)) return previous + word;
  return previous + " " + word;
}
