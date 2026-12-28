import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Read a text file synchronously. Relative paths are resolved from the current working directory.
 * Default encoding: "utf8".
 *
 * @example
 *
 * import { readFile } from "@ludekarts/utility-belt/node";
 * const text = readFile("./notes.txt");
 */
export function readFile(
  filePath: string,
  options: { encoding?: BufferEncoding } = {},
) {
  const { encoding = "utf8" } = options;
  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(filePath);
  return fs.readFileSync(absolutePath, { encoding });
}

/**
 * Write a string to a file synchronously, creating missing directories.
 * The content is trimmed. The file is overwritten, with `override: false` the content is APPENDED.
 *
 * @example
 *
 * saveFile("./out/log.txt", "First run");
 * saveFile("./out/log.txt", "\nNext run", { override: false }); // Appends (trimmed content!).
 */
export function saveFile(
  filePath: string,
  content: string,
  options: { override?: boolean } = {},
) {
  const { override = true } = options;

  // If the path is relative, resolve it against the current working directory
  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(filePath);
  const dir = path.dirname(absolutePath);

  if (typeof content !== "string") {
    throw new Error("Content should be a string");
  }

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(absolutePath, content.trim(), {
    flag: override ? "w" : "a",
  });
}

/**
 * Save a value as a JSON file (see `saveFile`). The file is always overwritten:
 * `override: false` throws, because appending would produce invalid JSON.
 *
 * @example
 *
 * saveJson("./out/report.json", { ok: true }, { prettyprint: true });
 */
export function saveJson(
  filePath: string,
  content: unknown,
  options: { prettyprint?: boolean } = {},
) {
  if ((options as { override?: boolean }).override === false) {
    throw new Error(
      "saveJson error: override: false is not supported, appending would produce invalid JSON",
    );
  }

  const { prettyprint = false } = options;
  saveFile(
    filePath,
    JSON.stringify(content, null, prettyprint ? 2 : undefined),
  );
}

/**
 * Read and parse a JSON file synchronously. Returns `any`, throws on a missing file or invalid JSON.
 *
 * @example
 *
 * const config = readJson("./config.json");
 */
export function readJson(
  filePath: string,
  options: { encoding?: BufferEncoding } = {},
) {
  return JSON.parse(readFile(filePath, options));
}
