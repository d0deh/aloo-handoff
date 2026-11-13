import {afterEach,expect,it,vi} from 'vitest';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync,renameSync,readdirSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {acquireTaskLease,initializeTaskBudget,readTaskBudget,correctTaskBudgetLimit,LIVE_TASK_LIMIT,LIVE_TASK_SCOPE} from '../scripts/live-budget';
vi.mock('node:fs',async importOriginal=>{
 const actual=await importOriginal<typeof import('node:fs')>();
 return {...actual,renameSync:vi.fn(actual.renameSync)};
});
const actualFs=await vi.importActual<typeof import('node:fs')>('node:fs');
const directories:string[]=[];
function ledger(){const directory=mkdtempSync(join(tmpdir(),'alo-budget-test-'));directories.push(directory);return join(directory,'ledger.json');}
afterEach(()=>{
 vi.mocked(renameSync).mockReset().mockImplementation(actualFs.renameSync);
 const temporary=resolve(tmpdir())+sep;
 for(const directory of directories){if(!resolve(directory).startsWith(temporary))throw new Error('test cleanup outside temporary directory');rmSync(directory,{recursive:true,force:true});}
 directories.length=0;
});
it('requires explicit initialization and cannot reset an existing ledger',()=>{
 const path=ledger();expect(()=>acquireTaskLease(path)).toThrow('budget_missing');expect(existsSync(path+'.lock')).toBe(false);
 expect(initializeTaskBudget(path)).toEqual({scope:LIVE_TASK_SCOPE,used:0,limit:LIVE_TASK_LIMIT,remaining:LIVE_TASK_LIMIT});
 const lease=acquireTaskLease(path);const id=lease.reserve('baseline-1');lease.finish(id,'failed');lease.release();
 expect(()=>initializeTaskBudget(path)).toThrow('budget_already_initialized');expect(readTaskBudget(path).used).toBe(1);
});
it('fails closed from the wrong working directory without creating or resetting a ledger',()=>{
 const path=ledger(),directory=resolve(path,'..');mkdirSync(join(directory,'docs'));
 const budgetModule=pathToFileURL(resolve('scripts/live-budget.ts')).href;
 // If path anchoring regresses, deny access to the actual task ledger even in this test.
 const preload=`data:text/javascript,${encodeURIComponent(`import fs from 'node:fs';import {resolve,sep} from 'node:path';import {syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';process.loadEnvFile=()=>{throw new Error('env_file_forbidden')};for(const method of ['openSync','readFileSync','lstatSync','unlinkSync']){const original=fs[method];fs[method]=function(path,...args){if(String(path).includes('live-fix-budget.json')&&!resolve(String(path)).startsWith(resolve(process.cwd())+sep))throw new Error('test_ledger_path_escape');return original(path,...args);};}syncBuiltinESMExports();globalThis.fetch=()=>{throw new Error('network_forbidden')};Socket.prototype.connect=function(){throw new Error('network_forbidden')};`)}`;
 const code=`const {acquireTaskLease}=await import(${JSON.stringify(budgetModule)});try{const lease=acquireTaskLease();lease.release();process.exitCode=2;}catch(error){if(error.message!=='budget_missing')process.exitCode=3;}`;
 const child=spawnSync(process.execPath,['--experimental-strip-types','--import',preload,'--input-type=module','-e',code],{cwd:directory,encoding:'utf8',timeout:10000});
 expect(child.status,child.stderr).toBe(0);expect(child.stdout).toBe('');expect(readdirSync(join(directory,'docs'))).toEqual([]);
});
it('persists reservations before calls, counts failures and abandons without refunds across commands',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const id=lease.reserve('fixture-secret arbitrary transcript');
 expect(readTaskBudget(path).used).toBe(1);
 expect(readFileSync(path,'utf8')).not.toMatch(/fixture-secret|transcript/);
 expect(()=>lease.reserve('parallel')).toThrow('budget_session_active');
 lease.finish(id,'failed');const second=lease.reserve('another');expect(second).toBe(2);lease.release();lease.release();
 expect(()=>lease.reserve('closed')).toThrow('budget_lease_closed');
 const next=acquireTaskLease(path);expect(next.status().used).toBe(2);next.release();
 const entries=JSON.parse(readFileSync(path,'utf8')).entries;
 expect(entries.map((entry:{outcome:string})=>entry.outcome)).toEqual(['failed','abandoned']);
});
it('enforces the explicit task limit across repeated command leases',()=>{
 const path=ledger();initializeTaskBudget(path);
 for(let command=0;command<LIVE_TASK_LIMIT/10;command++){
  const lease=acquireTaskLease(path);
  const id=lease.reserve('unit-fixture-only',10);expect(id).toBe(command*10+1);
  lease.finish(id,command%2?'failed':'finished');
  expect(lease.status().used).toBe((command+1)*10);lease.release();
 }
 const entries=JSON.parse(readFileSync(path,'utf8')).entries;
 expect(entries.map((entry:{id:number;outcome:string})=>[entry.id,entry.outcome])).toEqual(Array.from({length:LIVE_TASK_LIMIT},(_,index)=>[index+1,Math.floor(index/10)%2?'failed':'finished']));
 const lease=acquireTaskLease(path);
 expect(lease.status()).toEqual({scope:LIVE_TASK_SCOPE,used:LIVE_TASK_LIMIT,limit:LIVE_TASK_LIMIT,remaining:0});
 expect(()=>lease.reserve('over-limit')).toThrow('budget_exhausted');lease.release();
 expect(readTaskBudget(path).used).toBe(LIVE_TASK_LIMIT);
});
it('persists both browser credential units atomically and finishes only by their first ID',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const first=lease.reserve('browser-conversation',2);
 expect(first).toBe(1);expect(readTaskBudget(path)).toMatchObject({used:2,remaining:LIVE_TASK_LIMIT-2});
 const reserved=JSON.parse(readFileSync(path,'utf8')).entries;
 expect(reserved.map((entry:{id:number;outcome:string})=>[entry.id,entry.outcome])).toEqual([[1,'reserved'],[2,'reserved']]);
 expect(renameSync).toHaveBeenCalledTimes(1);
 expect(()=>lease.reserve('overlapping')).toThrow('budget_session_active');
 expect(()=>lease.finish(first+1)).toThrow('budget_invalid_finish');
 lease.finish(first,'failed');lease.release();
 const finished=JSON.parse(readFileSync(path,'utf8')).entries;
 expect(finished.map((entry:{outcome:string})=>entry.outcome)).toEqual(['failed','failed']);
 const next=acquireTaskLease(path);expect(next.reserve('node-default')).toBe(3);expect(next.status().used).toBe(3);next.release();
});
it('abandons every pending browser unit on release without refunding either',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 lease.reserve('browser-cancelled',2);lease.release();
 const entries=JSON.parse(readFileSync(path,'utf8')).entries;
 expect(entries.map((entry:{outcome:string})=>entry.outcome)).toEqual(['abandoned','abandoned']);
 expect(readTaskBudget(path).used).toBe(2);expect(existsSync(path+'.lock')).toBe(false);
});
it('charges single direction replacements within one exclusive conversation without finishing live originals',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 expect(()=>lease.reserveReplacement('no-original')).toThrow('budget_no_active_session');
 const first=lease.reserve('original-pair',2),next=lease.reserveReplacement('fresh-a'),third=lease.reserveReplacement('fresh-b');
 expect([first,next,third]).toEqual([1,3,4]);expect(lease.status().used).toBe(4);
 expect(JSON.parse(readFileSync(path,'utf8')).entries.every((entry:{outcome:string})=>entry.outcome==='reserved')).toBe(true);
 expect(()=>acquireTaskLease(path)).toThrow('budget_lease_busy');expect(()=>lease.reserve('another-conversation',2)).toThrow('budget_session_active');
 lease.finish(next,'failed');lease.finish(first);lease.release();
 expect(JSON.parse(readFileSync(path,'utf8')).entries.map((entry:{outcome:string})=>entry.outcome)).toEqual(['finished','finished','failed','abandoned']);
 expect(existsSync(path+'.lock')).toBe(false);
});
it('does not overrun the cap or refund failed replacements',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const initial=lease.reserve('previous',LIVE_TASK_LIMIT-1),last=lease.reserveReplacement('last');
 expect(last).toBe(LIVE_TASK_LIMIT);expect(()=>lease.reserveReplacement('extra')).toThrow('budget_exhausted');
 lease.finish(last,'failed');lease.finish(initial);lease.release();expect(readTaskBudget(path).remaining).toBe(0);
});
it('rejects a two-unit reservation with one slot left without consuming the remaining slot',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const first=lease.reserve('previous-fixture-attempts',LIVE_TASK_LIMIT-1);lease.finish(first);
 const before=readFileSync(path,'utf8');vi.mocked(renameSync).mockClear();
 expect(()=>lease.reserve('browser-would-exceed',2)).toThrow('budget_exhausted');
 expect(readFileSync(path,'utf8')).toBe(before);expect(renameSync).not.toHaveBeenCalled();
 expect(lease.status()).toMatchObject({used:LIVE_TASK_LIMIT-1,remaining:1});
 const last=lease.reserve('single-remaining');expect(last).toBe(LIVE_TASK_LIMIT);lease.finish(last);lease.release();
});
it('rejects invalid batch amounts without writing or opening a pending reservation',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const before=readFileSync(path,'utf8');
 for(const amount of [0,-1,1.5,Number.NaN,Number.POSITIVE_INFINITY])expect(()=>lease.reserve('invalid',amount)).toThrow('budget_invalid_amount');
 expect(renameSync).not.toHaveBeenCalled();expect(readFileSync(path,'utf8')).toBe(before);lease.release();
});
it('requires the LAYOUT limit extension and preserves all 110 historical entries across it',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const first=lease.reserve('historical-fixture-attempts',110);lease.finish(first,'failed');lease.release();
 const historical=JSON.parse(readFileSync(path,'utf8'));historical.limit=120;writeFileSync(path,JSON.stringify(historical));
 expect(()=>acquireTaskLease(path)).toThrow('budget_corrupt');
 expect(JSON.parse(readFileSync(path,'utf8'))).toEqual(historical);
 writeFileSync(path,JSON.stringify({...historical,limit:LIVE_TASK_LIMIT}));
 const extended=acquireTaskLease(path);expect(extended.status()).toMatchObject({used:110,limit:LIVE_TASK_LIMIT,remaining:40});
 const next=extended.reserve('new-browser',2);expect(next).toBe(111);extended.finish(next);extended.release();
 expect(JSON.parse(readFileSync(path,'utf8')).entries.slice(0,110)).toEqual(historical.entries);
 expect(()=>initializeTaskBudget(path)).toThrow('budget_already_initialized');
});
it('corrects only the mistaken higher cap atomically without altering 124 consumed entries',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path),id=lease.reserve('retained-history',124);lease.finish(id);lease.release();
 const old=JSON.parse(readFileSync(path,'utf8'));old.limit=170;writeFileSync(path,JSON.stringify(old));
 expect(()=>readTaskBudget(path)).toThrow('budget_corrupt');
 expect(correctTaskBudgetLimit(path)).toMatchObject({used:124,limit:150,remaining:26});
 expect(JSON.parse(readFileSync(path,'utf8'))).toEqual({...old,limit:150});
 const corrected=readFileSync(path,'utf8');expect(correctTaskBudgetLimit(path).used).toBe(124);expect(readFileSync(path,'utf8')).toBe(corrected);
 const next=acquireTaskLease(path);expect(next.reserve('next-authorized',2)).toBe(125);next.release();
});
it('refuses correction with a live lease, reserved history, unsupported cap or spend above the corrected limit',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 expect(()=>correctTaskBudgetLimit(path)).toThrow('budget_lease_busy');
 const id=lease.reserve('fixture-history',150);lease.finish(id);lease.release();
 const old=JSON.parse(readFileSync(path,'utf8'));old.limit=170;
 const unfinished={...old,entries:old.entries.map((entry:Record<string,unknown>,index:number)=>index?entry:{...entry,outcome:'reserved',finishedAt:undefined})};
 const over={...old,used:151,entries:[...old.entries,{...old.entries[149],id:151}]};
 for(const [value,error] of [[unfinished,'budget_incomplete'],[over,'budget_above_corrected_limit'],[{...old,limit:120},'budget_corrupt']] as const){
   writeFileSync(path,JSON.stringify(value));const before=readFileSync(path,'utf8');expect(()=>correctTaskBudgetLimit(path)).toThrow(error);expect(readFileSync(path,'utf8')).toBe(before);expect(existsSync(path+'.lock')).toBe(false);
 }
});
it('rejects concurrent processes rather than waiting or guessing a stale lock',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 expect(()=>acquireTaskLease(path)).toThrow('budget_lease_busy');
 const loader=pathToFileURL(resolve('scripts/live-check-loader.mjs')).href;
 const budgetModule=pathToFileURL(resolve('scripts/live-budget.ts')).href;
 const register=`data:text/javascript,${encodeURIComponent(`import {register,syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';import process from 'node:process';process.loadEnvFile=()=>{throw new Error('env file forbidden')};syncBuiltinESMExports();globalThis.fetch=()=>{throw new Error('network forbidden')};Socket.prototype.connect=function(){throw new Error('network forbidden')};register(${JSON.stringify(loader)});`)}`;
 const code=`const {acquireTaskLease}=await import(${JSON.stringify(budgetModule)});try{acquireTaskLease(${JSON.stringify(path)});process.exitCode=2;}catch(error){if(error.message!=='budget_lease_busy')process.exitCode=3;}`;
 const child=spawnSync(process.execPath,['--import',register,'--input-type=module','-e',code],{encoding:'utf8',timeout:10000});
 expect(child.status,child.stderr).toBe(0);expect(child.stdout).toBe('');lease.release();
 writeFileSync(path+'.lock',JSON.stringify({scope:LIVE_TASK_SCOPE,owner:'crashed',pid:999999999}));
 expect(()=>acquireTaskLease(path)).toThrow('budget_lease_busy');expect(existsSync(path+'.lock')).toBe(true);
});
it('fails closed for corrupt, enlarged, different-scope or inconsistent ledgers',()=>{
 const path=ledger();initializeTaskBudget(path);const clean=JSON.parse(readFileSync(path,'utf8'));
 for(const value of ['{invalid',' '.repeat(65537),JSON.stringify({...clean,scope:'another-task'}),JSON.stringify({...clean,limit:41}),JSON.stringify({...clean,used:1}),JSON.stringify({...clean,unexpected:'raw-secret'})]){
  writeFileSync(path,value);expect(()=>acquireTaskLease(path)).toThrow('budget_corrupt');expect(existsSync(path+'.lock')).toBe(false);
 }
});
it('rejects changed ledger/ownership and refuses to erase another process lock',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const id=lease.reserve('first');
 const original=readFileSync(path,'utf8');const value=JSON.parse(original);value.entries[0].labelHash='0'.repeat(64);writeFileSync(path,JSON.stringify(value));
 expect(()=>lease.finish(id)).toThrow('budget_changed');writeFileSync(path,original);
 const lock=JSON.parse(readFileSync(path+'.lock','utf8'));writeFileSync(path+'.lock',JSON.stringify({...lock,owner:'different'}));
 expect(()=>lease.release()).toThrow('budget_lease_lost');expect(existsSync(path+'.lock')).toBe(true);
});
it('refuses unfinished crash entries and invalid finishes without refunding a reservation',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const id=lease.reserve('started');
 expect(()=>lease.finish(id+1)).toThrow('budget_invalid_finish');expect(readTaskBudget(path).used).toBe(1);
 lease.finish(id);lease.release();const data=JSON.parse(readFileSync(path,'utf8'));data.entries[0].outcome='reserved';delete data.entries[0].finishedAt;writeFileSync(path,JSON.stringify(data));
 expect(()=>acquireTaskLease(path)).toThrow('budget_incomplete');expect(readTaskBudget(path).used).toBe(1);
});
it.runIf(process.platform==='win32')('retries only the same temporary file after transient Windows replacement contention',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);
 const denied=()=>{throw Object.assign(new Error('fixture storage failure'),{code:'EPERM'});};
 vi.mocked(renameSync).mockImplementationOnce(denied).mockImplementationOnce(denied);
 const id=lease.reserve('transient');
 expect(id).toBe(1);expect(readTaskBudget(path).used).toBe(1);
 expect(renameSync).toHaveBeenCalledTimes(3);
 expect(new Set(vi.mocked(renameSync).mock.calls.map(call=>call[0])).size).toBe(1);
 lease.finish(id);lease.release();
 expect(readdirSync(resolve(path,'..'))).toEqual(['ledger.json']);
});
it('fails closed after permanent replacement failure with the old ledger and no leaked temporary file',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const before=readFileSync(path,'utf8');
 vi.mocked(renameSync).mockImplementation(()=>{throw Object.assign(new Error('fixture storage failure'),{code:'EPERM'});});
 expect(()=>lease.reserve('blocked')).toThrow('budget_storage_error');
 expect(renameSync).toHaveBeenCalledTimes(process.platform==='win32'?5:1);
 expect(readFileSync(path,'utf8')).toBe(before);expect(readTaskBudget(path).used).toBe(0);
 expect(readdirSync(resolve(path,'..')).sort()).toEqual(['ledger.json','ledger.json.lock']);
 lease.release();expect(existsSync(path+'.lock')).toBe(false);
});
it.runIf(process.platform==='win32')('rechecks ownership and ledger contents before a replacement retry',()=>{
 for(const changed of ['owner','ledger']){
  const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const before=readFileSync(path,'utf8');
  vi.mocked(renameSync).mockClear().mockImplementationOnce(()=>{
   if(changed==='owner'){
    const lock=JSON.parse(readFileSync(path+'.lock','utf8'));writeFileSync(path+'.lock',JSON.stringify({...lock,owner:'changed-owner'}));
   }else{
    const value=JSON.parse(before);writeFileSync(path,JSON.stringify({...value,scope:'changed-scope'}));
   }
   throw Object.assign(new Error('fixture storage failure'),{code:'EPERM'});
  });
  expect(()=>lease.reserve('changed')).toThrow('budget_storage_error');
  expect(renameSync).toHaveBeenCalledTimes(1);expect(existsSync(path+'.lock')).toBe(true);
  expect(readdirSync(resolve(path,'..')).sort()).toEqual(['ledger.json','ledger.json.lock']);
  if(changed==='owner')expect(readFileSync(path,'utf8')).toBe(before);
 }
});
it('keeps a consumed reservation and exclusive lease when finishing cannot replace the ledger',()=>{
 const path=ledger();initializeTaskBudget(path);const lease=acquireTaskLease(path);const id=lease.reserve('already-consumed');
 const before=readFileSync(path,'utf8');
 vi.mocked(renameSync).mockClear().mockImplementation(()=>{throw Object.assign(new Error('fixture disk full'),{code:'ENOSPC'});});
 expect(()=>lease.finish(id)).toThrow('budget_storage_error');expect(renameSync).toHaveBeenCalledTimes(1);
 expect(readFileSync(path,'utf8')).toBe(before);expect(readTaskBudget(path).used).toBe(1);
 expect(()=>lease.reserve('must-not-continue')).toThrow('budget_session_active');
 expect(()=>acquireTaskLease(path)).toThrow('budget_lease_busy');
 expect(readdirSync(resolve(path,'..')).sort()).toEqual(['ledger.json','ledger.json.lock']);
});
