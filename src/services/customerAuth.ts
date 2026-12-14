export const CUSTOMER_TOKEN_KEY = "kanchan_customer_token";
export const CUSTOMER_USER_KEY = "kanchan_customer_user";
export const GOOGLE_AUTH_TIMEOUT_MS = 15_000;

// Use environment variable if provided, fallback to standard backend port 5000
export const API_BASE_URL = (
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) ||
  "http://localhost:5000"
).replace(/\/+$/, "");

export interface SafeCustomer {
  id: string;
  fullName: string;
  email: string;
  authProvider?: "local" | "google" | "both";
  emailVerified?: boolean;
  mobileNumber?: string;
  gender?: string;
  address?: string;
  createdAt: string;
}

export interface RegisterCustomerInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword?: string;
  mobileNumber?: string;
  gender?: string;
  address?: string;
}

export interface LoginCustomerInput {
  email: string;
  password: string;
}

export interface AuthResponseData {
  token: string;
  customer: SafeCustomer;
}

export class AuthError extends Error {
  status?: number;
  code?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
  constructor(
    message: string,
    status?: number,
    meta?: {
      code?: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    }
  ) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = meta?.code;
    this.retryAfterSeconds = meta?.retryAfterSeconds;
    this.remainingAttempts = meta?.remainingAttempts;
  }
}

export interface OtpRequestMetadata {
  expiresAt: string;
  resendAvailableAt: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface RegistrationOtpResponse extends OtpRequestMetadata {
  email: string;
}

export interface VerifyRegistrationOtpInput {
  email: string;
  otp: string;
}

export interface RequestPasswordResetOtpInput {
  email: string;
}

export interface VerifyPasswordResetOtpInput {
  email: string;
  otp: string;
}

export interface VerifiedResetSession {
  resetToken: string;
  expiresAt: string;
}

export interface ResetPasswordWithOtpInput {
  email: string;
  resetToken: string;
  newPassword: string;
  confirmNewPassword: string;
}

/**
 * Retrieves the stored customer authentication token from localStorage or sessionStorage.
 */
export function getCustomerToken(): string | null {
  try {
    const raw =
      localStorage.getItem(CUSTOMER_TOKEN_KEY) ||
      sessionStorage.getItem(CUSTOMER_TOKEN_KEY);
    if (!raw || raw === "undefined" || raw === "null" || raw.trim() === "") {
      return null;
    }
    return raw.trim();
  } catch {
    return null;
  }
}

/**
 * Retrieves the cached customer profile from localStorage or sessionStorage.
 */
export function getStoredCustomer(): SafeCustomer | null {
  try {
    const raw =
      localStorage.getItem(CUSTOMER_USER_KEY) ||
      sessionStorage.getItem(CUSTOMER_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SafeCustomer;
  } catch {
    return null;
  }
}

/**
 * Stores the customer token and profile into localStorage (if rememberMe) or sessionStorage.
 */
export function setCustomerSession(
  token: string,
  customer: SafeCustomer,
  remember: boolean = true
): void {
  try {
    if (remember) {
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(customer));
      sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
      sessionStorage.removeItem(CUSTOMER_USER_KEY);
    } else {
      sessionStorage.setItem(CUSTOMER_TOKEN_KEY, token);
      sessionStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(customer));
      localStorage.removeItem(CUSTOMER_TOKEN_KEY);
      localStorage.removeItem(CUSTOMER_USER_KEY);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("kanchan:auth-change", { detail: { customer, token } })
      );
    }
  } catch (error) {
    console.error("Failed to save customer session:", error);
  }
}

/**
 * Clears the customer token and cached profile from both localStorage and sessionStorage.
 */
export function clearCustomerSession(): void {
  try {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_USER_KEY);
    sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
    sessionStorage.removeItem(CUSTOMER_USER_KEY);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("kanchan:auth-change", { detail: null })
      );
    }
  } catch (error) {
    console.error("Failed to clear customer session:", error);
  }
}

async function postAuthJson<T>(
  endpoint: string,
  payload: unknown,
  fallbackError: string
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to authentication server";
    throw new AuthError(msg, 0, { code: "NETWORK_ERROR" });
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    let errorMsg = data?.error || `${fallbackError} (HTTP ${response.status})`;
    if (typeof errorMsg === "string" && errorMsg.includes("EMAIL_ALREADY_EXISTS")) {
      errorMsg = errorMsg.replace(/^EMAIL_ALREADY_EXISTS:\s*/i, "");
    }
    const headerRetry = Number(response.headers.get("Retry-After"));
    const retryAfterSeconds =
      typeof data?.retryAfterSeconds === "number"
        ? data.retryAfterSeconds
        : Number.isFinite(headerRetry) && headerRetry > 0
        ? headerRetry
        : undefined;
    const remainingAttempts =
      typeof data?.remainingAttempts === "number"
        ? data.remainingAttempts
        : undefined;

    throw new AuthError(errorMsg, response.status, {
      code: typeof data?.code === "string" ? data.code : undefined,
      retryAfterSeconds,
      remainingAttempts,
    });
  }

  return data.data as T;
}

/**
 * Requests a 6-digit registration verification OTP (POST /api/auth/register/request-otp).
 */
export async function requestRegistrationOtpApi(
  input: RegisterCustomerInput
): Promise<RegistrationOtpResponse> {
  return postAuthJson<RegistrationOtpResponse>(
    "/api/auth/register/request-otp",
    input,
    "Failed to send registration verification code"
  );
}

/**
 * Verifies the registration Email OTP and creates the customer account (POST /api/auth/register/verify-otp).
 */
export async function verifyRegistrationOtpApi(
  input: VerifyRegistrationOtpInput
): Promise<AuthResponseData> {
  return postAuthJson<AuthResponseData>(
    "/api/auth/register/verify-otp",
    input,
    "Email verification failed"
  );
}

/**
 * Requests a 6-digit forgot-password OTP (POST /api/auth/forgot-password/request-otp).
 */
export async function requestPasswordResetOtpApi(
  input: RequestPasswordResetOtpInput
): Promise<OtpRequestMetadata> {
  return postAuthJson<OtpRequestMetadata>(
    "/api/auth/forgot-password/request-otp",
    input,
    "Failed to send password reset code"
  );
}

/**
 * Verifies the forgot-password OTP and returns a short-lived reset authorization token.
 */
export async function verifyPasswordResetOtpApi(
  input: VerifyPasswordResetOtpInput
): Promise<VerifiedResetSession> {
  return postAuthJson<VerifiedResetSession>(
    "/api/auth/forgot-password/verify-otp",
    input,
    "Failed to verify reset code"
  );
}

/**
 * Completes password reset using the verified reset authorization token.
 */
export async function resetPasswordWithOtpApi(
  input: ResetPasswordWithOtpInput
): Promise<void> {
  await postAuthJson<unknown>(
    "/api/auth/forgot-password/reset",
    input,
    "Failed to reset password"
  );
}

/**
 * Connects to POST /api/auth/register on Kanchan Backend.
 */
export async function registerCustomerApi(
  input: RegisterCustomerInput
): Promise<SafeCustomer> {
  return postAuthJson<SafeCustomer>(
    "/api/auth/register",
    input,
    "Registration failed"
  );
}

/**
 * Connects to POST /api/auth/login on Kanchan Backend.
 */
export async function loginCustomerApi(
  input: LoginCustomerInput
): Promise<AuthResponseData> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to authentication server";
    throw new AuthError(msg, 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success || !data.data?.token) {
    let errorMsg = data?.error || `Login failed with status ${response.status}`;
    if (errorMsg.includes("INVALID_CREDENTIALS")) {
      errorMsg = "Invalid email or password";
    }
    throw new AuthError(errorMsg, response.status);
  }

  return data.data;
}

/**
 * Connects to POST /api/auth/google on Kanchan Backend using a Google Identity Services ID token.
 */
export async function googleAuthCustomerApi(
  credential: string
): Promise<AuthResponseData> {
  const cleanCredential =
    typeof credential === "string" ? credential.trim() : "";
  if (!cleanCredential) {
    throw new AuthError(
      "Google sign-in was cancelled before completion. Please try again.",
      0
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GOOGLE_AUTH_TIMEOUT_MS);
  let response: Response;
  let data: any;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/google`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ credential: cleanCredential }),
      signal: controller.signal,
    });
    data = await response.json().catch(() => null);
  } catch (netErr: unknown) {
    if (netErr instanceof DOMException && netErr.name === "AbortError") {
      throw new AuthError(
        "Google sign-in timed out. Please try again.",
        408,
        { code: "GOOGLE_AUTH_TIMEOUT" }
      );
    }
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to authentication server";
    throw new AuthError(msg, 0);
  } finally {
    clearTimeout(timeoutId);
  }

  if (
    !response.ok ||
    !data?.success ||
    !data?.data?.token ||
    !data?.data?.customer
  ) {
    let errorMsg =
      data?.error || `Google sign-in failed with status ${response.status}`;

    if (response.status === 409) {
      errorMsg =
        data?.error ||
        "This email address is already linked to a different Google account. Please sign in with your linked account or email and password.";
    } else if (response.status === 401) {
      errorMsg =
        data?.error ||
        "Invalid or expired Google sign-in token. Please try again.";
    } else if (response.status === 403) {
      errorMsg =
        data?.error ||
        "Your Google account email address must be verified before signing in.";
    } else if (response.status === 503) {
      errorMsg =
        data?.error || "Google sign-in is currently unavailable on the server.";
    }

    throw new AuthError(errorMsg, response.status);
  }

  return data.data as AuthResponseData;
}

/**
 * Connects to POST /api/auth/logout on Kanchan Backend and clears local storage.
 */
export async function logoutCustomerApi(): Promise<boolean> {
  const token = getCustomerToken();
  if (!token) {
    clearCustomerSession();
    return true;
  }

  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (err) {
    console.warn("Logout request failed:", err);
  } finally {
    clearCustomerSession();
  }
  return true;
}

/**
 * Validates the current session token with GET /api/auth/me on Kanchan Backend.
 * Automatically clears the session if expired or invalid.
 */
export async function validateSessionApi(): Promise<SafeCustomer | null> {
  const token = getCustomerToken();
  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        clearCustomerSession();
      }
      return null;
    }

    const data = await response.json().catch(() => null);
    if (!data?.success || !data?.data) {
      clearCustomerSession();
      return null;
    }

    return data.data as SafeCustomer;
  } catch (err) {
    console.warn("Session validation failed:", err);
    return null;
  }
}

/**
 * Fetches the currently authenticated customer profile directly via GET /api/auth/me.
 * Throws AuthError on failure or 401 session expiration.
 */
export async function fetchCustomerProfileApi(): Promise<SafeCustomer> {
  const token = getCustomerToken();
  if (!token) {
    throw new AuthError("Please sign in to view your profile.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to authentication server";
    throw new AuthError(`Network error: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new AuthError("Session expired. Please sign in again.", 401);
    }
    const errData = await response.json().catch(() => null);
    throw new AuthError(
      errData?.error || `Failed to fetch customer profile (HTTP ${response.status})`,
      response.status
    );
  }

  const data = await response.json().catch(() => null);
  if (!data?.success || !data?.data) {
    throw new AuthError("Invalid profile data received from server.");
  }

  try {
    if (localStorage.getItem(CUSTOMER_TOKEN_KEY)) {
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.data));
    } else if (sessionStorage.getItem(CUSTOMER_TOKEN_KEY)) {
      sessionStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.data));
    }
  } catch {
    // ignore storage write errors
  }

  return data.data as SafeCustomer;
}

/**
 * Updates the authenticated customer profile via PUT /api/auth/profile.
 */
export async function updateCustomerProfileApi(
  updates: Partial<SafeCustomer>
): Promise<SafeCustomer> {
  const token = getCustomerToken();
  if (!token) {
    throw new AuthError("Please sign in to update your profile.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to authentication server";
    throw new AuthError(`Network error: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new AuthError("Session expired. Please sign in again.", 401);
    }
    const errData = await response.json().catch(() => null);
    throw new AuthError(
      errData?.error || `Failed to update profile (HTTP ${response.status})`,
      response.status
    );
  }

  const data = await response.json().catch(() => null);
  if (!data?.success || !data?.data) {
    throw new AuthError(data?.error || "Failed to update profile.");
  }

  try {
    if (localStorage.getItem(CUSTOMER_TOKEN_KEY)) {
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.data));
    } else if (sessionStorage.getItem(CUSTOMER_TOKEN_KEY)) {
      sessionStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.data));
    }
  } catch {
    // ignore storage write errors
  }

  return data.data as SafeCustomer;
}


