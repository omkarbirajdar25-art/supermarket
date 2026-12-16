const configuredApiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
const apiRoot = configuredApiUrl.replace(/\/$/, "").replace(/\/api$/i, "");

export const appConfig = Object.freeze({
  apiBaseUrl: apiRoot,
  useSeedData: import.meta.env.VITE_ENABLE_SEED_DATA === "true",
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 10000,
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
});
