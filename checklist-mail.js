(() => {
  const panel = document.getElementById('email-preference');
  const locale = (panel ? navigator.language : document.documentElement.lang).slice(0,2);
  const lang = ['fr','fa'].includes(locale) ? locale : 'en';
  const t = {
    en:['Email me my free pet travel checklist','Email address','Optional — I want PawVago travel tips and offers by email. I can unsubscribe anytime.','Send my checklist','Privacy','Request accepted. Check your inbox and spam folder.','To subscribe, confirm separately in the email.','Please try again later.','Confirm subscription','Unsubscribe','Subscription confirmed.','You are unsubscribed.','Invalid or expired link.','Working…','This one-time email includes your route and pet type.'],
    fr:['Recevoir ma liste de voyage gratuite par e-mail','Adresse e-mail','Facultatif — Je souhaite recevoir les conseils et offres de PawVago par e-mail. Désinscription à tout moment.','Recevoir ma liste','Confidentialité','Demande acceptée. Vérifiez vos e-mails et indésirables.','Pour vous abonner, confirmez dans le message reçu.','Veuillez réessayer plus tard.','Confirmer mon abonnement','Me désabonner','Abonnement confirmé.','Désabonnement confirmé.','Lien invalide ou expiré.','En cours…','Cet e-mail ponctuel inclut le trajet et le type d’animal.'],
    fa:['دریافت رایگان چک‌لیست سفر با ایمیل','نشانی ایمیل','اختیاری — مایلم نکات سفر و پیشنهادهای پاواگو را با ایمیل دریافت کنم. هر زمان می‌توانم لغو کنم.','ارسال چک‌لیست','حریم خصوصی','درخواست پذیرفته شد. صندوق ورودی و هرزنامه را بررسی کنید.','برای عضویت، لینک داخل ایمیل را جداگانه تأیید کنید.','لطفاً بعداً دوباره تلاش کنید.','تأیید عضویت','لغو عضویت','عضویت تأیید شد.','عضویت لغو شد.','لینک نامعتبر یا منقضی است.','در حال پردازش…','این ایمیل یک‌باره شامل مسیر و نوع حیوان است.']
  }[lang];
  async function post(data,button,status,success) {
    button.disabled = true;
    status.textContent = t[13];
    try {
      const r = await fetch('/api/route?action=checklist-mail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(r.ok && (await r.json()).ok) {
        status.textContent = success;
        button.hidden = true;
        return true;
      }
      status.textContent = panel && [400,410,409].includes(r.status) ? t[12] : t[7];
    } catch { status.textContent = t[7]; }
    button.disabled = false;
  }
  if(panel) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang==='fa'?'rtl':'ltr';
    const [action,token] = location.hash.slice(1).split('/');
    history.replaceState(null,'',location.pathname);
    const button = panel.querySelector('button'), status = panel.querySelector('p');
    if(!['confirm','stop'].includes(action)||!token) { status.textContent=t[12]; return; }
    button.textContent = t[action==='confirm'?8:9];
    button.hidden = false;
    button.onclick = () => post({action,token},button,status,t[action==='confirm'?10:11]);
    return;
  }
  window.pvChecklistMail = (root,trip) => {
    const box = document.createElement('details');
    box.className = 'pv-checklist-mail';
    box.style.cssText = 'background:#eef9f7;color:#163d38;border:1px solid #bfdfda;border-radius:16px;padding:1rem;margin:1rem 0';
    box.innerHTML = '<summary style="cursor:pointer;font-weight:700">'+t[0]+'</summary>'+
      '<form style="display:grid;gap:.8rem;margin-top:1rem"><small>'+t[14]+' · <a href="'+(lang==='fr'?'/confidentialite.html':'/privacy.html')+'" target="_blank" rel="noopener">'+t[4]+'</a></small>'+
      '<label>'+t[1]+'<input style="display:block;width:100%;box-sizing:border-box;font-size:16px;padding:.7rem;border:1px solid #699691;border-radius:10px" type="email" dir="ltr" autocomplete="email" required maxlength="254"></label>'+
      '<label><input style="width:auto" type="checkbox"> '+t[2]+'</label>'+
      '<button style="border:0;background:#04675f;color:white;border-radius:2rem;padding:.8rem;cursor:pointer">'+t[3]+'</button></form><div role="status"></div>';
    const form = box.querySelector('form');
    form.onsubmit = async event => {
      event.preventDefault();
      event.stopPropagation();
      const [address,choice,button] = form.elements;
      if(button.disabled) return;
      const optIn = choice.checked;
      if(await post({...trip,action:'request',lang,email:address.value,optIn},button,box.querySelector('[role=status]'),t[5]+(optIn?' '+t[6]:''))) form.remove();
    };
    const docs = root.querySelector('.pvj-doc-pack');
    if(docs) docs.before(box); else root.append(box);
  };
})();
