/**
 * The popup: the extension's only UI.
 *
 * Built with Alpine's CSP-safe build (@alpinejs/csp), because extension
 * pages forbid eval/new Function, which regular Alpine needs. Keep logic in
 * this component's methods; keep expressions in popup.html trivial (property
 * reads and method calls), which is what the CSP build supports best.
 */
import Alpine from '@alpinejs/csp';
import { formatLike, parseNumber } from '../core/money.ts';
import { LEVELS, roundAmount, type Level } from '../core/round.ts';
import { HOSTNAME_REQUEST } from '../messages.ts';
import { DEFAULTS, isSiteDisabled, loadSettings, saveSettings, siteKey, type Settings } from '../settings.ts';

/** Amounts shown under the level picker to illustrate each level. */
const EXAMPLES = ['4.37', '47', '778', '23,850'];

const LEVEL_LABELS: Record<Level, string> = {
  gentle: 'Gentle',
  normal: 'Normal',
  aggressive: 'Aggressive',
};

/** Ask the content script in the active tab which site it is on. */
async function activeHostname(): Promise<string | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return null;
    const reply: unknown = await chrome.tabs.sendMessage(tab.id, HOSTNAME_REQUEST);
    // Treat the reply as untrusted: it must look like a hostname.
    return typeof reply === 'string' && /^[a-z0-9.-]{1,253}$/i.test(reply) ? reply : null;
  } catch {
    // No content script there (browser pages, http pages, the store, ...).
    return null;
  }
}

function example(raw: string, level: Level): string {
  const parsed = parseNumber(raw);
  if (!parsed) return '';
  const r = roundAmount(parsed.amount, level);
  return `$${raw} → $${formatLike(r.value, r.step, parsed.style)}`;
}

Alpine.data('popup', () => ({
  ready: false,
  ...structuredClone(DEFAULTS as Settings),
  host: null as string | null,
  levels: LEVELS,

  async init() {
    Object.assign(this, await loadSettings());
    this.host = await activeHostname();
    this.ready = true;
  },

  async save(patch: Partial<Settings>) {
    Object.assign(this, await saveSettings(patch));
  },

  toggleEnabled() {
    void this.save({ enabled: !this.enabled });
  },
  toggleCheckout() {
    void this.save({ roundAtCheckout: !this.roundAtCheckout });
  },
  setLevel(level: Level) {
    void this.save({ level });
  },

  levelLabel(level: Level) {
    return LEVEL_LABELS[level];
  },
  isLevel(level: Level) {
    return this.level === level;
  },
  examples() {
    return EXAMPLES.map((e) => example(e, this.level));
  },

  siteName() {
    return this.host ? siteKey(this.host) : '';
  },
  siteDisabled() {
    return this.host !== null && isSiteDisabled(this.host, this.disabledSites);
  },
  toggleSite() {
    if (!this.host) return;
    const key = siteKey(this.host);
    const list = this.siteDisabled()
      ? this.disabledSites.filter((s) => !isSiteDisabled(this.host ?? '', [s]))
      : [...this.disabledSites, key];
    void this.save({ disabledSites: list });
  },
  disabledSummary() {
    const n = this.disabledSites.length;
    return `Turned off on ${n} site${n === 1 ? '' : 's'}`;
  },
  removeLabel(site: string) {
    return `Turn back on for ${site}`;
  },
  removeSite(site: string) {
    void this.save({ disabledSites: this.disabledSites.filter((s) => s !== site) });
  },
}));

Alpine.start();
