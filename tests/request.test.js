import "../dist/utility-belt.umd.js";

const {
  createClient,
  HttpError,
  IgnoredError,
  TimeoutError,
  objectToDataForm,
  objectToUrlString,
} = UtilityBelt;

// Scenarios are asynchronous, but Latte runs test callbacks synchronously and does not wait
// for asynchronous modules, so the scenarios are executed here (top-level await)
// and the results are rendered at the end of this file.
const scenarios = [];
const scenario = (name, run) => scenarios.push({ name, run, error: null });

const originalFetch = window.fetch;
let fetchCalls = [];
let fetchHandler = () => reply({});

// Mocked response. Resolves after `delay` ms.
function reply(body, { status = 200, delay = 0, headers } = {}) {
  const response =
    body === null
      ? new Response(null, { status })
      : new Response(typeof body === "string" ? body : JSON.stringify(body), {
          status,
          headers: {
            "content-type":
              typeof body === "string" ? "text/plain" : "application/json",
            ...headers,
          },
        });
  return new Promise((resolve) => setTimeout(() => resolve(response), delay));
}

function mockFetch(handler) {
  fetchCalls = [];
  fetchHandler = handler;
}

window.fetch = (url, init) =>
  new Promise((resolve, reject) => {
    fetchCalls.push({ url: String(url), init });
    init.signal.addEventListener("abort", () => reject(init.signal.reason));
    Promise.resolve(fetchHandler(String(url), init)).then(resolve, reject);
  });

const settle = (promise) =>
  promise.then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const counter = () => {
  let count = 0;
  return () => reply({ n: ++count });
};

// ---- Core ----------------

scenario("parses JSON, applies baseURL and merges headers", async () => {
  mockFetch(() => reply({ a: 1 }));
  const { get } = createClient("get", {
    baseURL: "https://x.com/v1/",
    headers: { Authorization: "Bearer a", "X-Drop": "1" },
    credentials: "include",
  });

  const result = await get("/users", {
    headers: { "X-Drop": null, "X-New": "n" },
  });
  const { url, init } = fetchCalls[0];

  expect(result).to.deep.equal({ a: 1 });
  expect(url).to.equal("https://x.com/v1/users");
  expect(init.method).to.equal("GET");
  expect(init.credentials).to.equal("include");
  expect(init.headers.get("authorization")).to.equal("Bearer a");
  expect(init.headers.has("x-drop")).to.equal(false);
  expect(init.headers.get("x-new")).to.equal("n");
});

scenario("functional headers replace inherited ones", async () => {
  mockFetch(() => reply({}));
  const { get } = createClient("get", { headers: { Authorization: "A" } });

  await get("https://x.com/f", {
    headers: (previous) => ({ "X-Only": previous.get("authorization") }),
  });
  const { headers } = fetchCalls[0].init;

  expect(headers.get("x-only")).to.equal("A");
  expect(headers.has("authorization")).to.equal(false);
});

scenario("json option serializes body and sets content-type", async () => {
  mockFetch(() => reply({}));
  const { post } = createClient("post");

  await post("https://x.com/a", { json: { k: 1 } });
  const { init } = fetchCalls[0];

  expect(init.body).to.equal('{"k":1}');
  expect(init.headers.get("content-type")).to.equal("application/json");

  const both = await settle(post("https://x.com/a", { json: 1, body: "x" }));
  expect(both.error).to.be.instanceOf(TypeError);
});

scenario(
  "default parser handles +json, text, empty and 204 bodies",
  async () => {
    const { get } = createClient("get");

    mockFetch(() =>
      reply('{"type":"x"}', {
        headers: { "content-type": "application/problem+json" },
      }),
    );
    expect(await get("https://x.com/a")).to.deep.equal({ type: "x" });

    mockFetch(() => reply("hi"));
    expect(await get("https://x.com/a")).to.equal("hi");

    mockFetch(() =>
      reply("", { headers: { "content-type": "application/json" } }),
    );
    expect(await get("https://x.com/a")).to.equal(null);

    mockFetch(() => reply(null, { status: 204 }));
    expect(await get("https://x.com/a")).to.equal(null);
  },
);

scenario(
  "HttpError carries status, parsed data and unread response",
  async () => {
    mockFetch(() => reply({ message: "nope" }, { status: 404 }));
    const { get } = createClient("get");

    const { error } = await settle(get("https://x.com/a"));

    expect(error).to.be.instanceOf(HttpError);
    expect(error.status).to.equal(404);
    expect(error.data).to.deep.equal({ message: "nope" });
    expect(error.response.bodyUsed).to.equal(false);
  },
);

scenario("data is undefined when the error body cannot be parsed", async () => {
  mockFetch(() => reply({ x: 1 }, { status: 400 }));
  const { get } = createClient("get");

  const { error } = await settle(
    get("https://x.com/a", {
      parser: () => {
        throw new Error("bad");
      },
    }),
  );

  expect(error).to.be.instanceOf(HttpError);
  expect(error.data).to.equal(undefined);
});

scenario("processors run client first, then request", async () => {
  mockFetch(() => reply({ n: 2 }));
  const { get } = createClient("get", { processor: (data) => data.n + 1 });

  expect(await get("https://x.com/a")).to.equal(3);
  expect(await get("https://x.com/a", { processor: (n) => `v${n}` })).to.equal(
    "v3",
  );
});

scenario(
  "fallback handles HTTP and network errors but not aborts",
  async () => {
    const { get } = createClient("get");

    mockFetch(() => reply({}, { status: 500 }));
    expect(await get("https://x.com/a", { fallback: () => "fb" })).to.equal(
      "fb",
    );

    mockFetch(() => Promise.reject(new TypeError("network")));
    expect(
      await get("https://x.com/a", { fallback: (error) => error.message }),
    ).to.equal("network");

    const { error } = await settle(
      get("https://x.com/a", {
        signal: AbortSignal.abort(),
        fallback: () => "fb",
      }),
    );
    expect(error.name).to.equal("AbortError");
  },
);

scenario("creates only requested shorthands and validates names", async () => {
  const client = createClient("get", "post");
  expect(Object.keys(client).sort()).to.deep.equal(
    ["abort", "clearCache", "get", "post", "request"].sort(),
  );
  expect(Object.keys(createClient()).sort()).to.deep.equal(
    ["abort", "clearCache", "request"].sort(),
  );
  expect(() => createClient("get", 5, {})).to.throw(TypeError);
  expect(() => createClient("abort")).to.throw(TypeError);
});

// ---- Concurrency & aborting ----------------

scenario("share: concurrent calls use one network request", async () => {
  mockFetch(() => reply({ n: 1 }, { delay: 10 }));
  const { get } = createClient("get");

  const [a, b] = await Promise.all([
    get("https://x.com/s"),
    get("https://x.com/s"),
  ]);
  expect(fetchCalls.length).to.equal(1);
  expect(a).to.deep.equal(b);

  await get("https://x.com/s");
  expect(fetchCalls.length).to.equal(2);
});

scenario("share: aborting one caller does not affect the others", async () => {
  mockFetch(() => reply({ n: 1 }, { delay: 10 }));
  const { get } = createClient("get");
  const controller = new AbortController();

  const first = settle(get("https://x.com/s", { signal: controller.signal }));
  const second = settle(get("https://x.com/s"));
  controller.abort();

  expect((await first).error.name).to.equal("AbortError");
  expect((await second).value).to.deep.equal({ n: 1 });
  expect(fetchCalls.length).to.equal(1);
});

scenario("share: network request aborts when all callers leave", async () => {
  mockFetch(() => reply({ n: 1 }, { delay: 10 }));
  const { get } = createClient("get");
  const one = new AbortController();
  const two = new AbortController();

  const first = settle(get("https://x.com/s", { signal: one.signal }));
  const second = settle(get("https://x.com/s", { signal: two.signal }));
  one.abort();
  two.abort();

  expect((await first).error.name).to.equal("AbortError");
  expect((await second).error.name).to.equal("AbortError");
  expect((await settle(get("https://x.com/s"))).value).to.deep.equal({ n: 1 });
});

scenario("parallel is the default for non-GET methods", async () => {
  mockFetch(() => reply({}, { delay: 5 }));
  const { post } = createClient("post");

  await Promise.all([
    post("https://x.com/p", { json: 1 }),
    post("https://x.com/p", { json: 1 }),
  ]);
  expect(fetchCalls.length).to.equal(2);
});

scenario("latest aborts the previous request with the same key", async () => {
  mockFetch((url) => reply({ url }, { delay: 10 }));
  const { get } = createClient("get");

  const first = settle(
    get("https://x.com/q1", { key: "search", concurrency: "latest" }),
  );
  const second = settle(
    get("https://x.com/q2", { key: "search", concurrency: "latest" }),
  );

  expect((await first).error.name).to.equal("AbortError");
  expect((await second).value).to.deep.equal({ url: "https://x.com/q2" });
});

scenario(
  "ignore rejects repeated calls without a network request",
  async () => {
    mockFetch(() => reply({}, { delay: 10 }));
    const { post } = createClient("post");
    const options = { json: 1, concurrency: "ignore", fallback: () => "fb" };

    const first = settle(post("https://x.com/o", options));
    const second = settle(post("https://x.com/o", options));

    expect((await second).error).to.be.instanceOf(IgnoredError);
    expect((await first).value).to.deep.equal({});
    expect(fetchCalls.length).to.equal(1);
  },
);

scenario(
  "request key includes body and requires `key` for FormData",
  async () => {
    mockFetch(() => reply({}, { delay: 5 }));
    const { post } = createClient("post");

    await Promise.all([
      post("https://x.com/b", { json: 1, concurrency: "ignore" }),
      post("https://x.com/b", { json: 2, concurrency: "ignore" }),
    ]);
    expect(fetchCalls.length).to.equal(2);

    const noKey = await settle(
      post("https://x.com/f", { body: new FormData(), concurrency: "ignore" }),
    );
    expect(noKey.error).to.be.instanceOf(TypeError);

    const withKey = await settle(
      post("https://x.com/f", {
        body: new FormData(),
        concurrency: "ignore",
        key: "form",
      }),
    );
    expect(withKey.error).to.equal(undefined);
  },
);

scenario("abort(key) and abort(RegExp) reject pending requests", async () => {
  mockFetch(() => reply({}, { delay: 20 }));
  const { get, abort } = createClient("get");

  const byKey = [
    settle(get("https://x.com/a", { key: "k" })),
    settle(get("https://x.com/a", { key: "k" })),
  ];
  abort("k");
  for (const result of byKey) {
    expect((await result).error.name).to.equal("AbortError");
  }

  const byPattern = settle(get("https://x.com/users/1"));
  abort(/\/users\//g);
  expect((await byPattern).error.name).to.equal("AbortError");

  // A new call right after abort must not join the aborted request.
  const aborted = settle(get("https://x.com/imm"));
  abort(/imm/);
  const fresh = settle(get("https://x.com/imm"));
  expect((await aborted).error.name).to.equal("AbortError");
  expect((await fresh).value).to.deep.equal({});
});

scenario("pre-aborted signal does not hit the network", async () => {
  mockFetch(() => reply({}));
  const { get } = createClient("get");

  const { error } = await settle(
    get("https://x.com/a", { signal: AbortSignal.abort() }),
  );
  expect(error.name).to.equal("AbortError");
  expect(fetchCalls.length).to.equal(0);
});

scenario(
  "timeout rejects with TimeoutError (request and client level)",
  async () => {
    mockFetch(() => reply({}, { delay: 100 }));
    const { get } = createClient("get");

    expect(
      (await settle(get("https://x.com/slow", { timeout: 10 }))).error,
    ).to.be.instanceOf(TimeoutError);

    expect(
      await get("https://x.com/slow", {
        timeout: 10,
        fallback: (error) => error.name,
      }),
    ).to.equal("TimeoutError");

    const limited = createClient({ timeout: 10 });
    expect(
      (await settle(limited.request("GET", "https://x.com/slow"))).error,
    ).to.be.instanceOf(TimeoutError);

    mockFetch(() => reply({}, { delay: 5 }));
    expect(
      (await settle(get("https://x.com/fast", { timeout: 200 }))).error,
    ).to.equal(undefined);
  },
);

scenario("failed requests do not block identical ones", async () => {
  const { get } = createClient("get");

  mockFetch(() => Promise.reject(new TypeError("net")));
  expect((await settle(get("https://x.com/n"))).error.message).to.equal("net");

  mockFetch(() => reply({ ok: true }));
  expect((await settle(get("https://x.com/n"))).value).to.deep.equal({
    ok: true,
  });
});

// ---- Cache ----------------

scenario(
  "cacheRequest returns cached value without a network request",
  async () => {
    mockFetch(counter());
    const { get } = createClient("get");

    const first = await get("https://x.com/a", { cacheRequest: true });
    const second = await get("https://x.com/a", { cacheRequest: true });

    expect(second).to.equal(first);
    expect(fetchCalls.length).to.equal(1);
    expect("cacheRequest" in fetchCalls[0].init).to.equal(false);

    await get("https://x.com/a");
    expect(fetchCalls.length).to.equal(2);
  },
);

scenario("cache is separated by Authorization header", async () => {
  mockFetch(counter());
  const { get } = createClient("get");

  await get("https://x.com/a", {
    cacheRequest: true,
    headers: { Authorization: "A" },
  });
  await get("https://x.com/a", {
    cacheRequest: true,
    headers: { Authorization: "B" },
  });
  expect(fetchCalls.length).to.equal(2);
});

scenario("cacheTTL expires entries", async () => {
  mockFetch(counter());
  const { get } = createClient("get");
  const options = { cacheRequest: true, cacheTTL: 30 };

  await get("https://x.com/a", options);
  await get("https://x.com/a", options);
  expect(fetchCalls.length).to.equal(1);

  await sleep(50);
  await get("https://x.com/a", options);
  expect(fetchCalls.length).to.equal(2);
});

scenario("cacheMaxSize evicts the least recently used entry", async () => {
  mockFetch(counter());
  const { get } = createClient("get", { cacheMaxSize: 2 });
  const cached = (path) => get(`https://x.com/${path}`, { cacheRequest: true });

  await cached("1");
  await cached("2");
  await cached("1");
  await cached("3");
  expect(fetchCalls.length).to.equal(3);

  await cached("1");
  expect(fetchCalls.length).to.equal(3);
  await cached("2");
  expect(fetchCalls.length).to.equal(4);
});

scenario("non-GET requests need cacheKey to be cached", async () => {
  mockFetch(counter());
  const { post } = createClient("post");

  const rejected = await settle(
    post("https://x.com/p", { json: 1, cacheRequest: true }),
  );
  expect(rejected.error).to.be.instanceOf(TypeError);

  const options = { cacheRequest: true, cacheKey: "post-key" };
  await post("https://x.com/p", { json: 1, ...options });
  await post("https://x.com/p", { json: 2, ...options });
  expect(fetchCalls.length).to.equal(1);
});

scenario("clearCache removes entries by key, RegExp or all", async () => {
  mockFetch(counter());
  const { get, clearCache } = createClient("get");
  const cached = (path, extra) =>
    get(`https://x.com/${path}`, { cacheRequest: true, ...extra });

  await cached("a", { cacheKey: "custom" });
  clearCache("custom");
  await cached("a", { cacheKey: "custom" });
  expect(fetchCalls.length).to.equal(2);

  await cached("rx/1");
  await cached("rx/2");
  clearCache(/\/rx\//g);
  await cached("rx/1");
  await cached("rx/2");
  expect(fetchCalls.length).to.equal(6);

  clearCache();
  await cached("rx/1");
  expect(fetchCalls.length).to.equal(7);
});

scenario("clearCache invalidates responses still in flight", async () => {
  mockFetch(() => reply({}, { delay: 10 }));
  const { get, clearCache } = createClient("get");

  const pending = get("https://x.com/a", { cacheRequest: true });
  clearCache();
  await pending;
  await get("https://x.com/a", { cacheRequest: true });
  expect(fetchCalls.length).to.equal(2);

  const unrelated = get("https://x.com/b", { cacheRequest: true });
  clearCache("other");
  await unrelated;
  await get("https://x.com/b", { cacheRequest: true });
  expect(fetchCalls.length).to.equal(3);
});

scenario("errors are not cached, null results are", async () => {
  const { get } = createClient("get");

  mockFetch(() => reply({}, { status: 500 }));
  await settle(get("https://x.com/e", { cacheRequest: true }));
  mockFetch(() => reply({ ok: true }));
  expect(await get("https://x.com/e", { cacheRequest: true })).to.deep.equal({
    ok: true,
  });

  mockFetch(() => reply(null, { status: 204 }));
  await get("https://x.com/nul", { cacheRequest: true });
  await get("https://x.com/nul", { cacheRequest: true });
  expect(fetchCalls.length).to.equal(1);
});

// ---- Query & body helpers ----------------

scenario("query string is part of the request key", async () => {
  mockFetch(() => reply({}, { delay: 5 }));
  const { get } = createClient("get");
  const url = (query) => `https://x.com/a?${objectToUrlString(query)}`;

  await Promise.all([
    get(url({ p: 1 })),
    get(url({ p: 2 })),
    get(url({ p: 2 })),
  ]);
  expect(fetchCalls.length).to.equal(2);
  expect(fetchCalls[0].url).to.equal("https://x.com/a?p=1");
});

scenario("FormData body is sent without a manual content-type", async () => {
  mockFetch(() => reply({}));
  const { post } = createClient("post", {
    headers: { "Content-Type": "application/json" },
  });

  await post("https://x.com/a", { body: objectToDataForm({ a: 1 }) });

  expect(fetchCalls[0].init.body).to.be.instanceOf(FormData);
  expect(fetchCalls[0].init.body.get("a")).to.equal("1");
  expect(fetchCalls[0].init.headers.has("content-type")).to.equal(false);
});

// ---- Serializers ----------------

scenario(
  "objectToUrlString serializes primitives and keeps falsy values",
  async () => {
    expect(
      objectToUrlString({ a: 1, b: 0, c: false, d: "", e: "x y", "k y": "v" }),
    ).to.equal("a=1&b=0&c=false&d=&e=x%20y&k%20y=v");
  },
);

scenario("objectToUrlString serializes arrays and nested objects", async () => {
  expect(
    objectToUrlString({ tags: ["x", "y"], filter: { active: true, "k y": 1 } }),
  ).to.equal("tags=x&tags=y&filter[active]=true&filter[k%20y]=1");
  expect(objectToUrlString({ items: [{ id: 1 }, { id: 2 }] })).to.equal(
    "items[0][id]=1&items[1][id]=2",
  );
  expect(objectToUrlString({ items: [[1, 2], [3]] })).to.equal(
    "items[0]=1&items[0]=2&items[1]=3",
  );
});

scenario(
  "objectToUrlString handles null, undefined, empty arrays and Date",
  async () => {
    expect(objectToUrlString({ a: null, b: undefined, c: [], d: 1 })).to.equal(
      "a=&d=1",
    );
    expect(objectToUrlString({ d: new Date(0) })).to.equal(
      "d=1970-01-01T00%3A00%3A00.000Z",
    );
    expect(objectToUrlString({})).to.equal("");
  },
);

scenario("objectToUrlString rejects invalid input", async () => {
  expect(() => objectToUrlString(null)).to.throw(TypeError);
  expect(() => objectToUrlString([])).to.throw(TypeError);
  expect(() => objectToUrlString("a")).to.throw(TypeError);
  expect(() => objectToUrlString({ f: () => 1 })).to.throw(TypeError);
  expect(() => objectToUrlString({ s: Symbol("s") })).to.throw(TypeError);
  expect(() => objectToUrlString({ m: new Map() })).to.throw(TypeError);
});

scenario("objectToDataForm converts values to form fields", async () => {
  const file = new File(["x"], "f.txt");
  const form = objectToDataForm({
    name: "J",
    n: 0,
    tags: ["a", "b"],
    file,
    when: new Date(0),
    meta: { id: 1 },
    nil: null,
    skip: undefined,
  });

  expect(form.get("name")).to.equal("J");
  expect(form.get("n")).to.equal("0");
  expect(form.getAll("tags")).to.deep.equal(["a", "b"]);
  expect(form.get("file").name).to.equal("f.txt");
  expect(form.get("when")).to.equal("1970-01-01T00:00:00.000Z");
  expect(form.get("meta")).to.equal('{"id":1}');
  expect(form.get("nil")).to.equal("");
  expect(form.has("skip")).to.equal(false);
  expect(() => objectToDataForm(null)).to.throw(TypeError);
  expect(() => objectToDataForm({ f: () => 1 })).to.throw(TypeError);
});

// ---- Run ----------------

// Chai is loaded asynchronously by the test page.
while (!window.expect) {
  await sleep(10);
}

try {
  for (const item of scenarios) {
    try {
      await item.run();
    } catch (error) {
      item.error = error;
    }
  }
} finally {
  window.fetch = originalFetch;
}

// Latte does not wait for asynchronous modules, so the results are rendered here
// using the same look as Latte reports.
const header = document.createElement("h3");
header.textContent = "request client";
document.body.append(header);

scenarios.forEach(({ name, error }) => {
  const message = document.createElement("div");
  message.textContent = error
    ? `[❌] ${name};\n ${error.message}`
    : `[✅] ${name}`;
  message.style.color = error ? "#e21743" : "#639043";
  message.style.marginLeft = "1em";
  document.body.append(message);
});
