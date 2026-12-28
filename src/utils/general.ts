/**
 *
 * Make a slug: lower case, Polish diacritics replaced.
 * Spaces, "-" and "_" become `connector`; runs are merged and there is none at the start or end.
 * Every other non ASCII-alphanumeric character is removed.
 *
 * @example
 *
 * hyphenate("Łódź na tafli jeziora!") // => "lodz-na-tafli-jeziora"
 * hyphenate("Łódź na tafli jeziora!", "_") // => "lodz_na_tafli_jeziora"
 * hyphenate("_Foo-bar my_file_") // => "foo-bar-my-file"
 *
 */

export function hyphenate(value: string, connector: string = "-") {
  const dict: { [key: string]: string } = {
    ą: "a",
    ć: "c",
    ę: "e",
    ł: "l",
    ń: "n",
    ó: "o",
    ś: "s",
    ż: "z",
    ź: "z",
    " ": "-",
    _: "-",
  };
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, (match: string) => dict[match] || "")
    .split("-")
    .filter(Boolean)
    .join(connector);
}

/**
 *
 * Check if given value is an object: true also for `Date`, `Map` and class instances,
 * false for arrays, functions and `null`.
 *
 * @example
 *
 * isObject({}) // => true
 * isObject([]) // => false
 *
 */

export function isObject(object: any) {
  return (
    !!object &&
    typeof object !== "symbol" &&
    typeof object !== "string" &&
    typeof object !== "number" &&
    typeof object !== "boolean" &&
    typeof object !== "function" &&
    !Array.isArray(object)
  );
}

/**
 *
 * Check if given value is a promise: an object with both `then` and `catch` methods.
 *
 * @example
 *
 * isPromise(Promise.resolve()) // => true
 * isPromise({ then: () => {} }) // => false
 * isPromise({}) // => false
 *
 */
export function isPromise(value: any) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.then === "function" &&
    typeof value.catch === "function"
  );
}

/**
 *
 * Check if point [x,y] is in polygon [[x,y],...]
 *
 * @example
 *
 * inPolygon([1,1], [[0,0], [2,0], [2,2], [0,2]]) // => true
 * inPolygon([3,3], [[0,0], [2,0], [2,2], [0,2]]) // => false
 */
export function inPolygon(
  point: [number, number],
  vs: Array<[number, number]>,
) {
  let [x, y] = point;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    let xi = vs[i][0],
      yi = vs[i][1];
    let xj = vs[j][0],
      yj = vs[j][1];
    if (yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

type plPluralsSettings = {
  one?: string;
  few?: string;
  many?: string;
};

/**
 *  Allow to pick proper word case (for Polish language) based on passed numerical value.
 *
 * @example
 *
 * const getCase = plPlurals({
 *  one: "produkt",
 *  few: "produkty",
 *  many: "produktów"
 * });
 *
 * getCase(1) // => "produkt"
 * getCase(2) // => "produkty"
 * getCase(3) // => "produkty"
 * getCase(5) // => "produktów"
 *
 */
export function plPlurals(settings: plPluralsSettings = {}) {
  const manyCases = [11, 12, 13, 14];
  const moduloCases = [2, 3, 4];
  const { one = "", few = "", many = "" } = settings;
  return (value: number) => {
    const mod10 = value % 10;
    return value === 1
      ? one
      : !moduloCases.includes(mod10) || manyCases.includes(value % 100)
        ? many
        : few;
  };
}

/**
 * Get random number (int) from min-max range.
 *
 * @example
 *
 * getRandomNumber(1, 10) // => 5
 *
 */
export function getRandomNumber(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates random IDs
 * -> UUID-4 (xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx), requires `crypto.randomUUID` (secure context),
 * -> or with "--short" a random string of 8 characters (0-9, a-z). It works without `crypto`,
 *    but uniqueness is NOT guaranteed: use it for UI keys, not for persistent identifiers.
 *
 * @example
 *
 * uid() // => "f47ac10b-58cc-4372-a567-0e02b2c3d479"
 * uid("--short") // => "kq3f9a1x"
 *
 */
export function uid(config = "") {
  if (config.includes("--short")) {
    return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  }

  const randomUUID = globalThis.crypto?.randomUUID;
  if (typeof randomUUID !== "function") {
    throw new Error(
      "UtilityBeltError: uid requires crypto.randomUUID in this environment.",
    );
  }

  return randomUUID.call(globalThis.crypto);
}
