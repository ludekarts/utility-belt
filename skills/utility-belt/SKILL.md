---
name: utility-belt
description: How to use the @ludekarts/utility-belt JavaScript library (fetch client with caching and concurrency control, DOM, forms, arrays, strings, query params, debounce/throttle, keyboard shortcuts, PubSub, JSON compression, Node file helpers). Use when writing or changing code that imports this package, or when a project that depends on it needs one of these helpers.
---

# Utility Belt

## Imports

```ts
import { createClient, debounce } from "@ludekarts/utility-belt"; // browser utilities
import { readJson, crawler, message, parseCliParams } from "@ludekarts/utility-belt/node"; // Node only
```

- Use named imports. There is no default export.
- `readFile`, `saveFile`, `readJson`, `saveJson`, `crawler`, `message` and `parseCliParams` exist only in `/node`.
- DOM, form and clipboard helpers need a browser `document`.

## How to work with this library

1. Before writing a helper, look for it in [HTTP requests](#http-requests) and [API reference](#api-reference).
2. For more details and examples read `node_modules/@ludekarts/utility-belt/dist/utils/<module>.d.ts`.

Errors: synchronous helpers throw, promise-based helpers reject.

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

- Use it instead of hand-written `fetch` wrappers. By default the response is parsed by `Content-Type`: JSON to object, `text/*` to string, form data to `FormData`, anything else to `Blob`, empty to `null`.
- Client config: `baseURL`, `headers`, `timeout`, `cacheMaxSize`, `parser`, `processor` and `fetch` options.
- Request options: `fetch` options plus `json`, `parser`, `processor`, `fallback`, `key`, `concurrency`, `timeout`, `cacheRequest`, `cacheTTL` and `cacheKey`.
- Request headers are merged with client headers. `null` removes one; a function `(inherited) => headers` replaces them all.
- There is no `params` option. Build the query string with `objectToUrlString` (no leading `?`).
- Pass either `json` or `body`, not both. For uploads use `body: objectToDataForm(data)`.
- Method names become the HTTP method: write `"delete"`, not `"del"`.
- Non-2xx rejects with `HttpError` (`status`, `data`, `response`), a timeout with `TimeoutError`, aborting with `AbortError`.
- `fallback(error)` supplies the result on HTTP, network, timeout and parsing failures, but not on aborts or ignored requests.
- `concurrency`, when the same request is pending: `"share"` (default for GET/HEAD), `"parallel"` (default for other methods), `"latest"` (abort the old one, for search boxes), `"ignore"` (reject with `IgnoredError`, for double submit).
- `abort(key)` only reaches tracked requests. `"parallel"` requests are not tracked; use a `signal` or another concurrency mode.
- A FormData or Blob body needs an explicit `key` unless the request is `"parallel"`. Caching it needs a `cacheKey`.

### Response processing and cache

`fetch` → `parser(response)` → client `processor(data)` → request `processor(data)` → result

- `parser` replaces the default parsing and receives the `Response`; a request parser replaces the client one. Processors receive the parsed data and are chained. All can be async.
- On a non-2xx status processors are skipped and `HttpError.data` is the parser output.
- `cacheRequest: true` (per request) caches **the final result of this pipeline**, not the `Response`. A cache hit runs no `fetch`, parser or processor.
- So a different parser or processor under the same key has **no effect**: give it its own `cacheKey` (or `key` for shared pending requests).
- Cached values are shared references, do not mutate them. Errors and `fallback` results are not cached, `null` is.
- The cache is in memory, per client, LRU (`cacheMaxSize`, default 100). `cacheTTL` is in ms, without it entries do not expire.
- Non-GET requests require a `cacheKey`. A custom `cacheKey` is not separated by user, so include the user id in it.
- `clearCache()` removes everything. A string passed to `clearCache` or `abort` must equal the **whole key**. The default key is `GET:https://api.example.com/users?page=2`, plus ` body=…` / ` auth=…` when present. Use a RegExp (`clearCache(/\/users/)`) or your own `cacheKey`; `clearCache("/users")` removes nothing.

```ts
const names = await api.get("/users", {
  processor: (users: User[]) => users.map((user) => user.name),
  cacheRequest: true,
  cacheKey: "user-names",
  cacheTTL: 60000,
}); // The cache holds the names, not the users.

await api.post("/users", { json: { name: "Ann" } });
api.clearCache("user-names");
```

## API reference

`→` marks the returned value. Imports come from `@ludekarts/utility-belt` unless marked `/node`.

### Query strings and request bodies

- `objectToUrlString(object)` → string without `?`. Arrays of primitives repeat the key, nested objects use `a[b]=1`, `undefined` is skipped, `null` gives `key=`.
- `objectToDataForm(object)` → `FormData`. Arrays repeat the field, nested objects become JSON strings, `File`/`Blob` are kept.
- `getQueryParams(...names, url)` → values in the order of names; **the URL is last**. `"tag"` gives the first value, `"tag[]"` all of them. A URL without `?` gives `[]`.
- `updateQueryParams(url, name, value?)` or `updateQueryParams(url, { name: value })` → new URL. Values are strings or string arrays; `undefined` removes the key.

```ts
const [id, tags] = getQueryParams("id", "tag[]", url);
const next = updateQueryParams(url, { page: "2", tag: ["a", "b"], old: undefined });
```

### Timing

- `debounce(fn, ms)` → function running `fn` once, `ms` after the last call. No cancel.
- `throttle(fn, ms)` → function running `fn` at once, then **dropping** calls for `ms` (no trailing call).
- `triggerIfRapid(fn, ms)` → function running `fn` only on a second call within `ms` (double click).
- `wait(ms)` → promise.

### Forms

- `getFormFields(formOrSelector, options?)` → `{ [name]: value }`. One value is a string, several an array, nothing to report means no key. Disabled controls are skipped, named buttons included.
  - **Only checked checkboxes and radios are included**, like in a native submit. `includeCheckboxState` lists every checkbox as `{ value, checked }`, `onlyCheckboxState` as booleans, `onlyRecentValues` keeps the last value per name.
  - A field with no value gets no key.
- `updateForm(formOrSelector, values)`: names missing from `values` are left unchanged.
  - Radios and checkboxes are **checked by value**: `{ mood: "good" }`, `{ tags: ["a", "b"] }` (`[]` clears). Their `value` is not changed.
  - `true` / `false` ticks a checkbox. `{ value: "a", checked: false }` changes one box of a group (on a single checkbox it also sets `value`).
  - To write `getFormFields` output back, read it with `includeCheckboxState: true`, otherwise unchecked boxes are missing and stay as they are.

```ts
const data = getFormFields("#form"); // Only checked checkboxes.
updateForm("#form", { name: "Rex", agree: true });
```

### DOM and events

Need a browser. Pass only trusted markup and URLs to `fragment`, `importHtml` and `includeScriptTag`.

- `fragment(html, wrapperTag?)` → the single element, a `DocumentFragment` (several elements or text outside the element), or the wrapper element.
- `createEventHandler(element, event, callback, useCapture?)` → function removing the listener.
- `getNodesPath(selector)` → **function** `(node) => [node, parent, …]`, excluding the matching ancestor. Throws when none matches.
- `moveNodes(source, target, mode?)` moves the **children** of `source`. Mode: `"--into"` (default), `"--before"`, `"--after"`, each optionally with `" --rm-source"`. Before/after need `target.parentNode`.
- `copyAttrs(from, to, excludedNames?)`.
- `attachStyle(css, name?)` → `<style>` element; the same `name` appends to it.
- `includeScriptTag(url, { isModule?, onComplete? })`: no error callback.
- `importHtml(done)` fills every `[data-import="url"]` element, emits `htmlLoaded` on each, then calls `done`.
- `catchAction()` → builder for delegated clicks on `data-utb-action` elements: `.addAction(name, cb)`, `.addDefaultAction(cb)`, `.done(afterEach?)`. Callbacks get `{ action, event, dataset }`. Only `event.target` is matched, so give child elements `pointer-events: none`.
- `keyboard(filterFn?)` → builder: `.key(combo, callback, preventDefault?)`, `.done(onEveryKey?)`. Combo: `"Ctrl+Shift+Z"` or `{ key: "Z", ctrl: true }`. Matches `event.code`: letters and digits are converted, other keys need the code name (`"Enter"`, `"Slash"`).
- `parseConfig(combo)` → the key identifier used by `keyboard`.

```ts
// <button data-utb-action="save">
menu.onclick = catchAction()
  .addAction("save", ({ dataset }) => save(dataset))
  .done();

input.onkeydown = keyboard()
  .key("Ctrl+Z", undo, true)
  .done();
```

### PubSub

`PubSub(logger?)` → bus with chainable `on`, `off`, `emit`. The optional first argument is a namespace.

- Callbacks get `(payload, eventName)`, synchronously. Event `"*"` receives all events of its namespace.
- `off` needs the same namespace, event and function reference.
- In a custom namespace always emit a payload: `emit("ns", "event")` means event `"ns"` in the default namespace.

```ts
const bus = PubSub();
bus.on("users", "created", (user, eventName) => {});
bus.emit("users", "created", user);
```

### Arrays

Inputs are not modified; results are new arrays unless noted.

- `chunkArray(array, size)` → arrays of `size`; throws unless it is a positive integer.
- `splitArrayAt(array, index)` → `[head, tail]`.
- `sortOutArray(array, predicate)` → `[matching, rest]`.
- `uniqueArray(...arrays)` → merged, without duplicates.
- `compareArrays(before, after)` → `{ added, removed }` (by reference).
- `zipArray(a, b)` → array of `[a, b]` pairs, as long as the shorter array (`.flat()` interleaves).
- `arrayToObject(array, key)` → `{ [item[key]]: item }`.
- `insertAtIndex(array, index, item)`, `replaceOnIndex(array, index, item)`, `removeByIndex(array, index)`.
- `removeByInstance(array, item)` → without the first occurrence (the same array when not found).
- `swapItems(array, i, j)` exchanges two items; `swapOrder(array, from, to)` moves one item and shifts the others.
- `shuffleArray(array)`, `getRandomSubarray(array, size)` (throws unless `size` is from 0 to the length).
- `reduce(array, (acc, item, index, isLast) => acc, initial)`, `loop(array, (item, index, array) => {})`.

### Strings, values, numbers

- `splitAtIndex(str, index)` → `[head, tail]`. `insertStringAtIndex(str, insert, index)` → string.
- `hyphenate(text)` → slug (`"Łódź 2"` to `"lodz-2"`); second argument replaces `-`. Spaces, `-` and `_` all become the connector (merged, none at the ends). Only Polish diacritics are converted; other special characters are removed.
- `plPlurals({ one, few, many })` → `(number) => word` (Polish plural forms).
- `isObject(value)` is true also for `Date`, `Map` and class instances, false for arrays. `isPromise(value)` needs `then` and `catch`.
- `inPolygon([x, y], [[x, y], …])` → boolean.
- `getRandomNumber(min, max)` → integer, both ends included.
- `uid()` → UUID v4 (secure context). `uid("--short")` → 8 random characters, works without `crypto` but uniqueness is not guaranteed (UI keys only).
- `transformObject(input, (key, value) => newValue)` → deep copy of plain objects and arrays. Called for every value, children first, including containers; `key` is `null` for the root and array items. `undefined` keeps the value (`null` too for primitives). `undefined` properties are dropped.

### Compression and clipboard

- `compressJson(value)` → promise of a Base64 gzip string; `decompressJson(string)` → promise of the value.
- `copyToClipboard(text, rootElement?)` → returns `text`, or `undefined` when the browser refused to copy.

### Node (`/node`, synchronous)

Relative paths start at the working directory.

- `readFile(path, { encoding? })` → string. `readJson(path)` → parsed value.
- `saveFile(path, string, { override? })` creates directories and **trims** the content. `override: false` **appends**.
- `saveJson(path, value, { prettyprint? })` always overwrites; `override: false` throws.
- `crawler(dir, processing?, verbose?)` → `{ results, stopped }`, files only. `processing(fullPath, dirent)` returns a path string to include or descend, anything else to skip, `crawler.break` to stop.
- `message.info | success | warning | error(text)` colored output; `await message.input(question, default?)` → string.
- `parseCliParams(process.argv.slice(2), "-a", "-b")` → per flag: the next item (string), `true` without a value, `undefined` when missing. A flag is not taken as another flag's value.

```ts
const config = readJson("./config.json");
saveJson("./out/report.json", config, { prettyprint: true });
const { results } = crawler("./src", (fullPath, entry) =>
  entry.isDirectory() && entry.name === "node_modules" ? false : fullPath,
);
```
