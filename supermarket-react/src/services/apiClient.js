import { appConfig } from "../config/appConfig";

let accessToken = null;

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

export async function apiRequest(path, { method = "GET", body, headers = {}, signal } = {}) {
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
    const response = await fetch(endpoint, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });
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
