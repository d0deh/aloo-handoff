import type {Reporter,TestCase,TestResult} from '@playwright/test/reporter';
export function safeFailureCode(message?:string){
  if(!message)return 'unclassified';
  if(/worker process exited unexpectedly/i.test(message))return 'worker_exited';
  if(message.includes('live_browser_unexpected_session'))return 'session_guard';
  if(/ENOENT/.test(message))return 'artifact_missing';
  if(/import\.meta|Cannot use import|ERR_UNSUPPORTED_ESM/.test(message))return 'module_load';
  if(/Target.*(?:page|context|browser).*closed|Request context disposed/i.test(message))return 'browser_closed';
  if(/budget_[a-z_]+/.test(message))return 'budget_guard';
  if(/Timeout.*exceeded|TimeoutError/.test(message))return 'timeout';
  const step=message.match(/live_browser_failed_at_([a-z]+)/)?.[1];
  return step&&['prepare','home','install','access','consent','connect','microphone','translation','ready','pause','resume','end','cleanup'].includes(step)?`step_${step}`:'unclassified';
}
/** Never print Playwright error stacks, request bodies, DOM snapshots or credentials. */
export default class SafeReporter implements Reporter {
  onTestEnd(test:TestCase,result:TestResult){
    const safe=test.annotations.find(value=>value.type==='safe-live-result')?.description;
    process.stdout.write(`${test.title}: ${result.status}${safe?` ${safe}`:result.status==='failed'?` ${JSON.stringify({failure:safeFailureCode(result.error?.message)})}`:''}\n`);
  }
  onError(error:{message?:string}){process.stderr.write(`Live browser setup failed (${safeFailureCode(error.message)}); sensitive diagnostics suppressed.\n`);}
}
