import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { SessionError } from './session';
export const noStore = { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' };
export function checkRequest(request: NextRequest) {
  // Next's standalone listener can expose its bind address in nextUrl. The
  // incoming Host is the browser-facing authority; do not trust forwarded-host.
  const expected = `${request.nextUrl.protocol}//${request.headers.get('host') ?? request.nextUrl.host}`;
  if (request.headers.get('origin') !== expected || request.headers.get('sec-fetch-site') === 'cross-site') throw new SessionError('invalid_origin', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new SessionError('invalid_request', 415);
}
export async function readRequestBody(request: NextRequest, maxBytes = 1024): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new SessionError('invalid_request', 400);
  const decoder = new TextDecoder(); let bytes = 0; let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) { void reader.cancel().catch(() => {}); throw new SessionError('invalid_request', 413); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } finally { reader.releaseLock(); }
  try { return JSON.parse(raw); } catch { throw new SessionError('invalid_request', 400); }
}
export function errorResponse(error: unknown) {
  const known = error instanceof SessionError;
  const retryAfter = known ? error.retryAfterSeconds ?? (error.code === 'global_access_rate_limited' ? 3600 : 600) : undefined;
  return NextResponse.json({ error: known ? error.code : 'connection_failed' }, { status: known ? error.status : 502, headers: { ...noStore, ...(known && error.status === 429 ? { 'Retry-After': String(retryAfter) } : {}) } });
}
