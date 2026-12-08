export type GoogleSignInContext = "signin" | "signup";

export interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
  clientId?: string;
}

export interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  context?: "signin" | "signup" | "use";
  ux_mode?: "popup" | "redirect";
  itp_support?: boolean;
}

export interface GoogleButtonConfiguration {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logo_alignment?: "left" | "center";
  width?: number;
  locale?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: GoogleIdConfiguration) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonConfiguration) => void;
  cancel?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GIS_LOAD_TIMEOUT_MS = 10000;

let gisScriptPromise: Promise<GoogleAccountsIdApi> | null = null;
let activeCredentialCallback: ((response: GoogleCredentialResponse) => void) | null = null;
let initializedKey: string | null = null;

/**
 * Reads the Google OAuth Client ID from Vite build environment variables.
 */
export function getGoogleClientId(): string {
  const raw =
    typeof import.meta !== "undefined" ? import.meta.env?.VITE_GOOGLE_CLIENT_ID : undefined;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Loads the Google Identity Services (GIS) client library once and rejects clearly
 * if the script is blocked or fails to load.
 */
export function loadGoogleIdentityScript(): Promise<GoogleAccountsIdApi> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("Google Sign-In is only available in the browser."));
  }

  const existingApi = window.google?.accounts?.id;
  if (existingApi) {
    return Promise.resolve(existingApi);
  }

  if (gisScriptPromise) {
    return gisScriptPromise;
  }

  gisScriptPromise = new Promise<GoogleAccountsIdApi>((resolve, reject) => {
    let settled = false;
    let timeoutId: number | null = null;

    const cleanup = (scriptEl: HTMLScriptElement | null) => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      if (scriptEl) {
        scriptEl.removeEventListener("load", handleLoad);
        scriptEl.removeEventListener("error", handleError);
      }
    };

    const fail = (message: string, scriptEl: HTMLScriptElement | null) => {
      if (settled) return;
      settled = true;
      cleanup(scriptEl);
      if (scriptEl && scriptEl.dataset.gisManaged === "true") {
        scriptEl.remove();
      }
      gisScriptPromise = null;
      reject(new Error(message));
    };

    const succeed = (scriptEl: HTMLScriptElement | null) => {
      if (settled) return;
      const api = window.google?.accounts?.id;
      if (!api) {
        fail(
          "Google Sign-In initialized without expected APIs. Please refresh and try again.",
          scriptEl
        );
        return;
      }
      settled = true;
      cleanup(scriptEl);
      resolve(api);
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src^="${GIS_SCRIPT_SRC}"]`
    );

    const handleLoad = () => succeed(targetScript);
    const handleError = () =>
      fail(
        "Unable to load Google Sign-In. Please check your internet connection or allow accounts.google.com.",
        targetScript
      );

    let targetScript: HTMLScriptElement | null = existingScript;

    if (!targetScript) {
      targetScript = document.createElement("script");
      targetScript.src = GIS_SCRIPT_SRC;
      targetScript.async = true;
      targetScript.defer = true;
      targetScript.dataset.gisManaged = "true";
      document.head.appendChild(targetScript);
    }

    targetScript.addEventListener("load", handleLoad);
    targetScript.addEventListener("error", handleError);

    timeoutId = window.setTimeout(() => {
      if (window.google?.accounts?.id) {
        succeed(targetScript);
      } else {
        fail(
          "Google Sign-In timed out while loading. Please check your connection and try again.",
          targetScript
        );
      }
    }, GIS_LOAD_TIMEOUT_MS);

    // Handle race where script finished loading before listeners were attached
    if (window.google?.accounts?.id) {
      succeed(targetScript);
    }
  });

  return gisScriptPromise;
}

/**
 * Registers the active credential handler and renders Google's official GIS button
 * into the provided container element.
 */
export async function mountGoogleSignInButton(params: {
  container: HTMLElement;
  clientId: string;
  context: GoogleSignInContext;
  width: number;
  onCredential: (response: GoogleCredentialResponse) => void;
}): Promise<void> {
  const { container, clientId, context, width, onCredential } = params;
  const api = await loadGoogleIdentityScript();

  activeCredentialCallback = onCredential;

  const configKey = `${clientId}:${context}`;
  if (initializedKey !== configKey) {
    api.initialize({
      client_id: clientId,
      callback: (response: GoogleCredentialResponse) => {
        activeCredentialCallback?.(response);
      },
      auto_select: false,
      cancel_on_tap_outside: true,
      context,
      ux_mode: "popup",
      itp_support: true,
    });
    initializedKey = configKey;
  }

  container.innerHTML = "";
  const clampedWidth = Math.max(220, Math.min(400, Math.round(width)));

  api.renderButton(container, {
    type: "standard",
    theme: "outline",
    size: "large",
    text: context === "signup" ? "signup_with" : "continue_with",
    shape: "rectangular",
    logo_alignment: "center",
    width: clampedWidth,
  });
}

export function clearActiveGoogleCallback(
  callbackToClear: (response: GoogleCredentialResponse) => void
): void {
  if (activeCredentialCallback === callbackToClear) {
    activeCredentialCallback = null;
  }
}
