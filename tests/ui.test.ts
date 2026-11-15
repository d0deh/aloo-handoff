import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import ErrorPage from '../src/app/error';
import Loading from '../src/app/loading';
import NotFound from '../src/app/not-found';
import {AccessForm} from '../src/app/access-form';
import {Brand} from '../src/app/brand';
import {APP_NAME_AR,APP_NAME_EN} from '../src/core/settings';
import {markPaths} from '../scripts/brand-art.mjs';
it('offers bilingual recovery without exposing error details',()=>{
  const html=renderToStaticMarkup(createElement(ErrorPage,{reset:()=>{}}));
  expect(html).toContain('تعذّر فتح الصفحة');expect(html).toContain('Could not open this page');
  expect(html).toContain('Try again');expect(html).toContain('<button');
  expect(html.match(/<h1(?: |>)/g)).toHaveLength(1);expect(html).toContain(`aria-label="${APP_NAME_AR}"`);
});
it('announces loading in Arabic and English',()=>{
  const html=renderToStaticMarkup(createElement(Loading));
  expect(html).toContain('role="status"');expect(html).toContain('جارٍ التحميل');expect(html).toContain('Loading');
  expect(html).toContain('class="launch-mark"');expect(html).toContain('brand-icon');expect(html).toContain('aria-hidden="true"');
});
it.each(['ar','en'] as const)('renders the %s brand as mark plus name with a localized accessible name and no heading',locale=>{
  const html=renderToStaticMarkup(createElement(Brand,{locale}));
  expect(html).toContain(`role="img"`);expect(html).toContain(`aria-label="${locale==='ar'?APP_NAME_AR:APP_NAME_EN}"`);
  expect(html).toContain('focusable="false"');expect(html).not.toMatch(/<(?:text|h1)\b/);
  expect(html.match(/<path /g)).toHaveLength(markPaths.length);
  for(const path of markPaths)expect(html).toContain(`d="${path.d}"`);
  expect(html).toContain(`>${locale==='ar'?APP_NAME_AR:APP_NAME_EN}</span>`);
});
it('keeps decorative brand art out of the accessibility tree and uses the shared icon geometry',()=>{
  const html=renderToStaticMarkup(createElement(Brand,{kind:'icon',decorative:true}));
  expect(html).toContain('aria-hidden="true"');expect(html).not.toContain('role="img"');expect(html).not.toContain('aria-label=');
  expect(html).toContain('brand-background');expect(html).toContain('brand-voice-a');expect(html).toContain('brand-voice-b');
  expect(html.match(/<path /g)).toHaveLength(markPaths.length);
  for(const path of markPaths)expect(html).toContain(`d="${path.d}"`);
});
it('preserves recovery and passcode task headings beside the wordmark',()=>{
  const missing=renderToStaticMarkup(createElement(NotFound));
  expect(missing).toContain('الصفحة غير موجودة');expect(missing).toContain('Page not found');
  expect(missing.match(/<h1(?: |>)/g)).toHaveLength(1);expect(missing).toContain('brand-wordmark');
  for(const locale of ['ar','en'] as const){
    const access=renderToStaticMarkup(createElement(AccessForm,{locale,onAccess:()=>{},onCancel:()=>{}}));
    expect(access.match(/<h1(?: |>)/g)).toHaveLength(1);expect(access).toContain(locale==='ar'?'دخول المختبرين':'Tester access');
    expect(access).toContain(`aria-label="${locale==='ar'?APP_NAME_AR:APP_NAME_EN}"`);expect(access).toContain('type="password"');
  }
});
