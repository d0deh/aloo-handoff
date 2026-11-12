export type WorkerRegistrationResult = 'ready' | 'unsupported' | 'failed';
let registration: Promise<WorkerRegistrationResult> | undefined;

/** Register once per page launch; browser lifecycle applies waiting updates only
 * after all clients of the old worker close. No controller-change reload. */
export function registerAppWorker(): Promise<WorkerRegistrationResult> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve('unsupported');
  registration ??= navigator.serviceWorker.register('/sw.js', {scope:'/', updateViaCache:'none'})
    .then(() => 'ready' as const)
    .catch(() => { registration = undefined; return 'failed' as const; });
  return registration;
}
