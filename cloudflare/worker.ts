// @ts-expect-error The adapter generates this entry during build:cloudflare.
import handler from '../.open-next/worker.js';
export { AloRateLimiter } from './rate-limit';

const worker = {
  async fetch(request: Request, env: unknown, ctx: ExecutionContext) {
    const response: Response = await handler.fetch(request, env, ctx);
    if (!new URL(request.url).pathname.startsWith('/api/')) return response;
    const result = new Response(response.body, response);
    // Public deployment receipt only: no identifiers, counts or credentials.
    result.headers.set('X-Alo-Rate-Store', 'sqlite-durable-object');
    return result;
  },
};
export default worker;
