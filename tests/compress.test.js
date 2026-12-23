import "../dist/utility-belt.umd.js";

describe("Compress JSON helpers tests", () => {
  const { compressJson, decompressJson } = window.UtilityBelt;

  it("Should compress and decompress a JSON object", async () => {
    const user = {
      name: "John Doe",
      age: 30,
      city: "New York",
    };

    const compressed = await compressJson(user);
    const decompressed = await decompressJson(compressed);

    expect(compressed).to.be.a("string");
    expect(decompressed).to.be.an("object");
    expect(decompressed).to.eql(user);
  });

  it("Should handle data larger than the call stack allows to spread", async () => {
    // Random data, so it stays large after compression.
    const bytes = new Uint8Array(65536);
    const data = Array.from({ length: 5 }, () =>
      Array.from(crypto.getRandomValues(bytes)),
    );

    const decompressed = await decompressJson(await compressJson(data));

    expect(decompressed).to.eql(data);
  });
});
