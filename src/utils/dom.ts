/**
 * Create a DOM element from trusted markup. Returns the element when the markup is
 * a single element (surrounding whitespace and comments are ignored), otherwise a
 * DocumentFragment (several elements, or any text outside the element).
 * With `domWrapper` (tag name) the markup is put inside a new element of that tag.
 * Do not pass untrusted content: `source` is parsed as HTML.
 * Requires a browser `document`.
 *
 * @example
 *
 * const div = fragment("<div>Hello World</div>");
 * const docFragment = fragment(`<p>Hello</p><p>World</p>`);
 * const section = fragment(`<p>Hello</p><p>World</p>`, `section`);
 *
 */
export function fragment(source: string, domWrapper?: string) {
  if (!source) throw new Error("FragmentError: source is required");
  requireDocument("fragment");

  const fragment = document.createRange().createContextualFragment(source);

  if (typeof domWrapper === "undefined") {
    // Return the element alone only when there is no text next to it.
    const hasText = Array.from(fragment.childNodes).some(
      (node) =>
        node.nodeType === Node.TEXT_NODE &&
        !/^[ \t\r\n\f]*$/.test(node.textContent!),
    );
    if (fragment.childElementCount === 1 && !hasText) {
      return fragment.firstElementChild;
    }
    return fragment;
  } else if (typeof domWrapper === "string") {
    const wrapper = document.createElement(domWrapper);
    wrapper.append(fragment);
    return wrapper;
  } else {
    throw new Error("FragmentError: domWrapper must be a string or undefined");
  }
}

function requireDocument(apiName: string) {
  if (typeof globalThis.document === "undefined") {
    throw new Error(
      `UtilityBeltError: ${apiName} requires a browser document.`,
    );
  }
}

/**
 * Returns a function which collects a node and its ancestors, up to (excluding)
 * the ancestor matching `stopSelector`. The result starts with the given node.
 * It throws when no ancestor matches.
 *
 * @example
 *
 * // <main class="root"><ul><li><b></b></li></ul></main>
 * const getPath = getNodesPath(".root");
 * getPath(document.querySelector("b")); // [b, li, ul]
 *
 */
export function getNodesPath(stopSelector: string) {
  if (!stopSelector)
    throw new Error("getNodesPath error: stopSelector is required");
  const getPath = (node: HTMLElement, path = [node]): HTMLElement[] => {
    const parent = node.parentElement;
    if (!parent) {
      throw new Error(
        `getNodesPath error: no ancestor matches "${stopSelector}"`,
      );
    }
    if (!parent.matches(stopSelector)) {
      path.push(parent);
      return getPath(parent, path);
    }
    return path;
  };
  return getPath;
}

/**
 * Add a style tag into <head/> and return it. When the "name" is the same, the styles are appended.
 * Requires a browser `document`.
 *
 * @example
 *
 * attachStyle("body { background: red; }", "my-style");
 *
 */
export function attachStyle(style: string, name?: string) {
  requireDocument("attachStyle");

  const element: HTMLStyleElement =
    document.querySelector(`style[data-style-name="${name}"]`) ||
    document.createElement("style");

  if (name) {
    element.dataset.styleName = name;
  }

  document.head.appendChild(element).textContent += style;
  return element;
}

interface IncludeScriptTagConfig {
  isModule?: boolean;
  onComplete?: () => void;
}

/**
 * Inject a script tag into the page from a trusted URL.
 * `onComplete` runs after a successful load only, there is no error callback.
 * This helper does not validate the URL's origin, scheme, integrity, or CSP
 * policy. Callers must allowlist the URL and use only same-origin or approved
 * HTTPS hosts; do not pass user-controlled URLs.
 * Requires a browser `document`.
 *
 * @example
 *
 * includeScriptTag("https://example.com/script.js", {
 *  isModule: true,
 *  onComplete: () => console.log("script loaded"),
 * });
 *
 */
export function includeScriptTag(
  path: string,
  config = {} as IncludeScriptTagConfig,
) {
  requireDocument("includeScriptTag");

  const { isModule, onComplete } = config;
  const script = document.createElement("script");
  script.setAttribute("type", isModule ? "module" : "text/javascript");

  onComplete && script.addEventListener("load", onLoadHandler);

  function onLoadHandler() {
    script.removeEventListener("load", onLoadHandler);
    onComplete?.();
  }

  script.setAttribute("src", path);
  document.head.appendChild(script);
}

/**
 * Fills every `[data-import="url"]` element with the HTML from that URL, one by one
 * (also imports nested in the loaded HTML), then calls `doneCallback`.
 * Each filled element emits a bubbling "htmlLoaded" event (`detail.file`).
 * A failed import shows an error message in the element and continues.
 * Scripts in the imported HTML are not executed.
 * Do not load user-controlled content: fetched HTML is assigned to `innerHTML`.
 * Requires `document`, `fetch`, and `CustomEvent` support.
 *
 * @example
 *
 * JS:
 * importHtml(() => console.log("all files imported"));
 *
 * HTML:
 * <div data-import="./path/to/file.html"></div>
 */

export function importHtml(doneCallback: () => void) {
  requireDocument("importHtml");
  if (
    typeof globalThis.fetch !== "function" ||
    typeof globalThis.CustomEvent !== "function"
  ) {
    throw new Error(
      "UtilityBeltError: importHtml requires fetch and CustomEvent support.",
    );
  }

  const entry = document.querySelector("*[data-import]") as HTMLElement;
  if (!entry) return doneCallback && doneCallback();

  const importFile = entry.dataset.import as string;
  entry.removeAttribute("data-import");

  fetch(importFile)
    .then((response) => {
      if (response.ok) return response.text();
      throw Error(`Cannot import file: ${importFile}`);
    })
    .then((html) => {
      entry.innerHTML = html;
      entry.dispatchEvent(
        new CustomEvent("htmlLoaded", {
          bubbles: true,
          detail: {
            file: importFile,
          },
        }),
      );
      importHtml(doneCallback);
    })
    .catch((error) => {
      entry.innerHTML = `<strong style="color:red;">Cannot import module!</strong>`;
      console.error(error);
      importHtml(doneCallback);
    });
}

/**
 * Copy attributes @from one element @to another without @excluded names.
 * Existing attributes of the target with the same name are overwritten.
 *
 * @example
 * copyAttrs(sourceElement, targetElement, ["style", "class"]);
 */
export function copyAttrs(from: Element, to: Element, excluded: string[] = []) {
  Array.from(from.attributes || []).forEach(
    (attr) =>
      !excluded.includes(attr.name) && to.setAttribute(attr.name, attr.value),
  );
}

type MoveNodesPosition = "--into" | "--after" | "--before";
type MoveNodesOptions =
  | MoveNodesPosition
  | "--rm-source"
  | `${MoveNodesPosition} --rm-source`;

/**
 * Move the child nodes of @source (not the source element itself) and return @target.
 * - "--into" (default) appends them inside the target,
 * - "--before" / "--after" places them next to the target, which must have a parent,
 * - "--rm-source" also removes the emptied source element.
 * Requires browser `Element` support.
 *
 * @example
 *
 * moveNodes(source, target);
 * moveNodes(source, target, "--after --rm-source");
 * moveNodes(source, target, "--before --rm-source");
 */
export function moveNodes(
  source: Element,
  target: Element,
  options: MoveNodesOptions = "--into",
) {
  if (typeof globalThis.Element === "undefined") {
    throw new Error(
      "UtilityBeltError: moveNodes requires browser Element support.",
    );
  }

  if (!(source instanceof Element) || !(target instanceof Element)) {
    throw new Error("moveNodes error: source and target must be DOM elements");
  }

  const isSibling =
    options.includes("--before") || options.includes("--after");

  // before() and after() do nothing on a detached node, so the loops below would never end.
  if (isSibling && !target.parentNode) {
    throw new Error("moveNodes error: target must have a parent node");
  }

  if (options.includes("--before")) {
    while (source.childNodes.length > 0) target.before(source.firstChild!);
  } else if (options.includes("--after")) {
    let previous: ChildNode = target;
    while (source.firstChild) {
      const node: ChildNode = source.firstChild;
      previous.after(node);
      previous = node;
    }
  } else {
    // --into
    while (source.childNodes.length > 0) target.appendChild(source.firstChild!);
  }

  if (options.includes("--rm-source")) {
    source.remove();
  }

  return target;
}

/**
 * Add an event listener and return a function which removes it.
 *
 * @example
 *
 * const removeHandler = createEventHandler(
 *  document.querySelector("#send"),
 *  "click",
 *  () => console.log("button clicked"),
 *  false
 * );
 *
 * removeHandler();
 *
 */

export function createEventHandler(
  element: HTMLElement,
  eventName: string,
  callback: (event: Event) => void,
  useCapture = false,
) {
  element.addEventListener(eventName, callback, useCapture);
  return () => element.removeEventListener(eventName, callback, useCapture);
}
