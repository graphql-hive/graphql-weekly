/**
 * Client side of the spam protection for the public forms (subscribe, submit
 * a link). See packages/api/src/spam-protection.ts for the server side.
 *
 * - Honeypot: a visually hidden text field. Humans never fill it in; naive
 *   bots fill every field. The API silently drops such submissions.
 * - Cloudflare Turnstile: only when PUBLIC_TURNSTILE_SITE_KEY is set at build
 *   time. When it is not set, nothing is rendered and no script is loaded.
 */
import { useCallback, useEffect, useRef } from "react";

const TURNSTILE_SITE_KEY: string | undefined =
  import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || undefined;

const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** How long to wait for Turnstile to produce a token on submit. */
const TOKEN_TIMEOUT_MS = 15_000;

export const HONEYPOT_FIELD_NAME = "website";

interface TurnstileRenderOptions {
  appearance?: "always" | "execute" | "interaction-only";
  callback?: (token: string) => void;
  "error-callback"?: () => void;
  "expired-callback"?: () => void;
  sitekey: string;
  size?: "compact" | "flexible" | "normal";
}

interface TurnstileApi {
  remove: (widgetId: string) => void;
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions,
  ) => string | undefined;
  reset: (widgetId: string) => void;
}

declare global {
  // Set by the Turnstile script.
  // eslint-disable-next-line no-var
  var turnstile: TurnstileApi | undefined;
}

let turnstileScript: Promise<TurnstileApi> | undefined;

function loadTurnstile(): Promise<TurnstileApi> {
  turnstileScript ??= new Promise<TurnstileApi>((resolve, reject) => {
    if (globalThis.turnstile) {
      resolve(globalThis.turnstile);
      return;
    }
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.addEventListener("load", () => {
      if (globalThis.turnstile) resolve(globalThis.turnstile);
      else reject(new Error("Turnstile failed to initialize"));
    });
    script.addEventListener("error", () => {
      reject(new Error("Turnstile failed to load"));
    });
    document.head.append(script);
  }).catch((error: unknown) => {
    turnstileScript = undefined;
    throw error;
  });
  return turnstileScript;
}

/**
 * Renders a Turnstile widget (managed mode, only visible when the visitor
 * needs to interact) when a site key is configured.
 *
 * @param active render the widget only once this is true (e.g. when a dialog
 *   opens), since Turnstile needs a visible container.
 */
export function useTurnstile(active = true) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const tokenRef = useRef<string | undefined>(undefined);
  const waitersRef = useRef<((token?: string) => void)[]>([]);

  const settle = useCallback((token?: string) => {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    for (const resolve of waiters) resolve(token);
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !active || widgetIdRef.current) return;
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = turnstile.render(containerRef.current, {
          appearance: "interaction-only",
          callback: (token) => {
            tokenRef.current = token;
            settle(token);
          },
          "error-callback": () => {
            tokenRef.current = undefined;
            settle();
          },
          "expired-callback": () => {
            tokenRef.current = undefined;
          },
          sitekey: TURNSTILE_SITE_KEY,
        });
      })
      .catch(() => settle());
    return () => {
      cancelled = true;
      if (widgetIdRef.current) {
        globalThis.turnstile?.remove(widgetIdRef.current);
        widgetIdRef.current = undefined;
        tokenRef.current = undefined;
      }
    };
  }, [active, settle]);

  /** Resolves with a Turnstile token, or undefined when Turnstile is off. */
  const getToken = useCallback(async (): Promise<string | undefined> => {
    if (!TURNSTILE_SITE_KEY) return;
    if (tokenRef.current) return tokenRef.current;
    return new Promise<string | undefined>((resolve) => {
      const done = (token?: string) => resolve(token);
      waitersRef.current.push(done);
      setTimeout(done, TOKEN_TIMEOUT_MS);
    });
  }, []);

  /** Tokens are single-use: call after each submission attempt. */
  const reset = useCallback(() => {
    tokenRef.current = undefined;
    if (widgetIdRef.current) globalThis.turnstile?.reset(widgetIdRef.current);
  }, []);

  const widget = TURNSTILE_SITE_KEY ? (
    <div className="flex justify-center" ref={containerRef} />
  ) : null;

  return { getToken, reset, widget };
}

/**
 * Off-screen field that only bots fill in. Hidden from assistive technology
 * and keyboard navigation, and absolutely positioned so it never affects
 * layout.
 */
export function HoneypotField() {
  return (
    <div
      aria-hidden="true"
      style={{
        clipPath: "inset(50%)",
        height: 1,
        left: 0,
        opacity: 0,
        overflow: "hidden",
        pointerEvents: "none",
        position: "absolute",
        top: 0,
        whiteSpace: "nowrap",
        width: 1,
      }}
    >
      <label>
        Website (leave this empty)
        <input
          autoComplete="off"
          defaultValue=""
          name={HONEYPOT_FIELD_NAME}
          tabIndex={-1}
          type="text"
        />
      </label>
    </div>
  );
}

/** GraphQL request `extensions` read by the API's spam protection. */
export function spamProtectionExtensions(
  form: HTMLFormElement,
  turnstileToken: string | undefined,
) {
  const honeypot = new FormData(form).get(HONEYPOT_FIELD_NAME);
  return {
    spamProtection: {
      honeypot: typeof honeypot === "string" ? honeypot : "",
      ...(turnstileToken ? { turnstileToken } : {}),
    },
  };
}

const USER_FACING_ERROR_CODES = new Set(["RATE_LIMITED", "TURNSTILE_FAILED"]);

/** Error message to show for a failed form mutation response. */
export function formErrorMessage(response: unknown): string {
  const error = (
    response as
      | { errors?: { extensions?: { code?: string }; message?: string }[] }
      | undefined
  )?.errors?.[0];
  return error?.message &&
    USER_FACING_ERROR_CODES.has(error.extensions?.code ?? "")
    ? error.message
    : "Error!";
}
