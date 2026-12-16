import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest, clearAuthTokens, setAuthTokens } from "./apiClient";

function saveTokens(result) {
  if (result?.accessToken || result?.access) setAuthTokens(result.accessToken || result.access, result.refreshToken || result.refresh);
  return result;
}

export async function signIn(email, password) {
  if (appConfig.useSeedData) {
    if (email.trim().toLowerCase() !== "admin@supermart.com" || password !== "Admin@123") {
      throw new Error("Those demo credentials don't match. Check the demo login shown below.");
    }
    return { user: { name: "Admin", email: "admin@supermart.com" }, demo: true };
  }

  return saveTokens(await apiRequest(apiEndpoints.auth.login, { method: "POST", body: { email, password, role: "admin" } }));
}

export async function signInWithGoogle(credential) {
  const result = await apiRequest(apiEndpoints.auth.google, { method: "POST", body: { credential } });
  return saveTokens(result);
}

export async function signInCustomer(email, password) {
  if (appConfig.useSeedData) {
    if (password.length < 8) throw new Error("Use at least 8 characters for this demo password.");
    return { user: { name: email.trim().split("@")[0], email: email.trim() }, demo: true };
  }

  const result = await apiRequest(apiEndpoints.auth.login, {
    method: "POST",
    body: { email: email.trim(), password, role: "customer" },
  });
  return saveTokens(result);
}

export async function registerCustomer({ name, email, password }) {
  if (appConfig.useSeedData) {
    if (password.length < 8) throw new Error("Use at least 8 characters for this demo password.");
    return { user: { name: name.trim(), email: email.trim() }, demo: true };
  }

  const result = await apiRequest(apiEndpoints.auth.register, {
    method: "POST",
    body: { name: name.trim(), email: email.trim(), password, role: "customer" },
  });
  return saveTokens(result);
}

export async function requestCustomerPasswordReset(email) {
  if (appConfig.useSeedData) throw new Error("Demo shopper profiles do not have saved passwords to reset.");
  const result = await apiRequest(apiEndpoints.auth.resetPassword, { method: "POST", body: { email, role: "customer" } });
  return result?.message || "If that account exists, password reset instructions have been sent.";
}

export async function getCurrentUser() {
  if (appConfig.useSeedData) return null;
  return apiRequest(apiEndpoints.auth.profile);
}

export async function signOut() {
  const refreshToken = sessionStorage.getItem("supermart.refreshToken.v1");
  try {
    if (refreshToken) await apiRequest(apiEndpoints.auth.logout, { method: "POST", body: { refresh: refreshToken } });
  } finally {
    clearAuthTokens();
  }
}
