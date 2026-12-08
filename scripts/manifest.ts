/**
 * The extension manifest, generated per browser from this one definition.
 *
 * SECURITY: every permission and host match here MUST have an entry in
 * PERMISSIONS.md explaining why it is needed. `npm run policy` enforces this,
 * and CI runs it. Read AGENTS.md before changing anything in this file.
 */

import { excludeGlobs, excludeMatches } from '../src/core/sensitive.ts';

export type Browser = 'chrome' | 'firefox';

/** Firefox add-on ID. Never change it: AMO ties the listing to this. */
export const GECKO_ID = 'kinda-same@mlissner.github.io';

/** API permissions. Each one MUST be justified in PERMISSIONS.md. */
export const PERMISSIONS = ['storage'] as const;

/** Pages the content script runs on. MUST be justified in PERMISSIONS.md. */
export const CONTENT_MATCHES = ['https://*/*'] as const;

/**
 * Pages the content script must never run on: banks, email, and productivity
 * and enterprise tools. Generated from src/core/sensitive.ts, which explains
 * why. This only narrows CONTENT_MATCHES; it grants nothing.
 */
export const CONTENT_EXCLUDE_MATCHES: readonly string[] = excludeMatches();
export const CONTENT_EXCLUDE_GLOBS: readonly string[] = excludeGlobs();

/**
 * CSP for extension pages (the popup). Stricter than the browser defaults:
 * nothing loads from anywhere but the extension itself, and nothing can
 * connect to the network.
 */
export const EXTENSION_PAGES_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function manifest(browser: Browser, version: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    manifest_version: 3,
    name: 'Kinda Same',
    short_name: 'Kinda Same',
    version,
    description: 'Rounds prices so small differences disappear while you comparison shop. $778 vs $802? Both about $800.',
    homepage_url: 'https://github.com/mlissner/kinda-same',
    icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
    action: {
      default_title: 'Kinda Same',
      default_popup: 'popup.html',
      default_icon: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' },
    },
    permissions: [...PERMISSIONS],
    content_scripts: [
      {
        matches: [...CONTENT_MATCHES],
        exclude_matches: [...CONTENT_EXCLUDE_MATCHES],
        exclude_globs: [...CONTENT_EXCLUDE_GLOBS],
        js: ['content.js'],
        run_at: 'document_idle',
        all_frames: false,
      },
    ],
    content_security_policy: { extension_pages: EXTENSION_PAGES_CSP },
  };

  if (browser === 'chrome') {
    return { ...base, minimum_chrome_version: '120' };
  }
  return {
    ...base,
    browser_specific_settings: {
      gecko: {
        id: GECKO_ID,
        // 140 is the first desktop version with built-in data-consent support.
        strict_min_version: '140.0',
        // Required by AMO for new add-ons. We collect nothing.
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: { strict_min_version: '142.0' },
    },
  };
}
