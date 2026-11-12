export function Icon({name}:{name:string}){
  const paths:Record<string,React.ReactNode>={
    mic:<><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
    'mic-off':<><path d="m3 3 18 18M9 9v3a3 3 0 0 0 5 2M9 5a3 3 0 0 1 6 0v4M5 10v2a7 7 0 0 0 12 5M19 10v2M12 19v3M8 22h8"/></>,
    swap:<><path d="M8 20V4m-4 4 4-4 4 4M16 4v16m-4-4 4 4 4-4"/></>,
    chevron:<path d="m7 10 5 5 5-5"/>,
    mark:<><path d="M4 4h16v12h-7l-5 5v-5H4z"/><path d="M8 8h8M8 12h5"/></>,
    pause:<><path d="M8 5v14M16 5v14"/></>,
    play:<path d="m8 4 12 8-12 8z"/>,
    replay:<><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/></>,
    speaker:<><path d="m4 9 4 0 5-5v16l-5-5H4zM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14"/></>,
    'speaker-off':<><path d="m4 9 4 0 5-5v16l-5-5H4zM17 9l5 6M22 9l-5 6"/></>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    wave:<path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/>,
    back:<path d="m14 5-7 7 7 7M7 12h14"/>,
  };
  return <svg className={`icon ${['back','replay','play'].includes(name)?'directional':''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths.mic}</svg>;
}
