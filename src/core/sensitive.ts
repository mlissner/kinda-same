/**
 * Sites where Kinda Same must never run: banks and other financial accounts,
 * government sites, email, social media, and productivity or enterprise tools.
 *
 * Why: on these sites the numbers are your real balances, invoices, payroll,
 * cloud bills and messages. Rounding them is not "comparison shopping", it is
 * misreporting the user's own money, and it is alarming to see. The
 * maintainer decided this after seeing it happen. A missed price on a
 * shopping page hosted by one of these companies is harmless; a rounded bank
 * balance is not.
 *
 * Two layers, so one mistake doesn't undo the other:
 *
 * 1. In the manifest (scripts/manifest.ts), SENSITIVE_DOMAINS plus the 1,000
 *    largest US banks (banks.ts, generated from FDIC data) become
 *    `exclude_matches` and SENSITIVE_FIRST_LABELS becomes `exclude_globs`,
 *    so the browser never injects the content script on those sites at all.
 * 2. isSensitiveHost() is also checked by the content script at startup. It
 *    covers the same rules plus a heuristic no match pattern can express
 *    safely: hostnames containing "bank", "creditunion" and the like (the
 *    thousands of local banks and credit unions no list will ever hold).
 *    When it matches, the content script does nothing: no DOM walking, no
 *    observer, no reply to the popup.
 *
 * Adding entries is always safe. Removing one needs the maintainer's
 * approval (see AGENTS.md).
 *
 * Pure strings, no DOM: keep it that way so it stays testable and so
 * scripts/manifest.ts can import it.
 */
import { US_BANK_DOMAINS } from './banks.ts';

/**
 * Each entry excludes that host and all of its subdomains. An entry may be a
 * bare suffix ("gov"), which excludes every site under it. Use the narrowest
 * host that covers the tool, not the company's shopping domain: list
 * "aws.amazon.com", never "amazon.com"; "mail.google.com", never
 * "google.com" (Google Flights and Shopping are core use cases).
 */
export const SENSITIVE_DOMAINS: readonly string[] = [
  // --- Email ---
  'mail.google.com',
  'inbox.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'outlook.office365.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'mail.yahoo.com',
  'mail.aol.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'fastmail.com',
  'mail.zoho.com',
  'hey.com',
  'superhuman.com',
  'gmx.com',
  'gmx.net',
  'web.de',

  // --- Google Workspace and account pages (not all of google.com) ---
  'docs.google.com',
  'drive.google.com',
  'sheets.google.com',
  'slides.google.com',
  'calendar.google.com',
  'meet.google.com',
  'chat.google.com',
  'keep.google.com',
  'admin.google.com',
  'myaccount.google.com',
  'pay.google.com',
  'payments.google.com',
  'ads.google.com',
  'analytics.google.com',
  'console.cloud.google.com',
  'console.firebase.google.com',
  'workspace.google.com',

  // --- Microsoft 365 and Azure (not microsoft.com, which has a store) ---
  'office.com',
  'office365.com',
  'microsoft365.com',
  'sharepoint.com',
  'onedrive.live.com',
  'teams.microsoft.com',
  'teams.live.com',
  'admin.microsoft.com',
  'account.microsoft.com',
  'portal.azure.com',
  'azure.com',
  'dynamics.com',
  'powerbi.com',

  // --- Extension stores and their developer dashboards ---
  // Nothing to round there, and an extension rewriting its own store
  // listing or publisher dashboard is the last thing a maintainer or store
  // reviewer should see. Chrome already blocks extensions on its store,
  // but other Chromium browsers and Firefox don't all do the same.
  'chromewebstore.google.com',
  'chrome.google.com', // old store URLs and the developer dashboard (/webstore/devconsole)
  'addons.mozilla.org', // Firefox Add-ons and its Developer Hub
  'microsoftedge.microsoft.com', // Edge Add-ons

  // --- Social media and messaging ---
  // Maintainer decision: people's own posts, messages and conversations,
  // not shops. This includes in-app shopping (Instagram and TikTok Shop,
  // Pinterest pins) on purpose. The one exception is Facebook Marketplace:
  // see SENSITIVE_PATH_EXCEPTIONS.
  'facebook.com',
  'fb.com',
  'messenger.com',
  'instagram.com',
  'threads.net',
  'threads.com',
  'whatsapp.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'reddit.com',
  'tiktok.com',
  'snapchat.com',
  'pinterest.com',
  'tumblr.com',
  'bsky.app',
  'mastodon.social',
  'mastodon.online',
  'discord.com',
  'telegram.org', // web.telegram.org
  'nextdoor.com',
  'quora.com',
  'youtube.com',
  'truthsocial.com',
  'vk.com',
  'weibo.com',

  // --- Cloud consoles and developer platforms ---
  'aws.amazon.com',
  'amazonaws.com',
  'awsapps.com',
  'sellercentral.amazon.com',
  'cloud.google.com',
  'cloud.digitalocean.com',
  'dash.cloudflare.com',
  'dashboard.heroku.com',
  'vercel.com',
  'app.netlify.com',
  'cloud.oracle.com',
  'cloud.ibm.com',
  'console.anthropic.com',
  'platform.openai.com',
  'github.com',
  'gitlab.com',
  'bitbucket.org',
  'sentry.io',
  'datadoghq.com',
  'grafana.net',
  'newrelic.com',
  'pagerduty.com',

  // --- Productivity, collaboration and business software ---
  'slack.com',
  'zoom.us',
  'notion.so',
  'notion.site',
  'atlassian.net',
  'atlassian.com',
  'trello.com',
  'asana.com',
  'monday.com',
  'clickup.com',
  'linear.app',
  'basecamp.com',
  'airtable.com',
  'smartsheet.com',
  'figma.com',
  'miro.com',
  'canva.com',
  'dropbox.com',
  'box.com',
  'docusign.com',
  'docusign.net',
  'salesforce.com',
  'force.com',
  'hubspot.com',
  'zendesk.com',
  'freshdesk.com',
  'intercom.com',
  'servicenow.com',
  'service-now.com',
  'workday.com',
  'myworkday.com',
  'okta.com',
  'onelogin.com',
  'auth0.com',
  '1password.com',
  'bitwarden.com',
  'lastpass.com',
  'zoho.com',

  // --- Payroll, HR, accounting and business finance ---
  'adp.com',
  'gusto.com',
  'rippling.com',
  'paychex.com',
  'paylocity.com',
  'bamboohr.com',
  'justworks.com',
  'deel.com',
  'intuit.com',
  'quickbooks.com',
  'xero.com',
  'freshbooks.com',
  'wave.com',
  'waveapps.com',
  'bill.com',
  'expensify.com',
  'brex.com',
  'ramp.com',
  'mercury.com',
  'dashboard.stripe.com',
  'netsuite.com',
  'sap.com',

  // --- Payments, brokerages, crypto, tax ---
  'paypal.com',
  'venmo.com',
  'cash.app',
  'wise.com',
  'revolut.com',
  'zellepay.com',
  'robinhood.com',
  'schwab.com',
  'fidelity.com',
  'vanguard.com',
  'etrade.com',
  'tdameritrade.com',
  'interactivebrokers.com',
  'merrilledge.com',
  'wealthfront.com',
  'betterment.com',
  'coinbase.com',
  'kraken.com',
  'gemini.com',
  'binance.com',
  'hrblock.com',
  'taxact.com',
  'freetaxusa.com',
  'mint.com',
  'creditkarma.com',
  'monarchmoney.com',
  'ynab.com',
  'experian.com',
  'equifax.com',
  'transunion.com',

  // --- Government (taxes, benefits, licences: the user's own records) ---
  // Whole suffixes: every US .gov and .mil site, and the equivalent
  // government-only domains elsewhere.
  'gov',
  'mil',
  'fed.us',
  'gov.uk',
  'gov.scot',
  'gov.wales',
  'gc.ca',
  'canada.ca',
  'gov.au',
  'govt.nz',
  'gov.ie',
  'gouv.fr',
  'bund.de',
  'gob.es',
  'gob.mx',
  'gov.br',
  'gov.in',
  'gov.sg',
  'go.jp',
  'europa.eu',

  // --- Top-level domains reserved for banks, credit unions and insurers ---
  'bank',
  'creditunion',
  'insurance',

  // --- Banks and card issuers (US) ---
  // The 1,000 largest US banks are in banks.ts (generated from FDIC data).
  // These are hand-added: card issuers and banks that list a different
  // domain with the FDIC, or none.
  'chase.com',
  'wellsfargo.com',
  'citi.com',
  'citibank.com',
  'capitalone.com',
  'pnc.com',
  'truist.com',
  'americanexpress.com',
  'discover.com',
  'ally.com',
  'sofi.com',
  'chime.com',
  'marcus.com',
  'goldmansachs.com',
  'morganstanley.com',
  'usaa.com',
  'navyfederal.org',
  'penfed.org',
  'becu.org',
  'regions.com',
  'fifththird.com',
  'huntington.com',
  'mtb.com',
  'synchrony.com',
  'mysynchrony.com',
  'barclaycardus.com',
  'citizensbank.com',
  'firstrepublic.com',
  'svb.com',
  'schwabbank.com',
  'comenity.net',

  // --- Banks (elsewhere) ---
  'hsbc.com',
  'hsbc.co.uk',
  'barclays.co.uk',
  'barclays.com',
  'natwest.com',
  'rbs.co.uk',
  'santander.co.uk',
  'santander.com',
  'nationwide.co.uk',
  'halifax.co.uk',
  'monzo.com',
  'starlingbank.com',
  'rbc.com',
  'rbcroyalbank.com',
  'td.com',
  'scotiabank.com',
  'bmo.com',
  'cibc.com',
  'desjardins.com',
  'tangerine.ca',
  'commbank.com.au',
  'westpac.com.au',
  'anz.com',
  'anz.com.au',
  'nab.com.au',
  'asb.co.nz',
  'kiwibank.co.nz',
  'n26.com',
  'ing.com',
  'ing.de',
  'ing.nl',
  'abnamro.nl',
  'rabobank.nl',
  'bnpparibas.com',
  'mabanque.bnpparibas',
  'credit-agricole.fr',
  'societegenerale.fr',
  'lcl.fr',
  'caixabank.es',
  'bbva.com',
  'bbva.es',
  'unicredit.it',
  'intesasanpaolo.com',
  'ubs.com',
  'postfinance.ch',
  'nordea.com',
  'danskebank.com',
  'seb.se',
  'swedbank.se',
  'handelsbanken.se',
  'dnb.no',
  'icicibank.com',
  'hdfcbank.com',
  'sbi.co.in',
  'axisbank.com',
  'mufg.jp',
  'smbc.co.jp',
  'mizuhobank.co.jp',
  'dbs.com.sg',
  'ocbc.com',
  'uob.com.sg',
  'nubank.com.br',
  'itau.com.br',
  'bradesco.com.br',
];

/**
 * Hostname labels (the parts between dots) that mark a bank or similar.
 * Matched as a substring of a label, so "keybank", "lloydsbank",
 * "online-banking" and "sparkasse-hannover" all match. Over-matching is fine
 * (bankrate.com, a food bank): a missed price is harmless.
 */
const SENSITIVE_LABEL_PARTS = [
  'bank', // also matches banking, banque, bankofamerica, ...
  'banco',
  'banca',
  'banque',
  'sparkasse',
  'volksbank',
  'raiffeisen',
  'creditunion',
  'credit-union',
  'federalcu',
  'brokerage',
  'webmail',
  'payroll',
];

/** Whole labels that mark a credit union, e.g. "becu", "alliantcu", "abcfcu". */
const CREDIT_UNION_LABEL = /^[a-z0-9-]*(fcu|cu)$/;

/**
 * First labels that mark an email, admin or internal tool, whatever the
 * company: mail.example.com, console.example.com, intranet.example.com.
 * These also become the manifest's `exclude_globs` (see excludeGlobs()), so
 * the browser doesn't inject the content script on them.
 */
export const SENSITIVE_FIRST_LABELS: readonly string[] = [
  'mail',
  'email',
  'webmail',
  'owa',
  'outlook',
  'inbox',
  'console',
  'admin',
  'dashboard',
  'portal',
  'intranet',
  'sso',
  'login',
  'auth',
  'vpn',
  'jira',
  'confluence',
  'wiki',
  'gitlab',
  'jenkins',
  'grafana',
  'kibana',
  'banking',
  'onlinebanking',
  'netbanking',
  'ebanking',
];

/**
 * Listed sites where a few paths are shops, not the user's own records, and
 * should still round. Maintainer decision: Facebook Marketplace keeps working
 * while the rest of Facebook is left alone. Adding an entry here loosens the
 * list, so it needs the maintainer's approval (see AGENTS.md).
 *
 * A manifest pattern can't say "all of facebook.com except /marketplace",
 * and Facebook is a single-page app: moving from the feed to Marketplace
 * doesn't reload the page, so the browser wouldn't inject the script there.
 * So these domains are left out of the manifest's exclude_matches, and the
 * content script checks the path itself on every URL change, staying idle
 * (no DOM reads, no writes) everywhere else on the site.
 */
export const SENSITIVE_PATH_EXCEPTIONS: Readonly<Record<string, readonly string[]>> = {
  'facebook.com': ['/marketplace'],
};

function normalize(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, '');
}

function covers(domain: string, host: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * Everything excluded by name: the hand-kept list plus the generated US bank
 * list, minus entries a broader entry already covers (so the manifest has no
 * redundant patterns).
 */
export const ALL_SENSITIVE_DOMAINS: readonly string[] = (() => {
  const all = [...new Set([...SENSITIVE_DOMAINS, ...US_BANK_DOMAINS])];
  return all.filter((d) => !all.some((other) => other !== d && covers(other, d)));
})();

/** Is this host on the list, or a subdomain of something on it? */
export function isListedSensitive(hostname: string): boolean {
  const host = normalize(hostname);
  return ALL_SENSITIVE_DOMAINS.some((d) => covers(d, host));
}

/** Should Kinda Same stay completely idle on this host? */
export function isSensitiveHost(hostname: string): boolean {
  const host = normalize(hostname);
  if (isListedSensitive(host)) return true;
  const labels = host.split('.');
  if (SENSITIVE_FIRST_LABELS.includes(labels[0] ?? '')) return true;
  // Leave the TLD out of the label checks: "cu" would match Cuba's ccTLD.
  return labels
    .slice(0, -1)
    .some((l) => CREDIT_UNION_LABEL.test(l) || SENSITIVE_LABEL_PARTS.some((p) => l.includes(p)));
}

/**
 * Should Kinda Same stay idle on this page? Like isSensitiveHost(), except
 * for the paths in SENSITIVE_PATH_EXCEPTIONS.
 */
export function isSensitivePage(url: URL): boolean {
  if (!isSensitiveHost(url.hostname)) return false;
  const host = normalize(url.hostname);
  const path = url.pathname.toLowerCase();
  return !Object.entries(SENSITIVE_PATH_EXCEPTIONS).some(
    ([domain, paths]) => covers(domain, host) && paths.some((p) => path === p || path.startsWith(`${p}/`)),
  );
}

/**
 * Could some page on this host still round? False means the content script
 * can stop for good, because nothing on the host ever will.
 */
export function hasPathExceptions(hostname: string): boolean {
  const host = normalize(hostname);
  return Object.keys(SENSITIVE_PATH_EXCEPTIONS).some((d) => covers(d, host));
}

/**
 * The manifest's `exclude_matches`: each listed host and its subdomains,
 * except the hosts in SENSITIVE_PATH_EXCEPTIONS, which the content script
 * filters by path at run time.
 */
export function excludeMatches(): string[] {
  // "*.example.com" matches example.com itself too, in Chrome and Firefox.
  return ALL_SENSITIVE_DOMAINS.filter((d) => !Object.keys(SENSITIVE_PATH_EXCEPTIONS).includes(d)).map((d) => `https://*.${d}/*`);
}

/**
 * The manifest's `exclude_globs`: hosts whose first label is in
 * SENSITIVE_FIRST_LABELS. A glob is matched against the whole URL, and
 * "https://mail.*" can only match when "mail." starts the hostname, so these
 * don't catch paths like example.com/mail. Globs can't express "contains
 * bank" without also matching paths (a "powerbank" product page), so that
 * heuristic stays a runtime check in isSensitiveHost().
 */
export function excludeGlobs(): string[] {
  return SENSITIVE_FIRST_LABELS.map((l) => `https://${l}.*`);
}
