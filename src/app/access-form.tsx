'use client';
import { useState } from 'react';
import {Brand} from './brand';
export function AccessForm({ locale, onAccess, onCancel }: { locale: 'ar' | 'en'; onAccess: () => void; onCancel: () => void }) {
  const ar = locale === 'ar';
  const [passcode, setPasscode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return <form className="consent access-form" data-pending={pending} aria-busy={pending} onSubmit={async event => {
    event.preventDefault(); if (pending) return; setPending(true); setError('');
    try {
      const response = await fetch('/api/access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode }), signal:AbortSignal.timeout(15000) });
      if (response.ok) { setPasscode(''); onAccess(); }
      else setError(response.status === 401 ? (ar ? 'رمز الدخول غير صحيح.' : 'Incorrect passcode.') : response.status === 429 ? (response.headers.get('Retry-After') === '3600' ? (ar ? 'بلغنا حد محاولات الدخول. حاول بعد ساعة.' : 'Access attempt limit reached. Try in one hour.') : (ar ? 'محاولات كثيرة. حاول بعد ١٠ دقائق.' : 'Too many attempts. Try in 10 minutes.')) : (ar ? 'الدخول غير متاح الآن. حاول لاحقًا.' : 'Access is unavailable. Try later.'));
    } catch { setError(ar ? 'تعذّر الاتصال. حاول مجددًا.' : 'Could not connect. Try again.'); }
    finally { setPending(false); }
  }}>
    <Brand locale={locale}/>
    <h1>{ar ? 'دخول المختبرين' : 'Tester access'}</h1>
    <label>{ar ? 'رمز الدخول' : 'Passcode'}<input autoFocus type="password" autoComplete="current-password" required maxLength={256} value={passcode} onChange={event => setPasscode(event.target.value)} /></label>
    {error && <p role="alert">{error}</p>}
    <button className="start-button" disabled={pending}>{pending ? (ar ? 'جارٍ التحقق…' : 'Checking…') : (ar ? 'دخول' : 'Continue')}</button>
    <button type="button" onClick={onCancel}>{ar ? 'رجوع' : 'Go back'}</button>
  </form>;
}
