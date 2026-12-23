import dts from "vite-plugin-dts";
import { resolve } from "path";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isNodeBuild = mode === "node";

  return {
    cacheDir: ".vite-tests",
    plugins: [
      dts({
        insertTypesEntry: true,
      }),
    ],
    build: {
      emptyOutDir: !isNodeBuild,
      rollupOptions: isNodeBuild
        ? {
            external: [/^node:/],
          }
        : undefined,
      lib: {
        name: "UtilityBelt",
        formats: isNodeBuild ? ["es", "cjs"] : ["es", "cjs", "umd"],
        entry: resolve(__dirname, isNodeBuild ? "src/node.ts" : "src/index.ts"),
        fileName: (format) => {
          const name = isNodeBuild ? "node" : "utility-belt";
          // With "type": "module" Node treats every ".js" file as ESM.
          return format === "cjs" ? `${name}.cjs` : `${name}.${format}.js`;
        },
      },
    },
  };
});
