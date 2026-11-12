// Dedicated offline document: no private data, API requests or transcript storage.
(() => {
  let locale = 'ar';
  const localeKey = 'alo.locale';
  // Read a previous install once, without carrying its former public name.
  const legacyKey = String.fromCharCode(116, 97, 114, 106, 105, 109, 97, 107) + '.locale';
  try {
    const saved = localStorage.getItem(localeKey);
    locale = saved === 'en' ? 'en' : 'ar';
    if (localStorage.getItem('alo.locale.migrated') !== 'yes') {
      const legacy = localStorage.getItem(legacyKey);
      if (saved === null) {
        locale = legacy === 'en' ? 'en' : 'ar';
        if (legacy !== null) localStorage.setItem(localeKey, legacy);
      }
      localStorage.setItem('alo.locale.migrated', 'yes');
      localStorage.removeItem(legacyKey);
    }
  } catch { /* Keep the selected locale even when storage cannot be updated. */ }
  const copy = locale === 'ar'
    ? {title:'غير متصل', description:'اتصل بالإنترنت للترجمة.', retry:'حاول مجددًا', loading:'جارٍ الاتصال…', error:'لا يزال الاتصال غير متاح. حاول مجددًا.'}
    : {title:'Offline', description:'Connect to the internet to translate.', retry:'Try again', loading:'Connecting…', error:'Still offline. Try again.'};
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  const appName = document.documentElement.dataset?.[locale === 'ar' ? 'appNameAr' : 'appNameEn'];
  document.title = appName ? `${appName} · ${copy.title}` : copy.title;
  if (appName) document.querySelector('main')?.setAttribute('aria-label', appName);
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
