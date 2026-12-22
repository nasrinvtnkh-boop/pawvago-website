/* Voluntary export of the visible public guide. No model request, session access or storage. */
(() => {
  'use strict';
  const mount = document.querySelector('[data-pv-brief]');
  const content = document.querySelector('[data-pv-evidence]');
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  if (!mount || !content || !canonical || new URL(canonical).origin !== 'https://www.pawvago.com') return;
  const fr = document.documentElement.lang === 'fr';
  const copy = fr ? {
    title: 'Préparer une question pour ChatGPT',
    hint: 'Relisez le texte, copiez-le puis collez-le dans ChatGPT. La question demande une réponse fondée uniquement sur cet extrait de PawVago. Aucun envoi automatique.',
    btn: 'Copier la question et l’extrait',
    label: 'Texte à copier',
    done: 'Texte copié. Vous pouvez le coller dans votre conversation.',
    manual: 'Le texte est sélectionné. Utilisez la commande Copier de votre appareil.',
    intro: 'Pour cette réponse, utilise uniquement l’extrait de PawVago ci-dessous. Cite son lien. Signale les informations manquantes et les points à confirmer avant de réserver. Ne déduis pas que le voyage est autorisé.',
    airline: 'Quelles limites et démarches dois-je vérifier pour mon animal sur cette compagnie ?',
    country: 'Peux-tu organiser les formalités indiquées dans ce guide en une liste de vérifications avant mon départ ?',
    carrier: 'Explique cette comparaison de dimensions et ce que je dois encore vérifier auprès de la compagnie.',
    heading: 'Extrait du guide PawVago',
    reviewed: 'Date de vérification'
  } : {
    title: 'Prepare a question for ChatGPT',
    hint: 'Review the text, copy it and paste it into ChatGPT. The question asks for an answer based only on this PawVago excerpt. Nothing is sent automatically.',
    btn: 'Copy question and excerpt',
    label: 'Text to copy',
    done: 'Copied. You can paste the text into your chat.',
    manual: 'Text selected. Use the Copy command on your device.',
    intro: 'For this answer, use only the PawVago excerpt below. Cite its link. Flag missing details and what still needs confirmation before booking. Do not infer travel approval.',
    airline: 'Which limits and steps should I check with this airline for my pet?',
    country: 'Can you turn the entry requirements in this guide into a pre-departure checklist?',
    carrier: 'Explain this carrier size comparison and what I still need to check with the airline.',
    heading: 'PawVago guide excerpt',
    reviewed: 'Review date'
  };
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const panel = make('details');
  panel.className = 'pvb';
  const box = make('textarea');
  box.readOnly = true;
  box.rows = 7;
  box.spellcheck = false;
  box.setAttribute('aria-label', copy.label);
  const button = make('button', copy.btn);
  button.type = 'button';
  button.className = 'pvp-btn';
  const status = make('p');
  status.setAttribute('role', 'status');
  panel.append(make('summary', copy.title), make('p', copy.hint), box, button, status);
  mount.append(panel);

  // Only the designated public facts and the canonical URL. No location query,
  // tracking tags, form inputs, profile data, scripts or unrelated link lists.
  const plain = el => el.textContent.replace(/\s+/g, ' ').trim();
  function preview() {
    if (!panel.open) return;
    const lines = [];
    for (const el of content.querySelectorAll('p, h2, h3, li, dt')) {
      if (el.closest('[hidden], [data-pv-skip]')) continue;
      if (el.tagName === 'DT') {
        const value = el.nextElementSibling;
        if (value?.tagName === 'DD') lines.push(plain(el) + ' — ' + plain(value));
      } else lines.push((el.tagName === 'LI' ? '• ' : '') + plain(el));
    }
    const kind = mount.dataset.pvBrief;
    const review = mount.dataset.review;
    const comparison = document.getElementById('pvc-status');
    if (kind === 'carrier' && comparison?.textContent) lines.push(plain(comparison));
    box.value = [
      copy[kind], copy.intro, '', copy.heading, plain(document.querySelector('main h1')),
      canonical, ...(review ? [copy.reviewed + ' · ' + review] : []), '', ...lines
    ].join('\n');
    status.textContent = '';
  }
  panel.addEventListener('toggle', preview);
  content.addEventListener('pv:comparison', preview);
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(box.value);
      status.textContent = copy.done;
    } catch {
      box.focus();
      box.select();
      box.setSelectionRange(0, box.value.length);
      status.textContent = copy.manual;
    }
  });
})();
