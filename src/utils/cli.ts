/**
 * Parse CLI parameters.
 *
 * A flag followed by a value returns that value (always a string), a flag without one
 * returns `true` and a missing flag returns `undefined`. `params` is not modified.
 * The next item counts as a value unless it is one of the requested `flags`.
 *
 * @param params - Array of CLI parameters (typically `process.argv.slice(2)`).
 * @param flags - List of flags to parse from the CLI parameters.
 * @returns An array of values corresponding to the provided flags.
 *
 * @example
 *
 * import { parseCliParams } from "@ludekarts/utility-belt/node";
 *
 * // $ node my_script.js -a 1 -b -d
 * const [a, b, c, d] = parseCliParams(process.argv.slice(2), "-a", "-b", "-c", "-d");
 *
 * console.log(a, b, c, d); // "1" true undefined true
 *
 */

export function parseCliParams(
  params: Array<string | undefined>,
  ...flags: string[]
): Array<string | boolean | undefined> {
  if (!Array.isArray(params)) {
    throw new Error("Cannot parse params. Params must be an array");
  }
  return flags.map((flag) => {
    const index = params.indexOf(flag);
    const value = params[index + 1];
    return index < 0
      ? undefined
      : value
        ? flags.includes(value)
          ? true
          : value
        : true;
  });
}
