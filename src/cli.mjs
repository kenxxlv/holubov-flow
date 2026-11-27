import { readFile, mkdir, writeFile, rename, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { processBatch, updateStatus } from './workflow.mjs';
import { textReport, htmlReport } from './report.mjs';
const readJson = async p => JSON.parse(await readFile(p,'utf8'));
const atomicWrite = async (path, value) => { const temp = `${path}.${process.pid}.tmp`; await writeFile(temp,value,{mode:0o600}); await rename(temp,path); };
async function run() {
  const [input, dir='output', id, status] = process.argv.slice(2);
  if (!input || (input === '--status' && (!id || !status))) throw new Error('Usage: node src/cli.mjs INPUT.json [output-dir] | --status OUTPUT-DIR ID STATUS');
  await mkdir(dir,{recursive:true,mode:0o700});
  const lockPath = join(dir,'.lock');
  let lock;
  try { lock = await open(lockPath,'wx',0o600); } catch (e) { if(e.code==='EEXIST') throw new Error('Output directory is locked; check for a running process before removing a stale .lock'); throw e; }
  try {
    const path = join(dir,'registry.json');
    let registry;
    try { registry = await readJson(path); } catch(e) { if (e.code==='ENOENT') registry=[]; else throw e; }
    if (input === '--status') { processBatch([],registry); registry=updateStatus(registry,id,status); }
    const result = processBatch(input === '--status' ? [] : await readJson(input),registry);
    await atomicWrite(path,JSON.stringify(result.registry,null,2)+'\n');
    await atomicWrite(join(dir,'report.json'),JSON.stringify(result.report,null,2)+'\n');
    await atomicWrite(join(dir,'report.txt'),textReport(result.report));
    await atomicWrite(join(dir,'report.html'),htmlReport(result.report));
    process.stdout.write(textReport(result.report));
  } finally { await lock.close(); await unlink(lockPath); }
}
run().catch(e=>{console.error(`Workflow failed: ${e.message}`);process.exitCode=1;});
