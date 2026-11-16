import { NextRequest, NextResponse } from 'next/server';
import { ACCESS_COOKIE, ACCESS_SECONDS, equalSecret, limitAccess, requireAccess, signAccess } from '../../../server/access';
import { checkRequest, readRequestBody, noStore, errorResponse } from '../../../server/http';
import { SessionError } from '../../../server/session';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  // Configuration presence only; never serialize keys or provider credentials.
  const providers = { openai: !!process.env.OPENAI_API_KEY?.trim(), gemini: !!process.env.GEMINI_API_KEY?.trim(), 'gpt-live': !!process.env.OPENAI_API_KEY?.trim() };
  try { requireAccess(request); return NextResponse.json({ access: true, providers }, { headers: noStore }); }
  catch (error) {
    if (error instanceof SessionError && error.status === 401) return NextResponse.json({ access: false, providers }, { headers: noStore });
    return errorResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    checkRequest(request);
    await limitAccess(request);
    const body = await readRequestBody(request);
    const configured = process.env.TESTER_PASSCODE;
    if (!configured) throw new SessionError('tester_not_configured', 503);
    if (!body || typeof body !== 'object' || !('passcode' in body) || typeof body.passcode !== 'string' || !equalSecret(body.passcode, configured)) throw new SessionError('invalid_passcode', 401);
    const response = NextResponse.json({ access: true }, { headers: noStore });
    response.cookies.set(ACCESS_COOKIE, signAccess(configured), { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: ACCESS_SECONDS });
    return response;
  } catch (error) { return errorResponse(error); }
}
