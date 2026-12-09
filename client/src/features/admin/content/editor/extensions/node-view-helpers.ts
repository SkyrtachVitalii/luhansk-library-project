const INTERACTIVE_TAG_SELECTOR = 'input, textarea, select, button, option, label';

/**
 * Prevents ProseMirror from intercepting DOM events (focus, mousedown, keydown,
 * paste, drag) originating inside interactive controls of custom NodeViews.
 */
export function shouldStopNodeViewEvent(event: Event): boolean {
  const target = event.target;
  if (!(target instanceof Element)) {
    return false;
  }

  return Boolean(
    target.closest(INTERACTIVE_TAG_SELECTOR) ||
      target.closest('[data-node-interactive="true"]'),
  );
}
