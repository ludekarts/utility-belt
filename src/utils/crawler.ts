import * as fs from "node:fs";
import * as path from "node:path";

// Unambiguous stop-signal — won't collide with a real file/directory path.
const CRAWLER_BREAK = Symbol("crawler:break");

type Processing = (fullPath: string, entry: fs.Dirent) => unknown;

interface CrawlResult {
  results: string[];
  stopped: boolean;
}

interface Crawler {
  (directory: string, processing?: Processing, verbose?: boolean): CrawlResult;
  break: typeof CRAWLER_BREAK;
}

const defaultProcessing: Processing = (fullPath) => fullPath;

/**
 * Walks a directory recursively (synchronously) and returns `{ results, stopped }`,
 * where `results` are file paths prefixed with `directory`.
 * Unreadable directories are skipped, set `verbose` to log them.
 *
 * `processing` gets the path and `fs.Dirent` of every entry:
 * - return a string to include a file (the returned string) or descend into a directory,
 * - return a non-string value to skip a file or avoid descending into a directory.
 * - return `crawler.break` to stop, `stopped` is then `true`.
 *
 * @example
 *
 * import { crawler } from "@ludekarts/utility-belt/node";
 *
 * // All files.
 * const { results } = crawler("./src");
 *
 * // Skip node_modules.
 * crawler(".", (fullPath, entry) =>
 *   entry.isDirectory() && entry.name === "node_modules" ? false : fullPath,
 * );
 *
 * // Stop on the first match.
 * const { stopped } = crawler(".", (fullPath) =>
 *   fullPath.endsWith("package.json") ? crawler.break : fullPath,
 * );
 */
export const crawler: Crawler = (
  directory,
  processing = defaultProcessing,
  verbose = false,
) => {
  if (processing && typeof processing !== "function") {
    throw new Error("Processing argument should be function");
  }

  // Exit with empty result to enable destructuring when used in recursive calls.
  if (typeof directory !== "string") return { results: [], stopped: false };

  const results: string[] = [];

  let entries;
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (err) {
    // Directory unreadable/missing/permission error — skip it (optionally notify) instead of aborting crawling.
    verbose &&
      console.error(`Error reading directory ${directory}: ${String(err)}`);
    return { results, stopped: false };
  }

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    // NOTE: "entry" is a Dirent - carries isDirectory()/isFile()/isSymbolicLink() instead of full file's metadata
    const result = processing(fullPath, entry);

    if (result === CRAWLER_BREAK) {
      return { results, stopped: true };
    }

    if (entry.isDirectory()) {
      if (typeof result !== "string") {
        continue;
      }

      const nested = crawler(result, processing, verbose);
      results.push(...nested.results);

      if (nested.stopped) {
        return { results, stopped: true };
      }
      continue;
    }

    if (typeof result === "string") {
      results.push(result);
    }
  }

  return { results, stopped: false };
};

// Expose CRAWLER_BREAK symbol.
crawler.break = CRAWLER_BREAK;
