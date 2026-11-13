import {createHash,randomUUID} from 'node:crypto';
import {closeSync,fsyncSync,lstatSync,openSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

export const LIVE_TASK_SCOPE='gemini-live-fix-2026-11-12';
// LAYOUT adds 30 credential units to the previously authorized 120-unit cap.
// Every initial/replacement credential consumes a unit; all prior entries remain.
export const LIVE_TASK_LIMIT=150 as const;
// CLI commands run from the repository root. A wrong cwd fails closed with
// budget_missing; no command initializes or substitutes another ledger.
const DEFAULT_LEDGER=resolve('docs/live-fix-budget.json');
const MAX_LEDGER_BYTES=65536;
type Outcome='finished'|'failed'|'abandoned';
type Entry={id:number;labelHash:string;reservedAt:string;outcome:'reserved'|Outcome;finishedAt?:string};
type Ledger={version:1;scope:typeof LIVE_TASK_SCOPE;limit:typeof LIVE_TASK_LIMIT;used:number;entries:Entry[]};
type Lock={scope:typeof LIVE_TASK_SCOPE;owner:string;pid:number};
export type BudgetStatus={scope:typeof LIVE_TASK_SCOPE;used:number;limit:typeof LIVE_TASK_LIMIT;remaining:number};
export interface TaskLease {
 /** Atomically consume slots before any request; browser conversations need two. Returns the first ID. */
 reserve(label:string,amount?:number):number;
 /** One fresh direction inside the same exclusive browser conversation lease. */
 reserveReplacement(label:string):number;
 /** Finish the entire batch by its first ID, after all transport/session resources are closed. */
 finish(id:number,outcome?:Outcome):void;
 status():BudgetStatus;
 /** Abandons every unfinished batch slot without refund; never closes network resources. */
 release():void;
}
const fail=(code:string):never=>{throw new Error(code);};
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const keys=(value:Record<string,unknown>,allowed:string[])=>Object.keys(value).every(key=>allowed.includes(key));
const timestamp=(value:unknown):value is string=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const summary=(ledger:Ledger):BudgetStatus=>({scope:LIVE_TASK_SCOPE,used:ledger.used,limit:LIVE_TASK_LIMIT,remaining:LIVE_TASK_LIMIT-ledger.used});
function readJson(path:string):unknown {
 try{
  const stat=lstatSync(path);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>MAX_LEDGER_BYTES)fail('budget_corrupt');
  return JSON.parse(readFileSync(path,'utf8'));
 }catch(error){
  if((error as NodeJS.ErrnoException).code==='ENOENT')fail('budget_missing');
  fail('budget_corrupt');
 }
}
function readLedger(path:string,expectedLimit:number=LIVE_TASK_LIMIT):Ledger {
 const value=readJson(path);
 if(!object(value)||!keys(value,['version','scope','limit','used','entries'])||value.version!==1||value.scope!==LIVE_TASK_SCOPE||value.limit!==expectedLimit||!Number.isSafeInteger(value.used)||!Array.isArray(value.entries)||value.used!==value.entries.length||value.entries.length>expectedLimit)fail('budget_corrupt');
 const ledger=value as unknown as Ledger;
 for(let index=0;index<ledger.entries.length;index++){
  const entry=ledger.entries[index];
  if(!object(entry)||!keys(entry,['id','labelHash','reservedAt','outcome','finishedAt'])||entry.id!==index+1||typeof entry.labelHash!=='string'||!/^[a-f0-9]{64}$/.test(entry.labelHash)||!timestamp(entry.reservedAt)||!['reserved','finished','failed','abandoned'].includes(entry.outcome))fail('budget_corrupt');
  if(entry.outcome==='reserved'?entry.finishedAt!==undefined:!timestamp(entry.finishedAt)||Date.parse(entry.finishedAt!)<Date.parse(entry.reservedAt))fail('budget_corrupt');
 }
 return ledger;
}
function owns(path:string,lock:Lock):boolean {
 const value=readJson(path);
 return object(value)&&keys(value,['scope','owner','pid'])&&value.scope===LIVE_TASK_SCOPE&&value.owner===lock.owner&&value.pid===lock.pid;
}
function assertOwner(path:string,lock:Lock){if(!owns(path,lock))fail('budget_lease_lost');}
function createLock(path:string):Lock {
 const lock:Lock={scope:LIVE_TASK_SCOPE,owner:randomUUID(),pid:process.pid};
 let fd:number;
 try{fd=openSync(path,'wx',0o600);}catch(error){fail((error as NodeJS.ErrnoException).code==='EEXIST'?'budget_lease_busy':'budget_storage_error');}
 try{writeFileSync(fd!,JSON.stringify(lock));fsyncSync(fd!);}catch{fail('budget_storage_error');}finally{closeSync(fd!);}
 return lock;
}
function removeLock(path:string,lock:Lock){assertOwner(path,lock);try{unlinkSync(path);}catch{fail('budget_storage_error');}}
function writeAtomic(path:string,value:Ledger,verify:()=>void){
 const temporary=`${path}.tmp-${randomUUID()}`;let fd:number|undefined;
 try{
  fd=openSync(temporary,'wx',0o600);writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fsyncSync(fd);closeSync(fd);fd=undefined;
  const delays=[10,20,40,80];
  for(let attempt=0;;attempt++){
   // Windows scanners can briefly deny replacing a closed file. Retry only
   // this same durable temporary file, with a fresh lease/ledger check each time.
   verify();
   try{renameSync(temporary,path);break;}
   catch(error){
    if(process.platform!=='win32'||!['EPERM','EACCES','EBUSY'].includes((error as NodeJS.ErrnoException).code??'')||attempt>=delays.length)throw error;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delays[attempt]);
   }
  }
 }catch{fail('budget_storage_error');}
 finally{if(fd!==undefined)closeSync(fd);try{unlinkSync(temporary);}catch{/* Rename consumed it, or the write never created it. */}}
}
/** Explicit one-time setup only. Existing ledgers are never reset or overwritten. */
export function initializeTaskBudget(path=DEFAULT_LEDGER):BudgetStatus {
 const ledgerPath=resolve(path),lockPath=`${ledgerPath}.lock`;const lock=createLock(lockPath);
 const ledger:Ledger={version:1,scope:LIVE_TASK_SCOPE,limit:LIVE_TASK_LIMIT,used:0,entries:[]};
 try{
  let fd:number;
  try{fd=openSync(ledgerPath,'wx',0o600);}catch(error){fail((error as NodeJS.ErrnoException).code==='EEXIST'?'budget_already_initialized':'budget_storage_error');}
  try{writeFileSync(fd!,JSON.stringify(ledger,null,2)+'\n');fsyncSync(fd!);}finally{closeSync(fd!);}
  return summary(ledger);
 }finally{removeLock(lockPath,lock);}
}
/** Read-only reporting; does not initialize, reserve or bypass the task lock. */
export function readTaskBudget(path=DEFAULT_LEDGER):BudgetStatus{return summary(readLedger(resolve(path)));}
/** Explicit correction only: lower the mistaken 170 cap to the authorized 150.
 * Uses the same exclusive lock and durable replacement; never refunds or edits history. */
export function correctTaskBudgetLimit(path=DEFAULT_LEDGER):BudgetStatus {
 const ledgerPath=resolve(path),lockPath=`${ledgerPath}.lock`,lock=createLock(lockPath);
 try{
   const raw=readJson(ledgerPath),previousLimit=object(raw)?raw.limit:undefined;
   if(previousLimit!==150&&previousLimit!==170)fail('budget_corrupt');
   const ledger=readLedger(ledgerPath,previousLimit as number);
   if(ledger.entries.some(entry=>entry.outcome==='reserved'))fail('budget_incomplete');
   if(ledger.used>LIVE_TASK_LIMIT)fail('budget_above_corrected_limit');
   if(ledger.limit===LIVE_TASK_LIMIT)return summary(ledger);
   const before=fingerprint(ledger),next={...ledger,limit:LIVE_TASK_LIMIT};
   writeAtomic(ledgerPath,next,()=>{
     assertOwner(lockPath,lock);
     if(fingerprint(readLedger(ledgerPath,170))!==before)fail('budget_changed');
   });
   return summary(next);
 }finally{removeLock(lockPath,lock);}
}
/** Exclusive command lease: no retries, expiry, PID guessing or automatic stale-lock removal. */
export function acquireTaskLease(path=DEFAULT_LEDGER):TaskLease {
 const ledgerPath=resolve(path),lockPath=`${ledgerPath}.lock`;const lock=createLock(lockPath);
 let ledger:Ledger;
 try{ledger=readLedger(ledgerPath);if(ledger.entries.some(entry=>entry.outcome==='reserved'))fail('budget_incomplete');}
 catch(error){removeLock(lockPath,lock);throw error;}
 let released=false;const pending=new Map<number,{first:number;last:number}>();
 const check=()=>{
  if(released)fail('budget_lease_closed');assertOwner(lockPath,lock);
  const disk=readLedger(ledgerPath);if(fingerprint(disk)!==fingerprint(ledger))fail('budget_changed');
 };
 const persist=(next:Ledger)=>{writeAtomic(ledgerPath,next,check);ledger=next;};
 const finish=(id:number,outcome:Outcome='finished')=>{
  check();const batch=pending.get(id);if(!batch||!['finished','failed','abandoned'].includes(outcome))fail('budget_invalid_finish');
  const entries=ledger.entries.map(entry=>entry.id>=batch!.first&&entry.id<=batch!.last?{...entry,outcome,finishedAt:new Date(Math.max(Date.now(),Date.parse(entry.reservedAt))).toISOString()}:entry);
  persist({...ledger,entries});pending.delete(id);
 };
 const reserve=(label:string,amount:number,replacement=false)=>{
   check();if(replacement?!pending.size:pending.size>0)fail(replacement?'budget_no_active_session':'budget_session_active');
   if(!Number.isSafeInteger(amount)||amount<1)fail('budget_invalid_amount');
   if(amount>LIVE_TASK_LIMIT-ledger.used)fail('budget_exhausted');
   if(typeof label!=='string'||!label.trim()||label.length>200)fail('budget_invalid_label');
   const first=ledger.used+1,last=ledger.used+amount;
   const labelHash=createHash('sha256').update(label).digest('hex'),reservedAt=new Date().toISOString();
   const entries:Entry[]=Array.from({length:amount},(_,index)=>({id:first+index,labelHash,reservedAt,outcome:'reserved'}));
   persist({...ledger,used:last,entries:[...ledger.entries,...entries]});pending.set(first,{first,last});return first;
 };
 return {
  reserve:(label,amount=1)=>reserve(label,amount),
  reserveReplacement:label=>reserve(label,1,true),
  finish,
  status(){check();return summary(ledger);},
  release(){
   if(released)return;
   check();for(const id of [...pending.keys()])finish(id,'abandoned');
   removeLock(lockPath,lock);released=true;
  },
 };
}
