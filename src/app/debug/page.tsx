'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {providerNames} from '@/core/settings';
import {METRICS_STORAGE_KEY,parseMetrics,summarizeMetrics,metricsToCsv,type UtteranceMetric} from '@/core/metrics';
import {usePageMetadata} from '../page-metadata';
import {useLocale} from '../locale';
import {Icon} from '../ui';
import {readStoredValue} from '@/browser/storage';
const timing=(value:number|null)=>value===null?'—':`${Math.round(value)} ms`;
export default function Debug(){
  const [locale,setLocale]=useLocale();const ar=locale==='ar';usePageMetadata('debug',locale);
  const [rows,setRows]=useState<UtteranceMetric[]>([]);
  const [storageError,setStorageError]=useState(false);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{const read=()=>{try{setRows(parseMetrics(readStoredValue(METRICS_STORAGE_KEY)));setStorageError(false);}catch{setStorageError(true);}finally{setLoading(false);}};read();window.addEventListener('storage',read);return()=>window.removeEventListener('storage',read);},[]);
  function download(){try{const url=URL.createObjectURL(new Blob(['\uFEFF'+metricsToCsv(rows)],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`alo-${new Date().toISOString().slice(0,10)}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{setStorageError(true);}}
  const t=ar?{title:'القياسات',home:'الرئيسية',export:'تصدير CSV',clear:'مسح',settings:'الإعدادات',source:'النص الأصلي',translated:'النص المترجم',received:'وصول الصوت',playback:'بدء التشغيل',summary:'مقارنة الخدمات',turns:'الأدوار',empty:'لا توجد قياسات بعد. ابدأ محادثة لتسجيل القياسات.',error:'تعذّر الوصول إلى بيانات المتصفح. اسمح بالتخزين وحاول مجددًا.',loading:'جارٍ تحميل القياسات…',sent:'الصوت المرسل',muted:'مكتوم',audible:'مسموع',hold:'ضغط',auto:'تلقائي',median:'الوسيط',count:'الأدوار',end:'نهاية الكلام إلى التشغيل'}:{title:'Measurements',home:'Home',export:'Export CSV',clear:'Clear',settings:'Settings',source:'Source caption',translated:'Translated caption',received:'Audio received',playback:'Playback onset',summary:'Provider comparison',turns:'Utterances',empty:'No utterances recorded. Start a conversation to measure a provider.',error:'Browser data could not be accessed. Allow storage and try again.',loading:'Loading measurements…',sent:'Audio sent',muted:'Muted',audible:'Audible',hold:'Tap',auto:'Auto',median:'Median',count:'Turns',end:'Speech end to playback'};
  const labels=[t.source,t.translated,t.received,t.playback];
  const recentArabic=new Set(rows.filter(row=>row.targetLanguage==='ar').slice(-10).map(row=>row.id));
  const voiceLabel=(voice:UtteranceMetric['playbackVoice'])=>voice==='saudi'?(ar?'صوت سعودي':'Saudi voice'):voice==='live'?(ar?'صوت مباشر':'Live voice'):null;
  const outcomes=ar?{completed:'مكتمل',cancelled:'ملغى',no_output:'لا صوت',ambiguous:'غير محدد',error:'خطأ'}:{completed:'Completed',cancelled:'Cancelled',no_output:'No audio',ambiguous:'Uncertain',error:'Error'};
  return <main className="debug" lang={locale} dir={ar?'rtl':'ltr'}>
    <header className="page-header"><h1>{t.title}</h1><nav>{(loading||rows.length>0)&&<Link href="/"><Icon name="back"/>{t.home}</Link>}<Link href="/settings">{t.settings}</Link><button className="locale-switch" lang={ar?'en':'ar'} onClick={()=>setLocale(ar?'en':'ar')}>{ar?'English':'العربية'}</button></nav></header>
    {storageError&&<p className="debug-error" role="alert">{t.error}</p>}
    {loading?<p role="status" className="empty">{t.loading}</p>:!rows.length?<section className="debug-empty"><p className="empty">{t.empty}</p><Link className="debug-home recovery-action" href="/"><Icon name="back"/>{t.home}</Link></section>:<>
      {rows.length>1&&<section className="metric-group"><h2>{t.summary}</h2>{summarizeMetrics(rows).map(summary=>{
        const values=[[summary.sourceMedian,summary.sourceP95],[summary.firstCaptionMedian,summary.firstCaptionP95],[summary.receivedMedian,summary.receivedP95],[summary.playbackMedian,summary.playbackP95]];
        return <section className="metric-summary" key={`${summary.provider}-${summary.languageA}-${summary.languageB}-${summary.mode}-${summary.playbackVoice??''}`}><h3><bdi dir="ltr">{providerNames[summary.provider]} · {summary.languageA} ↔ {summary.languageB}</bdi> · {summary.mode==='hold'?t.hold:t.auto}{summary.playbackVoice&&' · '+voiceLabel(summary.playbackVoice)} · {t.count}: {summary.count}</h3><dl className="metric-grid">{values.map(([median,p95],index)=><div key={labels[index]}><dt>{labels[index]}</dt><dd><bdi dir="ltr">{timing(median)}</bdi><small>{t.median} · <bdi dir="ltr">p95 {timing(p95)}</bdi></small></dd></div>)}</dl></section>;
      })}</section>}
      <div className="debug-actions"><button onClick={download}>{t.export}</button><button onClick={()=>{try{localStorage.removeItem(METRICS_STORAGE_KEY);setRows([]);setStorageError(false);}catch{setStorageError(true);}}}>{t.clear}</button></div>
      <section><h2>{t.turns}</h2><ol className="utterance-list">{[...rows].reverse().map(row=><li key={row.id}>
        <details className="utterance-record" open={rows.length===1}>
          <summary className="utterance-heading"><Icon name="chevron"/><span className="utterance-label"><time dateTime={row.startedAt}>{new Date(row.startedAt).toLocaleTimeString(locale)}</time><bdi dir="ltr">{providerNames[row.provider]} · {row.sourceLanguage??'?'} → {row.targetLanguage??'?'}</bdi><span>{outcomes[row.outcome]}{row.playbackVoice&&' · '+voiceLabel(row.playbackVoice)}{recentArabic.has(row.id)&&row.speechFailure&&<> · <bdi dir="ltr" data-testid="arabic-fallback">{row.speechFailure}</bdi></>}</span></span></summary>
          <div className="utterance-body">
            <dl className="metric-grid">{[row.firstSourceCaptionMs,row.firstTranslatedCaptionMs,row.firstAudioReceivedMs,row.playbackOnsetMs].map((value,index)=><div key={labels[index]}><dt>{labels[index]}</dt><dd><bdi dir="ltr">{timing(value)}</bdi></dd></div>)}</dl>
            <div className="utterance-details"><span>{t.sent}: <bdi dir="ltr">{row.audioSecondsSent.toFixed(2)} s</bdi></span><span>{row.muted?t.muted:t.audible}</span><span>{t.end}: <bdi dir="ltr">{timing(row.endToAudioMs)}</bdi></span></div>
          </div>
        </details>
      </li>)}</ol></section>
    </>}
  </main>;
}
