// Dedicated offline document: no private data, API requests or transcript storage.
(() => {
  let locale = 'ar';
  try { if (localStorage.getItem('tarjimak.locale') === 'en') locale = 'en'; } catch { /* Arabic fallback when storage is unavailable. */ }
  const copy = locale === 'ar'
    ? {title:'غير متصل', description:'اتصل بالإنترنت للترجمة.', retry:'حاول مجددًا', loading:'جارٍ الاتصال…', error:'لا يزال الاتصال غير متاح. حاول مجددًا.'}
    : {title:'Offline', description:'Connect to the internet to translate.', retry:'Try again', loading:'Connecting…', error:'Still offline. Try again.'};
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  document.title = copy.title;
  document.querySelector('meta[name=description]').content = copy.description;
  document.getElementById('heading').textContent = copy.title;
  document.getElementById('description').textContent = copy.description;
  const retry = document.getElementById('retry');
  const error = document.getElementById('error');
  retry.textContent = copy.retry;
  retry.addEventListener('click', async () => {
    retry.disabled = true;
    retry.textContent = copy.loading;
    error.hidden = true;
    try {
      const response = await fetch('/manifest.webmanifest', {method:'HEAD', cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('offline');
      location.replace(location.pathname === '/offline.html' ? '/' : location.href);
    } catch {
      error.textContent = copy.error;
      error.hidden = false;
      retry.disabled = false;
      retry.textContent = copy.retry;
    }
  });
})();
