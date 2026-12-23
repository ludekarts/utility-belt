---
name: utility-belt
description: How to use the @ludekarts/utility-belt JavaScript library (fetch client with caching and concurrency control, DOM, forms, arrays, strings, query params, debounce/throttle, keyboard shortcuts, PubSub, JSON compression, Node file helpers). Use when writing or changing code that imports this package, or when a project that depends on it needs one of these helpers.
---

# Utility Belt

## Imports

```ts
import { createClient, debounce } from "@ludekarts/utility-belt"; // browser utilities
import { readJson, crawler, message } from "@ludekarts/utility-belt/node"; // Node only
```

- Use named imports. There is no default export.
- `readFile`, `saveFile`, `readJson`, `saveJson`, `crawler` and `message` exist only in `/node`.
- DOM, form and clipboard helpers need a browser `document`.

## How to work with this library

1. Before writing a helper, look for it in the index below.
2. For exact signatures and examples, read `node_modules/@ludekarts/utility-belt/dist/utils/<module>.d.ts`.
3. Check [Gotchas](#gotchas). Where a JSDoc example disagrees with this file, follow this file.

## API index

| Module | Exports |
| --- | --- |
| `request` | `createClient`, `HttpError`, `TimeoutError`, `IgnoredError` |
| `serializers` | `objectToUrlString`, `objectToDataForm` |
| `query` | `getQueryParams`, `updateQueryParams`, `parseCliParams` |
| `delay` | `debounce`, `throttle`, `triggerIfRapid`, `wait` |
| `dom` | `fragment`, `getNodesPath`, `attachStyle`, `includeScriptTag`, `importHtml`, `copyAttrs`, `moveNodes`, `createEventHandler` |
| `actions` | `catchAction` |
| `keyboard` | `keyboard`, `parseConfig` |
| `forms` | `getFormFields`, `updateForm` |
| `arrays` | `arrayToObject`, `chunkArray`, `compareArrays`, `getRandomSubarray`, `reduce`, `loop`, `shuffleArray`, `removeByIndex`, `removeByInstance`, `replaceOnIndex`, `swapOrder`, `swapItems`, `insertAtIndex`, `zipArray`, `uniqueArray`, `sortOutArray`, `splitArrayAt` |
| `strings` | `splitAtIndex`, `insertStringAtIndex` |
| `general` | `hyphenate`, `isObject`, `isPromise`, `inPolygon`, `plPlurals`, `getRandomNumber`, `uid` |
| `transform` | `transformObject` |
| `pubsub` | `PubSub` |
| `compress` | `compressJson`, `decompressJson` |
| `clipboard` | `copyToClipboard` |
| `files` (`/node`) | `readFile`, `saveFile`, `readJson`, `saveJson` |
| `crawler` (`/node`) | `crawler` |
| `messages` (`/node`) | `message` |

## HTTP requests

```ts
import { createClient, objectToUrlString, HttpError } from "@ludekarts/utility-belt";

// HTTP method names first, config object last (both optional).
const api = createClient("get", "post", "delete", {
  baseURL: "https://api.example.com",
  headers: { Authorization: `Bearer ${token}` },
  timeout: 10000,
});

const users = await api.get<User[]>(`/users?${objectToUrlString({ page: 2 })}`);
await api.post("/users", { json: { name: "John" } });
await api.delete("/users/1");
await api.request("PATCH", "/users/1", { json: { name: "Jane" } });

try {
  await api.get("/users/1");
} catch (error) {
  if (error instanceof HttpError && error.status === 404) {
    // error.data holds the parsed response body.
  }
}
```

- Use it instead of hand-written `fetch` wrappers. The response is parsed by `Content-Type`; empty responses give `null`.
- Request options are `fetch` options plus `json`, `parser`, `processor`, `fallback`, `key`, `concurrency`, `timeout`, `cacheRequest`, `cacheTTL` and `cacheKey`.
- There is no `params` option. Build the query string with `objectToUrlString` (no leading `?`).
- Pass either `json` or `body`, not both. For uploads use `body: objectToDataForm(data)`.
- Method names become the HTTP method: write `"delete"`, not `"del"`.
- `concurrency`: `"share"` (default for GET/HEAD), `"parallel"` (default for other methods), `"latest"` (search boxes), `"ignore"` (double-submit protection, rejects with `IgnoredError`).
- `abort(key)` only reaches tracked requests. `"parallel"` requests are not tracked; use a `signal` or another concurrency mode.
- A FormData or Blob body needs an explicit `key` unless the request is `"parallel"`. Caching it needs a `cacheKey`.
- Caching a non-GET request requires `cacheKey`. A custom `cacheKey` is not separated by user, so include the user id in it.
- Shared and cached requests return the first caller's parsed result. Give requests with different parsers or processors different keys.
- `fallback(error)` handles HTTP, network, timeout and parsing failures, but not aborts or ignored requests.

## Other common patterns

```ts
// Forms
const data = getFormFields(form, { onlySelectedCheckboxes: true });
updateForm(form, { name: "Rex", agree: { checked: true } });

// Delegated clicks: <button data-utb-action="save">
menu.onclick = catchAction()
  .addAction("save", ({ dataset }) => save(dataset))
  .done(() => {});

// Keyboard shortcuts
input.onkeydown = keyboard()
  .key("Ctrl+Z", undo, true) // third argument: preventDefault
  .done(() => {});

// PubSub: on([namespace], event, callback), emit([namespace], event, payload)
const bus = PubSub();
bus.on("users", "created", (user, eventName) => {});
bus.emit("users", "created", user);

// Query params: the URL is the LAST argument of getQueryParams.
const [id, tags] = getQueryParams("id", "tag[]", url);
const next = updateQueryParams(url, { page: "2", tag: ["a", "b"], old: undefined });

// Node
const config = readJson("./config.json");
saveJson("./out/report.json", config, { prettyprint: true });
const { results } = crawler("./src", (fullPath, entry) =>
  entry.isDirectory() && entry.name === "node_modules" ? false : fullPath,
);
```

## Gotchas

Errors: synchronous helpers throw, promise-based helpers reject.

### Forms

- `getFormFields` returns the values of **unchecked** checkboxes too. Use `onlySelectedCheckboxes` for the selected ones only.
- A field with one value is a string, with several an array. Fields with nothing to report are missing. Named buttons are included.
- `updateForm` does **not** work for radio groups or several checkboxes sharing a name: it overwrites every input's `value`. Set `input.checked` yourself.
- To tick a single checkbox pass `{ checked: true }`, not `true`.

### DOM and events

- `getNodesPath(selector)` returns a function: `getNodesPath(".root")(node)`. The result excludes the `.root` element.
- `moveNodes(source, target, "--after")` reverses the order of the moved nodes. The TypeScript type accepts one flag only.
- `catchAction` matches only `event.target` itself. Give children of an action element `pointer-events: none`.
- `keyboard` uses `event.code`. In string notation letters are converted (`"Z"` to `KeyZ`), digits must be written `"Digit1"`, and object notation always needs the full code (`{ key: "KeyZ", ctrl: true }`).
- `fragment`, `importHtml` and `includeScriptTag` must only receive trusted markup and URLs.

### Data

- `hyphenate` ignores the `connector` argument and always uses `-`. Repeated spaces can leave `--` behind.
- `getQueryParams` returns `[]` when the URL has no `?` (even for `name[]`), and a `#fragment` stays in the last value. Strip it first.
- `parseCliParams` mutates the array you pass. Pass a copy such as `process.argv.slice(2)`.
- `isPromise` needs both `then` and `catch`. `isObject` is also true for `Date`, `Map` and class instances.
- `zipArray` returns pairs: `[[a1, b1], [a2, b2]]`.
- `plPlurals` picks the wrong form for 112-114, 212-214 and so on.
- `uid("--short")` is random and has no fixed length; use `uid()` when uniqueness matters.
- `transformObject` keeps the original value when the transformer returns `undefined`.
- `compressJson` throws `RangeError` for large data (roughly over 100 KB after compression).

### PubSub, clipboard

- Unsubscribe with `off` using the same function reference. `off` cannot remove `"*"` subscribers.
- In a custom namespace always emit a payload: `emit("ns", "event")` is read as event `"ns"` in the default namespace.
- `copyToClipboard` returns `undefined` on failure instead of throwing.

### Node

- `saveFile` trims the content. `override: false` **appends** to the file; it does not protect it. Never use it with `saveJson`.
- `crawler` results contain files only. Return `false` to skip an entry and `crawler.break` to stop.
