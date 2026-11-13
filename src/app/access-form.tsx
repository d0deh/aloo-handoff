'use client';
import { useEffect, useId, useRef, useState } from 'react';
import {Brand} from './brand';
export function AccessForm({ locale, onAccess, onCancel }: { locale: 'ar' | 'en'; onAccess: () => void; onCancel: () => void }) {
  const ar = locale === 'ar';
  const fieldId=useId();
  const request=useRef<AbortController|null>(null);
  const [passcode, setPasscode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<'incorrect'|'unavailable'|'network'|'rate'|'global-rate'|null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const messages=ar?{
    incorrect:'رمز الدخول غير صحيح.',unavailable:'الدخول غير متاح الآن. حاول لاحقًا.',network:'تعذّر الاتصال. حاول مجددًا.',rate:'محاولات كثيرة. حاول بعد ١٠ دقائق.','global-rate':'بلغنا حد محاولات الدخول. حاول بعد ساعة.',
  }:{
    incorrect:'Incorrect passcode.',unavailable:'Access is unavailable. Try later.',network:'Could not connect. Try again.',rate:'Too many attempts. Try in 10 minutes.','global-rate':'Access attempt limit reached. Try in one hour.',
  };
  useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);
  return <form className="consent access-form task-panel" lang={locale} dir={ar?'rtl':'ltr'} data-pending={pending} aria-busy={pending} onSubmit={async event => {
    event.preventDefault(); if (request.current || retryAt) return; setPending(true); setError(null);
    const abort=new AbortController();request.current=abort;
    const timeout=setTimeout(()=>abort.abort(),15000);
    try {
      const response = await fetch('/api/access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode }), signal:abort.signal });
      if(request.current!==abort)return;
      if (response.ok) { setPasscode(''); onAccess(); }
      else if (response.status === 429) {
        // These are the API's only two windows. Missing/invalid values use the
        // ten-minute fallback rather than trusting arbitrary timer input.
        const seconds = response.headers.get('Retry-After') === '3600' ? 3600 : 600;
        setRetryAt(Date.now() + seconds * 1000);
        setError(seconds === 3600 ? 'global-rate' : 'rate');
      } else setError(response.status === 401 ? 'incorrect' : 'unavailable');
    } catch { if(request.current===abort)setError('network'); }
    finally { clearTimeout(timeout);if(request.current===abort){request.current=null;setPending(false);} }
  }}>
    <header className="task-heading"><Brand locale={locale}/><h1 id="access-title">{ar ? 'دخول المختبرين' : 'Tester access'}</h1></header>
    <div className="task-fields">
      <label htmlFor={fieldId}>{ar ? 'رمز الدخول' : 'Passcode'}<input id={fieldId} autoFocus type="password" autoComplete="current-password" required maxLength={256} aria-describedby={error?`${fieldId}-error`:undefined} value={passcode} onChange={event => setPasscode(event.target.value)} /></label>
      {error && <p id={`${fieldId}-error`} role="alert">{messages[error]}</p>}
      <button className="start-button" disabled={pending || retryAt !== 0}>{pending ? (ar ? 'جارٍ التحقق…' : 'Checking…') : (ar ? 'دخول' : 'Continue')}</button>
    </div>
    <button type="button" onClick={onCancel}>{ar ? 'رجوع' : 'Go back'}</button>
  </form>;
}
