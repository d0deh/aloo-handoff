export function phonePlatform(userAgent:string, touchPoints=0) {
  const ios=/iPhone|iPad|iPod/i.test(userAgent)||/Macintosh/.test(userAgent)&&touchPoints>1;
  return {ios, mobile:ios||/Android/i.test(userAgent), embedded:/Instagram|FBAN|FBAV|WhatsApp|Line\/|TikTok|Snapchat|; wv\)/i.test(userAgent)};
}
export function holdHaptic(accepted:boolean) {
  if(!/Android/i.test(navigator.userAgent)||!navigator.vibrate)return;
  try{navigator.vibrate(accepted?20:[15,35,15]);}catch{/* Optional device feedback. */}
}
