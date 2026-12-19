(() => {
  // PawVago AI travel agent widget. The agent (api/travel-assistant.js) checks PawVago's reviewed
  // airline, entry and rail data with tools and returns the checks it ran and its sources.
  // Every dynamic text goes through textContent; only https links are made clickable.
  const root=document.createElement('section');
  root.className='pv-ai-widget';
  root.innerHTML=`<button class="pv-ai-toggle" type="button" aria-expanded="false" aria-controls="pv-ai-panel">✦ Ask PawVago AI</button><div id="pv-ai-panel" class="pv-ai-panel" hidden><div class="pv-ai-head"><strong>PawVago AI Travel Agent</strong><button type="button" class="pv-ai-close" aria-label="Close assistant">×</button></div><p class="pv-ai-note" dir="auto">Checks PawVago's reviewed airline, border and rail data. Always confirm with the airline and official authorities before booking.</p><div class="pv-ai-messages" role="log" aria-live="polite"><p class="pv-ai-message pv-ai-bot" dir="auto">Hi! Where are you travelling from and to, when, and with which dog or cat?</p></div><form class="pv-ai-form"><label class="pv-ai-sr" for="pv-ai-input">Ask a travel question</label><input id="pv-ai-input" maxlength="1500" placeholder="Ask about travelling with your pet…" dir="auto" required><button type="submit">Send</button></form></div>`;
  document.body.appendChild(root);
  const toggle=root.querySelector('.pv-ai-toggle'), panel=root.querySelector('.pv-ai-panel'), close=root.querySelector('.pv-ai-close'),form=root.querySelector('form'),input=root.querySelector('input'),messages=root.querySelector('.pv-ai-messages');
  const history=[];
  function open(value){panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));if(value)input.focus();}
  toggle.addEventListener('click',()=>open(panel.hidden));close.addEventListener('click',()=>open(false));

  const httpsUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch(_){return null;}};
  function link(href,text){
    const a=document.createElement('a');
    a.href=href;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';
    return a;
  }
  // Plain text with https:// URLs turned into links (no HTML is ever parsed from the reply).
  function fillText(node,value){
    const text=String(value);
    node.textContent='';
    let last=0;
    for(const m of text.matchAll(/https:\/\/[^\s<>"'()[\]{}]+/g)){
      const raw=m[0].replace(/[.,;:!?]+$/,''), href=httpsUrl(raw);
      if(!href)continue;
      node.append(text.slice(last,m.index),link(href,raw));
      last=m.index+raw.length;
    }
    node.append(text.slice(last));
  }
  function append(role,content){const p=document.createElement('p');p.className='pv-ai-message '+(role==='user'?'pv-ai-user':'pv-ai-bot');p.dir='auto';p.textContent=content;messages.appendChild(p);messages.scrollTop=messages.scrollHeight;return p;}
  // The checks the agent ran and the official sources it used, under its reply.
  function details(data){
    const steps=Array.isArray(data.steps)?data.steps.filter(s=>s&&typeof s.label==='string').slice(0,6):[];
    const sources=Array.isArray(data.sources)?data.sources.map(s=>({title:String(s?.title||''),href:httpsUrl(s?.url)})).filter(s=>s.href).slice(0,8):[];
    if(!steps.length&&!sources.length)return;
    const box=document.createElement('div');box.className='pv-ai-details';box.dir='auto';
    if(steps.length){
      const ul=document.createElement('ul');ul.className='pv-ai-steps';ul.setAttribute('aria-label','Checks done');
      for(const s of steps){const li=document.createElement('li');li.textContent=s.label;ul.appendChild(li);}
      box.appendChild(ul);
    }
    if(sources.length){
      const title=document.createElement('p');title.className='pv-ai-sources-title';title.textContent='Sources';
      const ul=document.createElement('ul');ul.className='pv-ai-sources';
      for(const s of sources){const li=document.createElement('li');li.appendChild(link(s.href,s.title||s.href));ul.appendChild(li);}
      box.append(title,ul);
    }
    messages.appendChild(box);
  }

  form.addEventListener('submit',async e=>{
    e.preventDefault();const message=input.value.trim();if(!message)return;
    append('user',message);input.value='';input.disabled=true;form.querySelector('button').disabled=true;
    const pending=append('assistant','Checking PawVago data…');
    pending.setAttribute('aria-busy','true');
    try{
      const session=typeof sb!=='undefined'&&sb?(await sb.auth.getSession()).data.session:null;
      if(!session){document.getElementById('loginBtn')?.click();throw Error('Please log in to use PawVago AI.');}
      const lang=/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(document.documentElement.lang||'')?document.documentElement.lang:'';
      const response=await fetch('/api/travel-assistant',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({message,history,lang})});
      const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Service unavailable');
      const reply=typeof data.reply==='string'&&data.reply.trim()?data.reply:'Please try again.';
      fillText(pending,reply);details(data);
      history.push({role:'user',content:message},{role:'assistant',content:reply});
      if(history.length>8)history.splice(0,history.length-8);
    }catch(err){pending.textContent=err.message||'Service unavailable. Please try again.';}
    finally{pending.removeAttribute('aria-busy');input.disabled=false;form.querySelector('button').disabled=false;input.focus();messages.scrollTop=messages.scrollHeight;}
  });
})();
