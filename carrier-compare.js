/* Filter the published table in place. No network request or personal data. */
(() => {
  'use strict';
  const form = document.getElementById('pvc-check');
  if (!form) return;
  const fr = document.documentElement.lang === 'fr';
  const fa = document.documentElement.lang === 'fa';
  const fields = [...form.querySelectorAll('input')];
  const unit = form.querySelector('select');
  const status = document.getElementById('pvc-status');
  const evidence = document.querySelector('[data-pv-evidence]');
  const rows = [...document.querySelectorAll('#carrier-table tbody tr')].map(row => ({
    row,
    limit: Number(row.querySelector('[data-pvc-max]').dataset.pvcMax),
    options: [...row.querySelectorAll('[data-pvc-size]')].map(el => ({
      el, size: el.dataset.pvcSize.split(',').map(Number)
    }))
  }));
  function announce(text) {
    status.textContent = text;
    evidence.dispatchEvent(new Event('pv:comparison'));
  }
  function clear() {
    for (const {row, options} of rows) {
      row.hidden = false;
      for (const {el} of options) el.classList.remove('pvc-fit');
    }
    for (const field of fields) field.setCustomValidity('');
    announce('');
  }
  form.addEventListener('reset', clear);
  form.addEventListener('input', clear);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const measurements = [];
    for (const field of fields) {
      const raw = field.value.trim().replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[٫,]/g, '.');
      const value = Number(raw);
      if (!/^\d+(?:\.\d+)?$/.test(raw) || value <= 0) {
        field.setCustomValidity(fa ? 'عدد مثبت وارد کنید.' : fr ? 'Indiquez une mesure positive.' : 'Enter a positive measurement.');
        field.reportValidity();
        return;
      }
      measurements.push(value);
    }
    const bag = measurements.map(n => unit.value === 'in' ? n * 2.54 : n);
    const total = bag.reduce((sum, n) => sum + n, 0);
    let count = 0;
    for (const {row, options, limit} of rows) {
      let fit = false;
      for (const {el, size} of options) {
        const match = (!limit || total <= limit + 1e-8) && bag.every((n, i) => n <= size[i] + 1e-8);
        el.classList.toggle('pvc-fit', match);
        if (match) fit = true;
      }
      row.hidden = !fit;
      if (fit) count++;
    }
    const label = measurements.map(n => n.toLocaleString(fa ? 'fa' : fr ? 'fr' : 'en', { maximumFractionDigits: 5 })).join(' × ');
    const suffix = fa ? (unit.value === 'in' ? 'اینچ' : 'سانتی‌متر') : fr && unit.value === 'in' ? 'pouces' : unit.value;
    const note = fa ? `${count} از ${rows.length} فقط از نظر اندازه؛ وزن و شرایط پرواز را جدا بررسی کنید.` : fr
      ? `${count} sur ${rows.length} selon les dimensions seules. Vérifiez le poids et les conditions du vol.`
      : `${count} of ${rows.length} by size alone. Check weight and flight conditions separately.`;
    announce(`${label} ${suffix} — ${note}`);
  });
  form.hidden = false;
})();
