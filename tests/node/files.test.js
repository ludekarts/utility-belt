import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveJson } from "../../dist/node.es.js";

describe("File helpers", () => {
  it("saveJson overwrites the file and rejects override: false", () => {
    const dir = mkdtempSync(join(tmpdir(), "utb-"));
    const file = join(dir, "data.json");

    try {
      saveJson(file, { a: 1 });
      saveJson(file, { b: 2 });
      assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { b: 2 });

      assert.throws(() => saveJson(file, { c: 3 }, { override: false }), /override/);
      assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { b: 2 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
