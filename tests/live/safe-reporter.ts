import type {Reporter,TestCase,TestResult} from '@playwright/test/reporter';
/** Never print Playwright error stacks, request bodies, DOM snapshots or credentials. */
export default class SafeReporter implements Reporter {
  onTestEnd(test:TestCase,result:TestResult){
    const safe=test.annotations.find(value=>value.type==='safe-live-result')?.description;
    process.stdout.write(`${test.title}: ${result.status}${safe?` ${safe}`:''}\n`);
  }
  onError(){process.stderr.write('Live browser setup failed; sensitive diagnostics suppressed.\n');}
}
