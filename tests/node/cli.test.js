import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCliParams } from "../../dist/node.es.js";

describe("CLI helpers", () => {
  it("Should parse CLI params without modifying them", () => {
    const params = ["-a", "1", "-b"];

    assert.deepEqual(parseCliParams(params, "-a", "-b", "-c"), [
      "1",
      true,
      undefined,
    ]);
    assert.deepEqual(params, ["-a", "1", "-b"]);
  });

  it("Should not take a requested flag as a value", () => {
    assert.deepEqual(parseCliParams(["-a", "-b", "2"], "-a", "-b"), [
      true,
      "2",
    ]);
  });

  it("Should throw when params are not an array", () => {
    assert.throws(() => parseCliParams("-a", "-a"), /must be an array/);
  });
});
