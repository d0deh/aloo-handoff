import type { Language } from '../providers/types';

export const firstTurnPrompt: Record<Language,string> = {
  ar:'تحدث لتبدأ', en:'Speak to begin', zh:'开口说话即可开始', ur:'شروع کرنے کے لیے بولیں',
  hi:'शुरू करने के लिए बोलें', id:'Bicara untuk mulai', tr:'Başlamak için konuşun',
  fr:'Parlez pour commencer', es:'Habla para empezar', bn:'শুরু করতে কথা বলুন',
};
type PanelCopy = { hold:string; listening:string; wait:string; speaking:string; paused:string; idle:string; connecting:string; ready:string; mic:string; micOff:string; notice:string };
export const panelCopy: Record<Language, PanelCopy> = {
  ar: { idle:'توقفت المحادثة لعدم النشاط. اضغط متابعة.', hold:'اضغط للتحدث', listening:'يستمع', wait:'انتظر الترجمة', speaking:'يشغّل الترجمة', paused:'متوقف مؤقتًا', connecting:'جارٍ الاتصال…', ready:'جاهز', mic:'الميكروفون يعمل', micOff:'الميكروفون مغلق', notice:'تعالج {provider} صوتك خارج السعودية.' },
  en: { idle:'Paused due to inactivity. Tap Resume.', hold:'Tap to talk', listening:'Listening', wait:'Wait for translation', speaking:'Speaking', paused:'Paused', connecting:'Connecting…', ready:'Ready', mic:'Microphone live', micOff:'Microphone off', notice:'{provider} processes your audio outside Saudi Arabia.' },
  zh: { idle:'因无活动已暂停。点击继续。', hold:'点一下说话', listening:'正在聆听', wait:'请等待翻译', speaking:'正在播放翻译', paused:'已暂停', connecting:'正在连接…', ready:'就绪', mic:'麦克风已开启', micOff:'麦克风已关闭', notice:'{provider} 将在沙特阿拉伯境外处理您的语音。' },
  ur: { idle:'غیر فعالیت کی وجہ سے رک گیا۔ جاری رکھنے کا بٹن دبائیں۔', hold:'بولنے کے لیے دبائیں', listening:'سن رہا ہے', wait:'ترجمے کا انتظار کریں', speaking:'ترجمہ چل رہا ہے', paused:'عارضی طور پر بند', connecting:'رابطہ ہو رہا ہے…', ready:'تیار', mic:'مائیکروفون چل رہا ہے', micOff:'مائیکروفون بند ہے', notice:'{provider} آپ کی آواز سعودی عرب سے باہر پراسیس کرتا ہے۔' },
  hi: { idle:'निष्क्रियता के कारण रुका है। फिर शुरू करें पर टैप करें।', hold:'बोलने के लिए दबाएँ', listening:'सुन रहा है', wait:'अनुवाद की प्रतीक्षा करें', speaking:'अनुवाद चल रहा है', paused:'रुका हुआ', connecting:'कनेक्ट हो रहा है…', ready:'तैयार', mic:'माइक्रोफ़ोन चालू है', micOff:'माइक्रोफ़ोन बंद है', notice:'{provider} आपकी आवाज़ को सऊदी अरब के बाहर प्रोसेस करता है।' },
  id: { idle:'Dijeda karena tidak aktif. Ketuk Lanjutkan.', hold:'Ketuk untuk bicara', listening:'Mendengarkan', wait:'Tunggu terjemahan', speaking:'Memutar terjemahan', paused:'Dijeda', connecting:'Menghubungkan…', ready:'Siap', mic:'Mikrofon aktif', micOff:'Mikrofon mati', notice:'{provider} memproses audio Anda di luar Arab Saudi.' },
  tr: { idle:'Hareketsizlik nedeniyle duraklatıldı. Devam et düğmesine dokunun.', hold:'Konuşmak için dokunun', listening:'Dinleniyor', wait:'Çeviriyi bekleyin', speaking:'Çeviri oynatılıyor', paused:'Duraklatıldı', connecting:'Bağlanıyor…', ready:'Hazır', mic:'Mikrofon açık', micOff:'Mikrofon kapalı', notice:'{provider} sesinizi Suudi Arabistan dışında işler.' },
  fr: { idle:'Pause pour inactivité. Appuyez sur Reprendre.', hold:'Touchez pour parler', listening:'Écoute en cours', wait:'Attendez la traduction', speaking:'Lecture de la traduction', paused:'En pause', connecting:'Connexion…', ready:'Prêt', mic:'Microphone actif', micOff:'Microphone désactivé', notice:'{provider} traite votre voix hors d’Arabie saoudite.' },
  es: { idle:'Pausa por inactividad. Pulsa Reanudar.', hold:'Toca para hablar', listening:'Escuchando', wait:'Espera la traducción', speaking:'Reproduciendo traducción', paused:'En pausa', connecting:'Conectando…', ready:'Listo', mic:'Micrófono activo', micOff:'Micrófono apagado', notice:'{provider} procesa tu audio fuera de Arabia Saudí.' },
  bn: { idle:'নিষ্ক্রিয়তার কারণে বিরতি দেওয়া হয়েছে। চালিয়ে যান বোতামে চাপুন।', hold:'কথা বলতে চাপুন', listening:'শুনছে', wait:'অনুবাদের জন্য অপেক্ষা করুন', speaking:'অনুবাদ চলছে', paused:'বিরতি দেওয়া হয়েছে', connecting:'সংযোগ হচ্ছে…', ready:'প্রস্তুত', mic:'মাইক্রোফোন চালু', micOff:'মাইক্রোফোন বন্ধ', notice:'{provider} সৌদি আরবের বাইরে আপনার অডিও প্রক্রিয়া করে।' },
};
