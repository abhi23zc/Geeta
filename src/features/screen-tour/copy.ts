import type { AppLanguage } from '../../i18n/model.ts';
import { interpolate } from '../../i18n/model.ts';

export type LocalizedTourText = {
  en: string;
  hi: string;
  hinglish: string;
};

export function pickTourText(text: LocalizedTourText, language: AppLanguage): string {
  return text[language];
}

export const tourUiCopy = {
  skip: {
    en: 'Skip',
    hi: 'छोड़ें',
    hinglish: 'Skip',
  },
  back: {
    en: 'Back',
    hi: 'पीछे',
    hinglish: 'Pichhe',
  },
  next: {
    en: 'Next',
    hi: 'आगे',
    hinglish: 'Aage',
  },
  gotIt: {
    en: 'Got it',
    hi: 'समझ गया',
    hinglish: 'Samajh gaya',
  },
  guideLabel: {
    en: 'Screen guide',
    hi: 'स्क्रीन गाइड',
    hinglish: 'Screen guide',
  },
  stepOf: {
    en: 'Step {current} of {total}',
    hi: 'चरण {current}, कुल {total}',
    hinglish: 'Step {current} / {total}',
  },
} as const;

export function formatStepOf(current: number, total: number, language: AppLanguage): string {
  return interpolate(tourUiCopy.stepOf[language], { current, total });
}

export const tourStepCopy = {
  // ── Home ────────────────────────────────────────────────────────────────────
  'home.language.title': {
    en: 'Switch Language Anytime',
    hi: 'कभी भी भाषा बदलें',
    hinglish: 'Kabhi bhi language badlein',
  },
  'home.language.body': {
    en: 'Tap here anytime to switch the app between English, हिंदी, and Hinglish.',
    hi: 'यहाँ टैप करके आप कभी भी ऐप की भाषा English, हिंदी या Hinglish में बदल सकते हैं।',
    hinglish: 'Yahan tap karke aap kabhi bhi app ko English, हिंदी ya Hinglish mein switch kar sakte hain.',
  },
  'home.growth.title': {
    en: 'Your 30-Day Growth Tree',
    hi: 'आपका 30-दिवसीय विकास वृक्ष',
    hinglish: 'Aapka 30-Day Growth Tree',
  },
  'home.growth.body': {
    en: 'Your tree grows 1 level every day you complete both daily habits. Reach Level 30 to plant a real tree in your name—tap below to view your full calendar.',
    hi: 'दोनों दैनिक अभ्यास पूरे करने पर आपका वृक्ष हर दिन 1 स्तर बढ़ता है। स्तर 30 पर आपके नाम एक असली पेड़ लगाया जाएगा—कैलेंडर देखने के लिए नीचे टैप करें।',
    hinglish: 'Dono daily habits poori karne par aapka tree roz 1 level badhta hai. Level 30 par aapke naam ek real tree lagta hai—calendar ke liye neeche tap karein.',
  },
  'home.dailyGoal.title': {
    en: 'Daily Goal (2 / 2)',
    hi: 'दैनिक लक्ष्य (2 / 2)',
    hinglish: 'Daily Goal (2 / 2)',
  },
  'home.dailyGoal.body': {
    en: 'Complete your Morning Alarm Ritual (+10 pts) and a daily Quiz Round (+10 pts) to earn 20 permanent Lotus Points and grow your tree.',
    hi: 'सुबह की अलार्म साधना (+10 अंक) और दैनिक क्विज़ (+10 अंक) पूरा करके 20 स्थायी कमल अंक पाएं और वृक्ष बढ़ाएं।',
    hinglish: 'Morning Alarm Ritual (+10 pts) aur daily Quiz Round (+10 pts) poora karke 20 permanent Lotus Points paayein aur tree grow karein.',
  },
  'home.alarm.title': {
    en: 'Morning Sankalpa Alarm',
    hi: 'प्रातः संकल्प अलार्म',
    hinglish: 'Morning Sankalpa Alarm',
  },
  'home.alarm.body': {
    en: 'Use the switch to toggle your alarm on or off, or tap this card to pick your wake-up time, repeat days, and sacred wake tone.',
    hi: 'स्विच से अलार्म चालू/बंद करें, या समय, दिन और जागने की ध्वनि चुनने के लिए इस कार्ड पर टैप करें।',
    hinglish: 'Switch se alarm on/off karein, ya wake-up time, days aur sacred wake tone set karne ke liye is card par tap karein.',
  },
  'home.jaap.title': {
    en: 'My Jaap Counter',
    hi: 'मेरा जाप काउंटर',
    hinglish: 'My Jaap Counter',
  },
  'home.jaap.body': {
    en: 'Tap here to enter your quiet chanting space with a 108-bead mala and track your daily mantra repetitions.',
    hi: '108 मनकों की माला के साथ शांत मंत्र जाप करने और दैनिक गिनती देखने के लिए यहाँ टैप करें।',
    hinglish: '108-bead mala ke saath shant mantra jaap karne aur daily count track karne ke liye yahan tap karein.',
  },
  'home.gateways.title': {
    en: 'Sacred Gateways & Tabs',
    hi: 'पवित्र द्वार और टैब',
    hinglish: 'Sacred Gateways & Tabs',
  },
  'home.gateways.body': {
    en: 'Jump straight into Today’s Intentions, Breathing Sadhana, Daily Gita, or Quizzes—or use the bottom bar for Sacred Audio and Bhakti Reels.',
    hi: 'यहाँ से आज के संकल्प, श्वास साधना, दैनिक गीता या क्विज़ खोलें—या नीचे से पवित्र संगीत और भक्ति रील्स देखें।',
    hinglish: 'Yahan se Today Intentions, Sadhana, Daily Gita ya Quiz kholein—ya neeche bar se Music Library aur Bhakti Reels dekhein.',
  },

  // ── Progress ────────────────────────────────────────────────────────────────
  'progress.tree.title': {
    en: 'Living Tree Sanctuary',
    hi: 'जीवंत वृक्ष साधना',
    hinglish: 'Living Tree Sanctuary',
  },
  'progress.tree.body': {
    en: 'See your current tree cycle and level out of 30. Tap Replay growth anytime to rewatch your tree growing.',
    hi: 'यहाँ अपना वर्तमान वृक्ष चक्र और 30 में से स्तर देखें। विकास एनिमेशन फिर देखने के लिए Replay growth दबाएं।',
    hinglish: 'Yahan apna tree cycle aur 30 mein se level dekhein. Animation dobara dekhne ke liye Replay growth tap karein.',
  },
  'progress.stats.title': {
    en: 'Points & Streaks',
    hi: 'कमल अंक और निरंतरता',
    hinglish: 'Points & Streaks',
  },
  'progress.stats.body': {
    en: 'Your Lotus Points are permanent and never decrease. Streaks count consecutive days where you completed both the ritual and quiz.',
    hi: 'आपके कमल अंक स्थायी हैं और कभी कम नहीं होते। स्ट्रीक उन लगातार दिनों को गिनती है जब आपने साधना और क्विज़ दोनों पूरे किए।',
    hinglish: 'Aapke Lotus Points permanent hain aur kabhi kam nahi hote. Streak un lagataar dino ko ginti hai jab aapne ritual aur quiz dono poore kiye.',
  },
  'progress.milestones.title': {
    en: '7-Day & 30-Day Milestones',
    hi: '7 और 30 दिन के मील के पत्थर',
    hinglish: '7-Day & 30-Day Milestones',
  },
  'progress.milestones.body': {
    en: 'Reach Level 7 for a +40 point bonus and Level 30 for +100 bonus points—plus a real tree planted in your name.',
    hi: 'स्तर 7 पर +40 और स्तर 30 पर +100 अतिरिक्त अंक पाएं—साथ ही आपके नाम एक असली पेड़ लगाया जाता है।',
    hinglish: 'Level 7 par +40 aur Level 30 par +100 bonus points paayein—saath hi aapke naam ek real tree plant hota hai.',
  },
  'progress.calendar.title': {
    en: 'Interactive Sadhana Calendar',
    hi: 'साधना कैलेंडर',
    hinglish: 'Interactive Sadhana Calendar',
  },
  'progress.calendar.body': {
    en: 'Tap any date on the calendar to inspect what you completed that day, and use the arrows to browse earlier months.',
    hi: 'किसी भी तारीख पर टैप करके उस दिन का विवरण देखें, और तीर से पिछले महीनों पर जाएं।',
    hinglish: 'Kisi bhi date par tap karke us din ki details dekhein, aur arrows se pichhle months check karein.',
  },
  'progress.rules.title': {
    en: 'How Points & Levels Work',
    hi: 'अंक और स्तर के नियम',
    hinglish: 'Points aur Levels ke Rules',
  },
  'progress.rules.body': {
    en: 'Tap here anytime to read exact rules: real morning alarms count for ritual rewards, and missed days gently lower tree level without taking your points.',
    hi: 'सटीक नियम जानने के लिए यहाँ टैप करें: असली सुबह के अलार्म से साधना अंक मिलते हैं, और छूटे दिनों से केवल वृक्ष स्तर घटता है—अंक सुरक्षित रहते हैं।',
    hinglish: 'Exact rules padhne ke liye yahan tap karein: real morning alarm se ritual reward milta hai, aur missed days se sirf tree level ghatta hai—points safe rehte hain.',
  },

  // ── Today ───────────────────────────────────────────────────────────────────
  'today.teaching.title': {
    en: 'Daily Gita Takeaway',
    hi: 'आज की गीता सीख',
    hinglish: 'Daily Gita Takeaway',
  },
  'today.teaching.body': {
    en: 'Start your day grounded with today’s concise Gita insight and quick access to your Jaap counter.',
    hi: 'दिन की शुरुआत आज के संक्षिप्त गीता विचार और त्वरित जाप कार्ड के साथ करें।',
    hinglish: 'Apne din ki shuruaat aaj ke Gita insight aur quick Jaap shortcut ke saath karein.',
  },
  'today.rhythm.title': {
    en: 'Daily Rhythm Meter',
    hi: 'दैनिक लय प्रगति',
    hinglish: 'Daily Rhythm Meter',
  },
  'today.rhythm.body': {
    en: 'This bar fills as you complete today’s intentions—whether one-time goals or repeating daily habits.',
    hi: 'जैसे-जैसे आप आज के संकल्प या दैनिक आदतें पूरी करते हैं, यह प्रगति पट्टी भरती जाती है।',
    hinglish: 'Jaise-jaise aap aaj ke intentions ya daily habits complete karte hain, yeh progress bar bharti hai.',
  },
  'today.tasks.title': {
    en: 'Check Off or Edit Intentions',
    hi: 'संकल्प पूरा करें या बदलें',
    hinglish: 'Intentions Complete ya Edit Karein',
  },
  'today.tasks.body': {
    en: 'Tap the circle on any card to mark it complete. Tap the pencil icon on the right to change its category, schedule time, or reminder.',
    hi: 'किसी भी संकल्प को पूरा करने के लिए गोल बॉक्स पर टैप करें, या समय, श्रेणी व रिमाइंडर बदलने के लिए पेंसिल दबाएं।',
    hinglish: 'Complete mark karne ke liye circle box par tap karein, ya category, time aur reminder badalne ke liye pencil icon dabayein.',
  },
  'today.add.title': {
    en: 'Add a Mindful Task',
    hi: 'नया सचेत संकल्प जोड़ें',
    hinglish: 'Naya Mindful Task Jodein',
  },
  'today.add.body': {
    en: 'Tap here to create a one-time intention or a repeating daily habit with quick time presets and optional reminders.',
    hi: 'एक बार का संकल्प या रोज़ दोहराने वाली आदत जोड़ने के लिए यहाँ टैप करें—समय और रिमाइंडर के साथ।',
    hinglish: 'One-time intention ya daily habit banane ke liye yahan tap karein—time presets aur optional reminder ke saath.',
  },

  // ── Alarm Setup ─────────────────────────────────────────────────────────────
  'alarm.time.title': {
    en: 'Scrollable Wake-Up Wheel',
    hi: 'जागने का समय चुनें',
    hinglish: 'Wake-Up Time Wheel',
  },
  'alarm.time.body': {
    en: 'Scroll the hour and minute wheels and choose AM or PM. The badge below tells you exactly how soon the alarm will ring.',
    hi: 'घंटे और मिनट के पहिये घुमाकर AM/PM चुनें। नीचे का बैज बताता है कि अलार्म कितनी देर में बजेगा।',
    hinglish: 'Hour aur minute wheels scroll karke AM/PM chunein. Neeche badge batata hai ki alarm kitni der mein bajega.',
  },
  'alarm.days.title': {
    en: 'Weekly Repeat Days',
    hi: 'साप्ताहिक पुनरावृत्ति',
    hinglish: 'Weekly Repeat Days',
  },
  'alarm.days.body': {
    en: 'Tap any weekday pill to select which mornings this ritual alarm should repeat.',
    hi: 'वे दिन चुनें जिन सुबहों को आप यह प्रातः साधना अलार्म बजाना चाहते हैं।',
    hinglish: 'Din select karein jin mornings par aap yeh ritual alarm bajana chahte hain.',
  },
  'alarm.modes.title': {
    en: 'Choose Awakening Mode',
    hi: 'जागने का अनुभव चुनें',
    hinglish: 'Awakening Mode Chunein',
  },
  'alarm.modes.body': {
    en: 'Pick how you want to wake: Gita shloka with flute, gentle Shankh & chants, or chimes leading straight into Pranayama.',
    hi: 'चुनें कि आप कैसे जागना चाहते हैं: गीता श्लोक व बांसुरी, कोमल शंख ध्वनि, या सीधे प्राणायाम अभ्यास।',
    hinglish: 'Chunein kaise jaagna hai: Gita shloka aur bansuri, gentle Shankh chants, ya seedha Pranayama breathwork.',
  },
  'alarm.save.title': {
    en: 'Save & Alarm Reliability',
    hi: 'अलार्म सहेजें और सहायता',
    hinglish: 'Save & Alarm Reliability',
  },
  'alarm.save.body': {
    en: 'Tap Save Alarm & Morning Ritual to activate your schedule. If alarms ever get delayed on your phone, open Alarm help above.',
    hi: 'अलार्म सक्रिय करने के लिए नीचे सेव बटन दबाएं। यदि फ़ोन पर अलार्म देर से बजे, तो ऊपर Alarm help देखें।',
    hinglish: 'Schedule activate karne ke liye Save button dabayein. Agar phone par alarm delay ho, to upar Alarm help check karein.',
  },

  // ── Breathe (Manual Entry) ──────────────────────────────────────────────────
  'breathe.orb.title': {
    en: '4-4-6 Guided Pranayama',
    hi: '4-4-6 निर्देशित प्राणायाम',
    hinglish: '4-4-6 Guided Pranayama',
  },
  'breathe.orb.body': {
    en: 'After a brief 3-second countdown, follow Aru and the glowing ring: Inhale 4s, Hold 4s, and Exhale 6s with gentle haptic cues.',
    hi: '3 सेकंड की तैयारी के बाद अरु और चमकते घेरे के साथ अभ्यास करें: 4 सेकंड श्वास लें, 4 सेकंड रोकें, 6 सेकंड छोड़ें।',
    hinglish: '3-second countdown ke baad Aru aur glowing ring ko follow karein: 4s Inhale, 4s Hold, 6s Exhale.',
  },
  'breathe.ribbon.title': {
    en: 'Track Phases & Rounds',
    hi: 'चरण और चक्र देखें',
    hinglish: 'Phases aur Rounds Track Karein',
  },
  'breathe.ribbon.body': {
    en: 'This ribbon highlights your live breathing phase across 3 calm rounds, and you can tap Skip breathing at the top if you want to jump to Gita.',
    hi: 'यह पट्टी 3 शांत चक्रों के दौरान आपका वर्तमान चरण दिखाती है। आप चाहें तो ऊपर से Skip दबाकर सीधे गीता पर जा सकते हैं।',
    hinglish: 'Yeh ribbon 3 rounds mein aapka live breath phase dikhati hai, aur upar Skip breathing se aap seedha Gita par ja sakte hain.',
  },

  // ── Daily Gita (Manual Entry) ───────────────────────────────────────────────
  'gita.mascot.title': {
    en: 'Aru, Bookmark & Share',
    hi: 'अरु, बुकमार्क और साझा करें',
    hinglish: 'Aru, Bookmark aur Share',
  },
  'gita.mascot.body': {
    en: 'Tap Aru anytime for a morning blessing! Use the top buttons to bookmark today’s verse for offline reading or share it.',
    hi: 'प्रातः आशीर्वाद के लिए अरु पर टैप करें! ऊपर के बटनों से आप श्लोक को ऑफलाइन सहेज सकते हैं या साझा कर सकते हैं।',
    hinglish: 'Morning blessing ke liye Aru par tap karein! Upar buttons se shloka offline save ya share kar sakte hain.',
  },
  'gita.tabs.title': {
    en: 'Shloka, Meaning & Padartha',
    hi: 'श्लोक, अर्थ और पदार्थ',
    hinglish: 'Shloka, Meaning aur Padartha',
  },
  'gita.tabs.body': {
    en: 'Switch tabs to read the Sanskrit verse, its clear meaning, or tap individual Sanskrit root words in Padartha to reveal deeper wisdom.',
    hi: 'टैब बदलकर संस्कृत श्लोक और अर्थ पढ़ें, या "पदार्थ" में संस्कृत शब्दों पर टैप करके उनका गहरा अर्थ जानें।',
    hinglish: 'Tabs switch karke Sanskrit shloka aur meaning padhein, ya Padartha mein Sanskrit words par tap karke unka deep meaning dekhein.',
  },
  'gita.complete.title': {
    en: 'Listen & Complete Reflection',
    hi: 'सुनें और मनन पूरा करें',
    hinglish: 'Sunein aur Reflection Poora Karein',
  },
  'gita.complete.body': {
    en: 'Play the verse narration (or check off offline reading when audio is unavailable), then tap Complete to finish today’s contemplation.',
    hi: 'वाचन सुनें (या ऑडियो न होने पर पढ़कर पुष्टि करें), फिर आज का गीता मनन पूरा करने के लिए नीचे टैप करें।',
    hinglish: 'Narration play karein (ya audio na ho to reading confirm karein), phir neeche tap karke aaj ka reflection complete karein.',
  },

  // ── Library ─────────────────────────────────────────────────────────────────
  'library.search.title': {
    en: 'Search Sacred Audio',
    hi: 'पवित्र संगीत खोजें',
    hinglish: 'Sacred Audio Search Karein',
  },
  'library.search.body': {
    en: 'Search across ragas, mantras, shlokas, flutes, or deities to quickly find the right track for your mood.',
    hi: 'अपनी पसंद के अनुसार राग, मंत्र, श्लोक, बांसुरी या देवता के नाम से तुरंत ऑडियो खोजें।',
    hinglish: 'Apne mood ke hisaab se ragas, mantras, shlokas ya deities turant search karein.',
  },
  'library.tabs.title': {
    en: 'Explore, Favorites & Recent',
    hi: 'खोजें, पसंदीदा और हाल के',
    hinglish: 'Explore, Favorites aur Recent',
  },
  'library.tabs.body': {
    en: 'Switch tabs to browse curated collections, access tracks you’ve hearted, or replay what you listened to recently.',
    hi: 'चुने हुए संग्रह देखने, अपने पसंदीदा मंत्र सुनने या हाल में चले ट्रैक दोहराने के लिए टैब बदलें।',
    hinglish: 'Curated collections dekhne, hearted Favorites kholne ya Recent tracks replay karne ke liye tabs switch karein.',
  },
  'library.content.title': {
    en: 'Playlists & Sacred Tracks',
    hi: 'प्लेलिस्ट और पवित्र ट्रैक',
    hinglish: 'Playlists aur Sacred Tracks',
  },
  'library.content.body': {
    en: 'Tap any playlist to see its full tracklist, tap any track to open the Full Audio Player, or tap the heart icon to save it.',
    hi: 'पूरी सूची देखने के लिए प्लेलिस्ट पर टैप करें, प्लेयर खोलने के लिए किसी ट्रैक पर टैप करें, या दिल के चिह्न से सहेजें।',
    hinglish: 'Tracklist dekhne ke liye playlist par tap karein, player kholne ke liye track par tap karein, ya heart icon se save karein.',
  },

  // ── Playlist Detail ─────────────────────────────────────────────────────────
  'playlist.actions.title': {
    en: 'Play All or Shuffle',
    hi: 'सभी चलाएं या फेरबदल करें',
    hinglish: 'Play All ya Shuffle Karein',
  },
  'playlist.actions.body': {
    en: 'Start the entire ritual playlist from track 1, shuffle the order, or tap any individual chant below to listen.',
    hi: 'पूरी प्लेलिस्ट क्रम से या शफ़ल करके चलाएं, या नीचे किसी भी एक मंत्र पर टैप करके तुरंत सुनें।',
    hinglish: 'Poori playlist sequence mein ya shuffle karke play karein, ya neeche kisi bhi chant par tap karein.',
  },

  // ── Full-Screen Player ──────────────────────────────────────────────────────
  'player.tabs.title': {
    en: 'Art, Shlokas & Queue',
    hi: 'चित्र, श्लोक और कतार',
    hinglish: 'Art, Shlokas aur Queue',
  },
  'player.tabs.body': {
    en: 'Switch between sacred art, synced shlokas/meanings (tap any lyric line to jump there!), and your upcoming playback queue.',
    hi: 'पवित्र कला, लयबद्ध श्लोक-अर्थ (किसी भी पंक्ति पर टैप करके वहीं जाएं!) और अगली कतार के बीच स्विच करें।',
    hinglish: 'Sacred art, synced shlokas/meaning (kisi bhi line par tap karke seek karein!) aur upcoming queue ke beech switch karein.',
  },
  'player.scrubber.title': {
    en: 'Scrubber & Transport',
    hi: 'ऑडियो नियंत्रण',
    hinglish: 'Scrubber aur Controls',
  },
  'player.scrubber.body': {
    en: 'Drag the glowing bar to seek anywhere in the chant, and control Shuffle, Skip, Play/Pause, and Repeat.',
    hi: 'आगे-पीछे जाने के लिए पट्टी को खींचें, और शफ़ल, अगला/पिछला व दोहराव नियंत्रित करें।',
    hinglish: 'Seek karne ke liye bar drag karein, aur Shuffle, Skip, Play/Pause aur Repeat control karein.',
  },
  'player.utilities.title': {
    en: 'Speed, Sleep Timer & Offline Save',
    hi: 'गति, स्लीप टाइमर और ऑफलाइन सेव',
    hinglish: 'Speed, Sleep Timer aur Offline Save',
  },
  'player.utilities.body': {
    en: 'Adjust playback speed, set an automatic Sleep Timer before bed, or download this recording for offline listening.',
    hi: 'सुनने की गति बदलें, सोने से पहले स्लीप टाइमर लगाएं, या बिना इंटरनेट सुनने के लिए ट्रैक डाउनलोड करें।',
    hinglish: 'Playback speed badlein, sone se pehle Sleep Timer lagayein, ya offline sunne ke liye track download karein.',
  },

  // ── Bhakti Reels ────────────────────────────────────────────────────────────
  'reels.pager.title': {
    en: 'Swipe Through Bhakti Reels',
    hi: 'भक्ति रील्स स्वाइप करें',
    hinglish: 'Bhakti Reels Swipe Karein',
  },
  'reels.pager.body': {
    en: 'Swipe up or down (or use the small arrows on the right) to explore short, uplifting spiritual videos.',
    hi: 'छोटे और प्रेरक आध्यात्मिक वीडियो देखने के लिए ऊपर या नीचे स्वाइप करें (या दाईं ओर तीर दबाएं)।',
    hinglish: 'Short spiritual videos dekhne ke liye upar/neeche swipe karein (ya right side ke arrows use karein).',
  },
  'reels.category.title': {
    en: 'Filter Topics & Saved Reels',
    hi: 'विषय और सहेजी रील्स चुनें',
    hinglish: 'Topics aur Saved Reels Filter Karein',
  },
  'reels.category.body': {
    en: 'Tap here anytime to switch between All reels, your Saved bookmarks, or specific spiritual categories.',
    hi: 'सभी रील्स, अपनी सहेजी हुई रील्स या किसी विशेष आध्यात्मिक श्रेणी को चुनने के लिए यहाँ टैप करें।',
    hinglish: 'All reels, Saved bookmarks, ya specific spiritual categories dekhne ke liye yahan tap karein.',
  },
  'reels.actions.title': {
    en: 'Save & Share Wisdom Cards',
    hi: 'सहेजें और कार्ड साझा करें',
    hinglish: 'Save aur Share Karein',
  },
  'reels.actions.body': {
    en: 'Bookmark reels you love for later, or tap Share to create a beautiful wisdom card to send to family and friends.',
    hi: 'पसंदीदा रील सहेजने के लिए Bookmark दबाएं, या परिवार के साथ सुंदर ज्ञान कार्ड साझा करने के लिए Share दबाएं।',
    hinglish: 'Pasandida reel save karne ke liye Bookmark dabayein, ya family ke saath wisdom card share karne ke liye Share tap karein.',
  },

  // ── Quiz Hub ────────────────────────────────────────────────────────────────
  'quizHub.quest.title': {
    en: 'Today’s 5-Minute Quest',
    hi: 'आज की 5-मिनट प्रश्नोत्तरी',
    hinglish: 'Aaj ka 5-Minute Quest',
  },
  'quizHub.quest.body': {
    en: 'Play a quick quiz round every day to earn +10 Lotus Points toward your Daily Goal and grow your tree.',
    hi: 'अपना दैनिक लक्ष्य पूरा करने और +10 कमल अंक पाने के लिए रोज़ एक त्वरित क्विज़ खेलें।',
    hinglish: 'Daily Goal poora karne aur +10 Lotus Points paane ke liye roz ek quick quiz round khelein.',
  },
  'quizHub.pathways.title': {
    en: 'Three Ways to Learn & Play',
    hi: 'सीखने और खेलने के 3 मार्ग',
    hinglish: 'Seekhne aur Khelne ke 3 Tarike',
  },
  'quizHub.pathways.body': {
    en: 'Explore 120 structured lessons in Learning Journey, play together on one phone in Family mode, or revise missed questions.',
    hi: 'ज्ञान यात्रा में 120 क्रमबद्ध पाठ पढ़ें, परिवार के साथ एक फ़ोन पर खेलें, या गलत प्रश्नों का पुनः अभ्यास करें।',
    hinglish: 'Learning Journey mein 120 lessons padhein, Family mode mein ek phone par saath khelein, ya missed questions revise karein.',
  },
  'quizHub.treasury.title': {
    en: 'Your Wisdom Treasury',
    hi: 'आपका ज्ञान संग्रह',
    hinglish: 'Aapka Wisdom Treasury',
  },
  'quizHub.treasury.body': {
    en: 'Collect 30 Knowledge Cards as you finish lessons, revisit explanations you saved, and check your full Quiz History.',
    hi: 'पाठ पूरे करके 30 ज्ञान कार्ड अनलॉक करें, सहेजी हुई व्याख्याएं पढ़ें और अपना क्विज़ इतिहास देखें।',
    hinglish: 'Lessons poore karke 30 Knowledge Cards unlock karein, Saved Explanations padhein aur Quiz History dekhein.',
  },

  // ── Quiz Setup ──────────────────────────────────────────────────────────────
  'quizSetup.filters.title': {
    en: 'Customize Your Round',
    hi: 'अपनी क्विज़ चुनें',
    hinglish: 'Apna Round Customize Karein',
  },
  'quizSetup.filters.body': {
    en: 'Pick a subject, difficulty level, and round length (5 or 10 questions). There is no timer—take your time to reflect.',
    hi: 'विषय, कठिनाई स्तर और प्रश्नों की संख्या (5 या 10) चुनें। कोई समय सीमा नहीं है—आराम से सोचकर खेलें।',
    hinglish: 'Subject, difficulty aur round length (5 ya 10 Qs) chunein. Koi timer nahi hai—aaram se sochkar khelein.',
  },
  'quizSetup.start.title': {
    en: 'Ready to Begin',
    hi: 'शुरू करने के लिए तैयार',
    hinglish: 'Shuru Karne ke Liye Taiyaar',
  },
  'quizSetup.start.body': {
    en: 'Check how many matching questions are ready above, then tap Start Quiz Now to begin.',
    hi: 'तैयार प्रश्नों की संख्या देखें और अभ्यास शुरू करने के लिए नीचे बटन दबाएं।',
    hinglish: 'Ready questions ka count dekhein aur shuru karne ke liye Start Quiz Now par tap karein.',
  },

  // ── Quiz Play ───────────────────────────────────────────────────────────────
  'quizPlay.options.title': {
    en: 'Select & Check Answer',
    hi: 'उत्तर चुनें और जांचें',
    hinglish: 'Option Chunein aur Check Karein',
  },
  'quizPlay.options.body': {
    en: 'Tap one of the four choices, then tap Check answer below to reveal the full scriptural explanation.',
    hi: 'चार विकल्पों में से एक चुनें, फिर उसकी पूरी शास्त्र व्याख्या देखने के लिए नीचे उत्तर जांचें दबाएं।',
    hinglish: '4 options mein se ek chunein, phir scriptural explanation dekhne ke liye neeche Check answer tap karein.',
  },
  'quizPlay.reset.title': {
    en: 'Restart Round Anytime',
    hi: 'कभी भी फिर शुरू करें',
    hinglish: 'Round Restart Karein',
  },
  'quizPlay.reset.body': {
    en: 'Need a fresh start on these questions? Tap Reset to restart from Question 1—or go back anytime to save and resume later.',
    hi: 'पहले प्रश्न से फिर शुरू करने के लिए Reset दबाएं—या कभी भी वापस जाकर बाद में वहीं से जारी रखें।',
    hinglish: 'Question 1 se phir shuru karne ke liye Reset dabayein—ya back jaakar baad mein wahin se resume karein.',
  },

  // ── Quiz Sub-Screens ────────────────────────────────────────────────────────
  'quizJourney.filters.title': {
    en: '120 Step-by-Step Lessons',
    hi: '120 क्रमबद्ध पाठ',
    hinglish: '120 Step-by-Step Lessons',
  },
  'quizJourney.filters.body': {
    en: 'Filter by subject here. Your next recommended lesson is highlighted in gold, and every 4 lessons in a topic unlocks a Knowledge Card.',
    hi: 'यहाँ से विषय चुनें। आपका अगला पाठ सुनहरे रंग में चिह्नित है—हर 4 पाठ पूरे होने पर एक ज्ञान कार्ड खुलता है।',
    hinglish: 'Yahan se topic filter karein. Aapka next lesson gold mein highlighted hai, aur har 4 lessons par ek Knowledge Card unlock hota hai.',
  },
  'quizFamily.modes.title': {
    en: 'Choose How to Play Together',
    hi: 'परिवार के साथ खेलने का तरीका',
    hinglish: 'Family ke Saath Kaise Khelein',
  },
  'quizFamily.modes.body': {
    en: 'Play Together on 10 shared questions, or choose Take Turns so 2–4 family members each get 5 balanced questions by passing the phone.',
    hi: 'एक साथ 10 प्रश्न खेलें, या बारी-बारी चुनें जिसमें 2–4 सदस्य फोन आगे बढ़ाकर 5-5 संतुलित प्रश्न खेलते हैं।',
    hinglish: 'Together mein 10 shared Qs khelein, ya Take Turns chunein jahan 2–4 players phone pass karke 5-5 balanced Qs khelte hain.',
  },
  'quizCollection.cards.title': {
    en: 'Unlockable Knowledge Cards',
    hi: 'अनलॉक होने वाले ज्ञान कार्ड',
    hinglish: 'Unlockable Knowledge Cards',
  },
  'quizCollection.cards.body': {
    en: 'Complete 4 lessons in any subject to unlock its collectible card and read its full Vedic lore here.',
    hi: 'किसी विषय के 4 पाठ पूरे करके उसका ज्ञान कार्ड खोलें और उसकी पूरी कथा व दर्शन यहाँ पढ़ें।',
    hinglish: 'Kisi bhi subject ke 4 lessons poore karke uska Knowledge Card unlock karein aur uski lore yahan padhein.',
  },
  'quizSaved.list.title': {
    en: 'Your Saved Explanations',
    hi: 'सहेजी हुई व्याख्याएं',
    hinglish: 'Aapki Saved Explanations',
  },
  'quizSaved.list.body': {
    en: 'Tap "Save wisdom" after any quiz question to store its insight here for quiet reading or quick revision rounds.',
    hi: 'किसी भी प्रश्न के बाद "सहेजें" दबाकर उसकी व्याख्या यहाँ रखें—और जब चाहें उन्हीं प्रश्नों का अभ्यास करें।',
    hinglish: 'Kisi bhi question ke baad "Save wisdom" dabakar insights yahan rakhein, aur jab chahein unhi par practice round khelein.',
  },
  'quizHistory.filters.title': {
    en: 'Track Completed Rounds',
    hi: 'पूर्ण क्विज़ का इतिहास',
    hinglish: 'Completed Rounds Dekhein',
  },
  'quizHistory.filters.body': {
    en: 'Switch between All, Solo, and Family rounds to check your accuracy, dates, and unlocked cards across your latest 50 rounds.',
    hi: 'अपनी पिछली 50 क्विज़ की सटीकता, तारीखें और खुले कार्ड देखने के लिए सभी, एकल या परिवार टैब बदलें।',
    hinglish: 'Apni latest 50 rounds ki accuracy, dates aur unlocked cards dekhne ke liye All, Solo ya Family filter use karein.',
  },
  'quizSettings.options.title': {
    en: 'Comfortable Reading & Haptics',
    hi: 'पढ़ने की सुविधा और कंपन',
    hinglish: 'Text Size aur Haptics',
  },
  'quizSettings.options.body': {
    en: 'Change language, enlarge quiz text for effortless reading, or toggle vibration feedback on answers.',
    hi: 'आरामदायक पठन के लिए भाषा या अक्षर आकार बदलें, और उत्तर पर हल्का कंपन चालू या बंद करें।',
    hinglish: 'Aasaan reading ke liye language ya text size badlein, aur answers par haptics on/off karein.',
  },

  // ── Jaap Hub ────────────────────────────────────────────────────────────────
  'jaapHub.header.title': {
    en: 'Mala Material & Settings',
    hi: 'माला और जाप सेटिंग्स',
    hinglish: 'Mala aur Jaap Settings',
  },
  'jaapHub.header.body': {
    en: 'Tap the bead pill to switch between Rudraksha, Tulsi, Sandalwood, or Crystal—and tap the gear to set your daily mala goal or reminders.',
    hi: 'रुद्राक्ष, तुलसी, चंदन या स्फटिक माला बदलने के लिए मनका बटन दबाएं, और दैनिक लक्ष्य व रिमाइंडर के लिए सेटिंग खोलें।',
    hinglish: 'Rudraksha, Tulsi, Sandalwood ya Crystal mala badalne ke liye bead pill tap karein, aur daily target/reminder ke liye Settings kholein.',
  },
  'jaapHub.mantra.title': {
    en: 'Switch or Add Your Mantra',
    hi: 'अपना मंत्र चुनें या जोड़ें',
    hinglish: 'Apna Mantra Chunein ya Likhein',
  },
  'jaapHub.mantra.body': {
    en: 'Tap your mantra anytime to pick another sacred chant or write your own personal mantra.',
    hi: 'कोई दूसरा पवित्र मंत्र चुनने या अपना निजी मंत्र जोड़ने के लिए यहाँ टैप करें।',
    hinglish: 'Koi aur sacred mantra select karne ya apna custom mantra add karne ke liye yahan tap karein.',
  },
  'jaapHub.mala.title': {
    en: 'Begin & Pull Beads Down',
    hi: 'शुरू करें और मनका नीचे खींचें',
    hinglish: 'Shuru Karein aur Bead Neeche Pull Karein',
  },
  'jaapHub.mala.body': {
    en: 'Tap Begin practice (or Resume) below first, then slide a bead downward to count each repetition toward a 108-bead mala.',
    hi: 'पहले नीचे "अभ्यास शुरू करें" दबाएं, फिर 108 मनकों की माला गिनने के लिए हर बार मनके को नीचे की ओर स्वाइप करें।',
    hinglish: 'Pehle neeche Begin/Resume practice dabayein, phir 108-bead mala count karne ke liye har baar bead ko neeche slide karein.',
  },
  'jaapHub.daily.title': {
    en: 'Daily Jaap Intention',
    hi: 'दैनिक जाप लक्ष्य',
    hinglish: 'Daily Jaap Intention',
  },
  'jaapHub.daily.body': {
    en: 'Track how many repetitions and complete 108-bead malas you have finished today.',
    hi: 'यहाँ देखें कि आपने आज कुल कितने जाप और कितनी पूरी 108-मनका मालाएं पूरी की हैं।',
    hinglish: 'Yahan track karein ki aapne aaj kitne jaap aur kitni complete 108-bead malas poori ki hain.',
  },

  // ── Jaap Practice ───────────────────────────────────────────────────────────
  'jaapPractice.mala.title': {
    en: 'Distraction-Free Mala',
    hi: 'एकाग्र माला साधना',
    hinglish: 'Distraction-Free Mala',
  },
  'jaapPractice.mala.body': {
    en: 'Pull beads downward smoothly to count. Use Undo below if you slipped a bead, or tap Finish for now to log your session.',
    hi: 'गिनती के लिए मनके को नीचे खींचें। गलती होने पर Undo दबाएं, या सत्र सहेजने के लिए नीचे "अभी समाप्त करें" चुनें।',
    hinglish: 'Count karne ke liye bead ko neeche slide karein. Galti se ginti ho jaaye to Undo dabayein, ya save karne ke liye Finish for now tap karein.',
  },

  // ── Jaap Sub-Screens ────────────────────────────────────────────────────────
  'jaapMala.grid.title': {
    en: 'Pick Your Sacred Mala',
    hi: 'अपनी पवित्र माला चुनें',
    hinglish: 'Apni Sacred Mala Chunein',
  },
  'jaapMala.grid.body': {
    en: 'Tap any of the four sacred materials to read its qualities, then tap Use this mala below.',
    hi: 'चारों पवित्र सामग्रियों में से किसी एक पर टैप करके उसका महत्व देखें, फिर नीचे "इस माला का उपयोग करें" दबाएं।',
    hinglish: 'Charon sacred materials mein se kisi par tap karke details padhein, phir neeche Use this mala dabayein.',
  },
  'jaapMantras.list.title': {
    en: 'Preset & Custom Mantras',
    hi: 'मंत्र चुनें या स्वयं लिखें',
    hinglish: 'Preset aur Custom Mantras',
  },
  'jaapMantras.list.body': {
    en: 'Tap any mantra card to chant it, or scroll down to Your own mantra to save a personal mantra.',
    hi: 'किसी भी मंत्र पर टैप करके उसे चुनें, या नीचे स्क्रॉल करके अपना स्वयं का मंत्र सहेजें।',
    hinglish: 'Kisi bhi mantra card par tap karke select karein, ya neeche scroll karke apna custom mantra save karein.',
  },
  'jaapHistory.calendar.title': {
    en: 'Your Jaap History',
    hi: 'आपका जाप इतिहास',
    hinglish: 'Aapki Jaap History',
  },
  'jaapHistory.calendar.body': {
    en: 'Tap any day on the calendar to see that day’s jaap total, completed malas, and active chanting minutes.',
    hi: 'उस दिन के कुल जाप, पूरी मालाएं और सक्रिय समय देखने के लिए कैलेंडर की किसी भी तारीख पर टैप करें।',
    hinglish: 'Us din ke total jaap, complete malas aur active minutes dekhne ke liye calendar ki kisi bhi date par tap karein.',
  },
  'jaapPrefs.controls.title': {
    en: 'Targets, History & Reminders',
    hi: 'लक्ष्य, इतिहास और रिमाइंडर',
    hinglish: 'Targets, History aur Reminders',
  },
  'jaapPrefs.controls.body': {
    en: 'Switch your mala, open full practice history, set how many 108-bead malas you aim for daily, or turn on a gentle daily reminder.',
    hi: 'यहाँ से माला बदलें, अभ्यास इतिहास देखें, रोज़ की माला का लक्ष्य तय करें या दैनिक रिमाइंडर चालू करें।',
    hinglish: 'Yahan se mala badlein, history dekhein, daily mala target set karein, ya optional daily reminder on karein.',
  },
} as const satisfies Record<string, LocalizedTourText>;

export type TourCopyKey = keyof typeof tourStepCopy;
