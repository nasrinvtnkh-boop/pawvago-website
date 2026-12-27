// Sandbox only. Production is deliberately blocked.
const DB='https://zlwxnycvdihxnfsoobjl.supabase.co';
const PUBLIC='sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const env=()=>process.env;
async function json(url,options={}){
 const res=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});
 if(!res.ok) throw new Error('Upstream '+res.status);
 return res.json();
}
async function stripe(path,fields,key){
 const headers={Authorization:'Bearer '+env().STRIPE_TEST_SECRET_KEY,'Stripe-Version':'2024-06-20'};
 if(key)headers['Idempotency-Key']=key;
 if(fields)headers['Content-Type']='application/x-www-form-urlencoded';
 return json('https://api.stripe.com/v1/'+path,{method:fields?'POST':'GET',headers,...(fields?{body:new URLSearchParams(fields)}:{})});
}
async function db(path,body){
 const k=env().SUPABASE_SERVICE_ROLE_KEY;
 return json(DB+'/rest/v1/'+path,{method:body?'POST':'GET',headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const e=env();
 if(e.VERCEL_ENV!=='preview'||e.PAWVAGO_BILLING_TEST!=='1'||!/^sk_test_/.test(e.STRIPE_TEST_SECRET_KEY||'')||!e.STRIPE_TEST_PRICE_ID||!e.SUPABASE_SERVICE_ROLE_KEY||!e.PAWVAGO_BILLING_RETURN_URL)return res.status(503).json({error:'Sandbox billing is not configured. No payment will be taken.'});
 const authorization=req.headers.authorization;
 if(typeof authorization!=='string'||!/^Bearer [^\s]+$/.test(authorization))return res.status(401).json({error:'Sign in first.'});
 try{
  let user;
  try{user=await json(DB+'/auth/v1/user',{headers:{apikey:PUBLIC,Authorization:authorization}});}catch{return res.status(401).json({error:'Please sign in again.'});}
  if(!user.id||!user.email_confirmed_at)return res.status(403).json({error:'Confirm your email first.'});
  const action=req.body?.action;
  if(!['status','checkout','portal'].includes(action))return res.status(400).json({error:'Unknown action'});
  const grants=await db('subscriptions?select=plan,status,campaign_id,starts_at,ends_at&user_id=eq.'+encodeURIComponent(user.id));
  const now=Date.now();
  const founder=grants.some(g=>g.campaign_id==='founder_1000'&&g.status==='active'&&(!g.starts_at||Date.parse(g.starts_at)<=now)&&(!g.ends_at||Date.parse(g.ends_at)>now));
  const records=await db('billing_test_customers?select=stripe_customer_id&user_id=eq.'+encodeURIComponent(user.id));
  let customer=records[0]?.stripe_customer_id;
  if(action==='checkout'&&founder)return res.status(409).json({error:'Your founder access is already active.'});
  if(!customer&&action==='status')return res.json({active:founder,founder,test:true});
  if(!customer&&action==='portal')return res.status(404).json({error:'No billing account yet.'});
  if(!customer){
   const c=await stripe('customers',{email:user.email,'metadata[pawvago_user_id]':user.id},'pv-test-customer-'+user.id);
   customer=c.id;
   try{await db('billing_test_customers',{user_id:user.id,stripe_customer_id:customer});}catch{
    const existing=await db('billing_test_customers?select=stripe_customer_id&user_id=eq.'+encodeURIComponent(user.id));
    if(!existing[0])throw new Error('Mapping unavailable');
    customer=existing[0].stripe_customer_id;
   }
  }
  const origin=new URL(e.PAWVAGO_BILLING_RETURN_URL);
  if(origin.protocol!=='https:'||origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/billing-preview.html')throw new Error('Invalid return URL');
  if(action==='portal'){
   const session=await stripe('billing_portal/sessions',{customer,return_url:origin.href});
   return res.json({url:session.url});
  }
  const list=await stripe('subscriptions?customer='+encodeURIComponent(customer)+'&status=all&limit=100');
  const relevant=list.data.filter(s=>s.items.data.some(i=>i.price.id===e.STRIPE_TEST_PRICE_ID));
  const active=founder||relevant.some(s=>s.status==='active'&&!s.pause_collection);
  if(action==='status')return res.json({active,founder,test:true});
  if(relevant.some(s=>!['canceled','incomplete_expired'].includes(s.status)))return res.status(409).json({error:'Manage your existing subscription first.'});
  const price=await stripe('prices/'+encodeURIComponent(e.STRIPE_TEST_PRICE_ID));
  if(price.livemode||!price.active||price.currency!=='eur'||price.unit_amount!==500||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1)throw new Error('Wrong test price');
  const open=await stripe('checkout/sessions?customer='+encodeURIComponent(customer)+'&status=open&limit=100');
  const pending=open.data.find(s=>s.mode==='subscription'&&s.metadata?.pawvago_test==='1');
  if(pending?.url)return res.json({url:pending.url});
  const session=await stripe('checkout/sessions',{mode:'subscription',customer,'line_items[0][price]':price.id,'line_items[0][quantity]':'1','payment_method_types[0]':'card',client_reference_id:user.id,'metadata[pawvago_test]':'1',success_url:origin.href+'?result=success',cancel_url:origin.href+'?result=cancel'},'pv-test-checkout-'+user.id+'-'+Math.floor(now/1800000));
  return res.json({url:session.url});
 }catch(err){console.error('PawVago sandbox billing failure',err.message);return res.status(502).json({error:'Sandbox temporarily unavailable.'});}
}
