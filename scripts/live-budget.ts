import {createHash,randomUUID} from 'node:crypto';
import {closeSync,fsyncSync,lstatSync,openSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const LIVE_TASK_SCOPE='gemini-live-fix-2026-11-12';
export const LIVE_TASK_LIMIT=40 as const;
const DEFAULT_LEDGER=fileURLToPath(new URL('../docs/live-fix-budget.json',import.meta.url));
const MAX_LEDGER_BYTES=32768;
type Outcome='finished'|'failed'|'abandoned';
type Entry={id:number;labelHash:string;reservedAt:string;outcome:'reserved'|Outcome;finishedAt?:string};
type Ledger={version:1;scope:typeof LIVE_TASK_SCOPE;limit:typeof LIVE_TASK_LIMIT;used:number;entries:Entry[]};
type Lock={scope:typeof LIVE_TASK_SCOPE;owner:string;pid:number};
export type BudgetStatus={scope:typeof LIVE_TASK_SCOPE;used:number;limit:typeof LIVE_TASK_LIMIT;remaining:number};
export interface TaskLease {
 /** Persist a consumed slot before any credential request or session attempt. */
 reserve(label:string):number;
 /** Call only after all transport/session resources for this attempt are closed. */
 finish(id:number,outcome?:Outcome):void;
 status():BudgetStatus;
 /** Abandons an unfinished reservation without refund; never closes network resources. */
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
function readLedger(path:string):Ledger {
 const value=readJson(path);
 if(!object(value)||!keys(value,['version','scope','limit','used','entries'])||value.version!==1||value.scope!==LIVE_TASK_SCOPE||value.limit!==LIVE_TASK_LIMIT||!Number.isSafeInteger(value.used)||!Array.isArray(value.entries)||value.used!==value.entries.length||value.entries.length>LIVE_TASK_LIMIT)fail('budget_corrupt');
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
/** Exclusive command lease: no retries, expiry, PID guessing or automatic stale-lock removal. */
export function acquireTaskLease(path=DEFAULT_LEDGER):TaskLease {
 const ledgerPath=resolve(path),lockPath=`${ledgerPath}.lock`;const lock=createLock(lockPath);
 let ledger:Ledger;
 try{ledger=readLedger(ledgerPath);if(ledger.entries.some(entry=>entry.outcome==='reserved'))fail('budget_incomplete');}
 catch(error){removeLock(lockPath,lock);throw error;}
 let released=false,pending:number|undefined;
 const check=()=>{
  if(released)fail('budget_lease_closed');assertOwner(lockPath,lock);
  const disk=readLedger(ledgerPath);if(fingerprint(disk)!==fingerprint(ledger))fail('budget_changed');
 };
 const persist=(next:Ledger)=>{writeAtomic(ledgerPath,next,check);ledger=next;};
 const finish=(id:number,outcome:Outcome='finished')=>{
  check();if(pending!==id||!['finished','failed','abandoned'].includes(outcome))fail('budget_invalid_finish');
  const entries=ledger.entries.map(entry=>entry.id===id?{...entry,outcome,finishedAt:new Date(Math.max(Date.now(),Date.parse(entry.reservedAt))).toISOString()}:entry);
  persist({...ledger,entries});pending=undefined;
 };
 return {
  reserve(label){
   check();if(pending!==undefined)fail('budget_session_active');if(ledger.used>=LIVE_TASK_LIMIT)fail('budget_exhausted');
   if(typeof label!=='string'||!label.trim()||label.length>200)fail('budget_invalid_label');
   const id=ledger.used+1;
   // Never persist free text: labels may accidentally contain keys or transcripts.
   const entry:Entry={id,labelHash:createHash('sha256').update(label).digest('hex'),reservedAt:new Date().toISOString(),outcome:'reserved'};
   persist({...ledger,used:id,entries:[...ledger.entries,entry]});pending=id;return id;
  },
  finish,
  status(){check();return summary(ledger);},
  release(){
   if(released)return;
   check();if(pending!==undefined)finish(pending,'abandoned');
   removeLock(lockPath,lock);released=true;
  },
 };
}
