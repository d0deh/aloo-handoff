import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import ErrorPage from '../src/app/error';
import Loading from '../src/app/loading';
it('offers bilingual recovery without exposing error details',()=>{
  const html=renderToStaticMarkup(createElement(ErrorPage,{reset:()=>{}}));
  expect(html).toContain('تعذّر فتح الصفحة');expect(html).toContain('Could not open this page');
  expect(html).toContain('Try again');expect(html).toContain('<button');
});
it('announces loading in Arabic and English',()=>{
  const html=renderToStaticMarkup(createElement(Loading));
  expect(html).toContain('role="status"');expect(html).toContain('جارٍ التحميل');expect(html).toContain('Loading');
});
