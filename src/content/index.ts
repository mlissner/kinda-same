/**
 * Content script entry point. Runs on every https page.
 *
 * It reads the settings, decides whether to round on this page, and keeps
 * that decision up to date when settings change or a single-page app
 * navigates. It makes no network requests.
 *
 * It answers exactly one message, from our own popup: "what site is this?".
 * That lets the popup offer "Disable on this site" without the `tabs` or
 * `activeTab` permission (see PERMISSIONS.md).
 *
 * On banks, email and productivity or enterprise tools it does nothing at
 * all (see src/core/sensitive.ts). The manifest already keeps the browser
 * from injecting it on the listed sites; this check also covers the
 * heuristics a match pattern can't express.
 *
 * A few listed sites have paths that still round (Facebook Marketplace; see
 * SENSITIVE_PATH_EXCEPTIONS). There the script loads but stays idle until
 * the URL reaches one of those paths, and restores the page when it leaves.
 */
import { hasPathExceptions, isSensitiveHost, isSensitivePage } from '../core/sensitive.ts';
import { HOSTNAME_REQUEST } from '../messages.ts';
import { activeLevel, loadSettings } from '../settings.ts';
import { Engine } from './engine.ts';

// Checked once, before anything else runs. A page can't change its own
// hostname without a full navigation, which reloads this script anyway.
if (!isSensitiveHost(location.hostname) || hasPathExceptions(location.hostname)) start();

function start(): void {
  const engine = new Engine(document.body ?? document.documentElement);
  let lastHref = location.href;

  async function apply(): Promise<void> {
    const settings = await loadSettings();
    // Read the URL after the await, so a navigation during it isn't missed.
    const url = new URL(location.href);
    engine.setLevel(isSensitivePage(url) ? null : activeLevel(settings, url));
  }

  // Single-page apps change the URL without reloading. Content scripts can't
  // observe history.pushState, so check the URL once a second (a string compare;
  // negligible cost) so the checkout and per-site rules follow along.
  const URL_CHECK_MS = 1000;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      void apply();
    }
  }, URL_CHECK_MS);

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void apply();
  });

  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    // Only our own extension can message a content script, but check anyway.
    if (sender.id !== chrome.runtime.id || message !== HOSTNAME_REQUEST) return;
    // No answer on a sensitive page, so the popup hides "Turn off here".
    if (isSensitivePage(new URL(location.href))) return;
    sendResponse(location.hostname);
  });

  void apply();
}
