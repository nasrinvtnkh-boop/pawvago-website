import { createHmac, timingSafeEqual } from 'node:crypto';
const env=process.env;
const mode=()=>env.PV_BILLING_MODE || 'off';
const base=()=>env.PV_BILLING_ORIGIN;
const fail=(code,message)=>Object.assign(new Error(message),{code});
const ready=()=>['test','live'].includes(mode()) && (mode()!=='live'||env.PV_BILLING_RELEASE_APPROVED==='true') && env.STRIPE_SECRET_KEY?.startsWith(mode()==='test'?'sk_test_':'sk_live_') && env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.SUPABASE_ANON_KEY && /^https:\/\//.test(base()||'');
async function json(url,options={}){const r=await fetch(url,options);if(!r.ok)throw fail(502,'Billing service unavailable. Please try again.');return r.status===204?null:r.json();}
async function stripe(path,body,key){return json('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Stripe-Version':'2025-04-30.basil',...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:new URLSearchParams(body)}:{})});}
const db=(query,body,method='GET')=>json(env.SUPABASE_URL+'/rest/v1/stripe_billing?'+query,{method,headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',Prefer:'return=representation,resolution=merge-duplicates'},...(body?{body:JSON.stringify(body)}:{})});
async function currentUser(req){const token=req.headers.authorization;if(!/^Bearer [^ ]+$/.test(token||''))throw fail(401,'Sign in first.');const r=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:token}});if(!r.ok)throw fail(401,'Sign in again.');return r.json();}
const byUser=id=>'user_id=eq.'+encodeURIComponent(id)+'&mode=eq.'+mode();
const byCustomer=id=>'customer_id=eq.'+encodeURIComponent(id)+'&mode=eq.'+mode();
async function rowFor(id){return (await db(byUser(id)))[0];}
async function customer(u){let row=await rowFor(u.id);if(row)return row;const c=await stripe('customers',{'email':u.email||'','metadata[pawvago_user_id]':u.id},'pv-customer-'+mode()+'-'+u.id);return (await db('on_conflict=user_id,mode',{user_id:u.id,mode:mode(),customer_id:c.id},'POST'))[0];}
async function refresh(row){
 const data=await stripe('subscriptions?customer='+encodeURIComponent(row.customer_id)+'&status=all&limit=100');
 const subs=data.data.filter(s=>s.items.data.some(i=>i.price.id===env.STRIPE_PRICE_ID));
 const sub=subs.find(s=>s.status==='active')||subs.find(s=>['past_due','unpaid','incomplete','trialing','paused'].includes(s.status))||subs[0];
 const item=sub?.items.data.find(i=>i.price.id===env.STRIPE_PRICE_ID);
 const expiry=item?.current_period_end||sub?.current_period_end;
 const status=sub?.status||'none';
 const values={subscription_id:sub?.id||null,status,period_end:expiry?new Date(expiry*1000).toISOString():null,cancel_at_period_end:!!sub?.cancel_at_period_end,updated_at:new Date().toISOString()};
 await db(byUser(row.user_id),values,'PATCH');
 return {...values,active:status==='active'&&!!expiry&&expiry*1000>Date.now(),customer:true};
}
export async function checkBilling(req){
 if(mode()==='off')return;
 if(!ready())throw fail(503,'Billing is not configured.');
 const u=await currentUser(req),row=await rowFor(u.id);
 if(!row||!(await refresh(row)).active)throw fail(402,'An active PawVago subscription is required.');
 const quota=await json(env.SUPABASE_URL+'/rest/v1/rpc/consume_ai_quota',{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_user:u.id})});
 if(quota!==true)throw fail(429,'Daily AI request limit reached. Please try again tomorrow.');
}
async function raw(req){const chunks=[];let n=0;for await(const chunk of req){n+=Buffer.byteLength(chunk);if(n>1024*1024)throw fail(413,'Payload too large');chunks.push(Buffer.from(chunk));}return Buffer.concat(chunks);}
function verify(buf,header){const parts=String(header||'').split(',').map(x=>x.split('='));const t=parts.find(x=>x[0]==='t')?.[1];if(!/^\d+$/.test(t||'')||Math.abs(Date.now()/1000-Number(t))>300)return false;const expected=createHmac('sha256',env.STRIPE_WEBHOOK_SECRET).update(t+'.').update(buf).digest();return parts.filter(x=>x[0]==='v1'&&/^[a-f0-9]{64}$/i.test(x[1]||'')).some(x=>timingSafeEqual(expected,Buffer.from(x[1],'hex')));}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const webhook=!!req.headers['stripe-signature'];
 if(!ready())return res.status(503).json({error:'Subscription payments are not available yet.'});
 try{
  if(webhook){const buf=await raw(req);if(!verify(buf,req.headers['stripe-signature']))throw fail(400,'Invalid signature');const e=JSON.parse(buf.toString('utf8'));if(e.livemode!==(mode()==='live'))throw fail(400,'Wrong billing mode');
   if(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed'].includes(e.type)){const id=e.data.object.customer;if(typeof id==='string'){const row=(await db(byCustomer(id)))[0];if(row)await refresh(row);}}
   return res.status(200).json({received:true});
  }
  const u=await currentUser(req);const requestBody=typeof req.body==='string'?JSON.parse(req.body):req.body;const action=requestBody?.action;
  if(action==='status'){const row=await rowFor(u.id);return res.status(200).json({mode:mode(),...(row?await refresh(row):{active:false,status:'none',customer:false})});}
  if(action==='checkout'){
   if(requestBody?.accept!==true)throw fail(400,'Accept the subscription terms first.');
   const price=await stripe('prices/'+encodeURIComponent(env.STRIPE_PRICE_ID));
   if(!price.active||price.currency!=='eur'||price.unit_amount!==500||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1)throw fail(503,'Subscription price unavailable.');
   const row=await customer(u);const state=await refresh(row);
   if(['active','trialing','past_due','unpaid','incomplete','paused'].includes(state.status))throw fail(409,'Manage your existing subscription instead.');
   const open=await stripe('checkout/sessions?customer='+encodeURIComponent(row.customer_id)+'&status=open&limit=10');
   const existing=open.data.find(s=>s.mode==='subscription'&&s.url);if(existing)return res.status(200).json({url:existing.url});
   const s=await stripe('checkout/sessions',{mode:'subscription',customer:row.customer_id,'line_items[0][price]':env.STRIPE_PRICE_ID,'line_items[0][quantity]':'1','payment_method_types[0]':'card','consent_collection[terms_of_service]':'required',success_url:base()+'/billing.html?result=success',cancel_url:base()+'/billing.html?result=cancel','subscription_data[metadata][pawvago_user_id]':u.id},'pv-checkout-'+mode()+'-'+u.id+'-'+Math.floor(Date.now()/60000));
   return res.status(200).json({url:s.url});
  }
  if(action==='portal'){const row=await rowFor(u.id);if(!row)throw fail(404,'No billing account yet.');const p=await stripe('billing_portal/sessions',{customer:row.customer_id,return_url:base()+'/billing.html'});return res.status(200).json({url:p.url});}
  throw fail(400,'Unknown action');
 }catch(e){return res.status(e.code||500).json({error:e.code?e.message:'Billing service unavailable.'});}
}
