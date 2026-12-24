/**
 * Helpers for building query strings and request bodies from plain objects.
 * The query string is returned without the leading `?` - add it yourself.
 *
 * @example
 *
 * const query = objectToUrlString({ a: 1, tags: ["x", "y"], filter: { active: true } });
 * // "a=1&tags=x&tags=y&filter[active]=true"
 * get(`https://api.example.com/items?${query}`);
 *
 * post("https://api.example.com/upload", {
 *   body: objectToDataForm({ name: "John", avatar: file, meta: { id: 1 } }),
 * });
 */

type Primitive = string | number | boolean | bigint;

/**
 * Converts an object to a URL query string (without the leading `?`).
 * - nested objects use brackets: `filter[active]=true`,
 * - arrays of primitives repeat the key: `tags=x&tags=y`,
 * - arrays of objects / arrays use indexes: `items[0][id]=1`,
 * - `Date` is serialized as an ISO string,
 * - `null` gives an empty value (`key=`), `undefined` values and empty arrays are skipped.
 * Keys and values are URI-encoded (brackets are kept as they are).
 * @param params The object to convert
 *
 * @example
 *
 * objectToUrlString({ page: 2, tags: ["x", "y"] }); // "page=2&tags=x&tags=y"
 */
export function objectToUrlString(params: object): string {
  if (!isPlainContainer(params) || Array.isArray(params)) {
    throw new TypeError(
      "ObjectToUrlStringError: Given value is not a plain object",
    );
  }

  const pairs: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    collectPairs(pairs, encodeURIComponent(key), value);
  }
  return pairs.join("&");
}

function collectPairs(pairs: string[], path: string, value: unknown) {
  if (value === undefined) {
    return;
  }

  if (value === null) {
    pairs.push(`${path}=`);
  } else if (value instanceof Date) {
    pairs.push(`${path}=${encodeURIComponent(value.toISOString())}`);
  } else if (isPrimitive(value)) {
    pairs.push(`${path}=${encodeURIComponent(String(value))}`);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item === undefined) {
        return;
      }
      // Arrays of primitives repeat the key, other items are indexed.
      const itemPath = isFlatValue(item) ? path : `${path}[${index}]`;
      collectPairs(pairs, itemPath, item);
    });
  } else if (isPlainContainer(value)) {
    for (const [key, nested] of Object.entries(value)) {
      collectPairs(pairs, `${path}[${encodeURIComponent(key)}]`, nested);
    }
  } else {
    throw new TypeError(
      `ObjectToUrlStringError: Encounter not allowed value at: ${decodeURIComponent(path)}`,
    );
  }
}

/**
 * Converts an object to FormData.
 * - arrays append the same field for every item,
 * - `Blob` / `File` are appended as they are, `Date` as an ISO string,
 * - nested objects are appended as JSON strings,
 * - `null` gives an empty value, `undefined` values are skipped.
 * @param body The object to convert
 *
 * @example
 *
 * const formData = objectToDataForm({ title: "Report", files: [fileA, fileB] });
 * post("/upload", { body: formData });
 */
export function objectToDataForm(body: object): FormData {
  if (!isPlainContainer(body) || Array.isArray(body)) {
    throw new TypeError(
      "ObjectToDataFormError: Given value is not a plain object",
    );
  }

  const formData = new FormData();
  for (const [name, value] of Object.entries(body)) {
    if (Array.isArray(value)) {
      value.forEach((item) => appendFormDataValue(formData, name, item));
    } else {
      appendFormDataValue(formData, name, value);
    }
  }
  return formData;
}

function appendFormDataValue(formData: FormData, name: string, value: unknown) {
  if (value === undefined) {
    return;
  }

  if (value === null) {
    formData.append(name, "");
  } else if (value instanceof Blob) {
    formData.append(name, value);
  } else if (value instanceof Date) {
    formData.append(name, value.toISOString());
  } else if (isPrimitive(value)) {
    formData.append(name, String(value));
  } else if (isPlainContainer(value) || Array.isArray(value)) {
    formData.append(name, JSON.stringify(value));
  } else {
    throw new TypeError(
      `ObjectToDataFormError: Encounter not allowed value at: ${name}`,
    );
  }
}

// ---- Verifiers ----------------

function isPrimitive(value: unknown): value is Primitive {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  );
}

// Primitives, `null` and `Date` serialize into a single `key=value` pair.
function isFlatValue(value: unknown) {
  return value === null || value instanceof Date || isPrimitive(value);
}

// Objects and arrays, excluding class instances like Date, Blob, FormData, Map etc.
function isPlainContainer(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (Array.isArray(value)) {
    return true;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
