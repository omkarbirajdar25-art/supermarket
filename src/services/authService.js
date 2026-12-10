import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest, setAccessToken } from "./apiClient";

export async function signIn(email, password) {
  if (appConfig.useSeedData) {
    if (email.trim().toLowerCase() !== "admin@supermart.com" || password !== "Admin@123") {
      throw new Error("Those demo credentials don't match. Check the demo login shown below.");
    }
    return { user: { name: "Admin", email: "admin@supermart.com" }, demo: true };
  }

  const result = await apiRequest(apiEndpoints.auth.login, { method: "POST", body: { email, password } });
  if (result?.accessToken) setAccessToken(result.accessToken);
  return result;
}

export function signOut() {
  setAccessToken(null);
}
