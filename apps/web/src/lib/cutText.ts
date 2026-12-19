/** The text cut to `max` characters, trailing space trimmed; null when it fits. */
export const cutText = (text: string, max = 50): string | null => {
  const chars = [...text];
  return chars.length > max ? chars.slice(0, max).join("").trimEnd() : null;
};
