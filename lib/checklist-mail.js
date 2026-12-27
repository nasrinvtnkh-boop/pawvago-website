import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { hit, clientIp } from './rate-limit.js';

const site = 'https://www.pawvago.com';
const copy = {
  en: ['Your free pet travel checklist','Dog','Cat','Weigh your pet with the carrier. Confirm dimensions and a pet space on every flight.','Check pet tickets, carrier and muzzle rules with each train operator.','Plan water and rest stops and secure your pet in the car.','Ask your vet about identification, vaccination dates and travel fitness.','Check entry documents and deadlines for the destination, transit and return with the authorities.','Preparation guide only. Recheck before departure.','Confirm optional PawVago tips and offers within 48 hours','Unsubscribe','If you did not request this, ignore this message.'],
  fr: ['Votre liste de voyage gratuite','Chien','Chat','Pesez votre animal avec son sac. Vérifiez les dimensions et réservez sa place sur chaque vol.','Vérifiez billet, sac et muselière auprès de chaque compagnie ferroviaire.','Prévoyez des pauses, de l’eau et un dispositif de retenue adapté.','Consultez votre vétérinaire pour l’identification, les vaccins et l’aptitude au voyage.','Vérifiez les documents et délais officiels à destination, en transit et au retour.','Guide de préparation à revérifier avant le départ.','Confirmer les conseils et offres facultatifs de PawVago sous 48 h','Se désabonner','Ignorez ce message si vous ne l’avez pas demandé.'],
  fa: ['چک‌لیست رایگان سفر','سگ','گربه','حیوان و کیف را با هم وزن کنید. ابعاد و ظرفیت پذیرش را برای هر پرواز بررسی کنید.','شرایط بلیت، کیف و پوزه‌بند را از هر شرکت قطار بپرسید.','برای آب، توقف و مهار ایمن در خودرو برنامه‌ریزی کنید.','درباره شناسایی، واکسن و آمادگی سفر با دامپزشک مشورت کنید.','مدارک و مهلت‌های مقصد، ترانزیت و برگشت را با مراجع رسمی بررسی کنید.','این راهنمای آمادگی را پیش از سفر دوباره بررسی کنید.','تأیید عضویت اختیاری برای دریافت نکات و پیشنهادهای پاواگو تا ۴۸ ساعت','لغو عضویت','اگر درخواست نداده‌اید این ایمیل را نادیده بگیرید.']
};
let countries;
function buildMail(b, lang, secret, email) {
  countries ??= new Set(JSON.parse(readFileSync(process.cwd() + '/data/pet-policy-snapshot.json','utf8')).countries.map(c => c.code));
  const mode = ['air','rail','road'].indexOf(b.mode);
  if (!countries.has(b.from) || !countries.has(b.to) || !['dog','cat'].includes(b.species) || mode < 0) return null;
  const name = new Intl.DisplayNames([lang], {type:'region'});
  const c = copy[lang];
  const lines = [c[0],name.of(b.from)+' → '+name.of(b.to),c[b.species==='dog'?1:2],'','☐ '+c[3+mode],'☐ '+c[6]];
  if (b.from !== b.to) lines.push('☐ '+c[7]);
  lines.push('',c[8],site+'/#journey-lab');
  if (b.optIn === true) {
    // No pending addresses stored. Only the mailbox holder can confirm.
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm',key(secret),iv);
    const data = JSON.stringify([email,lang,Date.now()]);
    const token = Buffer.concat([iv,cipher.update(data),cipher.final(),cipher.getAuthTag()]).toString('base64url');
    const url = site+'/checklist-email.html#';
    lines.push('',c[9],url+'confirm/'+token,'',c[10],url+'stop/'+token);
  }
  lines.push('',c[11]);
  return {subject:'PawVago | '+c[0],textContent:lines.join('\n')};
}
const key = secret => createHmac('sha256',secret).update('checklist-consent-v1').digest();
function decode(token,secret) {
  if(typeof token !== 'string' || token.length>600) return null;
  try {
    const raw = Buffer.from(token,'base64url');
    const d = createDecipheriv('aes-256-gcm',key(secret),raw.subarray(0,12));
    d.setAuthTag(raw.subarray(-16));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(12,-16)),d.final()]).toString());
  } catch { return null; }
}

export async function checklistHandler(req,res,env=process.env,fetcher=fetch) {
  res.setHeader('Cache-Control','no-store');
  const finish = code => res.status(code).json({ok:code===200});
  if(req.method!=='POST') return finish(405);
  if(![site,'https://pawvago.com'].includes(req.headers.origin) || !/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return finish(403);
  const b = req.body || {};
  const {PV_AI_QUOTA_SECRET:secret,PV_AI_SUPABASE_URL:url,PV_AI_SUPABASE_ANON_KEY:anon,BREVO_API_KEY:apiKey} = env;
  if(!secret || !anon || !url) return finish(503);
  const limit = (id,max,seconds) => hit('checklist:'+id,max,seconds,env,fetcher);
  const hash = value => createHmac('sha256',secret).update(value).digest('hex');
  try {
    if(b.action==='confirm'||b.action==='stop') {
      const record = decode(b.token,secret);
      if(!record) return finish(400);
      const [email,lang,issued] = record;
      if(b.action==='confirm' && Date.now()-issued>172800000) return finish(410);
      const r = await fetcher(url+'/rest/v1/rpc/checklist_consent',{
        method:'POST',signal:AbortSignal.timeout(5000),
        headers:{apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
        body:JSON.stringify({p_secret:secret,p_action:b.action,p_email:email,p_lang:lang,p_issued:new Date(issued).toISOString()})
      });
      if(!r.ok) return finish(503);
      return finish((await r.json())===true?200:409);
    }
    if(b.action!=='request'||typeof b.email!=='string') return finish(400);
    const email = b.email.trim().toLowerCase();
    if(email.length>254 || !/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)) return finish(400);
    const lang = ['en','fr','fa'].includes(b.lang)?b.lang:'en';
    const mail = buildMail(b,lang,secret,email);
    if(!mail) return finish(400);
    if(!apiKey) return finish(503);
    if(!await limit('ip:'+hash(clientIp(req)),5,3600) ||
       !await limit('address:'+hash(email.replace(/\+[^@]*@/,'@')),2,86400) ||
       !await limit('total',20,86400)) return finish(429);
    const r = await fetcher('https://api.brevo.com/v3/smtp/email',{
      method:'POST',signal:AbortSignal.timeout(8000),
      headers:{'api-key':apiKey,'Content-Type':'application/json'},
      body:JSON.stringify({...mail,sender:{name:'PawVago',email:'contact@pawvago.com'},to:[{email}],headers:{'X-Mailin-track-click':'0','X-Mailin-track-open':'0'}})
    });
    return finish(r.ok?200:502);
  } catch { return finish(503); }
}
