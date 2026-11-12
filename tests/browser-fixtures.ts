import { test as base, expect } from '@playwright/test';
export type { Locator, Page, WebSocketRoute } from '@playwright/test';

const local = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

// Page-specific provider mocks take precedence. Any unmocked external request
// is blocked before connection, including WebSockets and popup pages.
export const test = base.extend<{ blockedNetwork: string[] }>({
  blockedNetwork: [async ({ context }, use) => {
    const blocked: string[] = [];
    await context.route('**/*', route => {
      if (local(route.request().url())) return route.continue();
      blocked.push('http');
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', socket => {
      if (local(socket.url())) { socket.connectToServer(); return; }
      blocked.push('websocket');
      socket.close({ code: 1008, reason: 'External network disabled in tests' });
    });
    await use(blocked);
  }, { auto: true }],
});
export { expect };
