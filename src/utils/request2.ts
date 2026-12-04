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

type FetchInit = Omit<RequestInit, "method" | "headers">;

type RequestOptionsBase = FetchInit & {
  headers?: HeadersOption;
  json?: unknown;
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

  const request = (
    method: HttpMethod,
    url: string,
    options: RequestOptionsInternal = {},
  ) => execute(config, method, url, options);

  const client: Record<string, unknown> = { request };

  for (const method of methods) {
    if (typeof method !== "string" || !method || method === "request") {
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

async function execute(
  config: ClientConfig<unknown>,
  method: HttpMethod,
  url: string,
  options: RequestOptionsInternal,
): Promise<unknown> {
  if (typeof fetch !== "function") {
    throw new Error(
      "UtilityBeltError: request is unavailable because fetch is not supported in this environment.",
    );
  }

  const {
    baseURL,
    headers: clientHeaders,
    parser: clientParser,
    processor: clientProcessor,
    ...clientInit
  } = config;

  const {
    headers: requestHeaders,
    json,
    body,
    parser,
    processor,
    fallback,
    ...requestInit
  } = options;

  if (json !== undefined && body !== undefined) {
    throw new TypeError(
      "UtilityBeltError: `json` and `body` cannot be used together.",
    );
  }

  const headers = resolveHeaders(clientHeaders, requestHeaders);
  if (json !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const finalParser = parser ?? clientParser ?? parseResponse;

  try {
    const response = await fetch(resolveURL(url, baseURL), {
      ...clientInit,
      ...requestInit,
      method: method.toUpperCase(),
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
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
  } catch (error) {
    if (fallback && !isAbortError(error)) {
      return fallback(error);
    }
    throw error;
  }
}

// ---- Helpers ----------------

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
