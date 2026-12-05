import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
const billing = await import('../api/billing.js');
const handler = billing.default;

const ENV = {
  PV_BILLING_MODE: 'test', PV_BILLING_ORIGIN: 'https://preview.pawvago.test', STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_PRICE_ID: 'price_5eur', STRIPE_WEBHOOK_SECRET: 'whsec_test', SUPABASE_URL: 'https://db.test',
  SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
};
const KEYS = [...Object.keys(ENV), 'PV_BILLING_RELEASE_APPROVED', 'PV_STRIPE_AUTOMATIC_TAX'];

function response() {
  return { code: 0, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.code = n; return this; }, json(v) { this.body = v; return this; } };
}
const ok = body => ({ ok: true, status: 200, json: async () => body });
const future = Math.floor(Date.now() / 1000) + 86400 * 20;

/** Fake Stripe + Supabase. `state` lets each test shape the world; `calls` records every request. */
function world(overrides = {}) {
  const state = { user: { id: 'u1', email: 'a@b.c', email_confirmed_at: '2026-01-01' }, founder: [],
    rows: [], subs: [], price: { id: 'price_5eur', active: true, livemode: false, currency: 'eur', unit_amount: 500,
      recurring: { interval: 'month', interval_count: 1 } }, ...overrides };
  const calls = [];
  const fetch = async (url, init = {}) => {
    url = String(url); calls.push({ url, init });
    if (url.endsWith('/auth/v1/user')) return state.user ? ok(state.user) : { ok: false, status: 401 };
    if (url.includes('/rest/v1/subscriptions')) return ok(state.founder);
    if (url.includes('/rest/v1/stripe_billing')) {
      if (init.method === 'POST') { const row = JSON.parse(init.body); state.rows.push(row); return ok([row]); }
      if (init.method === 'PATCH') { Object.assign(state.rows[0], JSON.parse(init.body)); return ok([state.rows[0]]); }
      return ok(state.rows);
    }
    if (url.includes('api.stripe.com/v1/customers')) return ok({ id: 'cus_1' });
    if (url.includes('api.stripe.com/v1/subscriptions')) return ok({ data: state.subs });
    if (url.includes('api.stripe.com/v1/prices/')) return ok(state.price);
    if (url.includes('api.stripe.com/v1/checkout/sessions?')) return ok({ data: [] });
    if (url.endsWith('api.stripe.com/v1/checkout/sessions')) return ok({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    if (url.includes('billing_portal/sessions')) return ok({ url: 'https://billing.stripe.com/p/session/1' });
    throw new Error('unexpected request ' + url);
  };
  return { state, calls, fetch };
}

async function run(env, w, fn) {
  const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
  const originalFetch = global.fetch;
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  global.fetch = w.fetch;
  try { return await fn(); } finally {
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
const post = (body, token = 'Bearer good.token') => ({ method: 'POST', headers: { authorization: token }, body });

test('billing is off by default and never calls Stripe', async () => {
  const w = world();
  await run({}, w, async () => {
    const res = response(); await handler(post({ action: 'checkout', accept: true, immediate: true }), res);
    assert.equal(res.code, 503); assert.equal(w.calls.length, 0);
    await billing.requireSubscription(post({})); // no-op while off
  });
});

test('live mode needs an explicit release approval and a live key', async () => {
  await run({ ...ENV, PV_BILLING_MODE: 'live', STRIPE_SECRET_KEY: 'sk_live_x' }, world(), async () => assert.equal(billing.ready(), false));
  await run({ ...ENV, PV_BILLING_MODE: 'live', STRIPE_SECRET_KEY: 'sk_test_x', PV_BILLING_RELEASE_APPROVED: 'true' }, world(), async () => assert.equal(billing.ready(), false));
  await run({ ...ENV, PV_BILLING_MODE: 'test', STRIPE_SECRET_KEY: 'sk_live_x' }, world(), async () => assert.equal(billing.ready(), false));
  await run({ ...ENV, PV_BILLING_ORIGIN: 'http://insecure.test' }, world(), async () => assert.equal(billing.ready(), false));
  await run(ENV, world(), async () => assert.equal(billing.ready(), true));
});

test('unauthenticated and unconfirmed users cannot start a checkout', async () => {
  const w = world();
  await run(ENV, w, async () => {
    const a = response(); await handler(post({ action: 'checkout' }, 'Bearer bad token'), a);
    assert.equal(a.code, 401); assert.equal(w.calls.length, 0);
  });
  const w2 = world({ user: { id: 'u1', email: 'a@b.c', email_confirmed_at: null } });
  await run(ENV, w2, async () => {
    const b = response(); await handler(post({ action: 'checkout', accept: true, immediate: true }), b);
    assert.equal(b.code, 403); assert.ok(!w2.calls.some(c => c.url.includes('stripe.com')));
  });
});

test('checkout requires both consents before any Stripe call', async () => {
  for (const body of [{ action: 'checkout' }, { action: 'checkout', accept: true }, { action: 'checkout', immediate: true }]) {
    const w = world();
    await run(ENV, w, async () => {
      const res = response(); await handler(post(body), res);
      assert.equal(res.code, 400); assert.ok(!w.calls.some(c => c.url.includes('stripe.com')));
    });
  }
});

test('a wrong price in Stripe blocks checkout', async () => {
  const w = world({ price: { id: 'price_5eur', active: true, livemode: false, currency: 'eur', unit_amount: 5000, recurring: { interval: 'month', interval_count: 1 } } });
  await run(ENV, w, async () => {
    const res = response(); await handler(post({ action: 'checkout', accept: true, immediate: true }), res);
    assert.equal(res.code, 503);
    assert.ok(!w.calls.some(c => c.url.endsWith('/v1/checkout/sessions') && c.init.method === 'POST'));
  });
});

test('checkout opens a Stripe-hosted page with terms consent and no card data on PawVago', async () => {
  const w = world();
  await run(ENV, w, async () => {
    const res = response(); await handler(post({ action: 'checkout', accept: true, immediate: true }), res);
    assert.equal(res.code, 200); assert.match(res.body.url, /^https:\/\/checkout\.stripe\.com\//);
    const create = w.calls.find(c => c.url.endsWith('/v1/checkout/sessions') && c.init.method === 'POST');
    const fields = new URLSearchParams(create.init.body);
    assert.equal(fields.get('consent_collection[terms_of_service]'), 'required');
    assert.equal(fields.get('success_url'), 'https://preview.pawvago.test/billing.html?result=success');
    assert.equal(fields.get('client_reference_id'), 'u1');
    assert.ok(create.init.headers['Idempotency-Key']);
    const stored = JSON.stringify(w.state.rows);
    assert.ok(!/card|pan|cvc|number/i.test(stored));
  });
});

test('an existing subscription cannot be bought twice', async () => {
  const w = world({ rows: [{ user_id: 'u1', mode: 'test', customer_id: 'cus_1' }],
    subs: [{ id: 'sub_1', status: 'active', items: { data: [{ price: { id: 'price_5eur' }, current_period_end: future }] } }] });
  await run(ENV, w, async () => {
    const res = response(); await handler(post({ action: 'checkout', accept: true, immediate: true }), res);
    assert.equal(res.code, 409);
  });
});

function signedWebhook(event, secret = 'whsec_test', t = Math.floor(Date.now() / 1000)) {
  const body = Buffer.from(JSON.stringify(event));
  const sig = createHmac('sha256', secret).update(t + '.').update(body).digest('hex');
  const req = Readable.from([body]); req.method = 'POST'; req.headers = { 'stripe-signature': `t=${t},v1=${sig}` };
  return req;
}

test('webhooks need a valid, fresh Stripe signature and the right mode', async () => {
  const event = { type: 'customer.subscription.updated', livemode: false, data: { object: { customer: 'cus_1' } } };
  const w = world({ rows: [{ user_id: 'u1', mode: 'test', customer_id: 'cus_1' }],
    subs: [{ id: 'sub_1', status: 'active', items: { data: [{ price: { id: 'price_5eur' }, current_period_end: future }] } }] });
  await run(ENV, w, async () => {
    const forged = response(); await handler(signedWebhook(event, 'whsec_wrong'), forged); assert.equal(forged.code, 400);
    const stale = response(); await handler(signedWebhook(event, 'whsec_test', Math.floor(Date.now() / 1000) - 3600), stale); assert.equal(stale.code, 400);
    const live = response(); await handler(signedWebhook({ ...event, livemode: true }), live); assert.equal(live.code, 400);
    assert.equal(w.state.rows[0].status, undefined);
    const good = response(); await handler(signedWebhook(event), good);
    assert.equal(good.code, 200); assert.equal(w.state.rows[0].status, 'active');
  });
});

test('paid AI features need an active subscription or founder access', async () => {
  const req = post({});
  await run(ENV, world(), async () => {
    await assert.rejects(billing.requireSubscription(req), e => e.code === 402);
  });
  await run(ENV, world({ rows: [{ user_id: 'u1', mode: 'test', customer_id: 'cus_1', status: 'active',
    period_end: new Date(Date.now() + 86400000).toISOString() }] }), async () => {
    await billing.requireSubscription(req);
  });
  await run(ENV, world({ rows: [{ user_id: 'u1', mode: 'test', customer_id: 'cus_1', status: 'active',
    period_end: new Date(Date.now() - 1000).toISOString() }] }), async () => {
    await assert.rejects(billing.requireSubscription(req), e => e.code === 402);
  });
  await run(ENV, world({ founder: [{ status: 'active', starts_at: null, ends_at: null }] }), async () => {
    await billing.requireSubscription(req);
  });
});

test('the customer portal only opens for an existing billing account', async () => {
  await run(ENV, world(), async () => {
    const res = response(); await handler(post({ action: 'portal' }), res); assert.equal(res.code, 404);
  });
  await run(ENV, world({ rows: [{ user_id: 'u1', mode: 'test', customer_id: 'cus_1' }] }), async () => {
    const res = response(); await handler(post({ action: 'portal' }), res);
    assert.equal(res.code, 200); assert.match(res.body.url, /^https:\/\/billing\.stripe\.com\//);
  });
});
