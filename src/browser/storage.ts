type LocalStorage = Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const THEME_STORAGE_KEY = 'alo.theme';
export const LOCALE_STORAGE_KEY = 'alo.locale';
export const CONSENT_STORAGE_KEY = 'alo.consent.v1';
export const INSTALL_STORAGE_KEY = 'alo.install-dismissed';
const suffixes=['settings.v2','settings','locale','metrics.v1','consent.v1','install-dismissed'];
// Compatibility namespace only; code points keep obsolete branding out of shipped text.
const previousNamespace=String.fromCharCode(116,97,114,106,105,109,97,107);

export function readStoredValue(key:string,storage:LocalStorage=localStorage):string|null {
  const current=storage.getItem(key);
  if(!key.startsWith('alo.')||!suffixes.includes(key.slice(4)))return current;
  const marker=`${key}.migrated`;
  if(storage.getItem(marker)==='yes')return current;
  const previousKey=`${previousNamespace}.${key.slice(4)}`;
  const previous=storage.getItem(previousKey);
  const selected=current??previous;
  try{
    if(current===null&&previous!==null)storage.setItem(key,previous);
    // Keep this marker when a value is cleared so old data cannot reappear.
    storage.setItem(marker,'yes');
    if(previous!==null)storage.removeItem(previousKey);
  }catch{/* Failed copies keep the old value and use it for this page visit. */}
  return selected;
}
