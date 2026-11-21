/**
 * Returns true when a keyboard event target is a field the user is typing in,
 * so global shortcuts (Space / P / A) must not fire.
 * Always returns a boolean (jsdom's `isContentEditable` can be undefined).
 */
export function isTypingTarget(el: EventTarget | null): boolean {
  if (el == null || typeof el !== 'object') return false;

  const node = el as Partial<HTMLElement> & { tagName?: string };
  const tag = typeof node.tagName === 'string' ? node.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;

  if (node.isContentEditable === true) return true;
  const ce = node.contentEditable;
  if (ce === 'true' || ce === 'plaintext-only') return true;

  return false;
}
