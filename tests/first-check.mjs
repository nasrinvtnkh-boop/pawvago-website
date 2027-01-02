import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
for(const lang of ['en','fr','fa']){
  const controls=[];
  const element=()=>({style:{},setAttribute(){},append(){},addEventListener(k,f){this[k]=f},value:'',setCustomValidity(){},classList:{toggle(){},remove(){}}});
  const fields=[element(),element(),element()];
  const form=Object.assign(element(),{querySelectorAll:()=>fields,querySelector:()=>({value:'cm'})});
  const rows=['KLM','Air France','Other'].map((textContent,i)=>Object.assign(element(),{
    cells:[{textContent}],querySelector:()=>({dataset:{pvcMax:''}}),
    querySelectorAll:()=>[Object.assign(element(),{dataset:{pvcSize:[44+i*2,30,25].join(',')}})]}));
  const document={documentElement:{lang},getElementById:id=>id==='pvc-check'?form:{querySelector:()=>null},
    querySelectorAll:()=>rows,querySelector:()=>({dispatchEvent(){}}),createElement:k=>{const el=element();if(k==='input')controls.push(el);return el}};
  vm.runInNewContext(read('carrier-compare.js'),{document,Event});
  const search=controls[0], visible=()=>rows.map(r=>!r.hidden);
  search.value='KLM، Air France';search.input();
  assert.deepEqual(visible(),[true,true,false]);
  fields.forEach((f,i)=>f.value=['45','30','25'][i]);
  form.submit({preventDefault(){}});
  assert.deepEqual(visible(),[false,true,false]);
  search.value='klm';search.input();
  assert.deepEqual(visible(),[false,false,false]);
  form.reset();assert.deepEqual(visible(),[true,true,true]);
}
const js=read('journey.js');
const hook=js.slice(js.indexOf('  // Only keep a known campaign'),js.indexOf('  const render = (onComplete'));
for(const [query,id,session,expected] of [['instagram','a','a','instagram'],['private','a','a','unknown'],['google',null,null,null],['reddit','a','b',null]]){
  const calls=[];
  const sb={auth:{getSession:async()=>({data:{session:{user:{id:session}}}})},rpc:async(k,p)=>{calls.push([k,p.p_channel]);return {}}};
  await vm.runInNewContext(hook+'\nsubmittedCheck()()', {sb,user:id?{id}:null,location:{search:'?utm_source='+query},URLSearchParams});
  assert.deepEqual(calls,expected?[['record_first_trip_check',expected]]:[]);
}
console.log('Carrier comparison and signed-in measurement tests passed');
