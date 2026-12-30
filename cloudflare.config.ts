import { bindings, defineConfig } from "cf/config";

// Configuración pública, sin identificadores: la cuenta de Cloudflare sale de `cf login`
// y los valores de env son secretos. Ver README.
export default defineConfig({
  worker: {
    name: "agenda-mir",
    compatibilityDate: "2026-12-01",
    entrypoint: "src/worker/index.ts",
    previewUrls: false,
    observability: {
      enabled: true,
      logs: {
        invocationLogs: false,
      },
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: [
        "/api/*",
      ],
    },
    env: {
      SUPABASE_URL: bindings.secret(),
      SUPABASE_PUBLISHABLE_KEY: bindings.secret(),
      SUPABASE_SECRET_KEY: bindings.secret(),
      LIMITE_API: bindings.rateLimit({
        namespace: "1001",
        simple: {
          limit: 120,
          period: 60,
        },
      }),
      LIMITE_ADMIN: bindings.rateLimit({
        namespace: "1002",
        simple: {
          limit: 30,
          period: 60,
        },
      }),
      ASSETS: bindings.assets(),
    },
  },
});
