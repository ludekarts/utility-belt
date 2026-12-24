/**
 * Compress a JSON value into a Base64 (gzip) string.
 * Requires `Blob`, `CompressionStream`, `Response`, and `btoa` support.
 *
 * @example
 *
 * const packed = await compressJson({ items: [1, 2, 3] });
 * const data = await decompressJson(packed); // { items: [1, 2, 3] }
 */
export async function compressJson(json: any) {
  requireCapabilities(["Blob", "CompressionStream", "Response", "btoa"]);

  const stream = new Blob([JSON.stringify(json)], {
    type: "application/json",
  }).stream();
  const compressedStream = stream.pipeThrough(new CompressionStream("gzip"));
  const response = await new Response(compressedStream);
  const blob = await response.blob();
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binaryString = "";
  // Passing all bytes at once overflows the call stack for large data.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binaryString += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return globalThis.btoa(binaryString);
}

/**
 * Decompress a string created by `compressJson`.
 * Requires `Blob`, `DecompressionStream`, `Response`, and `atob` support.
 *
 * @example
 *
 * const data = await decompressJson(packed);
 */
export async function decompressJson(compressedJson: string) {
  requireCapabilities(["Blob", "DecompressionStream", "Response", "atob"]);

  const binaryString = globalThis.atob(compressedJson);
  const length = binaryString.length;
  const bytes = new Uint8Array(new ArrayBuffer(length));
  for (let i = 0; i < length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const stream = new Blob([bytes], { type: "text/plain" }).stream();
  const decompressedStream = await stream.pipeThrough(
    new DecompressionStream("gzip"),
  );
  const response = new Response(decompressedStream);
  const blob = await response.blob();
  return JSON.parse(await blob.text());
}

function requireCapabilities(capabilities: string[]) {
  const missing = capabilities.filter(
    (capability) =>
      typeof (globalThis as Record<string, unknown>)[capability] !== "function",
  );

  if (missing.length > 0) {
    throw new Error(
      `UtilityBeltError: Compression is unavailable because ${missing.join(
        ", ",
      )} is not supported in this environment.`,
    );
  }
}
