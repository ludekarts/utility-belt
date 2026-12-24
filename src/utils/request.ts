/**
 * Lightweight `fetch` wrapper with response parsing, caching, aborting and request concurrency control.
 * Requires `fetch` and `AbortController` support. Every failure is a rejected promise.
 *
 * @example
 *
 * import { createClient, objectToUrlString, objectToDataForm, HttpError } from "@ludekarts/utility-belt";
 *
 * // 📝 Create a client: list HTTP methods to create shorthands for, then (optionally) the config.
 *
 * const { get, post, request, abort, clearCache } = createClient("get", "post", {
 *   baseURL: "https://api.example.com",
 *   headers: { Authorization: `Bearer ${token}` },
 *   timeout: 10000,
 * });
 *
 * // Only `request`, `abort` and `clearCache` are available when no methods are listed:
 * const { request } = createClient();
 * request("DELETE", "https://api.example.com/items/1");
 *
 * // 📝 GET / POST with JSON body (sets the JSON Content-Type):
 *
 * const users = await get<User[]>("/users");
 * await post("/users", { json: { name: "John" } });
 *
 * // 📝 Query string and FormData are built with helpers:
 *
 * get(`/users?${objectToUrlString({ page: 2, tags: ["a", "b"] })}`);
 * post("/upload", { body: objectToDataForm({ title: "Report", file }) });
 *
 * // 📝 Headers: `null` / `undefined` removes a header, a function replaces all inherited headers.
 *
 * get("/users", { headers: { Authorization: null } });
 * get("/users", { headers: (inherited) => ({ "X-Token": inherited.get("authorization") }) });
 *
 * // 📝 Response parsing: `parser` reads the Response, `processor` transforms the parsed data.
 * // A client-level processor runs first, then the request-level one.
 *
 * const names = await get("/users", {
 *   parser: (response) => response.json() as Promise<User[]>,
 *   processor: (users) => users.map((user) => user.name),
 * });
 *
 * // 📝 Errors: non-2xx responses reject with HttpError (`status`, `data`, `response`),
 * // timeouts with TimeoutError, aborted requests with AbortError.
 *
 * try {
 *   await get("/users/1");
 * } catch (error) {
 *   if (error instanceof HttpError && error.status === 404) { ... }
 * }
 *
 * // `fallback` handles any failure except aborting (HTTP, network, timeout, parsing).
 * const list = await get("/users", { fallback: () => [] });
 *
 * // 📝 Caching (GET by default, other methods need `cacheKey`):
 * // The cache stores the final result (after `parser` and both processors), not the Response.
 * // A cache hit runs no fetch, parser or processor. Errors and `fallback` results are not cached.
 *
 * get("/users", { cacheRequest: true, cacheTTL: 60000 });
 * post("/search", { json: query, cacheRequest: true, cacheKey: "search" });
 * clearCache(); // all
 * clearCache("search"); // by exact key
 * clearCache(/\/users/); // by pattern - default keys look like "GET:https://api.example.com/users"
 *
 * // 📝 Concurrency - what happens when the same request (same `key`) is already pending:
 * //  - "share"    (default for GET / HEAD) callers share one network request,
 * //  - "parallel" (default for other methods) every call is a separate request,
 * //  - "latest"   the pending request is aborted and replaced by the new one,
 * //  - "ignore"   the new call is rejected with IgnoredError.
 *
 * // Search box: only the last request counts.
 * get(`/search?q=${q}`, { key: "search", concurrency: "latest" });
 *
 * // Double click protection:
 * post("/orders", { json: order, concurrency: "ignore" });
 *
 * // 📝 Aborting (by key or pattern), own signal and timeout:
 *
 * abort("search");
 * abort(/\/users/);
 * get("/users", { signal: controller.signal, timeout: 5000 });
 *
 * // Notes:
 * //  - The default request key is built from the method, URL (with query), body and Authorization header:
 * //    "GET:<absolute url>", followed by " body=..." and " auth=..." when present.
 * //    `abort` and `clearCache` match a string against the whole key, so use a RegExp or your own key.
 * //    Body other than string / URLSearchParams (e.g. FormData) requires an explicit `key` / `cacheKey`.
 * //  - Parser and processor are NOT part of the key. Shared and cached requests reuse the result of the first call,
 * //    so give requests with different parsers / processors different keys.
 * //  - Cached values are shared references, they are not cloned - watch for unintended mutations.
 * //  - Aborted and "ignore" requests do not trigger `fallback`.
 * //  - The default key is safe and enough in most cases. Provide your own `key` / `cacheKey` when you need one entry
 * //    for different URLs, different parsers / processors, a FormData body or a big body (the default key holds
 * //    the whole body string in memory). A custom `cacheKey` disables the automatic Authorization separation,
 * //    so include a user identifier in it (e.g. `profile:${userId}`) when the app serves more than one user.
 * //
 */

type MaybePromise<T> = T | Promise<T>;

// ---- Types ----------------

export type ResponseParser<T = unknown> = (
  response: Response,
) => MaybePromise<T>;

export type ResponseProcessor<TInput = unknown, TOutput = TInput> = (
  data: TInput,
) => MaybePromise<TOutput>;

export type ResponseFallback<T = unknown> = (error: unknown) => MaybePromise<T>;

export type HttpMethod =
  | "GET"
  | "HEAD"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "OPTIONS"
  | (string & {});

// Headers with `null` / `undefined` values removes given header.
export type HeadersSource =
  | HeadersInit
  | Record<string, string | null | undefined>;

// A function receives a copy of the headers collected so far and returns the final headers.
export type HeadersOption =
  | HeadersSource
  | ((previous: Headers) => HeadersSource);

/**
 * What happens when a request with the same key is already pending:
 * - `share`    – callers share a single network request (default for GET / HEAD),
 * - `parallel` – every call is an independent request, not tracked by key (default for other methods),
 * - `latest`   – the pending request is aborted and replaced by the new one,
 * - `ignore`   – the new call is rejected with `IgnoredError`.
 */
export type Concurrency = "share" | "parallel" | "latest" | "ignore";

type FetchInit = Omit<RequestInit, "method" | "headers">;

type RequestOptionsBase = FetchInit & {
  headers?: HeadersOption;
  // Serialized with JSON.stringify and sent with the JSON content type (unless already set).
  json?: unknown;
  // Request key used by `concurrency` and `abort`. Default: method, URL, body and Authorization header.
  key?: string;
  concurrency?: Concurrency;
  // Timeout in ms (0 or `undefined` - no timeout). Overrides the client timeout.
  timeout?: number;
  // Cache the processed response. Only GET is cached by default, other methods require `cacheKey`.
  cacheRequest?: boolean;
  // Cache entry lifetime in ms. Default: until cleared or evicted.
  cacheTTL?: number;
  // Default: method, URL, body and Authorization header (parser and processor are NOT part of it).
  cacheKey?: string;
};

export type PlainRequestOptions<T = unknown> = RequestOptionsBase & {
  parser?: ResponseParser<T>;
  processor?: undefined;
  fallback?: ResponseFallback<T>;
};

export type ProcessedRequestOptions<TParsed, TResult> = RequestOptionsBase & {
  parser?: ResponseParser<TParsed>;
  processor: ResponseProcessor<TParsed, TResult>;
  fallback?: ResponseFallback<TResult>;
};

export type ClientConfig<TGlobal = unknown> = Omit<
  FetchInit,
  "body" | "signal"
> & {
  baseURL?: string;
  headers?: HeadersSource;
  timeout?: number;
  // Max number of cached responses (LRU eviction). Default: 100.
  cacheMaxSize?: number;
  parser?: ResponseParser;
  processor?: ResponseProcessor<any, TGlobal>;
};

export type Requester<TDefault = unknown> = {
  <T = TDefault>(url: string, options?: PlainRequestOptions<T>): Promise<T>;
  <TParsed = TDefault, TResult = TParsed>(
    url: string,
    options: ProcessedRequestOptions<TParsed, TResult>,
  ): Promise<Awaited<TResult>>;
};

export type Client<TMethods extends string = never, TDefault = unknown> = {
  [K in TMethods]: Requester<TDefault>;
} & {
  // Aborts pending requests by key (string - exact match, RegExp - pattern).
  abort(key: string | RegExp): void;
  // Clears cached responses by cache key (string - exact match, RegExp - pattern) or all of them.
  clearCache(key?: string | RegExp): void;
  request<T = TDefault>(
    method: HttpMethod,
    url: string,
    options?: PlainRequestOptions<T>,
  ): Promise<T>;
  request<TParsed = TDefault, TResult = TParsed>(
    method: HttpMethod,
    url: string,
    options: ProcessedRequestOptions<TParsed, TResult>,
  ): Promise<Awaited<TResult>>;
};

// ---- Errors ----------------

/**
 * Thrown for every response with a non-2xx status.
 * `data` holds the body parsed with the request parser (`undefined` when parsing fails).
 * `response` is the original, still unread response.
 */
export class HttpError<TData = unknown> extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly response: Response;
  readonly data: TData | undefined;

  constructor(response: Response, data?: TData) {
    super(
      `HttpError: ${response.status}${
        response.statusText ? ` ${response.statusText}` : ""
      }`,
    );
    this.name = "HttpError";
    this.status = response.status;
    this.statusText = response.statusText;
    this.response = response;
    this.data = data;
  }
}

/** Rejection reason of a request that exceeded its `timeout`. */
export class TimeoutError extends Error {
  constructor(message = "TimeoutError: Request timed out") {
    super(message);
    this.name = "TimeoutError";
  }
}

/** Rejection reason of a `concurrency: "ignore"` call made while the same request is pending. */
export class IgnoredError extends Error {
  constructor(
    message = "IgnoredError: Request ignored because the same request is pending",
  ) {
    super(message);
    this.name = "IgnoredError";
  }
}

// ---- Client ----------------

/**
 * Core HTTP client factory.
 * Arguments: optional list of HTTP methods to create shorthands for, then optional config.
 * Pipeline: fetch → parser → client processor → request processor.
 * With `cacheRequest` the result of the whole pipeline is cached, not the Response.
 * `fallback` handles any failure except aborting.
 *
 * @example
 * const { get, post, request } = createClient("get", "post", { baseURL: "https://api.example.com" });
 * const { request } = createClient(); // minimal API
 */
export function createClient<const TMethods extends string[]>(
  ...args: [
    ...methods: TMethods,
    config: ClientConfig<unknown> & { processor?: undefined },
  ]
): Client<TMethods[number], unknown>;

export function createClient<const TMethods extends string[], TGlobal>(
  ...args: [
    ...methods: TMethods,
    config: ClientConfig<TGlobal> & {
      processor: ResponseProcessor<any, TGlobal>;
    },
  ]
): Client<TMethods[number], Awaited<TGlobal>>;

export function createClient<const TMethods extends string[]>(
  ...methods: TMethods
): Client<TMethods[number], unknown>;

export function createClient(...args: unknown[]) {
  const last = args[args.length - 1];
  const hasConfig = typeof last === "object" && last !== null;
  const config = (hasConfig ? last : {}) as ClientConfig<unknown>;
  const methods = (hasConfig ? args.slice(0, -1) : args) as unknown[];

  const state: ClientState = {
    pending: new Map(),
    cache: {
      entries: new Map(),
      writers: new Set(),
      maxSize: config.cacheMaxSize ?? 100,
    },
  };
  const { pending, cache } = state;

  const request = (
    method: HttpMethod,
    url: string,
    options: RequestOptionsInternal = {},
  ) => execute(state, config, method, url, options);

  const abort = (key: string | RegExp) => {
    for (const [pendingKey, entry] of Array.from(pending)) {
      if (matchesKey(key, pendingKey)) {
        abortEntry(entry);
      }
    }
  };

  const clearCache = (key?: string | RegExp) => {
    for (const cacheKey of Array.from(cache.entries.keys())) {
      if (key === undefined || matchesKey(key, cacheKey)) {
        cache.entries.delete(cacheKey);
      }
    }
    // Responses still in flight must not repopulate the cleared cache.
    for (const writer of cache.writers) {
      if (key === undefined || matchesKey(key, writer.key)) {
        writer.valid = false;
      }
    }
  };

  const client: Record<string, unknown> = { request, abort, clearCache };

  for (const method of methods) {
    const IS_INALID_METHOD =
      typeof method !== "string" ||
      !method ||
      method === "request" ||
      method === "abort" ||
      method === "clearCache";

    if (IS_INALID_METHOD) {
      throw new TypeError(
        `UtilityBeltError: Invalid method name "${String(method)}". Pass HTTP method names first and the config object last.`,
      );
    }

    client[method] = (url: string, options?: RequestOptionsInternal) =>
      request(method, url, options);
  }

  return client;
}

type RequestOptionsInternal = RequestOptionsBase & {
  parser?: ResponseParser;
  processor?: ResponseProcessor<any, unknown>;
  fallback?: ResponseFallback;
};

// ---- Pending requests ----------------

type PendingEntry = {
  controller: AbortController;
  promise: Promise<unknown>;
  // Number of callers waiting for the result.
  subscribers: number;
  settled: boolean;
  // Removes the entry from the pending map (only if the map still points to this entry).
  discard: () => void;
};

type PendingRequests = Map<string, PendingEntry>;

// ---- Cache ----------------

type CacheEntry = { value: unknown; expiresAt: number };
// Marks a request in flight that will write to the cache under `key`.
type CacheWriter = { key: string; valid: boolean };
type CacheStore = {
  // Map keeps insertion order, the first entry is the least recently used.
  entries: Map<string, CacheEntry>;
  writers: Set<CacheWriter>;
  maxSize: number;
};

type ClientState = { pending: PendingRequests; cache: CacheStore };

function readCache(cache: CacheStore, key: string): CacheEntry | undefined {
  const entry = cache.entries.get(key);
  if (!entry) {
    return undefined;
  }
  cache.entries.delete(key);
  if (entry.expiresAt <= Date.now()) {
    return undefined;
  }
  cache.entries.set(key, entry);
  return entry;
}

function writeCache(
  cache: CacheStore,
  key: string,
  value: unknown,
  ttl: number | undefined,
) {
  cache.entries.delete(key);
  cache.entries.set(key, {
    value,
    expiresAt: ttl === undefined ? Infinity : Date.now() + ttl,
  });
  while (cache.entries.size > cache.maxSize) {
    cache.entries.delete(cache.entries.keys().next().value as string);
  }
}

// Starts a network request. When `key` is given the entry is tracked until it settles.
function startEntry(
  pending: PendingRequests,
  key: string | undefined,
  timeout: number | undefined,
  run: (signal: AbortSignal) => Promise<unknown>,
): PendingEntry {
  const controller = new AbortController();
  const { signal } = controller;

  const entry: PendingEntry = {
    controller,
    subscribers: 0,
    settled: false,
    promise: undefined as unknown as Promise<unknown>,
    discard: () => {
      if (key !== undefined && pending.get(key) === entry) {
        pending.delete(key);
      }
    },
  };

  const timer =
    timeout && timeout > 0
      ? setTimeout(
          () =>
            abortEntry(
              entry,
              new TimeoutError(
                `TimeoutError: Request timed out after ${timeout}ms`,
              ),
            ),
          timeout,
        )
      : undefined;

  entry.promise = (async () => {
    try {
      return await run(signal);
    } catch (error) {
      // Normalize rejections caused by aborting, so callers always get the abort reason.
      if (signal.aborted && (error === signal.reason || isAbortError(error))) {
        throw signal.reason;
      }
      throw error;
    } finally {
      entry.settled = true;
      clearTimeout(timer);
      entry.discard();
    }
  })();

  if (key !== undefined) {
    pending.set(key, entry);
  }

  return entry;
}

function abortEntry(entry: PendingEntry, reason?: unknown) {
  entry.discard();
  if (!entry.settled) {
    entry.controller.abort(reason);
  }
}

// Subscribes a caller to the entry. Aborting the caller's signal rejects only this caller;
// the network request is aborted when the last subscriber leaves.
function join(entry: PendingEntry, signal?: AbortSignal | null) {
  return new Promise<unknown>((resolve, reject) => {
    let finished = false;

    const finish = () => {
      if (finished) {
        return false;
      }
      finished = true;
      entry.subscribers--;
      signal?.removeEventListener("abort", onAbort);
      return true;
    };

    const onAbort = () => {
      if (finish()) {
        if (entry.subscribers === 0) {
          abortEntry(entry, signal?.reason);
        }
        reject(signal?.reason);
      }
    };

    entry.subscribers++;
    signal?.addEventListener("abort", onAbort, { once: true });

    entry.promise.then(
      (value) => finish() && resolve(value),
      (error) => finish() && reject(error),
    );
  });
}

async function execute(
  { pending, cache }: ClientState,
  config: ClientConfig<unknown>,
  method: HttpMethod,
  url: string,
  options: RequestOptionsInternal,
): Promise<unknown> {
  if (typeof fetch !== "function" || typeof AbortController !== "function") {
    throw new Error(
      "UtilityBeltError: request is unavailable because fetch or AbortController is not supported in this environment.",
    );
  }

  const {
    baseURL,
    headers: clientHeaders,
    parser: clientParser,
    processor: clientProcessor,
    timeout: clientTimeout,
    cacheMaxSize: _cacheMaxSize,
    ...clientInit
  } = config;

  const {
    headers: requestHeaders,
    json,
    body,
    parser,
    processor,
    fallback,
    key,
    concurrency,
    timeout = clientTimeout,
    cacheRequest,
    cacheTTL,
    cacheKey,
    signal: callerSignal,
    ...requestInit
  } = options;

  if (json !== undefined && body !== undefined) {
    throw new TypeError(
      "UtilityBeltError: `json` and `body` cannot be used together.",
    );
  }

  if (callerSignal?.aborted) {
    throw callerSignal.reason;
  }

  const httpMethod = method.toUpperCase();
  const headers = resolveHeaders(clientHeaders, requestHeaders);
  const finalBody = json !== undefined ? JSON.stringify(json) : body;

  if (json !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  // Browser has to set the multipart boundary itself.
  if (finalBody instanceof FormData) {
    headers.delete("content-type");
  }

  const finalURL = resolveURL(url, baseURL);
  const finalParser = parser ?? clientParser ?? parseResponse;

  let finalCacheKey: string | undefined;
  if (cacheRequest) {
    if (httpMethod !== "GET" && cacheKey === undefined) {
      throw new TypeError(
        `UtilityBeltError: Provide the \`cacheKey\` option to cache ${httpMethod} requests.`,
      );
    }
    finalCacheKey =
      cacheKey ?? createRequestKey(httpMethod, finalURL, finalBody, headers);

    const cached = readCache(cache, finalCacheKey);
    if (cached) {
      return cached.value;
    }
  }

  const mode: Concurrency =
    concurrency ??
    (httpMethod === "GET" || httpMethod === "HEAD" ? "share" : "parallel");

  const run = async (signal: AbortSignal) => {
    const writer: CacheWriter | undefined =
      finalCacheKey === undefined
        ? undefined
        : { key: finalCacheKey, valid: true };

    if (writer) {
      cache.writers.add(writer);
    }

    try {
      const response = await fetch(finalURL, {
        ...clientInit,
        ...requestInit,
        method: httpMethod,
        headers,
        body: finalBody,
        signal,
      });

      if (!response.ok) {
        throw await createHttpError(response, finalParser);
      }

      let result = await finalParser(response);

      if (clientProcessor) {
        result = await clientProcessor(result);
      }

      if (processor) {
        result = await processor(result);
      }

      if (writer?.valid) {
        writeCache(cache, writer.key, result, cacheTTL);
      }

      return result;
    } finally {
      if (writer) {
        cache.writers.delete(writer);
      }
    }
  };

  // Everything up to `join` runs synchronously, so back-to-back calls see each other.
  let entry: PendingEntry;

  if (mode === "parallel") {
    entry = startEntry(pending, undefined, timeout, run);
  } else {
    const requestKey =
      key ?? createRequestKey(httpMethod, finalURL, finalBody, headers);
    const existing = pending.get(requestKey);

    if (existing && mode === "ignore") {
      throw new IgnoredError();
    }

    if (existing && mode === "latest") {
      abortEntry(existing);
    }

    entry =
      existing && mode === "share"
        ? existing
        : startEntry(pending, requestKey, timeout, run);
  }

  try {
    return await join(entry, callerSignal);
  } catch (error) {
    if (
      fallback &&
      !callerSignal?.aborted &&
      !isAbortError(error) &&
      !(error instanceof IgnoredError)
    ) {
      return fallback(error);
    }
    throw error;
  }
}

// ---- Helpers ----------------

function createRequestKey(
  method: string,
  url: string,
  body: BodyInit | null | undefined,
  headers: Headers,
) {
  let bodyKey = "";

  if (typeof body === "string") {
    bodyKey = body;
  } else if (body instanceof URLSearchParams) {
    bodyKey = body.toString();
  } else if (body !== undefined && body !== null) {
    throw new TypeError(
      "UtilityBeltError: Provide an explicit `key` (or `cacheKey`) for requests with a body that cannot be serialized (FormData, Blob, streams...).",
    );
  }

  let normalizedURL = url;
  try {
    normalizedURL = new URL(url, globalThis.location?.href).href;
  } catch {
    // Keep the URL as given (e.g. relative URL without a base).
  }

  const authorization = headers.get("authorization");

  return [
    `${method}:${normalizedURL}`,
    bodyKey && `body=${bodyKey}`,
    authorization && `auth=${authorization}`,
  ]
    .filter(Boolean)
    .join(" ");
}

// Global / sticky RegExp flags would make `test` stateful.
function matchesKey(pattern: string | RegExp, key: string) {
  if (typeof pattern === "string") {
    return pattern === key;
  }
  pattern.lastIndex = 0;
  return pattern.test(key);
}

const ABSOLUTE_URL = /^([a-z][a-z\d+.-]*:|\/\/)/i;

function resolveURL(url: string, baseURL?: string) {
  if (!baseURL || ABSOLUTE_URL.test(url)) {
    return url;
  }
  return url
    ? `${baseURL.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`
    : baseURL;
}

function resolveHeaders(
  clientHeaders?: HeadersSource,
  requestHeaders?: HeadersOption,
) {
  const headers = new Headers();

  if (clientHeaders) {
    applyHeaders(headers, clientHeaders);
  }

  if (typeof requestHeaders === "function") {
    return applyHeaders(new Headers(), requestHeaders(new Headers(headers)));
  }

  return requestHeaders ? applyHeaders(headers, requestHeaders) : headers;
}

function applyHeaders(target: Headers, source: HeadersSource) {
  const entries: Array<[string, string | null | undefined]> =
    source instanceof Headers
      ? Array.from(source.entries())
      : Array.isArray(source)
        ? (source as Array<[string, string]>)
        : Object.entries(source as Record<string, string | null | undefined>);

  for (const [name, value] of entries) {
    if (value === undefined || value === null) {
      target.delete(name);
    } else {
      target.set(name, value);
    }
  }

  return target;
}

async function createHttpError(response: Response, parser: ResponseParser) {
  let data: unknown;
  try {
    // Parse a clone, so the original response stays readable for the caller.
    data = await parser(response.clone());
  } catch {
    data = undefined;
  }
  return new HttpError(response, data);
}

function isAbortError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

// Handle common response types.
async function parseResponse(response: Response): Promise<unknown> {
  if (response.body === null || response.status === 204) {
    return null;
  }

  const contentType = (response.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  // Use .text() instead of .json() to gracefully handle empty responses e.g.: PUT, DELETE.
  if (contentType === "application/json" || contentType.endsWith("+json")) {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  if (contentType.startsWith("text/")) {
    return response.text();
  }

  if (
    contentType === "multipart/form-data" ||
    contentType === "application/x-www-form-urlencoded"
  ) {
    return response.formData();
  }

  const blob = await response.blob();
  return blob.size > 0 ? blob : null;
}
