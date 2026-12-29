import { describe, expect, it } from 'vitest';
import { manifest } from '../scripts/manifest.ts';
import { US_BANK_DOMAINS } from '../src/core/banks.ts';
import {
  ALL_SENSITIVE_DOMAINS,
  excludeGlobs,
  excludeMatches,
  hasPathExceptions,
  isSensitiveHost,
  isSensitivePage,
  SENSITIVE_DOMAINS,
  SENSITIVE_PATH_EXCEPTIONS,
} from '../src/core/sensitive.ts';

// Maintainer decision: Kinda Same never runs on banks, email, or productivity
// and enterprise tools. Don't remove cases from the "never runs" list
// without the maintainer's approval (see AGENTS.md).
describe('isSensitiveHost', () => {
  it.each([
    // Email
    'mail.google.com',
    'outlook.office.com',
    'outlook.live.com',
    'mail.yahoo.com',
    'mail.example.org', // any mail.* host
    'webmail.someisp.net',
    // Productivity and enterprise
    'docs.google.com',
    'drive.google.com',
    'console.aws.amazon.com',
    'us-east-1.console.aws.amazon.com',
    'portal.azure.com',
    'acme.sharepoint.com',
    'acme.slack.com',
    'acme.atlassian.net',
    'acme.my.salesforce.com',
    'acme.lightning.force.com',
    'www.notion.so',
    'github.com',
    'console.example.com',
    // Extension stores and developer dashboards
    'chromewebstore.google.com',
    'chrome.google.com', // /webstore/devconsole
    'addons.mozilla.org',
    'microsoftedge.microsoft.com',
    'intranet.example.com',
    // Social media and messaging
    'www.facebook.com',
    'www.instagram.com',
    'x.com',
    'twitter.com',
    'www.linkedin.com',
    'old.reddit.com',
    'www.tiktok.com',
    'bsky.app',
    'discord.com',
    'web.whatsapp.com',
    'www.youtube.com',
    // Banks and finance
    'www.chase.com',
    'secure.chase.com',
    'www.bankofamerica.com',
    'secure.bankofamerica.com',
    'www.wellsfargo.com',
    'online.citi.com',
    'www.keybank.com', // "bank" heuristic, not on the list
    'www.lloydsbank.com',
    'www.firstlocalbank.com',
    'onlinebanking.example.com',
    'www.sparkasse-hannover.de',
    'www.alliantcreditunion.org',
    'www.becu.org',
    'www.lakefcu.org',
    'example.bank', // .bank TLD
    'www.paypal.com',
    'www.fidelity.com',
    'app.gusto.com',
    'WWW.CHASE.COM.', // case and trailing dot
    // Government
    'www.irs.gov',
    'sa.www4.irs.gov',
    'www.ssa.gov',
    'www.dmv.ca.gov',
    'www.va.gov',
    'www.army.mil',
    'www.gov.uk',
    'www.tax.service.gov.uk',
    'www.canada.ca',
    'www.ato.gov.au',
    'www.impots.gouv.fr',
  ])('never runs on %s', (host) => {
    expect(isSensitiveHost(host)).toBe(true);
  });

  it.each([
    // Shopping and travel on the same companies' domains must still work.
    'www.amazon.com',
    'smile.amazon.com',
    'www.google.com', // Google Shopping and Flights
    'www.microsoft.com',
    'www.apple.com',
    'www.ebay.com',
    'www.bestbuy.com',
    'www.expedia.com',
    'www.kayak.com',
    'www.etsy.com',
    'shop.example.cu', // Cuba's ccTLD isn't a credit union
    'www.target.com',
    'www.airbnb.com',
    'www.government-surplus-store.com', // "gov" only as a whole suffix
    'www.gov.com',
  ])('still runs on %s', (host) => {
    expect(isSensitiveHost(host)).toBe(false);
  });
});

// Maintainer decision: Facebook Marketplace rounds; the rest of Facebook
// doesn't. Adding an exception needs the maintainer's approval.
describe('isSensitivePage', () => {
  it('allows only the listed path exceptions', () => {
    expect(SENSITIVE_PATH_EXCEPTIONS).toEqual({ 'facebook.com': ['/marketplace'] });
  });

  it.each([
    'https://www.facebook.com/marketplace',
    'https://www.facebook.com/marketplace/',
    'https://www.facebook.com/marketplace/item/123456789/',
    'https://www.facebook.com/marketplace/sanfrancisco/search?query=bike',
    'https://m.facebook.com/marketplace/',
    'https://www.facebook.com/Marketplace/',
    'https://www.amazon.com/dp/B000',
  ])('rounds on %s', (url) => {
    expect(isSensitivePage(new URL(url))).toBe(false);
  });

  it.each([
    'https://www.facebook.com/',
    'https://www.facebook.com/messages/t/123',
    'https://www.facebook.com/marketplacefan', // a profile, not Marketplace
    'https://www.facebook.com/groups/123/?ref=marketplace',
    'https://www.facebook.com/someone/posts/marketplace',
    'https://www.instagram.com/marketplace/',
    'https://fb.com/marketplace/', // only facebook.com has the exception
    'https://www.chase.com/marketplace/',
    'https://mail.google.com/marketplace/',
  ])('stays idle on %s', (url) => {
    expect(isSensitivePage(new URL(url))).toBe(true);
  });

  it('tells the content script which hosts can still round somewhere', () => {
    expect(hasPathExceptions('www.facebook.com')).toBe(true);
    expect(hasPathExceptions('facebook.com')).toBe(true);
    expect(hasPathExceptions('www.instagram.com')).toBe(false);
    expect(hasPathExceptions('notfacebook.com')).toBe(false);
  });
});

describe('SENSITIVE_DOMAINS', () => {
  it('holds only plain, lowercase hostnames with no duplicates', () => {
    for (const d of SENSITIVE_DOMAINS) expect(d).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)*$/);
    expect(new Set(SENSITIVE_DOMAINS).size).toBe(SENSITIVE_DOMAINS.length);
    expect(new Set(ALL_SENSITIVE_DOMAINS).size).toBe(ALL_SENSITIVE_DOMAINS.length);
  });

  it('never excludes a whole shopping or brand domain', () => {
    for (const d of ['amazon.com', 'google.com', 'microsoft.com', 'apple.com', 'bmwusa.com', 'deere.com', 'target.com']) {
      expect(ALL_SENSITIVE_DOMAINS).not.toContain(d);
      expect(isSensitiveHost(`www.${d}`)).toBe(false);
    }
  });

  it('includes the generated US bank list', () => {
    expect(US_BANK_DOMAINS.length).toBeGreaterThan(900);
    for (const d of US_BANK_DOMAINS) {
      expect(d).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
      expect(isSensitiveHost(d)).toBe(true);
    }
    // Banks whose domains don't say "bank", so only the list catches them.
    for (const host of ['www.53.com', 'www.key.com', 'www.valley.com', 'www.arvest.com', 'www.ozk.com']) {
      expect(isSensitiveHost(host)).toBe(true);
    }
  });
});

describe('manifest exclude_matches', () => {
  it.each(['chrome', 'firefox'] as const)('%s excludes every listed site', (browser) => {
    const [cs] = manifest(browser, '0.0.0').content_scripts as { exclude_matches?: string[]; exclude_globs?: string[] }[];
    expect(cs?.exclude_matches).toEqual(excludeMatches());
    expect(cs?.exclude_globs).toEqual(excludeGlobs());
    expect(cs?.exclude_globs).toContain('https://mail.*');
    expect(cs?.exclude_matches).toContain('https://*.bank/*');
    expect(cs?.exclude_matches).toContain('https://*.mail.google.com/*');
    expect(cs?.exclude_matches).toContain('https://*.chase.com/*');
    expect(cs?.exclude_matches).toContain('https://*.aws.amazon.com/*');
    expect(cs?.exclude_matches).toContain('https://*.gov/*');
    expect(cs?.exclude_matches).toContain('https://*.instagram.com/*');
    // Filtered by path at run time instead (Marketplace).
    expect(cs?.exclude_matches).not.toContain('https://*.facebook.com/*');
  });
});
