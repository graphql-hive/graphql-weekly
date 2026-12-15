/// <reference types="astro/client" />

declare module "just-debounce" {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- External module without types
  const content: any;
  export default content;
}

interface ImportMetaEnv {
  /** Cloudflare Turnstile site key. When unset, Turnstile is disabled. */
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
}
