export default [
  {
    file: "actions.ts",
    environment: "Browser",
    utilities: [
      {
        name: "catchAction",
        description:
          "Event delegation: one listener on a container handles clicks on children marked with `data-utb-action`.",
        signature: "catchAction()",
        example:
          'const onClick = catchAction()\n  .addAction("delete", ({ dataset }) => remove(dataset.id))\n  .addDefaultAction(({ action }) => console.log(action))\n  .done();\nmenu.addEventListener("click", onClick);',
        options: [
          "Chain `addAction(name, callback)` for each action, then call `done(afterEach?)` to get the event handler.",
          "`addDefaultAction(callback)` runs only when no registered action matches.",
          "`done(afterEach?)` callback runs after every matched interaction.",
          "Callbacks receive `{ action, event, dataset }`.",
          "Only `event.target` is matched, so set `pointer-events: none` on children of the action element.",
          "Registering the same action name twice throws.",
        ],
      },
    ],
  },
  {
    file: "arrays.ts",
    environment: "Universal",
    utilities: [
      {
        name: "arrayToObject",
        description: "Index an array of objects by one of their keys.",
        signature: "arrayToObject(array, key)",
        example: 'arrayToObject([{ id: "a", name: "Ada" }], "id");',
        options: [
          "`key` is the property whose value becomes the key of each item in the result.",
          "When two items share a key value, the later one wins.",
        ],
      },
      {
        name: "chunkArray",
        description: "Split an array into equally sized groups.",
        signature: "chunkArray(array, size)",
        example: "chunkArray([1, 2, 3, 4, 5], 2); // [[1, 2], [3, 4], [5]]",
        options: [
          "`size` is the number of items per chunk; it must be a positive integer, otherwise it throws.",
          "The last chunk can be shorter.",
        ],
      },
      {
        name: "compareArrays",
        description: "Find items added to and removed from another array.",
        signature: "compareArrays(arrayA, arrayB)",
        example:
          "compareArrays([1, 2, 3], [2, 3, 4]); // { added: [4], removed: [1] }",
        options: [
          "Returns `{ added, removed }`: `added` are items only in `arrayB`, `removed` only in `arrayA`.",
          "Items are compared by value or reference, so objects must be the same instances.",
        ],
      },
      {
        name: "getRandomSubarray",
        description: "Return randomly selected items from an array.",
        signature: "getRandomSubarray(array, size)",
        example: 'getRandomSubarray(["a", "b", "c", "d"], 2);',
        options: [
          "`size` is how many items to return, from 0 to the array length; any other value throws.",
          "The original array is not modified.",
        ],
      },
      {
        name: "reduce",
        description: "Reduce with an additional isLast argument.",
        signature: "reduce(array, reducer, initialValue)",
        example:
          "reduce([1, 2, 3], (sum, value, index, isLast) => sum + value, 0);",
        options: [
          "`reducer(accumulator, item, index, isLast)`; `isLast` is `true` for the final item.",
          "`initialValue` is the starting accumulator.",
        ],
      },
      {
        name: "loop",
        description: "Iterate an array without returning a new value.",
        signature: "loop(array, callback)",
        example: 'loop(["a", "b"], (item, index) => console.log(index, item));',
        options: [
          "`callback(item, index, array)` is called for every item; its result is ignored.",
        ],
      },
      {
        name: "shuffleArray",
        description: "Return an array in random order.",
        signature: "shuffleArray(array)",
        example: "shuffleArray([1, 2, 3, 4]);",
        options: ["Returns a new array; the original keeps its order."],
      },
      {
        name: "removeByIndex",
        description: "Return an array without an item at an index.",
        signature: "removeByIndex(array, index)",
        example: 'removeByIndex(["a", "b", "c"], 1); // ["a", "c"]',
        options: [
          "`index` is zero-based.",
          "Returns a new array; the original is not modified.",
        ],
      },
      {
        name: "removeByInstance",
        description: "Return an array without a matching item.",
        signature: "removeByInstance(array, item)",
        example: "removeByInstance([1, 2, 3], 2); // [1, 3]",
        options: [
          "`item` is matched by value or reference; only the first occurrence is removed.",
          "When nothing matches, the same array is returned.",
        ],
      },
      {
        name: "replaceOnIndex",
        description: "Replace one array item immutably.",
        signature: "replaceOnIndex(array, index, item)",
        example: "replaceOnIndex([1, 2, 3], 1, 20); // [1, 20, 3]",
        options: [
          "`index` is zero-based; `item` replaces the current value.",
          "Returns a new array; the original is not modified.",
        ],
      },
      {
        name: "swapOrder",
        description: "Move an item from one position to another.",
        signature: "swapOrder(array, fromIndex, toIndex)",
        example: "swapOrder([1, 2, 3, 4], 0, 2); // [2, 3, 1, 4]",
        options: [
          "Moves one item from `fromIndex` to `toIndex`; the items in between shift by one.",
          "Both indexes are zero-based.",
        ],
      },
      {
        name: "swapItems",
        description: "Exchange two items in an array.",
        signature: "swapItems(array, indexA, indexB)",
        example: "swapItems([1, 2, 3], 0, 2); // [3, 2, 1]",
        options: [
          "Only the two items change places; everything else stays.",
          "Both indexes are zero-based.",
        ],
      },
      {
        name: "insertAtIndex",
        description: "Insert an item at an index immutably.",
        signature: "insertAtIndex(array, index, item)",
        example: "insertAtIndex([1, 2, 3], 1, 10); // [1, 10, 2, 3]",
        options: [
          "`index` is zero-based; later items shift one place right.",
          "Returns a new array; the original is not modified.",
        ],
      },
      {
        name: "zipArray",
        description: "Pair items of two arrays by position.",
        signature: "zipArray(arrayA, arrayB)",
        example: 'zipArray([1, 2], ["a", "b"]); // [[1, "a"], [2, "b"]]',
        options: [
          "Returns an array of `[a, b]` pairs; use `.flat()` for a flat interleaved array.",
          "The result is as long as the shorter array.",
        ],
      },
      {
        name: "uniqueArray",
        description: "Merge arrays and remove duplicates.",
        signature: "uniqueArray(...arrays)",
        example: "uniqueArray([1, 2], [2, 3]); // [1, 2, 3]",
        options: [
          "Accepts any number of arrays; the first occurrence of each value is kept.",
        ],
      },
      {
        name: "sortOutArray",
        description: "Partition items by a predicate.",
        signature: "sortOutArray(array, predicate)",
        example:
          "sortOutArray([1, 2, 3, 4], value => value % 2 === 0); // [[2, 4], [1, 3]]",
        options: [
          "`predicate(item, index)` decides the group.",
          "Returns `[matching, rest]`.",
        ],
      },
      {
        name: "splitArrayAt",
        description: "Split an array at a zero-based index.",
        signature: "splitArrayAt(array, index)",
        example: "splitArrayAt([1, 2, 3, 4], 2); // [[1, 2], [3, 4]]",
        options: [
          "`index` is zero-based and is the first item of the second part.",
          "Returns `[head, tail]`.",
        ],
      },
    ],
  },
  {
    file: "cli.ts",
    environment: "Node",
    utilities: [
      {
        name: "parseCliParams",
        description: "Extract values and booleans for CLI flags.",
        signature: "parseCliParams(params, ...flags)",
        example:
          'const [port, debug] = parseCliParams(process.argv.slice(2), "--port", "--debug");',
        options: [
          "`params` is usually `process.argv.slice(2)`.",
          "Returns one result per flag, in the order the flags were given.",
          "A flag followed by a value gives that value (string), a flag without a value gives `true`, a missing flag gives `undefined`.",
          "A following flag is never taken as the value of the previous one.",
        ],
      },
    ],
  },
  {
    file: "clipboard.ts",
    environment: "Browser",
    utilities: [
      {
        name: "copyToClipboard",
        description: "Copy a string through a temporary selection.",
        signature: "copyToClipboard(value, rootElement?)",
        example: 'copyToClipboard("Ready to paste", document.body);',
        options: [
          "`rootElement` is where the hidden helper textarea is added (default `document.body`).",
          "Returns the copied text, or `undefined` when the browser refused to copy or threw an error.",
        ],
      },
    ],
  },
  {
    file: "compress.ts",
    environment: "Browser",
    utilities: [
      {
        name: "compressJson",
        description: "Compress JSON with gzip and encode it as base64.",
        signature: "await compressJson(value)",
        example: 'const packed = await compressJson({ filters: ["new"] });',
        options: [
          "Returns a Promise of a Base64 string, handy for URLs or storage.",
          "Requires `Blob`, `CompressionStream`, `Response` and `btoa` support.",
        ],
      },
      {
        name: "decompressJson",
        description: "Decode and decompress a value created by compressJson.",
        signature: "await decompressJson(compressedJson)",
        example: "const data = await decompressJson(packed);",
        options: [
          "Returns a Promise of the original value.",
          "Requires `Blob`, `DecompressionStream`, `Response` and `atob` support.",
        ],
      },
    ],
  },
  {
    file: "crawler.ts",
    environment: "Node",
    utilities: [
      {
        name: "crawler",
        description:
          "Traverse a directory synchronously and collect matching paths.",
        signature: "crawler(dir, processing?, verbose?)",
        example: `// List every file below the current directory.
const { results } = crawler(".");

// Exclude node_modules from traversal.
const { results } = crawler(".", (fullPath, entry) =>
  entry.isDirectory() && entry.name === "node_modules" ? false : fullPath,
);

// Record every encountered path, including directories.
const paths: string[] = [];
crawler(".", (fullPath) => {
  paths.push(fullPath);
  return fullPath;
});

// List files from only the current directory.
const { results: files } = crawler(".", (fullPath, entry) =>
  entry.isDirectory() ? false : fullPath,
);

// Stop after encountering a particular file.
const { results, stopped } = crawler(".", (fullPath) =>
  fullPath.endsWith("package.json") ? crawler.break : fullPath,
);

// Collect only .ts files (directories must be returned to descend into them).
const { results } = crawler("./src", (fullPath, entry) =>
  entry.isDirectory() || fullPath.endsWith(".ts") ? fullPath : false,
);`,
        options: [
          "Returns `{ results, stopped }`; `results` holds file paths only.",
          "`processing(fullPath, dirent)` decides per entry: return a path string to include a file or descend into a directory, anything else to skip it.",
          "Return `crawler.break` to stop the whole traversal (`stopped` becomes `true`).",
          "`verbose` (default `false`) logs directories that could not be read; they are skipped either way.",
        ],
      },
    ],
  },
  {
    file: "delay.ts",
    environment: "Universal",
    utilities: [
      {
        name: "debounce",
        description: "Delay a callback until calls stop.",
        signature: "debounce(callback, delay)",
        example:
          'const saveDraft = debounce(() => save(), 300);\ninput.addEventListener("input", saveDraft);',
        options: [
          "`delay` is in milliseconds; the callback runs once, `delay` ms after the last call.",
          "Each new call restarts the timer. There is no cancel.",
        ],
      },
      {
        name: "triggerIfRapid",
        description: "Run a callback only when it is called twice within a short time (e.g. double click).",
        signature: "triggerIfRapid(callback, delta)",
        example: "const detectDoubleTap = triggerIfRapid(open, 250);",
        options: [
          "`delta` is the maximum gap between two calls, in milliseconds.",
          "The first call does nothing; the second one within `delta` runs the callback.",
        ],
      },
      {
        name: "throttle",
        description: "Limit a callback to one call per interval.",
        signature: "throttle(callback, wait)",
        example: 'window.addEventListener("scroll", throttle(update, 100));',
        options: [
          "`wait` is in milliseconds.",
          "The first call runs immediately; calls during the next `wait` ms are dropped (no trailing call).",
        ],
      },
      {
        name: "wait",
        description: "Pause an async flow for a duration.",
        signature: "await wait(ms)",
        example: "await wait(500);\nshowNextStep();",
        options: ["`ms` is the duration in milliseconds; returns a Promise."],
      },
    ],
  },
  {
    file: "dom.ts",
    environment: "Browser",
    utilities: [
      {
        name: "fragment",
        description: "Create an Element or DocumentFragment from trusted HTML.",
        signature: "fragment(source, domWrapper?)",
        example:
          'const card = fragment("<article>New</article>");\nconst rows = fragment("<li>A</li><li>B</li>", "ul");',
        options: [
          "Returns the element itself for a single element, otherwise a `DocumentFragment` (several elements or text outside the element).",
          "`domWrapper` is a tag name; the markup is placed inside a new element of that tag, which is returned.",
          "`source` is parsed as HTML, so never pass untrusted content.",
        ],
      },
      {
        name: "getNodesPath",
        description:
          "Create a function that lists a node and its ancestors up to a selector.",
        signature: "getNodesPath(stopSelector)(node)",
        example:
          'const getPath = getNodesPath(".dialog");\nconst path = getPath(event.target);',
        options: [
          "`stopSelector` is a CSS selector of the ancestor where the path ends; that ancestor is not included.",
          "The returned function gives `[node, parent, ...]`, starting with the node itself.",
          "Throws when no ancestor matches `stopSelector`.",
        ],
      },
      {
        name: "attachStyle",
        description: "Add CSS to a style tag in the head, optionally a named one.",
        signature: "attachStyle(style, name?)",
        example: 'attachStyle(".notice { color: tomato; }", "notice-style");',
        options: [
          "`style` is the CSS text; returns the `<style>` element.",
          "`name` identifies the tag: calling again with the same name appends the CSS to the existing tag.",
        ],
      },
      {
        name: "includeScriptTag",
        description: "Load a script by adding a script tag to the page.",
        signature: "includeScriptTag(path, config?)",
        example:
          'includeScriptTag("/vendor.js", { isModule: true, onComplete: init });',
        options: [
          "`config.isModule` loads the script as an ES module.",
          "`config.onComplete` runs after a successful load; there is no error callback.",
          "The URL is not validated, so pass only trusted, allowlisted URLs.",
        ],
      },
      {
        name: "copyAttrs",
        description: "Copy attributes between DOM elements.",
        signature: "copyAttrs(from, to, excluded?)",
        example: 'copyAttrs(source, target, ["style", "class"]);',
        options: [
          "`excluded` is a list of attribute names to skip.",
          "Attributes already on the target with the same name are overwritten.",
        ],
      },
      {
        name: "moveNodes",
        description: "Move the children of one element next to or into another.",
        signature: "moveNodes(source, target, options?)",
        example: 'moveNodes(template, anchor, "--after --rm-source");',
        options: [
          "Moves the child nodes of `source`, not `source` itself; returns `target`.",
          "`--into` (default) appends them inside `target`; `--before` and `--after` place them next to `target`, which must have a parent.",
          "Add `--rm-source` to also remove the emptied `source`, e.g. `\"--after --rm-source\"`.",
        ],
      },
      {
        name: "createEventHandler",
        description:
          "Attach an event handler and receive its cleanup function.",
        signature:
          "createEventHandler(element, eventName, callback, useCapture?)",
        example:
          'const destroy = createEventHandler(button, "click", submit);\ndestroy();',
        options: [
          "Returns a function that removes the listener.",
          "`useCapture` (default `false`) listens in the capture phase.",
        ],
      },
      {
        name: "importHtml",
        description: "Fetch HTML into elements with data-import attributes.",
        signature: "importHtml(doneCallback)",
        example: 'importHtml(() => console.log("HTML imports loaded"));',
        options: [
          "Fills every element with `data-import=\"url\"` with the HTML from that URL, one by one (nested imports too).",
          "Each filled element emits a bubbling `htmlLoaded` event with `detail.file`.",
          "`doneCallback` runs after all imports; a failed import shows an error in its element and the rest continue.",
          "Scripts in imported HTML are not executed. Never load user-controlled content.",
        ],
      },
    ],
  },
  {
    file: "files.ts",
    environment: "Node",
    utilities: [
      {
        name: "readFile",
        description: "Read a text file.",
        signature: "readFile(filePath, options?)",
        example: 'const text = readFile("./notes.txt");',
        options: [
          "Synchronous; relative paths start at the working directory.",
          "`options.encoding` defaults to `utf8`.",
        ],
      },
      {
        name: "saveFile",
        description: "Write a text file, creating parent folders when needed.",
        signature: "saveFile(filePath, content, options?)",
        example: 'saveFile("./output/note.txt", "Hello", { override: true });',
        options: [
          "`content` must be a string and is *trimmed* before writing.",
          "`options.override` (default `true`) replaces the file; `false` *appends* the content instead.",
        ],
      },
      {
        name: "saveJson",
        description: "Write a value as JSON.",
        signature: "saveJson(filePath, content, options?)",
        example:
          'saveJson("./output/config.json", config, { prettyprint: true });',
        options: [
          "`options.prettyprint` writes indented, human-readable JSON.",
          "The file is always overwritten; `override: false` throws, because appending would produce invalid JSON.",
        ],
      },
      {
        name: "readJson",
        description: "Read and parse a JSON file.",
        signature: "readJson(filePath, options?)",
        example: 'const config = readJson("./config.json");',
        options: [
          "`options.encoding` defaults to `utf8`.",
          "Throws on a missing file or invalid JSON.",
        ],
      },
    ],
  },
  {
    file: "forms.ts",
    environment: "Browser",
    utilities: [
      {
        name: "getFormFields",
        description: "Read the values of enabled form controls into an object.",
        signature: "getFormFields(form, options?)",
        example:
          "const { email, tags } = getFormFields(form);\nconst state = getFormFields(form, { includeCheckboxState: true });",
        options: [
          "`form` is a form element or a selector. Result maps field names to values: one value is a string, several an array.",
          "Like a native submit, only checked checkboxes and radios are included; disabled controls and fields without a value are skipped.",
          "`includeCheckboxState` lists *every* checkbox, also unchecked, as `{ value, checked }`.",
          "`onlyCheckboxState` lists every checkbox as `true` / `false` instead of its value.",
          "`onlyRecentValues` keeps only the last value of each name.",
        ],
      },
      {
        name: "updateForm",
        description: "Set form control values and checkbox state from an object.",
        signature: "updateForm(selector, source)",
        example:
          'updateForm("#profile", {\n  name: "Ada",\n  newsletter: true,\n  tags: ["a", "b"]\n});',
        options: [
          "`selector` is a form element or a selector. Names missing from `source` are left unchanged.",
          "Radios and checkboxes are checked by value: `{ mood: \"good\" }`, `{ tags: [\"a\", \"b\"] }` (`[]` clears); their `value` attribute is not changed.",
          "`true` / `false` ticks a checkbox. `{ value, checked }` changes one box of a group.",
          "`null` clears a text field. File inputs can only be cleared.",
          "To write `getFormFields` output back, read it with `includeCheckboxState: true`, otherwise unchecked boxes are missing and stay as they are.",
        ],
      },
    ],
  },
  {
    file: "general.ts",
    environment: "Universal",
    utilities: [
      {
        name: "hyphenate",
        description: "Turn text into a lowercase, connector-separated slug.",
        signature: "hyphenate(value, connector?)",
        example: 'hyphenate("Hello, World!", "_"); // hello_world',
        options: [
          "`connector` (default `-`) replaces spaces, `-` and `_`; repeated ones are merged and none stay at the ends.",
          "Polish diacritics are converted (`Łódź` to `lodz`); other special characters are removed.",
        ],
      },
      {
        name: "isObject",
        description: "Test whether a value is a non-array object.",
        signature: "isObject(value)",
        example: "isObject({ ready: true }); // true",
        options: [
          "Also `true` for `Date`, `Map` and class instances; `false` for arrays, functions and `null`.",
        ],
      },
      {
        name: "isPromise",
        description: "Test whether a value is a promise.",
        signature: "isPromise(value)",
        example: "isPromise(Promise.resolve()); // true",
        options: ["Requires an object with both `then` and `catch` methods."],
      },
      {
        name: "inPolygon",
        description: "Test whether a point is inside a polygon.",
        signature: "inPolygon(point, vertices)",
        example: "inPolygon([1, 1], [[0, 0], [2, 0], [2, 2], [0, 2]]); // true",
        options: [
          "`point` is `[x, y]`; `vertices` is a list of `[x, y]` corners in drawing order.",
        ],
      },
      {
        name: "plPlurals",
        description: "Create a function that picks the right Polish plural form for a number.",
        signature: "plPlurals(settings)(value)",
        example:
          'const plural = plPlurals({ one: "plik", few: "pliki", many: "plikow" });\nplural(5); // plikow',
        options: [
          "`one` is used for 1, `few` for 2-4 (also 22-24, 32-34...), `many` for the rest, including 12-14.",
          "Missing forms default to an empty string.",
        ],
      },
      {
        name: "getRandomNumber",
        description: "Return a random integer in a range.",
        signature: "getRandomNumber(min, max)",
        example: "getRandomNumber(1, 6);",
        options: ["Both `min` and `max` can be returned."],
      },
      {
        name: "uid",
        description: "Create a UUID or a short random identifier.",
        signature: "uid(config?)",
        example: 'uid();\nuid("--short");',
        options: [
          "Without arguments returns a UUID v4; it needs `crypto.randomUUID` (secure context) and throws without it.",
          "`\"--short\"` returns 8 random characters (`0-9`, `a-z`) and works without `crypto`, but uniqueness is *not guaranteed*; use it for UI keys, not persistent IDs.",
        ],
      },
    ],
  },
  {
    file: "keyboard.ts",
    environment: "Browser",
    utilities: [
      {
        name: "keyboard",
        description: "Build a keyboard shortcut event handler.",
        signature: "keyboard(filterFn?)",
        example:
          'document.addEventListener("keydown", keyboard()\n  .key("Ctrl+S", save, true)\n  .done());',
        options: [
          "Chain `key(combo, callback, preventDefault?)` for each shortcut, then call `done(onEveryKey?)` to get the event handler.",
          "`combo` is a string like `\"Ctrl+Shift+Z\"` or an object `{ key: \"Z\", ctrl: true }`; modifiers must match exactly.",
          "Keys are matched by `event.code`: letters and digits are converted, other keys need the code name (`\"Enter\"`, `\"Slash\"`).",
          "`preventDefault` (default `false`) blocks the browser's default action for that shortcut.",
          "`filterFn(event)` returning `false` skips the event, e.g. `(event) => !event.repeat`.",
          "`onEveryKey` runs for every event that passes the filter, matched or not.",
        ],
      },
      {
        name: "parseConfig",
        description: "Convert a shortcut into the key identifier used by `keyboard`.",
        signature: "parseConfig(config)",
        example:
          'parseConfig("Z+Shift+Ctrl"); // "KeyZ+Shift+Ctrl"\nparseConfig({ key: "KeyZ", ctrl: true }); // "KeyZ+Ctrl"',
        options: [
          "`config` is a string (`\"Ctrl+z\"`) or an object with `key` and optional `shift`, `ctrl`, `alt`, `meta` flags.",
          "Modifiers are always ordered Shift, Ctrl, Alt, Meta, so equivalent shortcuts give the same identifier.",
          "Throws when the string contains more than one non-modifier key.",
        ],
      },
    ],
  },
  {
    file: "messages.ts",
    environment: "Node",
    utilities: [
      {
        name: "message",
        description: "Colored console messages and terminal input.",
        signature: "message.info | error | success | warning | input",
        example:
          'message.success("Build complete");\nconst name = await message.input("Name?", "Guest");',
        options: [
          "`info`, `success`, `warning` and `error` print one colored message string.",
          "`input(question, defaultValue?)` asks in the terminal and returns a Promise of the typed text (the default when left empty).",
        ],
      },
    ],
  },
  {
    file: "pubsub.ts",
    environment: "Universal",
    utilities: [
      {
        name: "PubSub",
        description: "Create a namespaced publish/subscribe bus.",
        signature: "PubSub(logger?)",
        example:
          'const bus = PubSub();\nbus.on("cart", "updated", render);\nbus.emit("cart", "updated", { count: 2 });',
        options: [
          "Chainable methods: `on([namespace,] event, callback)`, `off([namespace,] event, callback)`, `emit([namespace,] event, payload)`.",
          "Callbacks run synchronously with `(payload, eventName)`.",
          "Without a namespace the default `\"/\"` is used; events stay inside their namespace.",
          "Subscribe to `\"*\"` to receive every event of a namespace.",
          "`off` needs the same namespace, event and function reference.",
          "In a custom namespace always pass a payload: `emit(\"ns\", \"event\")` means event `\"ns\"` in the default namespace.",
          "`logger` is an optional callback receiving debug information.",
        ],
      },
    ],
  },
  {
    file: "query.ts",
    environment: "Universal",
    utilities: [
      {
        name: "getQueryParams",
        description: "Read named values from a URL query string.",
        signature: "getQueryParams(...params)",
        example:
          'getQueryParams("id", "tag[]", "/items?id=7&tag=a&tag=b");\n// ["7", ["a", "b"]]',
        options: [
          "Pass the URL as the *last* argument; values come back in the order of the names.",
          "`\"tag\"` gives the first value, `\"tag[]\"` gives all of them as an array.",
          "A URL without `?` gives `[]`.",
        ],
      },
      {
        name: "updateQueryParams",
        description: "Set one or more URL query values.",
        signature: "updateQueryParams(query, name, value?)",
        example: 'updateQueryParams(url, { page: "2", tag: ["js", "ts"] });',
        options: [
          "Returns a new URL; the first argument is the URL to change.",
          "`name` is a parameter name (with `value`) or an object `{ name: value }` to set several at once.",
          "Values are strings or arrays of strings (an array replaces existing values); `undefined` removes the parameter.",
        ],
      },
    ],
  },
  {
    file: "request.ts",
    environment: "Universal",
    utilities: [
      {
        name: "createClient",
        description:
          "Create an isolated fetch client with parsing, caching, aborting and request concurrency control.",
        signature: "createClient(...methods, config?)",
        example:
          'const { get, post, abort, clearCache } = createClient("get", "post", {\n  baseURL: "https://api.example.com",\n  headers: { Authorization: "Bearer TOKEN" },\n  timeout: 10000\n});\n\nconst users = await get("/users", { cacheRequest: true, cacheTTL: 60000 });\nawait post("/users", { json: { name: "John" } });\nget("/search?q=js", { key: "search", concurrency: "latest" });\nabort("search");',
        options: [
          "Pass HTTP method names first to get shorthands (`get`, `post`, `delete`...); use the real method name, not `del`. `request(method, url, options?)`, `abort(key | RegExp)` and `clearCache(key? | RegExp?)` are always returned.",
          "*Client config:* `baseURL`, `headers`, `timeout`, `cacheMaxSize` (default 100), `parser`, `processor` plus `fetch` options.",
          "*Request options:* `json` (or `body`, not both), `headers`, `signal`, `timeout`, `parser`, `processor`, `fallback`, `key`, `concurrency`, `cacheRequest`, `cacheTTL`, `cacheKey` plus `fetch` options.",
          "Headers merge with client headers: `null` removes one, a function `(inherited) => headers` replaces them all.",
          "The response is parsed by `Content-Type` (JSON, text, `FormData`, otherwise `Blob`, empty gives `null`). Flow: `parser` then client `processor` then request `processor`.",
          "`fallback(error)` supplies the result on HTTP, network, timeout and parsing errors, but not on aborts or ignored requests.",
          "`concurrency` when the same request is pending: `share` (default for GET/HEAD) reuses it, `parallel` (default for other methods) sends another, `latest` aborts the old one, `ignore` rejects the new one.",
          "`key` names a request for `abort(key)`; `parallel` requests are not tracked. A `FormData` or `Blob` body needs an explicit `key`.",
          "`cacheRequest: true` caches the *final result* after processors, not the `Response`. Give a different parser or processor its own `cacheKey`; non-GET requests require one.",
          "`cacheTTL` is in milliseconds (no expiry without it). A string passed to `clearCache` or `abort` must equal the whole key; use a RegExp for partial matches.",
          "Errors: non-2xx rejects with `HttpError`, timeouts with `TimeoutError`, `concurrency: ignore` with `IgnoredError`. Each client has its own cache and pending requests.",
        ],
      },
      {
        name: "HttpError",
        description:
          "Error thrown for non-2xx responses, with the response status and parsed body.",
        signature: "HttpError { status, statusText, response, data }",
        example:
          'try {\n  await get("/users/1");\n} catch (error) {\n  if (error instanceof HttpError && error.status === 404) {\n    console.log(error.data);\n  }\n}',
        options: [
          "`status` and `statusText` come from the response.",
          "`data` is the body parsed with the request parser (`undefined` when parsing fails); processors are skipped.",
          "`response` is the original unread `Response`.",
        ],
      },
    ],
  },
  {
    file: "serializers.ts",
    environment: "Universal",
    utilities: [
      {
        name: "objectToUrlString",
        description:
          "Serialize an object into a URL query string (without the leading ?).",
        signature: "objectToUrlString(params)",
        example:
          'get(`/items?${objectToUrlString({ page: 2, tag: ["js", "ts"], filter: { active: true } })}`);\n// page=2&tag=js&tag=ts&filter[active]=true',
        options: [
          "Arrays of primitives repeat the key: `tag=js&tag=ts`.",
          "Nested objects use brackets: `filter[active]=true`.",
          "`Date` becomes an ISO string, `null` gives an empty value (`key=`), `undefined` is skipped.",
          "Add the result after `?` yourself; there is no `params` option in the client.",
        ],
      },
      {
        name: "objectToDataForm",
        description: "Convert a data object to FormData.",
        signature: "objectToDataForm(body)",
        example:
          'post("/upload", { body: objectToDataForm({ title: "Report", attachment: file }) });',
        options: [
          "Use it as the request `body` for uploads.",
          "Arrays repeat the field for every item.",
          "`File` and `Blob` are kept as they are, `Date` becomes an ISO string.",
          "Nested objects become JSON strings.",
        ],
      },
    ],
  },
  {
    file: "strings.ts",
    environment: "Universal",
    utilities: [
      {
        name: "splitAtIndex",
        description: "Split a string into two parts.",
        signature: "splitAtIndex(str, index)",
        example: 'splitAtIndex("Hello world", 5); // ["Hello", " world"]',
        options: [
          "`index` is zero-based and is the first character of the second part.",
          "Returns `[head, tail]`.",
        ],
        description: "Insert text at a string position.",
        signature: "insertStringAtIndex(baseStr, insertStr, position)",
        example: 'insertStringAtIndex("Hello world", " beautiful", 5);',
        options: [
          "`position` is zero-based; `insertStr` is placed before the character at that position.",
          "Returns a new string.",
        ],
      },
    ],
  },
  {
    file: "transform.ts",
    environment: "Universal",
    utilities: [
      {
        name: "transformObject",
        description: "Recursively transform plain object and array values.",
        signature: "transformObject(input, transformer)",
        example:
          'transformObject({ user: { name: "Ada" } }, (key, value) =>\n  key === "name" ? String(value).toUpperCase() : undefined\n);',
        options: [
          "Returns a deep copy of plain objects and arrays; dates, collections and class instances are kept as they are.",
          "`transformer(key, value)` is called for every value, children first, including objects and arrays; `key` is `null` for the root and array items.",
          "Return a new value to replace it, or `undefined` to keep it (`null` also keeps a primitive).",
          "Properties whose value is `undefined` are left out. Circular references are supported.",
        ],
      },
    ],
  },
];
