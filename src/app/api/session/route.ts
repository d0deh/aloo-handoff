import { NextRequest, NextResponse } from 'next/server';
import { mintCredentials, parsePair, SessionError } from '../../../server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
const headers = {'Cache-Control':'no-store, private','Pragma':'no-cache'};

async function readRequestBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new SessionError('invalid_request',400);
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) {
        void reader.cancel().catch(()=>{});
        throw new SessionError('invalid_request',413);
      }
      raw += decoder.decode(value,{stream:true});
    }
    raw += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  try { return JSON.parse(raw); }
  catch { throw new SessionError('invalid_request',400); }
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get('origin');
    if (!origin || origin !== request.nextUrl.origin || request.headers.get('sec-fetch-site') === 'cross-site')
      throw new SessionError('invalid_origin',403);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new SessionError('invalid_request',415);
    const {provider,a,b} = parsePair(await readRequestBody(request));
    const key = provider==='openai' ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY;
    if (!key) throw new SessionError('provider_not_configured',503);
    const [toB,toA] = await mintCredentials(provider,[b,a],key);
    return NextResponse.json({toB,toA},{headers});
  } catch (error) {
    const known = error instanceof SessionError;
    return NextResponse.json({error:known?error.code:'connection_failed'},{status:known?error.status:502,headers});
  }
}
