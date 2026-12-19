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
  'home.settings.title': {
    en: 'Settings',
    hi: 'सेटिंग्स',
    hinglish: 'Settings',
  },
  'home.settings.body': {
    en: 'Open Settings to change the app language or update your Rashi.',
    hi: 'ऐप की भाषा बदलने या अपनी राशि बदलने के लिए सेटिंग्स खोलें।',
    hinglish: 'App ki language ya apni Rashi badalne ke liye Settings kholein.',
  },
  'home.growth.title': {
    en: 'Your tree',
    hi: 'आपका पेड़',
    hinglish: 'Aapka ped',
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
    en: 'Finish your morning practice from the alarm and play one quiz. Each gives you 10 Lotus Points.',
    hi: 'अलार्म से शुरू किया सुबह का अभ्यास पूरा करें और एक क्विज़ खेलें। दोनों से 10-10 कमल अंक मिलेंगे।',
    hinglish: 'Alarm se shuru kiya subah ka abhyas poora karein aur ek quiz khelein. Dono se 10-10 Lotus Points milenge.',
  },
  'home.alarm.title': {
    en: 'Morning alarm',
    hi: 'सुबह का अलार्म',
    hinglish: 'Subah ka alarm',
  },
  'home.alarm.body': {
    en: 'Use the switch to toggle your alarm on or off, or tap this card to pick your wake-up time, repeat days, and sacred wake tone.',
    hi: 'स्विच से अलार्म चालू/बंद करें, या समय, दिन और जागने की ध्वनि चुनने के लिए इस कार्ड पर टैप करें।',
    hinglish: 'Switch se alarm on/off karein, ya wake-up time, days aur sacred wake tone set karne ke liye is card par tap karein.',
  },
  'home.jaap.title': {
    en: 'My Jaap',
    hi: 'मेरा जप',
    hinglish: 'Mera Jaap',
  },
  'home.jaap.body': {
    en: 'Open My Jaap. The first time, you’ll choose a mala and a mantra.',
    hi: 'मेरा जप खोलें। पहली बार अपनी माला और मंत्र चुनें।',
    hinglish: 'Mera Jaap kholein. Pehli baar apni mala aur mantra chunein.',
  },
  'home.today.title': {
    en: 'Today’s intentions',
    hi: 'आज के संकल्प',
    hinglish: 'Aaj ke sankalp',
  },
  'home.today.body': {
    en: 'Plan the day here: add a task for today or every day, then tap the circle to mark it done.',
    hi: 'यहाँ दिन की योजना बनाएँ: आज या हर दिन के लिए काम जोड़ें, फिर पूरा करने के लिए गोल बॉक्स पर टैप करें।',
    hinglish: 'Yahan din plan karein: aaj ya roz ka task jodein, phir complete karne ke liye circle par tap karein.',
  },
  'home.horoscope.title': {
    en: 'Your Daily Rashifal',
    hi: 'आपका दैनिक राशिफल',
    hinglish: 'Aapka Daily Rashifal',
  },
  'home.horoscope.body': {
    en: 'Pick your Rashi to read today’s horoscope, switch between daily, weekly and monthly, and get a gentle 6 AM reminder.',
    hi: 'अपनी राशि चुनकर आज का राशिफल पढ़ें, दैनिक, साप्ताहिक और मासिक बदलें, और सुबह 6 बजे का सौम्य रिमाइंडर पाएँ।',
    hinglish: 'Apni Rashi chunkar aaj ka rashifal padhein, daily, weekly aur monthly badlein, aur subah 6 baje ka gentle reminder paayein.',
  },
  'home.gateways.title': {
    en: 'Find your activities',
    hi: 'अपने अभ्यास खोलें',
    hinglish: 'Apne abhyas kholein',
  },
  'home.gateways.body': {
    en: 'Open Today, Sadhana, Daily Gita or Quiz here. Use the bottom bar for music and Reels.',
    hi: 'यहाँ से आज, साधना, दैनिक गीता या क्विज़ खोलें। संगीत और रील्स के लिए नीचे देखें।',
    hinglish: 'Yahan se Aaj, Sadhana, Daily Gita ya Quiz kholein. Music aur Reels ke liye neeche dekhein.',
  },
  'home.widgets.title': {
    en: 'Widgets for your phone',
    hi: 'फ़ोन स्क्रीन के लिए विजेट',
    hinglish: 'Phone screen ke liye widgets',
  },
  'home.widgets.body': {
    en: 'Tap here to place today’s shloka, your jaap count, or your morning alarm right on your phone’s main screen.',
    hi: 'आज का श्लोक, जाप गिनती या सुबह का अलार्म सीधे अपने फ़ोन की मुख्य स्क्रीन पर लगाने के लिए यहाँ दबाएँ।',
    hinglish: 'Aaj ka shloka, jaap ginti ya subah ka alarm seedhe apne phone ki main screen par lagane ke liye yahan dabayein.',
  },

  // ── Progress ────────────────────────────────────────────────────────────────
  'progress.tree.title': {
    en: 'Your tree',
    hi: 'आपका पेड़',
    hinglish: 'Aapka ped',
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
    en: 'Practice calendar',
    hi: 'अभ्यास का कैलेंडर',
    hinglish: 'Abhyas ka calendar',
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
    en: 'Tasks done today',
    hi: 'आज पूरे हुए काम',
    hinglish: 'Aaj poore hue kaam',
  },
  'today.rhythm.body': {
    en: 'This bar fills as you finish today’s tasks.',
    hi: 'आज के काम पूरे करने पर यह पट्टी भरती है।',
    hinglish: 'Aaj ke kaam poore karne par yeh bar bharti hai.',
  },
  'today.tasks.title': {
    en: 'Finish or edit tasks',
    hi: 'काम पूरे करें या बदलें',
    hinglish: 'Kaam poore karein ya badlein',
  },
  'today.tasks.body': {
    en: 'Tap the circle on any card to mark it complete. Tap the pencil icon on the right to change its category, schedule time, or reminder.',
    hi: 'किसी भी संकल्प को पूरा करने के लिए गोल बॉक्स पर टैप करें, या समय, श्रेणी व रिमाइंडर बदलने के लिए पेंसिल दबाएं।',
    hinglish: 'Complete mark karne ke liye circle box par tap karein, ya category, time aur reminder badalne ke liye pencil icon dabayein.',
  },
  'today.add.title': {
    en: 'Add a task',
    hi: 'काम जोड़ें',
    hinglish: 'Kaam jodein',
  },
  'today.add.body': {
    en: 'Add a task for one day or every day. You can set a time and turn on a reminder.',
    hi: 'एक दिन या हर दिन के लिए काम जोड़ें। आप समय चुन सकते हैं और रिमाइंडर चालू कर सकते हैं।',
    hinglish: 'Ek din ya har din ke liye kaam jodein. Aap samay chun sakte hain aur reminder on kar sakte hain.',
  },

  // ── Alarm Setup ─────────────────────────────────────────────────────────────
  'alarm.time.title': {
    en: 'Choose the alarm time',
    hi: 'अलार्म का समय चुनें',
    hinglish: 'Alarm ka samay chunein',
  },
  'alarm.time.body': {
    en: 'Scroll the hour and minute wheels and choose AM or PM. The badge below tells you exactly how soon the alarm will ring.',
    hi: 'घंटे और मिनट के पहिये घुमाकर AM/PM चुनें। नीचे का बैज बताता है कि अलार्म कितनी देर में बजेगा।',
    hinglish: 'Hour aur minute wheels scroll karke AM/PM chunein. Neeche badge batata hai ki alarm kitni der mein bajega.',
  },
  'alarm.days.title': {
    en: 'Choose the days',
    hi: 'दिन चुनें',
    hinglish: 'Din chunein',
  },
  'alarm.days.body': {
    en: 'Tap the days when you want your alarm to ring.',
    hi: 'जिन दिनों अलार्म बजाना है, उन पर दबाएँ।',
    hinglish: 'Jin dinon alarm bajana hai, un par dabayein.',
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
    en: 'Save your alarm',
    hi: 'अलार्म सेव करें',
    hinglish: 'Alarm save karein',
  },
  'alarm.save.body': {
    en: 'Save your alarm. If it rings late or does not ring, open Alarm help.',
    hi: 'अलार्म सेव करें। देर से बजे या न बजे तो अलार्म की मदद खोलें।',
    hinglish: 'Alarm save karein. Der se baje ya na baje toh Alarm help kholein.',
  },

  // ── Breathe (Manual Entry) ──────────────────────────────────────────────────
  'breathe.orb.title': {
    en: 'Follow your breath',
    hi: 'साँस का अभ्यास करें',
    hinglish: 'Saans ka abhyas karein',
  },
  'breathe.orb.body': {
    en: 'After the countdown, breathe in for 4 seconds, hold for 4, and breathe out for 6. A gentle vibration helps you follow along.',
    hi: 'गिनती खत्म होने पर 4 सेकंड साँस लें, 4 सेकंड रोकें और 6 सेकंड में छोड़ें। फ़ोन का हल्का कंपन आपको इशारा देगा।',
    hinglish: 'Ginti khatam hone par 4 second saans lein, 4 second rokein aur 6 second mein chhodein. Phone ka halka vibration aapko ishaara dega.',
  },
  'breathe.ribbon.title': {
    en: 'See where you are',
    hi: 'देखें अभी क्या करना है',
    hinglish: 'Dekhein abhi kya karna hai',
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
    en: 'Read the shloka and its meaning',
    hi: 'श्लोक और उसका अर्थ पढ़ें',
    hinglish: 'Shlok aur uska matlab padhein',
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
  'library.categories.title': {
    en: 'Sacred Categories',
    hi: 'पवित्र श्रेणियाँ',
    hinglish: 'Sacred Categories',
  },
  'library.categories.body': {
    en: 'Tap any category card to filter tracks by theme, or tap All Sacred to view the full collection.',
    hi: 'विषय के अनुसार ट्रैक देखने के लिए किसी श्रेणी कार्ड पर टैप करें, या पूरा संग्रह देखने के लिए सभी पर टैप करें।',
    hinglish: 'Theme ke hisaab se tracks filter karne ke liye kisi category card par tap karein, ya poora collection dekhne ke liye All par tap karein.',
  },
  'library.content.title': {
    en: 'Playlists & Sacred Tracks',
    hi: 'प्लेलिस्ट और पवित्र ट्रैक',
    hinglish: 'Playlists aur Sacred Tracks',
  },
  'library.content.body': {
    en: 'Tap a playlist to see its songs. Tap a song to listen, or tap the heart to save it. Tap Show more to see more songs.',
    hi: 'गाने देखने के लिए प्लेलिस्ट पर टैप करें। सुनने के लिए गाने पर टैप करें और पसंद में रखने के लिए दिल दबाएँ। अगले गानों के लिए और दिखाएं दबाएँ।',
    hinglish: 'Gaane dekhne ke liye playlist par tap karein. Sunne ke liye gaane par tap karein aur save karne ke liye heart dabayein. Agle gaanon ke liye Aur dikhayein dabayein.',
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
    en: 'Music controls',
    hi: 'संगीत के बटन',
    hinglish: 'Music ke button',
  },
  'player.scrubber.body': {
    en: 'Move the bar to a different spot in the recording. Use the buttons to play, pause, skip or repeat.',
    hi: 'रिकॉर्डिंग में आगे या पीछे जाने के लिए पट्टी सरकाएँ। चलाने, रोकने, आगे जाने या दोहराने के लिए बटन दबाएँ।',
    hinglish: 'Recording mein aage ya peeche jaane ke liye bar sarakayein. Play, pause, skip ya repeat ke liye button dabayein.',
  },
  'player.utilities.title': {
    en: 'Speed, timer and downloads',
    hi: 'रफ़्तार, टाइमर और डाउनलोड',
    hinglish: 'Raftaar, timer aur download',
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
    en: 'Today’s quiz',
    hi: 'आज की क्विज़',
    hinglish: 'Aaj ki quiz',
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
    en: 'What you’ve learned',
    hi: 'आपने क्या सीखा',
    hinglish: 'Aapne kya seekha',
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
    en: 'Choose one answer. Tap Check answer to see if you got it right and find out why.',
    hi: 'एक जवाब चुनें। सही जवाब और उसकी वजह देखने के लिए ‘जवाब जाँचें’ दबाएँ।',
    hinglish: 'Ek jawab chunein. Sahi jawab aur uski wajah dekhne ke liye ‘Jawab check karein’ dabayein.',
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
    en: 'Switch between All, Solo, and Family rounds to check your accuracy and dates across your latest 50 rounds.',
    hi: 'अपनी पिछली 50 क्विज़ की सटीकता और तारीखें देखने के लिए सभी, एकल या परिवार टैब बदलें।',
    hinglish: 'Apni latest 50 rounds ki accuracy aur dates dekhne ke liye All, Solo ya Family filter use karein.',
  },
  'quizSettings.options.title': {
    en: 'Text size and vibration',
    hi: 'अक्षरों का आकार और कंपन',
    hinglish: 'Text size aur vibration',
  },
  'quizSettings.options.body': {
    en: 'Change the language or make the text bigger. You can also turn answer vibration on or off.',
    hi: 'भाषा बदलें या अक्षर बड़े करें। जवाब देते समय फ़ोन का कंपन चालू या बंद भी कर सकते हैं।',
    hinglish: 'Language badlein ya text bada karein. Jawab dete waqt phone ka vibration on ya off bhi kar sakte hain.',
  },

  // ── Jaap Hub ────────────────────────────────────────────────────────────────
  'jaapHub.header.title': {
    en: 'Mala Material & Settings',
    hi: 'माला और जाप सेटिंग्स',
    hinglish: 'Mala aur Jaap Settings',
  },
  'jaapHub.header.body': {
    en: 'Tap the mala name to change it. Open Settings for your daily goal and reminder.',
    hi: 'माला बदलने के लिए उसके नाम पर टैप करें। रोज़ का लक्ष्य और रिमाइंडर सेटिंग में मिलेंगे।',
    hinglish: 'Mala badalne ke liye uske naam par tap karein. Roz ka goal aur reminder Settings mein milega.',
  },
  'jaapHub.mantra.title': {
    en: 'Switch or Add Your Mantra',
    hi: 'अपना मंत्र चुनें या जोड़ें',
    hinglish: 'Apna Mantra Chunein ya Likhein',
  },
  'jaapHub.mantra.body': {
    en: 'To change or add a mantra, open Settings and tap Choose your mantra.',
    hi: 'मंत्र बदलने या जोड़ने के लिए सेटिंग खोलें और अपना मंत्र चुनें पर टैप करें।',
    hinglish: 'Mantra badalne ya jodne ke liye Settings kholein aur Apna mantra chunein par tap karein.',
  },
  'jaapHub.mala.title': {
    en: 'Start or continue Jaap',
    hi: 'जप शुरू करें या जारी रखें',
    hinglish: 'Jaap shuru karein ya jaari rakhein',
  },
  'jaapHub.mala.body': {
    en: 'Tap the card to start or continue your jaap.',
    hi: 'जप शुरू करने या जारी रखने के लिए कार्ड पर टैप करें।',
    hinglish: 'Jaap shuru karne ya jaari rakhne ke liye card par tap karein.',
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
    en: 'Count each Jaap',
    hi: 'हर जप गिनें',
    hinglish: 'Har jaap ginein',
  },
  'jaapPractice.mala.body': {
    en: 'After each chant, tap a bead or pull it down once. Tap Undo if you counted by mistake. Tap Finish for now when you’re done.',
    hi: 'हर जप के बाद मनके पर एक बार टैप करें या उसे नीचे खींचें। गलती हो जाए तो वापस करें दबाएँ। जप पूरा हो जाए तो अभी के लिए पूरा करें दबाएँ।',
    hinglish: 'Har jaap ke baad manke par ek baar tap karein ya use neeche kheenchein. Galti ho jaaye to Wapas karein dabayein. Jaap ho jaaye to Abhi ke liye poora karein dabayein.',
  },
  'jaap.sound.title': {
    en: 'Jaap sound',
    hi: 'जप की आवाज़',
    hinglish: 'Jaap ki awaaz',
  },
  'jaap.sound.body': {
    en: 'Tanpura plays while you do Jaap. Tap Mute Jaap sound to turn off the music and recorded voice.',
    hi: 'जप करते समय तानपुरा बजता है। संगीत और रिकॉर्डिंग रोकने के लिए जप की आवाज़ बंद करें दबाएँ।',
    hinglish: 'Jaap karte waqt tanpura bajta hai. Music aur recording band karne ke liye Jaap ki awaaz band karein dabayein.',
  },

  // ── Jaap Sub-Screens ────────────────────────────────────────────────────────
  'jaapMala.grid.title': {
    en: 'Pick Your Sacred Mala',
    hi: 'अपनी पवित्र माला चुनें',
    hinglish: 'Apni Sacred Mala Chunein',
  },
  'jaapMala.grid.body': {
    en: 'Tap a mala to pick it. Then tap Use this mala to choose your mantra.',
    hi: 'अपनी पसंद की माला पर टैप करें। फिर मंत्र चुनने के लिए यह माला चुनें दबाएँ।',
    hinglish: 'Apni pasand ki mala par tap karein. Phir mantra chunne ke liye Yeh mala chunein dabayein.',
  },
  'jaapMantras.list.title': {
    en: 'Choose your mantra',
    hi: 'अपना मंत्र चुनें',
    hinglish: 'Apna mantra chunein',
  },
  'jaapMantras.list.body': {
    en: 'Tap a mantra to choose it. If it has a recording, it plays as you count. Scroll down to add your own mantra.',
    hi: 'मंत्र चुनने के लिए उस पर टैप करें। रिकॉर्डिंग हो तो गिनते समय मंत्र सुनाई देगा। अपना मंत्र जोड़ने के लिए नीचे जाएँ।',
    hinglish: 'Mantra chunne ke liye us par tap karein. Recording hogi to ginte waqt mantra sunai dega. Apna mantra jodne ke liye neeche jaayein.',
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
    en: 'Change your mala or mantra, see your past Jaap, or set a daily goal and reminder.',
    hi: 'माला या मंत्र बदलें, पिछला जप देखें या रोज़ का लक्ष्य और रिमाइंडर लगाएँ।',
    hinglish: 'Mala ya mantra badlein, pichhla jaap dekhein ya roz ka goal aur reminder lagaayein.',
  },

  // ── Widgets ─────────────────────────────────────────────────────────────────
  'widgets.preview.title': {
    en: 'See how it looks',
    hi: 'देखें यह कैसा दिखेगा',
    hinglish: 'Dekhein yeh kaisa dikhega',
  },
  'widgets.preview.body': {
    en: 'Each card shows what will appear on your phone’s main screen, using your own daily practice.',
    hi: 'हर कार्ड दिखाता है कि आपके फ़ोन की मुख्य स्क्रीन पर यह कैसा दिखेगा।',
    hinglish: 'Har card dikhata hai ki aapke phone ki main screen par yeh kaisa dikhega.',
  },
  'widgets.add.title': {
    en: 'Add in one tap',
    hi: 'एक टैप में जोड़ें',
    hinglish: 'Ek tap mein jodein',
  },
  'widgets.add.body': {
    en: 'Tap this orange button, then tap Add when your phone asks. You can add as many widgets as you like.',
    hi: 'यह नारंगी बटन दबाएँ, फिर फ़ोन के पूछने पर जोड़ें दबाएँ। आप जितने चाहें उतने विजेट लगा सकते हैं।',
    hinglish: 'Yeh orange button dabayein, phir phone pooche to Add dabayein. Aap jitne chahein utne widgets laga sakte hain.',
  },

  // ── Horoscope ───────────────────────────────────────────────────────────────
  'horoscope.sign.title': {
    en: 'Your Rashi',
    hi: 'आपकी राशि',
    hinglish: 'Aapki Rashi',
  },
  'horoscope.sign.body': {
    en: 'This is your saved Rashi. Tap Change sign to browse another sign, or Set as my sign to make it yours.',
    hi: 'यह आपकी सहेजी हुई राशि है। दूसरी राशि देखने के लिए राशि बदलें दबाएँ, या इसे अपनी बनाने के लिए मेरी राशि सेट करें दबाएँ।',
    hinglish: 'Yeh aapki saved Rashi hai. Doosri Rashi dekhne ke liye Rashi badlein dabayein, ya use apni banane ke liye Meri Rashi set karein dabayein.',
  },
  'horoscope.switch.title': {
    en: 'Switch signs',
    hi: 'राशि बदलें',
    hinglish: 'Rashi badlein',
  },
  'horoscope.switch.body': {
    en: 'Swipe this strip to preview any Rashi. Browsing does not change your saved sign unless you tap Set as my sign.',
    hi: 'किसी भी राशि को देखने के लिए इस पट्टी को सरकाएँ। जब तक आप मेरी राशि बनाएँ नहीं दबाते, आपकी सहेजी राशि नहीं बदलती।',
    hinglish: 'Kisi bhi Rashi ko dekhne ke liye is strip ko swipe karein. Jab tak Set as my sign na dabayein, aapki saved Rashi nahi badalti.',
  },
  'horoscope.period.title': {
    en: 'Daily, weekly or monthly',
    hi: 'दैनिक, साप्ताहिक या मासिक',
    hinglish: 'Daily, weekly ya monthly',
  },
  'horoscope.period.body': {
    en: 'Switch the forecast length here. Daily shows today’s reading, weekly looks at the week ahead, and monthly gives you the month ahead.',
    hi: 'यहाँ राशिफल की अवधि बदलें। दैनिक आज का राशिफल दिखाता है, साप्ताहिक आने वाले सप्ताह और मासिक पूरे महीने का दृष्टिकोण देता है।',
    hinglish: 'Yahan forecast ki length badlein. Daily aaj ka rashifal dikhata hai, weekly aane wale hafte aur monthly poore mahine ka view deta hai.',
  },
  'horoscope.reading.title': {
    en: 'Read, refresh, share',
    hi: 'पढ़ें, ताज़ा करें, साझा करें',
    hinglish: 'Padhein, refresh karein, share karein',
  },
  'horoscope.reading.body': {
    en: 'Your reading is saved for offline use. Tap refresh for the latest, or share the guidance with family.',
    hi: 'आपका राशिफल बिना इंटरनेट के लिए सहेजा जाता है। नया राशिफल पाने के लिए रीफ़्रेश दबाएँ, या यह मार्गदर्शन परिवार से साझा करें।',
    hinglish: 'Aapka reading offline ke liye save rehta hai. Naya rashifal paane ke liye refresh dabayein, ya yeh guidance family ke saath share karein.',
  },

  // ── Settings ────────────────────────────────────────────────────────────────
  'settings.language.title': {
    en: 'App language',
    hi: 'ऐप की भाषा',
    hinglish: 'App ki language',
  },
  'settings.language.body': {
    en: 'Switch between English, Hindi and Hinglish anytime. Menus, guides and reminders follow your choice.',
    hi: 'कभी भी अंग्रेज़ी, हिंदी और हिंग्लिश के बीच बदलें। मेन्यू, गाइड और रिमाइंडर आपकी पसंद के अनुसार बदल जाते हैं।',
    hinglish: 'Kabhi bhi English, Hindi aur Hinglish ke beech switch karein. Menus, guides aur reminders aapki choice follow karte hain.',
  },
  'settings.horoscope.title': {
    en: 'Your Rashi',
    hi: 'आपकी राशि',
    hinglish: 'Aapki Rashi',
  },
  'settings.horoscope.body': {
    en: 'Open your horoscope here. If you have not set a Rashi yet, tap this row to choose one—it will be remembered.',
    hi: 'यहाँ अपना राशिफल खोलें। अगर आपने राशि नहीं चुनी है, तो इसे दबाकर चुनें—आपकी राशि याद रखी जाएगी।',
    hinglish: 'Yahan se apna rashifal kholein. Agar Rashi set nahi hai, to is row par tap karke chunein—aapki Rashi yaad rahegi.',
  },
  'settings.notifications.title': {
    en: 'Notification settings',
    hi: 'सूचना सेटिंग्स',
    hinglish: 'Notification settings',
  },
  'settings.notifications.body': {
    en: 'Choose which reminders you receive, including your Daily Rashifal at 6 AM.',
    hi: 'चुनें कि आपको कौन से रिमाइंडर चाहिए—जिनमें सुबह 6 बजे का दैनिक राशिफल भी शामिल है।',
    hinglish: 'Chunein kaunse reminders chahiye—including subah 6 baje ka Daily Rashifal.',
  },
} as const satisfies Record<string, LocalizedTourText>;

export type TourCopyKey = keyof typeof tourStepCopy;
