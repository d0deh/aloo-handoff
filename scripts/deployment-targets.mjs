// Explicit deployment scope; never infer a target from arbitrary CLI URLs.
export const CLOUDFLARE_ACCOUNT = '65f183921d3ce9f940a1db870743a927';
export const DEPLOYMENT_TARGETS = Object.freeze({
  'alo-test': Object.freeze({ config: 'wrangler.jsonc', origin: 'https://alo-test.d0deh7.workers.dev' }),
  'alo-next': Object.freeze({ config: 'wrangler.redesign.jsonc', origin: 'https://alo-next.d0deh7.workers.dev' }),
});
export const DEPLOYMENT_ORIGINS = Object.freeze(Object.values(DEPLOYMENT_TARGETS).map(target => target.origin));
export function deploymentTarget(name = 'alo-test') {
  if (!Object.hasOwn(DEPLOYMENT_TARGETS, name)) throw Error('unauthorized_deployment_target');
  return { name, ...DEPLOYMENT_TARGETS[name] };
}
