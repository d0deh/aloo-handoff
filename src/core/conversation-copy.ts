import type { Language } from '../providers/types';
import { messageFor } from './messages';
import { panelCopy } from './panel-copy';

export type RecoveryAction = 'resume' | 'reconnect' | 'home' | 'manual';
export const recoveryActions: Record<Language, Record<RecoveryAction, string>> = {
  ar: { resume:'متابعة', reconnect:'إعادة الاتصال', home:'الرئيسية', manual:'استخدم الضغط للتحدث' },
  en: { resume:'Resume', reconnect:'Reconnect', home:'Home', manual:'Use tap to talk' },
  zh: { resume:'继续', reconnect:'重新连接', home:'主页', manual:'按住说话' },
  ur: { resume:'جاری رکھیں', reconnect:'دوبارہ جڑیں', home:'ابتدائی صفحہ', manual:'بولنے کے لیے دبائے رکھیں' },
  hi: { resume:'जारी रखें', reconnect:'फिर से जोड़ें', home:'होम', manual:'बोलने के लिए दबाए रखें' },
  id: { resume:'Lanjutkan', reconnect:'Hubungkan lagi', home:'Beranda', manual:'Tahan untuk bicara' },
  tr: { resume:'Devam et', reconnect:'Yeniden bağlan', home:'Ana sayfa', manual:'Basılı tutarak konuş' },
  fr: { resume:'Reprendre', reconnect:'Reconnecter', home:'Accueil', manual:'Maintenir pour parler' },
  es: { resume:'Reanudar', reconnect:'Reconectar', home:'Inicio', manual:'Mantén pulsado para hablar' },
  bn: { resume:'চালিয়ে যান', reconnect:'আবার যুক্ত হোন', home:'মূল পাতা', manual:'কথা বলতে চেপে ধরুন' },
};

type Problem = 'permission' | 'microphone' | 'connection' | 'session' | 'daily' | 'limit' | 'long' | 'empty' | 'direction' | 'access' | 'unsupported' | 'unavailable';
const problemCodes: Record<string, Problem> = {
  mic_denied:'permission', microphone_denied:'permission', NotAllowedError:'permission',
  mic_unavailable:'microphone', audio_processing_failed:'microphone',
  session_expired:'session', session_limit:'session', audio_interrupted:'session', offline:'session', gpt_live_connection_lost:'connection',
  daily_budget_exhausted:'daily', rate_limited:'limit',
  long_utterance:'long', output_too_long:'long',
  no_translation:'empty', no_output:'empty', translation_timeout:'empty',
  ambiguous_direction:'direction', language_mismatch:'direction', tester_access_required:'access',
  unsupported_pair:'unsupported', audio_unsupported:'unsupported', provider_not_configured:'unavailable', tester_not_configured:'unavailable',
};
// Short participant-facing recovery copy. Server/debug details remain in messages.ts.
const problems: Record<Exclude<Language,'ar'|'en'>, Record<Problem,string>> = {
  zh: { unavailable:'翻译服务尚未开放。', permission:'请在浏览器设置中允许使用麦克风。', microphone:'麦克风不可用，请检查后重试。', connection:'连接已断开，请重新连接。', session:'会话已暂停，请继续。', daily:'今日测试次数已用完，请明天再试。', limit:'会话次数已达上限。', long:'已达到时长限制，请分段继续。', empty:'未收到翻译语音，请再说一次。', direction:'未能识别说话者，请按住说话。', access:'访问已过期，请返回主页登录。', unsupported:'暂不支持此语言或浏览器。' },
  ur: { unavailable:'ترجمے کی خدمت ابھی دستیاب نہیں۔', permission:'براؤزر کی ترتیبات میں مائیکروفون کی اجازت دیں۔', microphone:'مائیکروفون دستیاب نہیں۔ اسے چیک کر کے دوبارہ کوشش کریں۔', connection:'رابطہ منقطع ہو گیا۔ دوبارہ جڑیں۔', session:'گفتگو رک گئی ہے۔ جاری رکھیں۔', daily:'آج کی آزمائشی حد پوری ہو گئی۔ کل کوشش کریں۔', limit:'گفتگو کی حد پوری ہو گئی۔', long:'بولنے کی حد پوری ہو گئی۔ اگلی باری میں جاری رکھیں۔', empty:'ترجمے کی آواز نہیں ملی۔ دوبارہ بولیں۔', direction:'بولنے والے کی شناخت نہیں ہوئی۔ دبائے رکھ کر بولیں۔', access:'رسائی ختم ہو گئی۔ ابتدائی صفحے سے دوبارہ داخل ہوں۔', unsupported:'یہ زبان یا براؤزر دستیاب نہیں۔' },
  hi: { unavailable:'अनुवाद सेवा अभी उपलब्ध नहीं है।', permission:'ब्राउज़र सेटिंग में माइक्रोफ़ोन की अनुमति दें।', microphone:'माइक्रोफ़ोन उपलब्ध नहीं है। जाँचकर फिर कोशिश करें।', connection:'कनेक्शन टूट गया। फिर से जोड़ें।', session:'बातचीत रुक गई है। जारी रखें।', daily:'आज की परीक्षण सीमा पूरी हुई। कल कोशिश करें।', limit:'सत्र सीमा पूरी हुई।', long:'बोलने की समय सीमा पूरी हुई। अगली बारी में जारी रखें।', empty:'अनुवाद की आवाज़ नहीं मिली। फिर से बोलें।', direction:'वक्ता पहचाना नहीं गया। दबाए रखकर बोलें।', access:'प्रवेश समाप्त हो गया। होम से फिर प्रवेश करें।', unsupported:'यह भाषा या ब्राउज़र समर्थित नहीं है।' },
  id: { unavailable:'Layanan terjemahan belum tersedia.', permission:'Izinkan mikrofon di pengaturan browser.', microphone:'Mikrofon tidak tersedia. Periksa lalu coba lagi.', connection:'Koneksi terputus. Hubungkan lagi.', session:'Percakapan dijeda. Ketuk Lanjutkan.', daily:'Batas uji hari ini tercapai. Coba besok.', limit:'Batas sesi tercapai.', long:'Batas waktu bicara tercapai. Lanjutkan pada giliran berikutnya.', empty:'Audio terjemahan belum diterima. Coba bicara lagi.', direction:'Pembicara belum dikenali. Tahan untuk bicara.', access:'Akses berakhir. Masuk lagi dari Beranda.', unsupported:'Bahasa atau browser ini belum didukung.' },
  tr: { unavailable:'Çeviri hizmeti henüz kullanılamıyor.', permission:'Tarayıcı ayarlarında mikrofona izin verin.', microphone:'Mikrofon kullanılamıyor. Kontrol edip tekrar deneyin.', connection:'Bağlantı kesildi. Yeniden bağlanın.', session:'Görüşme duraklatıldı. Devam edin.', daily:'Bugünün deneme sınırına ulaşıldı. Yarın deneyin.', limit:'Oturum sınırına ulaşıldı.', long:'Konuşma süresi doldu. Yeni bir turda devam edin.', empty:'Çeviri sesi gelmedi. Tekrar konuşun.', direction:'Konuşmacı belirlenemedi. Basılı tutarak konuşun.', access:'Erişim süresi doldu. Ana sayfadan tekrar giriş yapın.', unsupported:'Bu dil veya tarayıcı desteklenmiyor.' },
  fr: { unavailable:'Le service de traduction n’est pas encore disponible.', permission:'Autorisez le microphone dans les réglages du navigateur.', microphone:'Microphone indisponible. Vérifiez-le puis réessayez.', connection:'Connexion perdue. Reconnectez-vous.', session:'Conversation en pause. Appuyez sur Reprendre.', daily:'Limite de test atteinte pour aujourd’hui. Réessayez demain.', limit:'Limite de sessions atteinte.', long:'Durée de parole atteinte. Continuez dans un nouveau tour.', empty:'Aucun son traduit reçu. Essayez de parler à nouveau.', direction:'Locuteur non identifié. Maintenez pour parler.', access:'Accès expiré. Revenez à l’accueil pour vous connecter.', unsupported:'Cette langue ou ce navigateur n’est pas pris en charge.' },
  es: { unavailable:'El servicio de traducción aún no está disponible.', permission:'Permite el micrófono en los ajustes del navegador.', microphone:'Micrófono no disponible. Revísalo e inténtalo de nuevo.', connection:'Se perdió la conexión. Vuelve a conectar.', session:'Conversación en pausa. Pulsa Reanudar.', daily:'Se alcanzó el límite de pruebas de hoy. Vuelve mañana.', limit:'Se alcanzó el límite de sesiones.', long:'Se alcanzó el tiempo de habla. Continúa en otro turno.', empty:'No llegó el audio traducido. Intenta hablar de nuevo.', direction:'No se identificó al hablante. Mantén pulsado para hablar.', access:'El acceso caducó. Vuelve al inicio para entrar.', unsupported:'Este idioma o navegador no es compatible.' },
  bn: { unavailable:'অনুবাদ সেবা এখনও চালু হয়নি।', permission:'ব্রাউজারের সেটিংসে মাইক্রোফোন ব্যবহারের অনুমতি দিন।', microphone:'মাইক্রোফোন পাওয়া যাচ্ছে না। পরীক্ষা করে আবার চেষ্টা করুন।', connection:'সংযোগ বিচ্ছিন্ন হয়েছে। আবার যুক্ত হোন।', session:'কথোপকথনে বিরতি হয়েছে। চালিয়ে যান।', daily:'আজকের পরীক্ষার সীমা শেষ। আগামীকাল চেষ্টা করুন।', limit:'সেশনের সীমা শেষ।', long:'কথা বলার সময়সীমা শেষ। পরের পালায় চালিয়ে যান।', empty:'অনুবাদের শব্দ আসেনি। আবার বলুন।', direction:'বক্তাকে শনাক্ত করা যায়নি। চেপে ধরে কথা বলুন।', access:'প্রবেশের মেয়াদ শেষ। মূল পাতা থেকে আবার প্রবেশ করুন।', unsupported:'এই ভাষা বা ব্রাউজার সমর্থিত নয়।' },
};

const readMissingAudio: Record<Exclude<Language,'ar'|'en'>,string> = {
  zh:'请阅读译文，补充未播放的部分。',
  ur:'جہاں آواز نہ آئی ہو وہاں ترجمہ پڑھیں۔',
  hi:'जहाँ आवाज़ नहीं आई, वहाँ अनुवाद पढ़ें।',
  id:'Baca terjemahan untuk bagian tanpa suara.',
  tr:'Sesi gelmeyen bölümler için çeviriyi okuyun.',
  fr:'Lisez la traduction pour les passages sans audio.',
  es:'Lee la traducción de las partes sin audio.',
  bn:'যে অংশের শব্দ শোনা যায়নি, তার অনুবাদ পড়ুন।',
};

export function participantRecovery(language: Language, code: string): string {
  if(code==='paused')return panelCopy[language].paused;
  if(code==='idle')return panelCopy[language].idle;
  if(language==='ar'||language==='en')return messageFor(code,language);
  if(code==='speech_partial')return readMissingAudio[language];
  return problems[language][problemCodes[code]??'connection'];
}

export const retryIn: Record<Language,string> = {
  ar:'حاول بعد', en:'Try again in', zh:'请稍后重试', ur:'دوبارہ کوشش کریں', hi:'फिर कोशिश करें',
  id:'Coba lagi dalam', tr:'Tekrar deneyin', fr:'Réessayez dans', es:'Vuelve a intentarlo en', bn:'আবার চেষ্টা করুন',
};
