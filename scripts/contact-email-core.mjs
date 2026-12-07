/* Find a public business email on a business's own website (homepage + contact page). Pure helpers. */
import { emailKind } from './places-core.mjs';

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const FREE = /^(gmail|googlemail|yahoo|hotmail|outlook|live|orange|wanadoo|free|sfr|laposte|icloud|me|aol|gmx|protonmail|neuf|bbox)\./i;
const SKIP = /(example|sentry|wixpress|domain|email|yourdomain|votre|test)\.|\.(png|jpe?g|gif|svg|webp)$/i;

export function decode(html) {
  return String(html)
    .replace(/&#64;|&#x40;|\s*\[at\]\s*|\s*\(at\)\s*/gi, '@')
    .replace(/&#46;|\s*\[dot\]\s*|\s*\(dot\)\s*/gi, '.')
    .replace(/%40/g, '@');
}

export function extractEmails(html) {
  const out = new Set();
  for (const m of decode(html).matchAll(EMAIL)) {
    const e = m[0].toLowerCase().replace(/^mailto:/, '').replace(/\.+$/, '');
    if (!SKIP.test(e)) out.add(e);
  }
  return [...out];
}

const base = h => h.replace(/^www\./, '').split('.').slice(-2).join('.');

/** Business address on the business's own domain (or a clearly generic one elsewhere). Never a person's name. */
export function classify(email, siteHost) {
  const kind = emailKind(email);
  if (!kind || kind === 'personal') return kind;
  const domain = email.split('@')[1];
  if (kind === 'unknown' && siteHost && base(domain) === base(siteHost) && !FREE.test(domain)) return 'generic';
  return kind;
}

/** Pick the best address: generic on own domain > generic elsewhere. Returns null if only personal/unknown. */
export function pickEmail(emails, siteHost) {
  const scored = emails.map(e => ({ e, k: classify(e, siteHost), own: siteHost && base(e.split('@')[1]) === base(siteHost) }))
    .filter(x => x.k === 'generic')
    .sort((a, b) => Number(b.own) - Number(a.own));
  return scored[0]?.e || null;
}

export function contactLinks(html, pageUrl) {
  const links = new Set();
  for (const m of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const [, href, text] = m;
    if (!/contact|nous-joindre|coordonn|rendez-vous|rdv|infos-pratiques/i.test(href + ' ' + text)) continue;
    try {
      const u = new URL(href, pageUrl);
      if (u.protocol.startsWith('http') && base(u.hostname) === base(new URL(pageUrl).hostname)) links.add(u.href);
    } catch { /* ignore bad links */ }
  }
  return [...links].slice(0, 3);
}
