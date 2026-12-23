import { defineConfig } from "vite";
export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/christmas-26/" : "/",
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "three", test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
}));
