import { test as base, expect } from '@playwright/test';
import { deploymentTarget } from '../scripts/deployment-targets.mjs';
export type { Locator, Page, WebSocketRoute } from '@playwright/test';

const local = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

const selfReviewOrigin = ['before', 'after'].includes(process.env.SELF_REVIEW ?? '') ? deploymentTarget('alo-next').origin : undefined;

// Page-specific provider mocks take precedence. Any unmocked external request
// is blocked before connection, including WebSockets and popup pages.
export const test = base.extend<{ blockedNetwork: string[] }>({
  blockedNetwork: [async ({ context }, use) => {
    const blocked: string[] = [];
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (selfReviewOrigin) {
        if (url.origin === selfReviewOrigin && ['GET', 'HEAD'].includes(request.method()) && !/^\/api(?:\/|$)/.test(url.pathname)) {
          // One native ECONNRESET retry for public reads only; no HTTP-status retry.
          const response = await route.fetch({ maxRedirects: 0, maxRetries: 1 });
          if (response.status() < 300 || response.status() >= 400) return route.fulfill({ response });
          blocked.push('redirect');
          return route.abort('blockedbyclient');
        }
      } else if (local(request.url())) return route.continue();
      blocked.push('http');
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', socket => {
      if (!selfReviewOrigin && local(socket.url())) { socket.connectToServer(); return; }
      blocked.push('websocket');
      socket.close({ code: 1008, reason: 'External network disabled in tests' });
    });
    await use(blocked);
    // A deployed page may still be prefetching a public Next route when the
    // test finishes. Drain those guarded reads before closing the context.
    await context.unrouteAll({ behavior: 'wait' });
  }, { auto: true }],
});
export { expect };
