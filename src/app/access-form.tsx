'use client';
import { useEffect, useState } from 'react';
import {Brand} from './brand';
export function AccessForm({ locale, onAccess, onCancel }: { locale: 'ar' | 'en'; onAccess: () => void; onCancel: () => void }) {
  const ar = locale === 'ar';
  const [passcode, setPasscode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);
  return <form className="consent access-form task-panel" data-pending={pending} aria-busy={pending} onSubmit={async event => {
    event.preventDefault(); if (pending || retryAt) return; setPending(true); setError('');
    try {
      const response = await fetch('/api/access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode }), signal:AbortSignal.timeout(15000) });
      if (response.ok) { setPasscode(''); onAccess(); }
      else if (response.status === 429) {
        // These are the API's only two windows. Missing/invalid values use the
        // ten-minute fallback rather than trusting arbitrary timer input.
        const seconds = response.headers.get('Retry-After') === '3600' ? 3600 : 600;
        setRetryAt(Date.now() + seconds * 1000);
        setError(seconds === 3600 ? (ar ? 'بلغنا حد محاولات الدخول. حاول بعد ساعة.' : 'Access attempt limit reached. Try in one hour.') : (ar ? 'محاولات كثيرة. حاول بعد ١٠ دقائق.' : 'Too many attempts. Try in 10 minutes.'));
      } else setError(response.status === 401 ? (ar ? 'رمز الدخول غير صحيح.' : 'Incorrect passcode.') : (ar ? 'الدخول غير متاح الآن. حاول لاحقًا.' : 'Access is unavailable. Try later.'));
    } catch { setError(ar ? 'تعذّر الاتصال. حاول مجددًا.' : 'Could not connect. Try again.'); }
    finally { setPending(false); }
  }}>
    <header className="task-heading"><Brand locale={locale}/><h1>{ar ? 'دخول المختبرين' : 'Tester access'}</h1></header>
    <div className="task-fields">
      <label>{ar ? 'رمز الدخول' : 'Passcode'}<input autoFocus type="password" autoComplete="current-password" required maxLength={256} value={passcode} onChange={event => setPasscode(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <button className="start-button" disabled={pending || retryAt !== 0}>{pending ? (ar ? 'جارٍ التحقق…' : 'Checking…') : (ar ? 'دخول' : 'Continue')}</button>
    </div>
    <button type="button" onClick={onCancel}>{ar ? 'رجوع' : 'Go back'}</button>
  </form>;
}
