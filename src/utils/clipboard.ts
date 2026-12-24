/**
 * Legacy helper copying text to clipboard with `document.execCommand`.
 * It returns `value` even when the browser refuses to copy (`undefined` only when
 * an exception is thrown), so the result does not confirm success.
 * When you need that, use `navigator.clipboard.writeText`.
 * `rootElement` is where the hidden textarea is added on first use (default `body`).
 *
 * @example
 * copyToClipboard("Hello, World!", document.querySelector("#someElement"));
 */
export function copyToClipboard(value: string, rootElement?: HTMLElement) {
  const container = (document.getElementById("_clipContainer_") ||
    document.createElement("textarea")) as HTMLTextAreaElement;
  const root = rootElement || document.body;

  if (!container.id) {
    container.id = "_clipContainer_";
    container.style.opacity = "0";
    container.style.position = "fixed";
    container.style.pointerEvents = "none";
    root.appendChild(container);
  }

  try {
    container.value = value;
    container.select();
    document.execCommand("copy");
    return value;
  } catch (error) {
    console.error(error);
    return;
  }
}
