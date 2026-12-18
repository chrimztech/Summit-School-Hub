import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },

  nitro: {
    preset: "node-server",
    externals: {
      inline: ["@vercel/nft"],
    },
  },

  vite: {
    server: {
      proxy: {
        "/api": {
          // Summit's backend defaults to 8091 so it never collides with the Bright Minds
          // backend on 8081 (both projects used to default to 8081, and the UI silently talked
          // to the wrong server). Override with API_PROXY_TARGET if needed.
          target: process.env.API_PROXY_TARGET ?? "http://localhost:8091",
          changeOrigin: true,
        },
      },
    },
  },
});