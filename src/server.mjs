import { pathToFileURL } from 'node:url';
import { createServer } from 'node:http';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { openIntake, webhookAdapter } from './integration.mjs';
const reply=(res,status,body)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body)+'\n');};
async function parse(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw Object.assign(new Error(),{status:415});
  if(Number(req.headers['content-length'])>16384){req.resume();throw Object.assign(new Error(),{status:413});}
  let size=0;const parts=[];
  for await(const chunk of req){size+=chunk.length;if(size>16384){throw Object.assign(new Error(),{status:413});}parts.push(chunk);}
  try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw Object.assign(new Error(),{status:400});}
}
export async function startServer({dir,adapter,port=8787}){
  await mkdir(dir,{recursive:true,mode:0o700});const lockPath=join(dir,'.lock');const lock=await open(lockPath,'wx',0o600);
  let intake;
  try{intake=await openIntake(join(dir,'state.json'),adapter);}catch(e){await lock.close();await unlink(lockPath);throw e;}
  const server=createServer(async(req,res)=>{
    try{
      if(req.headers.origin || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))return reply(res,403,{error:'Local CLI requests only'});
      if(req.method==='GET'&&req.url==='/status')return reply(res,200,await intake.snapshot());
      if(req.method==='POST'&&req.url==='/requests'){
        const r=await intake.submit(await parse(req));return reply(res,r.outcome==='invalid'?422:r.outcome==='conflict'?409:!r.complete?503:r.outcome==='accepted'?201:200,r);
      }
      if(req.method==='POST'&&req.url==='/reconcile'){
        const body=await parse(req);const r=await intake.reconcile(body?.id,body?.action);return reply(res,!r?409:r.complete?200:503,r||{error:'No uncertain delivery or invalid action'});
      }
      reply(res,404,{error:'Not found'});
    }catch(e){if(!res.headersSent&&!res.destroyed)reply(res,e.status||500,{error:e.status?'Invalid HTTP request':'Internal error; inspect local state'});}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});}catch(e){await lock.close();await unlink(lockPath);throw e;}
  return {url:`http://127.0.0.1:${server.address().port}`,close:async()=>{await new Promise(resolve=>server.close(resolve));await intake.drain();await lock.close();await unlink(lockPath);}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const adapter=webhookAdapter({sheetsUrl:process.env.SHEETS_WEBHOOK_URL,telegramUrl:process.env.TELEGRAM_WEBHOOK_URL,secret:process.env.FLOW_WEBHOOK_SECRET});
    const server=await startServer({dir:'integration-output',adapter,port:Number(process.env.PORT||8787)});
    console.log(`Local demo ready: ${server.url} (synthetic data only)`);
    let closing=false;for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{if(closing)return;closing=true;await server.close();});
  }catch{console.error('Cannot start: check .env, port and integration-output lock/state.');process.exitCode=1;}
}
