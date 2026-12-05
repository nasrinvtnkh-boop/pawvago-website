/* Subscription page. Payment happens on Stripe; this page only asks the PawVago API for Stripe links. */
(() => {
  const config = window.PAWVAGO_CONFIG || {};
  const $ = id => document.getElementById(id);
  const show = text => { $('billingStatus').textContent = text; };
  const client = window.supabase?.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  if (!client) { show('The account service is unavailable. Please try again later.'); return; }
  const BLOCKING = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'];
  let state = null;

  async function call(action) {
    const { data } = await client.auth.getSession();
    if (!data.session) { $('loginLink').hidden = false; throw new Error('Log in to see your membership.'); }
    const response = await fetch('/api/billing', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, accept: $('accept').checked, immediate: $('immediate').checked }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'Membership service unavailable.');
    return body;
  }

  function updateButtons() {
    const busy = !state || BLOCKING.includes(state.status) || state.founder;
    $('checkout').disabled = busy || !$('accept').checked || !$('immediate').checked;
    $('portal').disabled = !state?.customer;
  }

  function describe(s) {
    if (s.founder) return 'Your founder membership is active.';
    if (s.active) return s.cancel_at_period_end
      ? 'Your membership is active until ' + new Date(s.period_end).toLocaleDateString() + ', then it ends.'
      : 'Your membership is active.';
    if (s.status === 'past_due' || s.status === 'unpaid') return 'Your last payment failed. Update your card in Manage membership.';
    return 'You do not have a membership yet.';
  }

  async function load() {
    const result = new URLSearchParams(location.search).get('result');
    try {
      state = await call('status');
      $('testBadge').hidden = state.mode !== 'test';
      show(result === 'success' && !state.active ? 'Payment received. Your membership is being activated…' : describe(state));
      if (result === 'cancel' && !state.active) show('Checkout cancelled. No payment was taken.');
    } catch (error) { state = null; show(error.message); }
    updateButtons();
  }

  async function go(action) {
    $('checkout').disabled = $('portal').disabled = true;
    show('Opening Stripe…');
    try {
      const { url } = await call(action);
      const target = new URL(url);
      if (target.protocol !== 'https:' || !/(^|\.)stripe\.com$/.test(target.hostname)) throw new Error('Unexpected payment link.');
      location.assign(target.href);
    } catch (error) { show(error.message); updateButtons(); }
  }

  $('accept').addEventListener('change', updateButtons);
  $('immediate').addEventListener('change', updateButtons);
  $('checkout').addEventListener('click', () => go('checkout'));
  $('portal').addEventListener('click', () => go('portal'));
  load();
})();
