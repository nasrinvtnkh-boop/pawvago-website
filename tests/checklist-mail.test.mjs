import test from 'node:test';
import assert from 'node:assert/strict';
import {checklistHandler} from '../lib/checklist-mail.js';

test('checklist, opt-in and withdrawal stay separate',async()=>{
  const env = {PV_AI_SUPABASE_URL:'https://example.invalid',PV_AI_SUPABASE_ANON_KEY:'test',PV_AI_QUOTA_SECRET:'a'.repeat(72),BREVO_API_KEY:'mock'};
  const headers = {origin:'https://www.pawvago.com','content-type':'application/json'};
  const input = {email:'test@example.invalid',action:'request',species:'dog',mode:'air',from:'FR',to:'CA',lang:'fr'};
  const calls = [];
  let allowed = true;
  async function mock(url,o) {
    calls.push([url,JSON.parse(o.body)]);
    return Response.json(allowed);
  }
  async function send(body,h=headers,fetcher=mock){
    const res = {setHeader(){},status(code){this.code=code;return this;},json(){return this.code;}};
    return checklistHandler({method:'POST',headers:h,body},res,env,fetcher);
  }
  assert.equal(await send(input,{...headers,origin:'https://example.invalid'}),403);
  assert.equal(await send({...input,to:'<script>'}),400);
  assert.equal(await send({...input,email:'bad@host.test\nBcc: extra'}),400);
  assert.equal(calls.length,0);
  assert.equal(await send(input),200);
  assert.match(calls.at(-1)[1].textContent,/France → Canada/);
  assert.doesNotMatch(calls.at(-1)[1].textContent,/confirm\//);
  assert.equal(await send({...input,optIn:true}),200);
  const token = calls.at(-1)[1].textContent.match(/#confirm\/(\S+)/)[1];
  assert.equal(calls.some(([url])=>url.endsWith('checklist_consent')),false);
  assert.equal(await send({action:'confirm',token:token.slice(2)}),400);
  assert.equal(await send({action:'confirm',token}),200);
  assert.equal(calls.at(-1)[1].p_email,input.email);
  const now=Date.now;
  try {
    Date.now=()=>now()+49*3600000;
    assert.equal(await send({action:'confirm',token}),410);
    assert.equal(await send({action:'stop',token}),200);
    assert.equal(calls.at(-1)[1].p_action,'stop');
  } finally { Date.now=now; }
  allowed=false;
  assert.equal(await send(input),429);
  assert.equal(await send(input,headers,async()=>{throw Error('offline');}),503);
  assert.equal(calls.filter(([url])=>url.includes('brevo')).length,2);
});
