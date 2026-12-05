/* PawVago subscriptions through Stripe Checkout and the Stripe Customer Portal.
 *
 * Card numbers never reach PawVago: customers pay on Stripe-hosted pages, and the only
 * billing data stored here is the Stripe customer id, subscription id, status and period end.
 *
 * Off by default. PV_BILLING_MODE=test uses Stripe test keys only. Live mode additionally
 * requires PV_BILLING_RELEASE_APPROVED=true and an sk_live_ key, so a misconfiguration can
 * never take a real payment by accident.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const env = process.env;
const TIMEOUT = 10000;
const STRIPE_VERSION = '2025-04-30.basil';
const BLOCKING = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'];
const WEBHOOK_EVENTS = new Set([
  'checkout.session.completed', 'checkout.session.async_payment_succeeded',
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'customer.subscription.paused', 'customer.subscription.resumed', 'invoice.paid', 'invoice.payment_failed',
]);

export const mode = () => (['test', 'live'].includes(env.PV_BILLING_MODE) ? env.PV_BILLING_MODE : 'off');
const origin = () => env.PV_BILLING_ORIGIN;
const pageUrl = query => new URL('billing.html' + query, origin()).href;
const fail = (code, message) => Object.assign(new Error(message), { code });

export function ready() {
  const m = mode();
  if (m === 'off') return false;
  if (m === 'live' && env.PV_BILLING_RELEASE_APPROVED !== 'true') return false;
  if (!String(env.STRIPE_SECRET_KEY || '').startsWith(m === 'test' ? 'sk_test_' : 'sk_live_')) return false;
  let url;
  try { url = new URL(origin()); } catch { return false; }
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username) return false;
  return Boolean(env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET && env.SUPABASE_URL &&
    env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY);
}

async function call(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw fail(502, 'Billing service unavailable. Please try again.');
  return response.status === 204 ? null : response.json();
}

function stripe(path, body, idempotencyKey) {
  const headers = { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Stripe-Version': STRIPE_VERSION };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  return call('https://api.stripe.com/v1/' + path,
    { method: body ? 'POST' : 'GET', headers, ...(body ? { body: new URLSearchParams(body) } : {}) });
}

// stripe_billing is server-only (no anon/authenticated grants); the service role key stays in Vercel.
function billingTable(query, body, method = 'GET') {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return call(env.SUPABASE_URL + '/rest/v1/stripe_billing?' + query, {
    method,
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
      Prefer: 'return=representation,resolution=merge-duplicates' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

const byUser = id => 'user_id=eq.' + encodeURIComponent(id) + '&mode=eq.' + mode();
const byCustomer = id => 'customer_id=eq.' + encodeURIComponent(id) + '&mode=eq.' + mode();
const rowFor = async id => (await billingTable(byUser(id)))[0];

export async function currentUser(req) {
  const token = req.headers?.authorization;
  if (typeof token !== 'string' || token.length > 8192 || !/^Bearer [A-Za-z0-9._-]+$/.test(token)) {
    throw fail(401, 'Sign in first.');
  }
  const response = await fetch(env.SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: token }, signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw fail(401, 'Your session expired. Please sign in again.');
  const user = await response.json();
  if (!user?.id) throw fail(401, 'Sign in first.');
  if (!user.email_confirmed_at) throw fail(403, 'Confirm your email before subscribing.');
  return { ...user, token };
}

// Free founder access from the launch campaign keeps working alongside paid plans.
// Read with the user's own token, so RLS ("Read own subscription") does the scoping.
async function founderAccess(user) {
  const rows = await call(env.SUPABASE_URL + '/rest/v1/subscriptions?select=status,starts_at,ends_at', {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: user.token },
  }).catch(() => []);
  const now = Date.now();
  return Array.isArray(rows) && rows.some(r => r.status === 'active' &&
    (!r.starts_at || Date.parse(r.starts_at) <= now) && (!r.ends_at || Date.parse(r.ends_at) > now));
}

const isActive = row => Boolean(row && ['active', 'trialing'].includes(row.status) &&
  row.period_end && Date.parse(row.period_end) > Date.now());

async function ensureCustomer(user) {
  const existing = await rowFor(user.id);
  if (existing) return existing;
  const customer = await stripe('customers',
    { email: user.email || '', 'metadata[pawvago_user_id]': user.id }, 'pv-customer-' + mode() + '-' + user.id);
  return (await billingTable('on_conflict=user_id,mode',
    { user_id: user.id, mode: mode(), customer_id: customer.id }, 'POST'))[0];
}

// Stripe is the source of truth: always re-read the subscription instead of trusting event payloads.
export async function refresh(row) {
  const list = await stripe('subscriptions?customer=' + encodeURIComponent(row.customer_id) + '&status=all&limit=100');
  const subs = (list.data || []).filter(s => s.items?.data?.some(i => i.price?.id === env.STRIPE_PRICE_ID));
  const sub = subs.find(s => s.status === 'active') || subs.find(s => BLOCKING.includes(s.status)) || subs[0];
  const item = sub?.items.data.find(i => i.price?.id === env.STRIPE_PRICE_ID);
  const end = item?.current_period_end || sub?.current_period_end;
  const values = {
    subscription_id: sub?.id || null, status: sub?.status || 'none',
    period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: Boolean(sub?.cancel_at_period_end), updated_at: new Date().toISOString(),
  };
  await billingTable(byUser(row.user_id), values, 'PATCH');
  return { ...values, active: isActive(values), customer: true };
}

/** Used by paid features. No-op while billing is off, so nothing changes for users today. */
export async function requireSubscription(req) {
  if (mode() === 'off') return;
  if (!ready()) throw fail(503, 'Subscriptions are not available right now.');
  const user = await currentUser(req);
  if (isActive(await rowFor(user.id)) || await founderAccess(user)) return;
  throw fail(402, 'An active PawVago subscription is required.');
}

async function rawBody(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 512 * 1024) throw fail(413, 'Payload too large');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export function verifySignature(payload, header, secret = env.STRIPE_WEBHOOK_SECRET, now = Date.now() / 1000) {
  const parts = String(header || '').split(',').map(p => p.split('='));
  const t = parts.find(p => p[0] === 't')?.[1];
  if (!/^\d+$/.test(t || '') || Math.abs(now - Number(t)) > 300) return false;
  const expected = createHmac('sha256', secret).update(t + '.').update(payload).digest();
  return parts.filter(p => p[0] === 'v1' && /^[a-f0-9]{64}$/i.test(p[1] || ''))
    .some(p => timingSafeEqual(expected, Buffer.from(p[1], 'hex')));
}

async function handleWebhook(req, res) {
  const payload = await rawBody(req);
  if (!verifySignature(payload, req.headers['stripe-signature'])) throw fail(400, 'Invalid signature');
  let event;
  try { event = JSON.parse(payload.toString('utf8')); } catch { throw fail(400, 'Invalid payload'); }
  if (event.livemode !== (mode() === 'live')) throw fail(400, 'Wrong billing mode');
  if (WEBHOOK_EVENTS.has(event.type)) {
    const customerId = event.data?.object?.customer;
    if (typeof customerId === 'string' && /^cus_[A-Za-z0-9]+$/.test(customerId)) {
      const row = (await billingTable(byCustomer(customerId)))[0];
      if (row) await refresh(row);
    }
  }
  return res.status(200).json({ received: true });
}

async function checkout(user, body, res) {
  if (body?.accept !== true) throw fail(400, 'Accept the subscription terms first.');
  if (body?.immediate !== true) throw fail(400, 'Confirm that you want access to start straight away.');
  if (await founderAccess(user)) throw fail(409, 'Your founder access is already active.');
  const price = await stripe('prices/' + encodeURIComponent(env.STRIPE_PRICE_ID));
  if (!price.active || price.livemode !== (mode() === 'live') || price.currency !== 'eur' ||
    price.unit_amount !== 500 || price.recurring?.interval !== 'month' || price.recurring?.interval_count !== 1) {
    throw fail(503, 'Subscription price unavailable.');
  }
  const row = await ensureCustomer(user);
  const state = await refresh(row);
  if (BLOCKING.includes(state.status)) throw fail(409, 'Manage your existing subscription instead.');
  const open = await stripe('checkout/sessions?customer=' + encodeURIComponent(row.customer_id) + '&status=open&limit=10');
  const pending = (open.data || []).find(s => s.mode === 'subscription' && s.url);
  if (pending) return res.status(200).json({ url: pending.url });
  const fields = {
    mode: 'subscription', customer: row.customer_id, client_reference_id: user.id,
    'line_items[0][price]': env.STRIPE_PRICE_ID, 'line_items[0][quantity]': '1',
    'consent_collection[terms_of_service]': 'required',
    'subscription_data[metadata][pawvago_user_id]': user.id,
    'metadata[immediate_access_consent]': 'true',
    success_url: pageUrl('?result=success'), cancel_url: pageUrl('?result=cancel'),
  };
  if (env.PV_STRIPE_AUTOMATIC_TAX === 'true') {
    fields['automatic_tax[enabled]'] = 'true';
    fields['customer_update[address]'] = 'auto';
  }
  const session = await stripe('checkout/sessions', fields,
    'pv-checkout-' + mode() + '-' + user.id + '-' + Math.floor(Date.now() / 60000));
  return res.status(200).json({ url: session.url });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!ready()) return res.status(503).json({ error: 'Subscriptions are not available yet.', mode: mode() });
  try {
    if (req.headers['stripe-signature']) return await handleWebhook(req, res);
    const user = await currentUser(req);
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { throw fail(400, 'Invalid request'); } }
    const action = body?.action;
    if (action === 'status') {
      const row = await rowFor(user.id);
      const founder = await founderAccess(user);
      const state = row ? await refresh(row) : { active: false, status: 'none', customer: false };
      return res.status(200).json({ mode: mode(), founder, ...state, active: state.active || founder });
    }
    if (action === 'checkout') return await checkout(user, body, res);
    if (action === 'portal') {
      const row = await rowFor(user.id);
      if (!row) throw fail(404, 'No billing account yet.');
      const portal = await stripe('billing_portal/sessions', { customer: row.customer_id, return_url: pageUrl('') });
      return res.status(200).json({ url: portal.url });
    }
    throw fail(400, 'Unknown action');
  } catch (error) {
    if (!error.code) console.error('PawVago billing error', error.name);
    return res.status(error.code || 500).json({ error: error.code ? error.message : 'Billing service unavailable.' });
  }
}
