// Pre-sale interest form for /verified-trip-file. Insert-only table, no payment.
(() => {
  const form = document.getElementById('tripPackForm');
  const note = document.getElementById('tripPackNote');
  if (!form) return;
  const cfg = window.PAWVAGO_CONFIG || {};
  let client = null;
  const sb = () => client || (client = window.supabase?.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
  const say = (text, ok) => { note.textContent = text; note.style.color = ok ? '#2F6B3A' : '#A33A2B'; };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form);
    if (String(fd.get('website') || '')) return; // bot trap
    const email = String(fd.get('email') || '').trim().toLowerCase();
    const route = String(fd.get('route') || '').trim().slice(0, 120) || null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
      say('Please enter a valid email address.', false);
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const c = sb();
      if (!c) throw new Error('Supabase client unavailable');
      const { error } = await c.from('trip_pack_interest').insert({ email, route, lang: (navigator.language || '').slice(0, 8) || null });
      if (error) throw error;
      say("You're on the list. We'll email you when the Verified Trip File opens.", true);
      btn.textContent = "You're in ✓";
    } catch (err) {
      console.error('PawVago trip pack interest:', err);
      say('Something went wrong. Please try again or write to contact@pawvago.com.', false);
      btn.disabled = false;
    }
  });
})();
