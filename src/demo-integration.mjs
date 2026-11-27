import { readFile } from 'node:fs/promises';
const batch=JSON.parse(await readFile(new URL('../examples/requests.json',import.meta.url),'utf8'));
const url=process.env.FLOW_LOCAL_URL||'http://127.0.0.1:8787';
for(const [i,body] of batch.entries()){
  const r=await fetch(url+'/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  console.log(JSON.stringify({row:i+1,http:r.status,...await r.json()}));
  if(r.status>=500){console.error('External delivery incomplete; inspect status before continuing.');process.exitCode=1;break;}
}
console.log('Final state:',await (await fetch(url+'/status')).json());
