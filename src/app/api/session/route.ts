import { NextRequest, NextResponse } from 'next/server';
import { mintCredentials, parsePair, SessionError } from '../../../server/session';
import { requireAccess, limitMint } from '../../../server/access';
import { checkRequest, readRequestBody, noStore, errorResponse } from '../../../server/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function POST(request: NextRequest) {
  try {
    checkRequest(request);
    requireAccess(request);
    const { provider, a, b, side } = parsePair(await readRequestBody(request));
    const key = provider === 'openai' ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY;
    if (!key) throw new SessionError('provider_not_configured', 503);
    await limitMint(request, undefined, undefined, side ? 1 : 2);
    if (side) {
      const [credential] = await mintCredentials(provider, [side === 'a' ? b : a], key);
      return NextResponse.json(side === 'a' ? {toB:credential} : {toA:credential}, {headers:noStore});
    }
    const [toB, toA] = await mintCredentials(provider, [b, a], key);
    return NextResponse.json({ toB, toA }, { headers: noStore });
  } catch (error) { return errorResponse(error); }
}
