// Local contract simulation; never calls n8n, Google or Telegram.
import { createServer } from 'node:http';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './server.mjs';
import { webhookAdapter } from './integration.mjs';
const dir=await mkdtemp(join(tmpdir(),'holubov-demo-'));
const secret='synthetic-local-mock-key-1234';const rows=new Map(),messages=[];
const mock=createServer(async(req,res)=>{
 if(req.headers['x-flow-secret']!==secret){res.writeHead(401);return res.end();}
 const chunks=[];for await(const c of req)chunks.push(c);const body=JSON.parse(Buffer.concat(chunks));const stage=req.url.slice(1);
 if(stage==='sheets')rows.set(body.row.id,body.row);else if(stage==='telegram')messages.push(body.text);else{res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,stage,id:body.row?.id||body.id}));
});
let app;
try{
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${mock.address().port}`;
 app=await startServer({dir,port:0,adapter:webhookAdapter({sheetsUrl:base+'/sheets',telegramUrl:base+'/telegram',secret})});
 const batch=JSON.parse(await readFile(new URL('../examples/requests.json',import.meta.url),'utf8'));
 console.log('MOCK MODE — real local HTTP, simulated n8n/Sheets/Telegram destinations');
 for(let pass=1;pass<=2;pass++){
  console.log(`Pass ${pass}`);
  for(const body of batch){const r=await fetch(app.url+'/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const result=await r.json();console.log(`${r.status} ${result.id} ${result.outcome} ${result.delivery?JSON.stringify(result.delivery):result.reason}`);}
  console.log('Destination totals:',JSON.stringify({simulatedSheetRows:rows.size,simulatedTelegramMessages:messages.length}));
 }
 console.log('Example simulated notification:\n'+messages[0]);
}finally{if(app)await app.close();await new Promise(r=>mock.close(r));await rm(dir,{recursive:true,force:true});}
