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
  json?: unknown;
  // Request key used by `concurrency` and `abort`. Default: method, URL, body and Authorization header.
  key?: string;
  concurrency?: Concurrency;
  // Timeout in ms (0 or `undefined` - no timeout). Overrides the client timeout.
  timeout?: number;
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

export class TimeoutError extends Error {
  constructor(message = "TimeoutError: Request timed out") {
    super(message);
    this.name = "TimeoutError";
  }
}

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
 * Creates an isolated HTTP client. Requires `fetch` support.
 * Arguments: optional list of HTTP methods to create shorthands for, then optional config.
 * Pipeline: fetch → parser → client processor → request processor.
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

  const pending: PendingRequests = new Map();

  const request = (
    method: HttpMethod,
    url: string,
    options: RequestOptionsInternal = {},
  ) => execute(pending, config, method, url, options);

  const abort = (key: string | RegExp) => {
    for (const [pendingKey, entry] of Array.from(pending)) {
      const matches =
        typeof key === "string" ? pendingKey === key : testRegExp(key, pendingKey);
      if (matches) {
        abortEntry(entry);
      }
    }
  };

  const client: Record<string, unknown> = { request, abort };

  for (const method of methods) {
    if (
      typeof method !== "string" ||
      !method ||
      method === "request" ||
      method === "abort"
    ) {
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
  pending: PendingRequests,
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
  if (json !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const finalURL = resolveURL(url, baseURL);
  const finalBody = json !== undefined ? JSON.stringify(json) : body;
  const finalParser = parser ?? clientParser ?? parseResponse;

  const mode: Concurrency =
    concurrency ??
    (httpMethod === "GET" || httpMethod === "HEAD" ? "share" : "parallel");

  const run = async (signal: AbortSignal) => {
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

    return result;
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
      "UtilityBeltError: Provide the `key` option for requests with a body that cannot be serialized (FormData, Blob, streams...).",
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
function testRegExp(pattern: RegExp, value: string) {
  pattern.lastIndex = 0;
  return pattern.test(value);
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
