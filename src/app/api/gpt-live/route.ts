import { NextRequest, NextResponse } from 'next/server';
import { requireAccess } from '../../../server/access';
import { checkRequest, errorResponse, noStore, readRequestBody } from '../../../server/http';
import { createLiveSession, limitLiveStart, liveOffer } from '../../../server/gpt-live';
import { SessionError } from '../../../server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function POST(request: NextRequest) {
  try {
    checkRequest(request);
    requireAccess(request);
    const offer = liveOffer(await readRequestBody(request, 65536));
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) throw new SessionError('provider_not_configured', 503);
    await limitLiveStart(request);
    return NextResponse.json(await createLiveSession(offer, key), { headers: noStore });
  } catch (error) { return errorResponse(error); }
}
