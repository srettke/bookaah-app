/**
 * Puts something into a message where the cursor is (or the selected text was), with a space
 * either side when it would otherwise run into a word. Returns the new text and where the cursor
 * should go: straight after what was added.
 */
export function insertInto(
  value: string,
  addition: string,
  start: number = value.length,
  end: number = start,
): { text: string; caret: number } {
  const from = Math.max(0, Math.min(start, value.length));
  const to = Math.max(from, Math.min(end, value.length));
  const add = addition.trim();
  if (!add) return { text: value, caret: to };
  const before = value.slice(0, from);
  const after = value.slice(to);
  const pre = before && !/\s$/.test(before) ? " " : "";
  const post = after && !/^\s/.test(after) ? " " : "";
  const upTo = before + pre + add;
  return { text: upTo + post + after, caret: upTo.length };
}
