/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_POSTHOG_PROJECT_TOKEN?: string;
  readonly VITE_POSTHOG_PROJECT_KEY?: string;
  readonly VITE_POSTHOG_HOST?: string;
  readonly VITE_POSTHOG_DEBUG?: string;
  readonly VITE_PURCHASE_CREATION_ENABLED?: string;
  readonly VITE_PURCHASE_CLAIM_ENABLED?: string;
}
