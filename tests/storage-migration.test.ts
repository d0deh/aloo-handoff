import {describe,expect,it,vi} from 'vitest';
import {readStoredValue} from '../src/browser/storage';
import {readSettings} from '../src/core/settings';

function fixture(values:Record<string,string>={}){
 const data=new Map(Object.entries(values));
 return {data,getItem:vi.fn((key:string)=>data.get(key)??null),setItem:vi.fn((key:string,value:string)=>{data.set(key,value);}),removeItem:vi.fn((key:string)=>{data.delete(key);})};
}
const suffixes=['settings.v2','settings','locale','metrics.v1','consent.v1','install-dismissed'];
describe('one-time local storage rename',()=>{
 it.each(suffixes)('moves %s byte-for-byte and reads its previous key only once',suffix=>{
  const previous=`tarjimak.${suffix}`,current=`alo.${suffix}`,raw='saved preference or measurement';
  const storage=fixture({[previous]:raw});
  expect(readStoredValue(current,storage)).toBe(raw);
  expect(storage.data.get(current)).toBe(raw);expect(storage.data.has(previous)).toBe(false);
  expect(storage.data.get(`${current}.migrated`)).toBe('yes');
  expect(readStoredValue(current,storage)).toBe(raw);
  expect(storage.getItem.mock.calls.filter(([key])=>key===previous)).toHaveLength(1);
 });
 it('preserves an explicit Gemini selection and the separate settings-v1 fallback semantics',()=>{
  const selected={provider:'gemini',a:'ar',b:'en',mode:'auto'};
  const storage=fixture({'tarjimak.settings.v2':JSON.stringify(selected),'tarjimak.settings':JSON.stringify({provider:'gemini',a:'en',b:'zh',mode:'auto'})});
  expect(readSettings(readStoredValue('alo.settings.v2',storage),readStoredValue('alo.settings',storage))).toEqual(selected);
  const old=fixture({'tarjimak.settings':JSON.stringify({provider:'gemini',a:'en',b:'zh',mode:'auto'})});
  expect(readSettings(readStoredValue('alo.settings.v2',old),readStoredValue('alo.settings',old))).toEqual({provider:'openai',a:'en',b:'zh',mode:'auto'});
 });
 it('keeps an existing new value and leaves unrelated keys unchanged',()=>{
  const storage=fixture({'alo.locale':'en','tarjimak.locale':'ar','other.locale':'fr'});
  expect(readStoredValue('alo.locale',storage)).toBe('en');
  expect(storage.data.get('alo.locale')).toBe('en');expect(storage.data.has('tarjimak.locale')).toBe(false);expect(storage.data.get('other.locale')).toBe('fr');
 });
 it('preserves the previous value and uses it in memory if a copy cannot be stored',()=>{
  const storage=fixture({'tarjimak.locale':'en'});
  storage.setItem.mockImplementationOnce(()=>{throw new Error('storage unavailable');});
  expect(readStoredValue('alo.locale',storage)).toBe('en');
  expect(storage.data.get('tarjimak.locale')).toBe('en');expect(storage.data.has('alo.locale')).toBe(false);
  expect(storage.data.has('alo.locale.migrated')).toBe(false);expect(storage.removeItem).not.toHaveBeenCalled();
  expect(readStoredValue('alo.locale',storage)).toBe('en');expect(storage.data.has('tarjimak.locale')).toBe(false);
 });
 it('retains the previous value until the completed migration can be recorded',()=>{
  const storage=fixture({'tarjimak.metrics.v1':'[]'});
  storage.setItem.mockImplementation((key,value)=>{if(key.endsWith('.migrated'))throw new Error('storage full');storage.data.set(key,value);});
  expect(readStoredValue('alo.metrics.v1',storage)).toBe('[]');
  expect(storage.data.get('alo.metrics.v1')).toBe('[]');expect(storage.data.get('tarjimak.metrics.v1')).toBe('[]');expect(storage.removeItem).not.toHaveBeenCalled();
 });
 it('does not resurrect cleared data if removing the previous key failed',()=>{
  const storage=fixture({'tarjimak.metrics.v1':'[{"id":"old"}]'});
  storage.removeItem.mockImplementationOnce(()=>{throw new Error('remove blocked');});
  expect(readStoredValue('alo.metrics.v1',storage)).toBe('[{"id":"old"}]');
  storage.data.delete('alo.metrics.v1');
  expect(readStoredValue('alo.metrics.v1',storage)).toBeNull();
  expect(storage.data.get('tarjimak.metrics.v1')).toBe('[{"id":"old"}]');
  expect(storage.getItem.mock.calls.filter(([key])=>key==='tarjimak.metrics.v1')).toHaveLength(1);
 });
 it('marks absent values once without creating defaults and never parses or rewrites saved metrics',()=>{
  const storage=fixture();expect(readStoredValue('alo.locale',storage)).toBeNull();
  expect(storage.data.has('alo.locale')).toBe(false);storage.data.set('tarjimak.locale','en');
  expect(readStoredValue('alo.locale',storage)).toBeNull();
  const damaged=fixture({'tarjimak.metrics.v1':'invalid JSON'});
  expect(readStoredValue('alo.metrics.v1',damaged)).toBe('invalid JSON');expect(damaged.data.get('alo.metrics.v1')).toBe('invalid JSON');
 });
});
