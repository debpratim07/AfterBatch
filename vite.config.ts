import { defineConfig, loadEnv } from "vite";
import { handler, compose } from "./server/http.js";
import { local } from "./server/local.js";
export default defineConfig(({ mode }) => {
  const settings = loadEnv(mode, process.cwd(), [
    "APP_ENV",
    "DATABASE_URL",
    "IDENTITY_PROVIDER",
    "FILE_STORE",
  ]);
  for (const [k, v] of Object.entries(settings)) process.env[k] ??= v;
  const api = handler(() =>
    compose(() =>
      local(
        mode === "production"
          ? process.env.AFTERBATCH_TEST === "1"
            ? ".cache/society-qa"
            : ".cache/preview-db"
          : ".data",
      ),
    ),
  );
  return {
    // The deployment policy allows same-origin fonts only.
    build: { assetsInlineLimit: 0 },
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.data/**",
          "**/.cache/**",
          "**/.agents/**",
          "**/.codex/**",
          "**/.impeccable/**",
          "**/*.md",
          "**/server/**",
          "**/tests/**",
          "**/artwork/**",
        ],
      },
    },
    plugins: [
      {
        name: "afterbatch",
        configureServer(s) {
          s.middlewares.use("/api/transfer", api);
        },
        configurePreviewServer(s) {
          s.middlewares.use("/api/transfer", api);
        },
      },
    ],
  };
});
