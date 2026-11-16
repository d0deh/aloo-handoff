export const messages = {
  mic_unavailable: { en:'The microphone is unavailable. Check your microphone and try again.', ar:'الميكروفون غير متاح. تحقق منه ثم حاول مجددًا.' },
  mic_denied: { en:'Allow microphone access in your browser settings, then try again.', ar:'اسمح باستخدام الميكروفون من إعدادات المتصفح، ثم أعد المحاولة.' },
  session_expired: { en:'The session timed out. Tap Resume.', ar:'انتهت مهلة الجلسة. اضغط متابعة.' },
  session_limit: { en:'The five-minute session ended. Tap Resume to continue.', ar:'انتهت الجلسة بعد خمس دقائق. اضغط متابعة للاستمرار.' },
  gpt_live_connection_lost: { en:'The connection was lost. Tap Resume to reconnect.', ar:'انقطع الاتصال. اضغط متابعة لإعادة الاتصال.' },
  audio_interrupted: { en:'Audio was interrupted. Tap Resume.', ar:'انقطع الصوت. اضغط متابعة.' },
  offline: { en:'Connection lost. Tap Resume to continue.', ar:'انقطع الاتصال. اضغط متابعة.' },
  long_utterance: { en:'Speaking limit reached. Continue in a new turn.', ar:'بلغت الحد الأقصى للتحدث. أكمل في دور جديد.' },
  output_too_long: { en:'The translation exceeded the audio limit. Reconnect and use shorter turns.', ar:'تجاوزت الترجمة الحد الصوتي. أعد الاتصال وتحدث بجمل أقصر.' },
  no_translation: { en:'No translated audio arrived. Try speaking again.', ar:'لم يصل صوت مترجم. حاول التحدث مجددًا.' },
  speech_partial: { en:'Read the translation for any missing audio.', ar:'اقرأ الترجمة للأجزاء التي لم تُشغَّل.' },
  ambiguous_direction: { en:'Speaker not identified.', ar:'لم يتضح المتحدث.' },
  language_mismatch: { en:'The detected language differs from the selected languages. Check the pair and try again.', ar:'اللغة المكتشفة تختلف عن اللغات المختارة. تحقّق من الاختيار وحاول مجددًا.' },
  tester_access_required: { en:'Tester access expired. Return Home and enter the passcode.', ar:'انتهت صلاحية الدخول. ارجع للرئيسية وأدخل الرمز.' },
  tester_not_configured: { en:'Tester access is not available yet.', ar:'دخول المختبرين غير متاح بعد.' },
  rate_limited: { en:'Session limit reached.', ar:'بلغنا حد الجلسات.' },
  daily_budget_exhausted: { en:'Today’s testing limit has been reached. Try tomorrow.', ar:'بلغنا حد الاختبار اليوم. حاول غدًا.' },
  provider_not_configured: { en:'Translation is not configured yet.', ar:'خدمة الترجمة لم تُفعّل بعد.' },
  unsupported_pair: { en:'This language pair is not supported.', ar:'هذا الزوج من اللغات غير مدعوم.' },
  audio_unsupported: { en:'Open a current Safari or Chrome browser to use audio.', ar:'افتح Safari أو Chrome محدثًا لاستخدام الصوت.' },
  connection_failed: { en:'Could not connect to the translation service. Try again.', ar:'تعذّر الاتصال بخدمة الترجمة. حاول مرة أخرى.' },
} as const;
export function messageFor(code:string|null|undefined, locale:'ar'|'en') {
  const key = code === 'NotAllowedError' || code === 'microphone_denied' ? 'mic_denied' : code === 'no_output' || code === 'translation_timeout' ? 'no_translation' : code;
  return (messages[key as keyof typeof messages] ?? messages.connection_failed)[locale];
}
