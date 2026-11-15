import type { NextRequest } from 'next/server';
import { checkRequest, errorResponse, noStore, readRequestBody } from '../../../server/http';
import { limitSaudiSpeech, requireAccess } from '../../../server/access';
import { parseArabicSentence, streamSaudiSpeech } from '../../../server/arabic-speech';
import { SessionError } from '../../../server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    checkRequest(request);
    requireAccess(request);
    const text = parseArabicSentence(await readRequestBody(request, 4096));
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new SessionError('provider_not_configured', 503);
    await limitSaudiSpeech(request);
    const audio = await streamSaudiSpeech(text, key, request.signal);
    return new Response(audio, { headers: { ...noStore, 'Content-Type': 'audio/pcm;rate=24000' } });
  } catch (error) { return errorResponse(error); }
}
