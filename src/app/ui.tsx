export function Icon({name}:{name:string}){
  const paths:Record<string,React.ReactNode>={
    share:<path d="M12 15V2m-4 4 4-4 4 4M7 9H4v13h16V9h-3"/>,
    'add-home':<><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 7v10M7 12h10"/></>,
    external:<path d="M14 3h7v7M21 3 10 14M10 4H4v16h16v-6"/>,
    offline:<path d="m3 3 18 18M2 8a17 17 0 0 1 4-2M10 5a17 17 0 0 1 12 3M5 12a12 12 0 0 1 4-2M13 10a12 12 0 0 1 6 2M8 16a6 6 0 0 1 7-1M12 20h.01"/>,
    mic:<><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
    'mic-off':<><path d="m3 3 18 18M9 9v3a3 3 0 0 0 5 2M9 5a3 3 0 0 1 6 0v4M5 10v2a7 7 0 0 0 12 5M19 10v2M12 19v3M8 22h8"/></>,
    swap:<><path d="M8 20V4m-4 4 4-4 4 4M16 4v16m-4-4 4 4 4-4"/></>,
    check:<path d="m5 12 4 4 10-10"/>,
    upright:<><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 16h3m2 0h3M8 7h8M8 11h5"/></>,
    facing:<><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 12h16M10 6l2 2 2-2M10 18l2-2 2 2"/></>,
    theme:<><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></>,
    moon:<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.6 8.6 0 1 0 20.5 14Z"/>,
    sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/></>,
    chevron:<path d="m7 10 5 5 5-5"/>,
    mark:<><path d="M4 4h16v12h-7l-5 5v-5H4z"/><path d="M8 8h8M8 12h5"/></>,
    pause:<><path d="M8 5v14M16 5v14"/></>,
    play:<path d="m8 4 12 8-12 8z"/>,
    replay:<><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/></>,
    speaker:<><path d="m4 9 4 0 5-5v16l-5-5H4zM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14"/></>,
    'speaker-off':<><path d="m4 9 4 0 5-5v16l-5-5H4zM17 9l5 6M22 9l-5 6"/></>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    wave:<path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/>,
    settings:<path d="M4 7h9m4 0h3M4 17h3m4 0h9M15 4v6M9 14v6"/>,
    back:<path d="m14 5-7 7 7 7M7 12h14"/>,
  };
  return <svg className={`icon ${['back','replay','play'].includes(name)?'directional':''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths.mic}</svg>;
}
