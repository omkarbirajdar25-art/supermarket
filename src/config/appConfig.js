export const appConfig = Object.freeze({
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api").replace(/\/$/, ""),
  useSeedData: import.meta.env.VITE_ENABLE_SEED_DATA === "true",
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 10000,
});
