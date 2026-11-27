import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { startServer } from '../src/server.mjs';
import { webhookAdapter, sheetRow } from '../src/integration.mjs';
const valid={id:'DEMO-101',customer:'Example',origin:'Batumi',destination:'Tbilisi',weightKg:100,email:'demo@example.com'};
async function fixture(t){
  const dir=await mkdtemp(join(tmpdir(),'flow-'));const calls=[];const sheet=new Map(),messages=[];const flags={sheetFail:false,telegramFail:false,wrongAck:false};
  const mock=createServer(async(req,res)=>{
    const chunks=[];for await(const c of req)chunks.push(c);const body=JSON.parse(Buffer.concat(chunks));const stage=req.url.slice(1);calls.push(stage);
    assert.equal(req.headers['x-flow-secret'],'synthetic-test-key-1234567890');
    if(stage==='sheets'){sheet.set(body.row.id,body.row);if(flags.sheetFail){res.writeHead(500);return res.end('failure after write');}}
    else{messages.push(body.text);if(flags.telegramFail){res.writeHead(500);return res.end('failure after send');}}
    res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,stage,id:flags.wrongAck?'WRONG':body.row?.id||body.id}));
  });await new Promise(r=>mock.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${mock.address().port}`;
  const adapter=webhookAdapter({sheetsUrl:base+'/sheets',telegramUrl:base+'/telegram',secret:'synthetic-test-key-1234567890'});
  let app=await startServer({dir,adapter,port:0});
  t.after(async()=>{if(app)await app.close();await new Promise(r=>mock.close(r));await rm(dir,{recursive:true,force:true});});
  const post=async(body,path='/requests')=>{const r=await fetch(app.url+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,...await r.json()};};
  return {calls,sheet,messages,flags,post,dir,url:()=>app.url,restart:async(mutator)=>{await app.close();app=null;if(mutator)await mutator(join(dir,'state.json'));app=await startServer({dir,adapter,port:0});}};
}
test('HTTP end-to-end success, normalized duplicate, conflict and invalid input',async t=>{
 const f=await fixture(t);assert.equal((await f.post(valid)).status,201);assert.equal((await f.post({...valid,id:' demo-101 ',weightKg:'100'})).outcome,'duplicate');
 assert.equal((await f.post({...valid,weightKg:101})).status,409);assert.equal((await f.post({...valid,id:'BAD-1',weightKg:-1})).status,422);assert.deepEqual(f.calls,['sheets','telegram']);assert.equal(f.sheet.size,1);assert.equal(f.messages.length,1);assert.ok(!f.messages[0].includes(valid.email));
});
test('sheet fails after remote write; identical replay safely upserts and sends once',async t=>{
 const f=await fixture(t);f.flags.sheetFail=true;assert.equal((await f.post(valid)).status,503);assert.deepEqual(f.calls,['sheets']);f.flags.sheetFail=false;await f.restart();assert.equal((await f.post(valid)).status,200);assert.equal(f.sheet.size,1);assert.deepEqual(f.calls,['sheets','sheets','telegram']);
});
test('Telegram ambiguous failure persists across restart; no automatic resend; reconcile delivered',async t=>{
 const f=await fixture(t);f.flags.telegramFail=true;assert.equal((await f.post(valid)).delivery.telegram,'uncertain');await f.restart();assert.equal((await f.post(valid)).status,503);assert.equal(f.messages.length,1);assert.equal((await f.post({id:valid.id,action:'delivered'},'/reconcile')).status,200);assert.equal((await f.post(valid)).status,200);assert.equal(f.messages.length,1);
});
test('explicit Telegram retry only after operator decision',async t=>{
 const f=await fixture(t);f.flags.telegramFail=true;await f.post(valid);f.flags.telegramFail=false;assert.equal((await f.post({id:valid.id,action:'retry'},'/reconcile')).status,200);assert.equal(f.messages.length,2);assert.equal(f.sheet.size,1);
});
test('crash while sending becomes uncertain on restart',async t=>{
 const f=await fixture(t);await f.post(valid);await f.restart(async p=>{const s=JSON.parse(await readFile(p));s.deliveries[valid.id].telegram='sending';await writeFile(p,JSON.stringify(s));});assert.equal((await f.post(valid)).delivery.telegram,'uncertain');assert.equal(f.messages.length,1);
});
test('wrong acknowledgement fails closed',async t=>{const f=await fixture(t);f.flags.wrongAck=true;assert.equal((await f.post(valid)).status,503);assert.deepEqual(f.calls,['sheets']);});
test('concurrent identical submissions produce one delivery',async t=>{const f=await fixture(t);const rs=await Promise.all([f.post(valid),f.post(valid)]);assert.deepEqual(rs.map(x=>x.status).sort(),[200,201]);assert.equal(f.messages.length,1);});
test('malformed JSON, bad content-type and cross-site requests rejected',async t=>{const f=await fixture(t);const url=f.url()+'/requests';assert.equal((await fetch(url,{method:'POST',body:'{}'})).status,415);assert.equal((await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{'})).status,400);assert.equal((await fetch(url,{method:'POST',headers:{origin:'https://example.com','content-type':'application/json'},body:JSON.stringify(valid)})).status,403);assert.equal(f.calls.length,0);});
test('spreadsheet formula protection and insecure config rejection',()=>{assert.equal(sheetRow({...valid,customer:'=IMPORTXML("x")'}).customer,"'=IMPORTXML(\"x\")");assert.throws(()=>webhookAdapter({sheetsUrl:'http://example.com',telegramUrl:'http://127.0.0.1',secret:'synthetic-test-key-1234567890'}));});
