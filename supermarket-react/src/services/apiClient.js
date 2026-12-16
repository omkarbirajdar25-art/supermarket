import { appConfig } from "../config/appConfig";

let accessToken = null;
const REFRESH_KEY = "supermart.refreshToken.v1";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "API_ERROR", endpoint = "" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.endpoint = endpoint;
  }
}

export function setAccessToken(token) {
  // Keep bearer tokens in memory. Prefer secure, httpOnly cookies for production sessions.
  accessToken = token || null;
}

export function setAuthTokens(access, refresh) {
  setAccessToken(access);
  if (refresh) sessionStorage.setItem(REFRESH_KEY, refresh);
}

export function clearAuthTokens() {
  setAccessToken(null);
  sessionStorage.removeItem(REFRESH_KEY);
}

async function refreshAccessToken() {
  const refresh = sessionStorage.getItem(REFRESH_KEY);
  if (!refresh) return false;
  try {
    const response = await fetch(`${appConfig.apiBaseUrl}/api/auth/token/refresh/`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh }),
    });
    if (!response.ok) { clearAuthTokens(); return false; }
    const data = await response.json();
    setAuthTokens(data.access, data.refresh || refresh);
    return Boolean(data.access);
  } catch {
    return false;
  }
}

export async function apiRequest(path, { method = "GET", body, headers = {}, signal, retryAuth = true } = {}) {
  const endpoint = `${appConfig.apiBaseUrl}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), appConfig.apiTimeoutMs);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener("abort", abortFromCaller, { once: true });
  const requestHeaders = new Headers(headers);
  if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  try {
    let response = await fetch(endpoint, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });
    const refreshableAuthPath = path === "/api/auth/profile/" || path === "/api/auth/me/";
    if (response.status === 401 && retryAuth && (!path.startsWith("/api/auth/") || refreshableAuthPath)) {
      if (await refreshAccessToken()) {
        if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
        response = await fetch(endpoint, { method, headers: requestHeaders, body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body), signal: controller.signal });
      }
    }
    if (response.status === 204) return null;
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : await response.text();
    if (!response.ok) {
      const message = typeof payload === "object" && (payload?.detail || payload?.message) ? payload.detail || payload.message : `Request failed (${response.status}).`;
      throw new ApiError(`${method} ${endpoint} failed (${response.status}): ${message}`, { status: response.status, code: response.status === 401 ? "UNAUTHORIZED" : "API_ERROR", endpoint });
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === "AbortError") throw new ApiError("The request timed out or was cancelled. Please try again.", { code: "TIMEOUT" });
    throw new ApiError(`Could not reach ${endpoint}. Check the API URL and that Django is running.`, { code: "NETWORK_ERROR", endpoint });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}
