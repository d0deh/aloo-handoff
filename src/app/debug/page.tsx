'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {APP_NAME_EN,DEFAULT_SETTINGS,SETTINGS_STORAGE_KEY,LEGACY_SETTINGS_STORAGE_KEY,readSettings,changeProvider,type Settings} from '@/core/settings';
import type {ProviderId} from '@/providers/types';
import {METRICS_STORAGE_KEY,parseMetrics,summarizeMetrics,metricsToCsv,type UtteranceMetric} from '@/core/metrics';
const timing=(n:number|null)=>n===null?'—':`${Math.round(n)} ms`;
export default function Debug(){
  const [rows,setRows]=useState<UtteranceMetric[]>([]);
  const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{const read=()=>{try{setRows(parseMetrics(localStorage.getItem(METRICS_STORAGE_KEY)));setSettings(readSettings(localStorage.getItem(SETTINGS_STORAGE_KEY),localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY)));}catch{}};read();window.addEventListener('storage',read);return()=>window.removeEventListener('storage',read);},[]);
  function selectProvider(provider:ProviderId){
    const next=changeProvider(settings,provider);
    try{localStorage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify(next));setSettings(next);setStorageError(false);}catch{setStorageError(true);}
  }
  function download(){const url=URL.createObjectURL(new Blob(['\uFEFF'+metricsToCsv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`tarjimak-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  const summaries=summarizeMetrics(rows);
  return <main className="debug" dir="ltr"><header><h1>{APP_NAME_EN} / debug</h1><div className="debug-actions"><Link href="/">Home</Link><button onClick={download} disabled={!rows.length}>Export CSV</button><button disabled={!rows.length} onClick={()=>{try{localStorage.removeItem(METRICS_STORAGE_KEY);}catch{}setRows([]);}}>Clear</button></div></header>
    <fieldset className="debug-provider"><legend>AI provider</legend><div className="segmented">{(['openai','gemini'] as ProviderId[]).map(provider=><button key={provider} aria-pressed={settings.provider===provider} onClick={()=>selectProvider(provider)}>{provider==='openai'?'OpenAI':'Gemini'}</button>)}</div></fieldset>
    {settings.provider==='openai'&&<p>This OpenAI model cannot translate speech into Arabic. Choose Gemini for Arabic conversation pairs.</p>}
    {storageError&&<p role="alert">The provider choice could not be saved. Allow browser storage and try again.</p>}
    <p>Timings stay on this device. No audio or transcripts are saved. Median targets: first caption &lt; 1,500 ms; translated voice &lt; 3,000 ms, p95 &lt; 6,000 ms.</p>
    {!rows.length?<p className="empty">No utterances recorded. Start a conversation to measure a provider.</p>:<>
    <h2>Provider comparison</h2><p>Completed utterances only; muted audio is excluded from voice latency. Small samples do not establish a reliable p95. Missing observations are shown as —.</p>
    <div className="table-wrap"><table><thead><tr>{['Provider','Pair','Mode','Utterances','Caption n','Caption median','Caption p95','Voice n','Voice median','Voice p95'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{summaries.map(s=><tr key={`${s.provider}-${s.languageA}-${s.languageB}-${s.mode}`}><td>{s.provider}</td><td>{s.languageA} ↔ {s.languageB}</td><td>{s.mode}</td><td>{s.count}</td><td>{s.captionSamples}</td><td>{timing(s.firstCaptionMedian)}</td><td>{timing(s.firstCaptionP95)}</td><td>{s.audioSamples}</td><td>{timing(s.endToAudioMedian)}</td><td>{timing(s.endToAudioP95)}</td></tr>)}</tbody></table></div>
    <h2>Utterances</h2><div className="table-wrap"><table><thead><tr>{['Time','Provider','Direction','Mode','Source caption','Translated caption','Audio received','Playback onset','End → playback','Audio sent','Muted','Outcome'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{[...rows].reverse().map(r=><tr key={r.id}><td>{new Date(r.startedAt).toLocaleTimeString()}</td><td>{r.provider}</td><td>{r.sourceLanguage??'?'} → {r.targetLanguage??'?'}</td><td>{r.mode}</td><td>{timing(r.firstSourceCaptionMs)}</td><td>{timing(r.firstTranslatedCaptionMs)}</td><td>{timing(r.firstAudioReceivedMs)}</td><td>{timing(r.playbackOnsetMs)}</td><td>{timing(r.endToAudioMs)}</td><td>{r.audioSecondsSent.toFixed(2)} s</td><td>{r.muted?'Yes':'No'}</td><td>{r.outcome}</td></tr>)}</tbody></table></div></>}
  </main>;
}
