/* Find a public business email on a business's own website (homepage + contact page). Pure helpers. */
import { emailKind } from './places-core.mjs';

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const FREE = /^(gmail|googlemail|yahoo|hotmail|outlook|live|orange|wanadoo|free|sfr|laposte|icloud|me|aol|gmx|protonmail|neuf|bbox)\./i;
// Data-protection / legal / technical mailboxes are not business contacts: never cold-email them.
const NOT_CONTACT = /^(dpo|rgpd|gdpr|privacy|dataprotection|data-protection|donnees|donneespersonnelles|cnil|legal|juridique|abuse|webmaster|postmaster|noreply|no-reply|unsubscribe)[@._-]/i;
const SKIP = /(example|sentry|wixpress|domain|email|yourdomain|votre|test|pawvago)\.|\.(png|jpe?g|gif|svg|webp)$/i;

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
    if (!SKIP.test(e) && !NOT_CONTACT.test(e)) out.add(e);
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

/** Pick the best business address found on the business's own website:
    generic on own domain > generic elsewhere > other non-personal address (e.g. cliniqueveto75@gmail.com).
    Never returns an address that looks like a person's name (prenom.nom@). */
export function pickEmail(emails, siteHost) {
  const rank = e => {
    const k = classify(e, siteHost);
    if (k === 'personal' || !k) return -1;
    const own = siteHost && base(e.split('@')[1]) === base(siteHost);
    return (k === 'generic' ? 2 : 0) + (own ? 1 : 0);
  };
  const best = emails.map(e => ({ e, r: rank(e) })).filter(x => x.r >= 0).sort((a, b) => b.r - a.r)[0];
  return best?.e || null;
}

export function contactLinks(html, pageUrl) {
  const links = new Set();
  for (const m of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const [, href, text] = m;
    if (!/contact|nous-joindre|coordonn|rendez-vous|rdv|infos-pratiques|mentions|legal|l[ée]gales|a-propos|about|qui-sommes|equipe|clinique/i.test(href + ' ' + text)) continue;
    try {
      const u = new URL(href, pageUrl);
      if (u.protocol.startsWith('http') && base(u.hostname) === base(new URL(pageUrl).hostname)) links.add(u.href);
    } catch { /* ignore bad links */ }
  }
  // Contact pages first, then legal notices / about pages.
  return [...links].sort((a, b) => Number(!/contact|joindre|coordonn/i.test(a)) - Number(!/contact|joindre|coordonn/i.test(b))).slice(0, 5);
}
