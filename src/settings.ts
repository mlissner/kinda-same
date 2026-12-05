/**
 * User settings, shared by the popup and the content script.
 *
 * Stored in chrome.storage.sync so they follow the user across devices. Every
 * value read from storage is validated: storage contents are treated as
 * untrusted input, never assumed to have the right shape.
 */
import { LEVELS, type Level } from './core/round.ts';
import { isCheckoutUrl } from './content/checkout.ts';

export interface Settings {
  /** Master on/off switch. */
  enabled: boolean;
  /** How aggressively to round. */
  level: Level;
  /** Keep rounding on cart and checkout pages. */
  roundAtCheckout: boolean;
  /** Sites (hostnames without "www.") where the extension does nothing. */
  disabledSites: string[];
}

export const DEFAULTS: Readonly<Settings> = Object.freeze({
  enabled: true,
  level: 'normal',
  roundAtCheckout: true,
  disabledSites: [],
});

/** Cap on the disabled-sites list, to stay well inside storage.sync quotas. */
export const MAX_DISABLED_SITES = 200;

const HOST_RE = /^[a-z0-9.-]{1,253}$/;

/** Coerce anything into valid Settings, falling back to defaults. */
export function sanitize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const sites = Array.isArray(r.disabledSites) ? r.disabledSites : [];
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULTS.enabled,
    level: LEVELS.includes(r.level as Level) ? (r.level as Level) : DEFAULTS.level,
    roundAtCheckout: typeof r.roundAtCheckout === 'boolean' ? r.roundAtCheckout : DEFAULTS.roundAtCheckout,
    disabledSites: [
      ...new Set(sites.filter((s): s is string => typeof s === 'string' && HOST_RE.test(s)).map(siteKey)),
    ].slice(0, MAX_DISABLED_SITES),
  };
}

export async function loadSettings(): Promise<Settings> {
  return sanitize(await chrome.storage.sync.get(Object.keys(DEFAULTS)));
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = sanitize({ ...(await loadSettings()), ...patch });
  await chrome.storage.sync.set(next);
  return next;
}

/** Normalize a hostname for the disabled-sites list. */
export function siteKey(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

/** Is this hostname (or a parent domain of it) on the list? */
export function isSiteDisabled(hostname: string, list: readonly string[]): boolean {
  const host = siteKey(hostname);
  return list.some((s) => host === s || host.endsWith(`.${s}`));
}

/** The level to use on this page, or null if the extension should be idle. */
export function activeLevel(s: Settings, url: URL): Level | null {
  if (!s.enabled) return null;
  if (isSiteDisabled(url.hostname, s.disabledSites)) return null;
  if (!s.roundAtCheckout && isCheckoutUrl(url)) return null;
  return s.level;
}
