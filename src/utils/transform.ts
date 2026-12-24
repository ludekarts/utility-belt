export type Transformer = (key: string | null, value: unknown) => unknown;

/**
 * Returns a transformed copy of plain objects and arrays. @transformer is called for
 * every value, children first, including the objects and arrays themselves.
 * `key` is `null` for the root and for array items.
 * Return `undefined` to keep the value (for primitives `null` also keeps it).
 * Object properties with `undefined` values are left out of the result.
 * Dates, collections, and class instances are treated as leaf values and are not cloned.
 *
 * @example
 *
 * const source = { user: { name: " John ", tags: [" a "] }, age: 2 };
 *
 * transformObject(source, (key, value) =>
 *   typeof value === "string" ? value.trim() : undefined,
 * ); // { user: { name: "John", tags: ["a"] }, age: 2 }
 */
export function transformObject<T>(input: T, transformer: Transformer): T {
  return traverseUnique(input, transformer, new WeakSet()) as T;
}

function traverseUnique(
  input: unknown,
  transformer: Transformer,
  visited: WeakSet<object>,
  key: string | null = null,
): unknown {
  if (typeof input !== "object" || input === null) {
    return transformer(key, input) ?? input;
  }

  if (visited.has(input)) {
    return input;
  }

  visited.add(input);

  let result: Record<string, unknown> | unknown[];
  if (Array.isArray(input)) {
    result = input.map((item) =>
      traverseUnique(item, transformer, visited, null),
    );
  } else if (isPlainObject(input)) {
    result = {};
    for (const k in input) {
      if (Object.hasOwn(input, k)) {
        const transformed = traverseUnique(input[k], transformer, visited, k);
        if (transformed !== undefined) {
          result[k] = transformed;
        }
      }
    }
  } else {
    return transformer(key, input) ?? input;
  }

  visited.delete(input);

  const final = transformer(key, result);
  return final === undefined ? result : final;
}

function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
