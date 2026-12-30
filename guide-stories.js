(() => {
  const form = document.querySelector('[data-trip-form]');
  if (!form) return;
  const preview = form.querySelector('[data-preview]');
  const fr = document.documentElement.lang === 'fr';
  const month = form.elements.month;
  const now = new Date();
  month.max = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  form.addEventListener('input', () => {
    preview.hidden = true;
    for (const el of form.elements) el.setCustomValidity('');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const field of form.querySelectorAll('[required]')) {
      if (!field.value.trim() || (field === month && field.value > month.max) ||
          (field.name === 'story' && field.value.trim().length < 20)) {
        field.setCustomValidity(fr ? 'Vérifiez cette réponse.' : 'Check this answer.');
        field.reportValidity();
        return;
      }
    }
    const body = [form.dataset.destination, ...Array.from(form.querySelectorAll('label'), label => {
      const field = label.querySelector('input,select,textarea');
      return field.type === 'checkbox' ? label.textContent.trim() :
        label.firstChild.textContent + ' — ' + field.value.trim();
    })].join('\n\n');
    preview.querySelector('textarea').value = body;
    preview.querySelector('a').href = 'mailto:contact@pawvago.com?subject=' +
      encodeURIComponent('PawVago | ' + form.dataset.destination) + '&body=' + encodeURIComponent(body);
    preview.hidden = false;
    preview.querySelector('textarea').focus();
  });
  form.hidden = false;
})();
