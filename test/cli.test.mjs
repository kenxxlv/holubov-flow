import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
const sample=fileURLToPath(new URL('../examples/requests.json',import.meta.url));
test('CLI writes persistent reports, safely replays, updates status, and refuses an existing lock',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'holubov-flow-'));
 const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
 const read=async f=>JSON.parse(await readFile(join(dir,f),'utf8'));
 try {
  assert.equal(run(sample,dir).status,0);assert.equal((await read('registry.json')).length,3);assert.equal((await read('report.json')).counts.accepted,3);
  assert.equal(run(sample,dir).status,0);assert.equal((await read('report.json')).counts.accepted,0);assert.equal((await read('registry.json')).length,3);
  assert.equal(run('--status',dir,'DEMO-001','completed').status,0);assert.equal((await read('report.json')).statusCounts.completed,1);
  assert.ok((await readFile(join(dir,'report.html'),'utf8')).includes('Logistics intake report'));
  await writeFile(join(dir,'.lock'),'');assert.notEqual(run(sample,dir).status,0);assert.equal((await read('registry.json')).length,3);
 } finally {await rm(dir,{recursive:true,force:true});}
});
