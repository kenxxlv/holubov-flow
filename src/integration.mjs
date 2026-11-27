import { processBatch } from './workflow.mjs';
import { readFile, writeFile, rename } from 'node:fs/promises';

// Prefix dangerous spreadsheet text, even if the receiver uses USER_ENTERED mode.
const cell = s => /^[\s\u0000-\u001f]*[=+\-@]/.test(s) ? "'" + s : s;
export function sheetRow(row) {
  return { id:row.id, customer:cell(row.customer), origin:cell(row.origin),
    destination:cell(row.destination), weightKg:row.weightKg, email:cell(row.email),
    status:row.status, createdAt:row.createdAt };
}
export function summary(row) {
  return `HOLUBOV FLOW | Synthetic demo\nNew request: ${row.id}\n${row.origin} → ${row.destination}\nWeight: ${row.weightKg} kg\nStatus: ${row.status}`;
}
export function webhookAdapter({sheetsUrl, telegramUrl, secret, timeoutMs=12000}) {
  if (!secret || secret.length < 24) throw new Error('Set a webhook secret of at least 24 characters');
  for (const url of [sheetsUrl,telegramUrl]) {
    const u = new URL(url);
    if (u.username || u.password || u.search || u.hash || !(u.protocol==='https:' || (u.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(u.hostname)))) throw new Error('Webhook URL must use HTTPS or local HTTP without embedded credentials/query');
  }
  async function send(url,payload,stage,id) {
    const r = await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-flow-secret':secret},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(timeoutMs)});
    if (!r.ok) throw new Error('Webhook returned non-success');
    const receipt = await r.json();
    if (receipt.ok!==true || receipt.stage!==stage || receipt.id!==id) throw new Error('Missing matching acknowledgement');
  }
  return { sheets: row=>send(sheetsUrl,{row:sheetRow(row)},'sheets',row.id),
    telegram: row=>send(telegramUrl,{id:row.id,text:summary(row)},'telegram',row.id) };
}
export async function openIntake(path,adapter) {
  let state;
  try { state=JSON.parse(await readFile(path,'utf8')); } catch(e) { if(e.code!=='ENOENT') throw e; state={registry:[],deliveries:{}}; }
  processBatch([],state.registry);
  if (!state.deliveries || Object.keys(state.deliveries).length!==state.registry.length) throw new Error('Invalid delivery registry');
  for(const row of state.registry) {
    const d=Object.hasOwn(state.deliveries,row.id) && state.deliveries[row.id];
    if(!d || !['pending','sent'].includes(d.sheets) || !['pending','sending','uncertain','sent'].includes(d.telegram) || (d.sheets!=='sent' && d.telegram!=='pending')) throw new Error('Invalid delivery state');
    if(d.telegram==='sending') d.telegram='uncertain';
  }
  // Null prototype prevents inherited property collisions (e.g. IDs resembling object keys).
  state.deliveries=Object.assign(Object.create(null),state.deliveries);
  async function save(){const tmp=path+'.tmp';await writeFile(tmp,JSON.stringify(state,null,2)+'\n',{mode:0o600});await rename(tmp,path);}
  await save();
  // Serialize intake and retries; never concurrently write a spreadsheet from this instance.
  let queue=Promise.resolve();
  const serial=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;};
  let storageFailed=false;
  async function persist(){try{await save();}catch(e){storageFailed=true;throw e;}}
  function ready(){if(storageFailed) throw new Error('Storage failed; restart after inspecting state');}
  async function deliver(row){
    const d=state.deliveries[row.id];
    if(d.sheets==='pending'){
      try{await adapter.sheets(row);}catch{return;}
      d.sheets='sent';await persist();
    }
    if(d.telegram==='pending'){
      // Write before the non-idempotent external side effect. On crash, delivery is uncertain.
      d.telegram='sending';await persist();
      try{await adapter.telegram(row);}catch{d.telegram='uncertain';await persist();return;}
      d.telegram='sent';await persist();
    }
  }
  function result(id,outcome){const d=state.deliveries[id];return {id,outcome,delivery:{...d},complete:d.sheets==='sent'&&d.telegram==='sent'};}
  return {
    submit: raw=>serial(async()=>{
      ready();const next=processBatch([raw],state.registry);const r=next.report.results[0];
      if(r.outcome==='invalid'||r.outcome==='conflict')return {id:r.id,outcome:r.outcome,reason:r.reason,complete:false};
      if(r.outcome==='accepted'){state.registry=next.registry;state.deliveries[r.id]={sheets:'pending',telegram:'pending'};await persist();}
      await deliver(state.registry.find(row=>row.id===r.id));return result(r.id,r.outcome);
    }),
    reconcile: (id,action)=>serial(async()=>{
      ready();const row=state.registry.find(r=>r.id===id);const d=state.deliveries[id];
      if(!row||!d||d.telegram!=='uncertain'||!['delivered','retry'].includes(action))return null;
      d.telegram=action==='delivered'?'sent':'pending';await persist();
      if(action==='retry')await deliver(row);return result(id,'reconciled');
    }),
    snapshot: ()=>serial(async()=>({registryTotal:state.registry.length,deliveries:state.registry.map(r=>({id:r.id,...state.deliveries[r.id]}))})),
    drain: ()=>queue
  };
}
