import type { SocketTransport } from '../providers/types';

/** Browser-only adapter; provider modules never reference WebSocket or Blob. */
export class BrowserSocketTransport implements SocketTransport {
  private socket?: WebSocket;
  private rejectConnect?: (error: Error) => void;

  connect(url: string, handlers: { message: (data: unknown) => void; error: (code: string) => void }, options?: { headers: Record<string,string> }): Promise<void> {
    if (options?.headers) return Promise.reject(new Error('unsupported_transport'));
    this.close();
    return new Promise<void>((resolve, reject) => {
      this.rejectConnect = reject;
      const socket = new WebSocket(url);
      this.socket = socket;
      socket.binaryType = 'arraybuffer';
      let failed = false;
      let messages = Promise.resolve();
      const fail = (code: string) => {
        if (failed || this.socket !== socket) return;
        failed = true;
        this.rejectConnect = undefined;
        reject(new Error(code));
        handlers.error(code);
      };
      socket.onopen = () => {
        if (this.socket !== socket) return;
        this.rejectConnect = undefined;
        resolve();
      };
      socket.onmessage = event => {
        messages = messages.then(async () => {
          if (this.socket !== socket || failed) return;
          const raw = typeof event.data === 'string' ? event.data
            : event.data instanceof ArrayBuffer ? new TextDecoder().decode(event.data)
              : event.data instanceof Blob ? await event.data.text() : '';
          if (this.socket === socket && !failed) handlers.message(JSON.parse(raw));
        }).catch(() => fail('invalid_response'));
      };
      socket.onerror = () => fail('connection_lost');
      socket.onclose = () => fail('connection_lost');
    });
  }

  send(data: unknown): void {
    if (this.socket?.readyState !== WebSocket.OPEN) throw new Error('connection_lost');
    this.socket.send(JSON.stringify(data));
  }

  close(): void {
    const socket = this.socket;
    this.socket = undefined;
    this.rejectConnect?.(new Error('session_stopped'));
    this.rejectConnect = undefined;
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      socket.close();
    }
  }
}

export function createBrowserSocketTransport(): SocketTransport {
  return new BrowserSocketTransport();
}
