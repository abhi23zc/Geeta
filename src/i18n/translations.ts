import { jaapCopy } from './jaap-copy.ts';
import { interpolate, type AppLanguage } from "./model.ts";
import { onboardingCopy } from "./onboarding-copy.ts";

// App-owned copy only. User-authored and published sacred content must not pass through this catalog.
export const catalog = {
  "Discover spiritual wisdom on Aarambh.": ["आरंभ पर आध्यात्मिक ज्ञान खोजें।", "Aarambh par adhyatmik gyaan paayein."],
  "Thumbnail unavailable": ["चित्र उपलब्ध नहीं है", "Tasveer available nahi hai"],
  "Spiritual Reels": ["आध्यात्मिक रील्स", "Adhyatmik Reels"],
  "A little wisdom. A deeper connection.": ["थोड़ा ज्ञान। गहरा जुड़ाव।", "Thoda gyaan. Gehra judaav."],
  "Loading Reels…": ["रील्स लोड हो रही हैं…", "Reels load ho rahi hain…"],
  "No saved reels yet": ["अभी कोई रील सहेजी नहीं है", "Abhi koi reel save nahi hai"],
  "No reels available yet": ["अभी रील्स उपलब्ध नहीं हैं", "Abhi reels available nahi hain"],
  "Bookmark a reel to find it here.": ["रील सहेजें और उसे यहाँ पाएँ।", "Reel save karein aur use yahan paayein."],
  "Come back soon for more wisdom.": ["और ज्ञान के लिए फिर आएँ।", "Aur gyaan ke liye phir aayein."],
  "Geeta reflection": ["गीता चिंतन", "Geeta chintan"],
  "Previous": ["पिछला", "Pichhla"],
  "Reels is not configured yet.": ["रील्स अभी तैयार नहीं हैं।", "Reels abhi taiyar nahi hain."],
  "Could not restore Reels. Refresh to try again.": ["रील्स नहीं खुलीं। फिर से लोड करें।", "Reels nahi khuli. Refresh karein."],
  "Could not load Reels. Check your connection and retry.": ["रील्स लोड नहीं हुईं। इंटरनेट जाँचें और फिर प्रयास करें।", "Reels load nahi hui. Internet check karke retry karein."],
  "Could not remember your place in Reels on this device.": ["इस डिवाइस पर रील्स में आपकी जगह सहेजी नहीं जा सकी।", "Is device par Reels mein aapki jagah save nahi ho saki."],
  "Could not save bookmarks on this device.": ["इस डिवाइस पर बुकमार्क सहेजे नहीं जा सके।", "Is device par bookmarks save nahi ho sake."],
  "This video is unavailable in the embedded player. Swipe to continue.": ["यह वीडियो ऐप में उपलब्ध नहीं है। आगे बढ़ने के लिए स्वाइप करें।", "Yeh video app mein available nahi hai. Aage swipe karein."],
  "Video could not load. Check your connection and retry.": ["वीडियो लोड नहीं हुआ। इंटरनेट जाँचें और फिर प्रयास करें।", "Video load nahi hua. Internet check karke retry karein."],
  "Could not share this reel.": ["यह रील साझा नहीं की जा सकी।", "Yeh reel share nahi ho saki."],
  "Day {day} of {count}": ["दिन {day}, कुल {count}", "Din {day}, kul {count}"],
  "Downloaded alarm music keeps repeating until replaced.": ["डाउनलोड किया गया अलार्म संगीत बदलने तक दोहराता रहेगा।", "Downloaded alarm music badalne tak repeat hota rahega."],
  "New alarm music is not ready. Your previous music will keep playing.": ["नया अलार्म संगीत तैयार नहीं है। आपका पिछला संगीत बजता रहेगा।", "Naya alarm music taiyar nahi hai. Aapka pichhla music bajta rahega."],
  "SACRED AUDIO & CHANTS": [
    "पवित्र संगीत और मंत्र",
    "Pavitra sangeet aur mantra",
  ],
  "Unavailable recording": [
    "रिकॉर्डिंग उपलब्ध नहीं है",
    "Recording available nahi hai",
  ],
  "Sacred Library": ["पवित्र संगीत संग्रह", "Sacred Library"],
  "Search ragas, mantras, shlokas, deities...": [
    "राग, मंत्र और श्लोक खोजें…",
    "Search ragas, mantras, shlokas, deities...",
  ],
  Explore: ["खोजें", "Explore"],
  Favorites: ["पसंदीदा", "Favorites"],
  Recent: ["हाल में सुना", "Recent"],
  "DAILY DIVINE MEDITATION": ["दैनिक ध्यान", "DAILY DIVINE MEDITATION"],
  "Play featured track": ["मुख्य रिकॉर्डिंग चलाएँ", "Play featured track"],
  "Now Playing": ["चल रहा है", "Now Playing"],
  "Listen Now": ["अभी सुनें", "Listen Now"],
  "Sacred Categories": ["संगीत श्रेणियाँ", "Sacred Categories"],
  "All Sacred": ["सभी", "All Sacred"],
  "Curated Morning Rituals": [
    "सुबह की संगीत सूचियाँ",
    "Curated Morning Rituals",
  ],
  Tracks: ["ट्रैक", "Tracks"],
  "Favorite Chants": ["पसंदीदा संगीत", "Favorite Chants"],
  "Recently Listened": ["हाल में सुना", "Recently Listened"],
  "All Sacred Tracks": ["सभी ट्रैक", "All Sacred Tracks"],
  track: ["ट्रैक", "track"],
  tracks: ["ट्रैक", "tracks"],
  "No favorites yet": ["अभी कोई पसंदीदा नहीं", "No favorites yet"],
  "No listening history yet": [
    "अभी तक कुछ नहीं सुना",
    "No listening history yet",
  ],
  "No tracks found": ["कोई ट्रैक नहीं मिला", "No tracks found"],
  "Heart any chant or shloka to save it for quick daily reflection.": [
    "संगीत को पसंदीदा में रखने के लिए हृदय चिह्न दबाएँ।",
    "Heart any chant or shloka to save it for quick daily reflection.",
  ],
  "Explore our sacred morning collection and play divine chants.": [
    "हमारे संगीत संग्रह में उपलब्ध रिकॉर्डिंग सुनें।",
    "Explore our sacred morning collection and play divine chants.",
  ],
  "available": ["उपलब्ध", "available"],
  "Coming soon": ["जल्द आ रहा है", "Coming soon"],
  "Back to Library": ["संग्रह पर लौटें", "Back to Library"],
  "Playlist Not Found": ["संगीत सूची नहीं मिली", "Playlist Not Found"],
  "Back to library": ["संग्रह पर लौटें", "Back to library"],
  "CURATED SACRED RITUAL": ["चुनी हुई संगीत सूची", "CURATED SACRED RITUAL"],
  PLAYLIST: ["संगीत सूची", "PLAYLIST"],
  "Play all tracks": ["सभी उपलब्ध ट्रैक चलाएँ", "Play all tracks"],
  "Play All": ["सभी चलाएँ", "Play All"],
  "Shuffle tracks": ["ट्रैक फेरबदल करें", "Shuffle tracks"],
  Shuffle: ["फेरबदल", "Shuffle"],
  "Refresh music catalog": ["संगीत संग्रह ताज़ा करें", "Refresh music catalog"],
  "Available duration": ["उपलब्ध अवधि", "Available duration"],
  "Clear search": ["खोज मिटाएँ", "Clear search"],
  "Add to favorites": ["पसंदीदा बनाएँ", "Add to favorites"],
  "Remove from favorites": ["पसंदीदा हटाएँ", "Remove from favorites"],
  "Includes Coming soon previews": [
    "इसमें आगामी रिकॉर्डिंग की झलक भी शामिल है",
    "Includes Coming soon previews",
  ],
  "Music catalog unavailable": [
    "संगीत संग्रह अभी उपलब्ध नहीं है",
    "Music catalog unavailable",
  ],

  ...onboardingCopy,
  ...jaapCopy,
  "Required access is ready": [
    "आवश्यक अनुमति तैयार है",
    "Zaroori permission taiyaar hai",
  ],
  "Alarm ritual": ["अलार्म साधना", "Alarm sadhana"],
  "Go to homepage": ["होमपेज पर जाएं", "Homepage par jaayein"],
  "Connect to repair this recording, or complete by reading.": [
    "रिकॉर्डिंग ठीक करने के लिए इंटरनेट से जुड़ें, या पढ़कर पूरा करें।",
    "Recording theek karne ke liye internet se judein, ya padhkar poora karein.",
  ],
  "Matching recording metadata is unavailable. You can complete by reading.": [
    "इस रिकॉर्डिंग की जानकारी उपलब्ध नहीं है। आप पढ़कर पूरा कर सकते हैं।",
    "Is recording ki jaankari available nahi hai. Aap padhkar poora kar sakte hain.",
  ],
  "Recording downloads require Android. You can complete by reading.": [
    "रिकॉर्डिंग डाउनलोड के लिए Android आवश्यक है। आप पढ़कर पूरा कर सकते हैं।",
    "Recording download ke liye Android chahiye. Aap padhkar poora kar sakte hain.",
  ],
  "Listening could not be verified to the reviewed boundary. You can complete by reading.":
    [
      "निर्धारित अंत तक सुनने की पुष्टि नहीं हुई। आप पढ़कर पूरा कर सकते हैं।",
      "Tay ant tak sunne ki pushti nahi hui. Aap padhkar poora kar sakte hain.",
    ],
  "This recording ends before the reviewed boundary. You can complete by reading.":
    [
      "यह रिकॉर्डिंग निर्धारित अंत से पहले समाप्त होती है। आप पढ़कर पूरा कर सकते हैं।",
      "Yeh recording tay ant se pehle khatam hoti hai. Aap padhkar poora kar sakte hain.",
    ],
  "Narration stopped making progress. Retry or continue by reading.": [
    "वाचन आगे नहीं बढ़ रहा है। फिर प्रयास करें या पढ़कर जारी रखें।",
    "Narration aage nahi badh raha hai. Retry karein ya padhkar jaari rakhein.",
  ],
  "Narration could not play. Retry or continue by reading.": [
    "वाचन नहीं चल सका। फिर प्रयास करें या पढ़कर जारी रखें।",
    "Narration nahi chal saka. Retry karein ya padhkar jaari rakhein.",
  ],
  "Confirm reading to complete": [
    "पूरा करने के लिए पढ़ने की पुष्टि करें",
    "Poora karne ke liye padhne ki pushti karein",
  ],
  "I have read and reflected on this teaching.": [
    "मैंने यह शिक्षा पढ़ी है और इस पर मनन किया है।",
    "Maine yeh shiksha padhi hai aur is par manan kiya hai.",
  ],
  Replay: ["फिर सुनें", "Phir sunein"],
  Resume: ["जारी रखें", "Jaari rakhein"],
  Play: ["चलाएं", "Play karein"],
  "Narration progress": ["वाचन की प्रगति", "Narration ki progress"],
  "Narration unavailable": [
    "वाचन उपलब्ध नहीं है",
    "Narration available nahi hai",
  ],
  "Narration finished": ["वाचन समाप्त हुआ", "Narration poora hua"],
  "Preparing narration": [
    "वाचन तैयार हो रहा है",
    "Narration taiyaar ho raha hai",
  ],
  "Narration paused": ["वाचन रुका है", "Narration ruka hai"],
  "Playing narration": ["वाचन चल रहा है", "Narration chal raha hai"],
  "Narration ready": ["वाचन तैयार है", "Narration taiyaar hai"],
  "Loading narration": ["वाचन लोड हो रहा है", "Narration load ho raha hai"],
  "Start my day": ["मेरा दिन शुरू करें", "Mera din shuru karein"],
  "Your progress is preserved. Try again to continue.": [
    "आपकी प्रगति सुरक्षित है। जारी रखने के लिए फिर प्रयास करें।",
    "Aapki progress surakshit hai. Jaari rakhne ke liye phir try karein.",
  ],
  "Saved data could not be loaded. Please retry.": [
    "सहेजा डेटा लोड नहीं हुआ। फिर प्रयास करें।",
    "Saved data load nahi hua. Phir try karein.",
  ],
  "Saved data is damaged. Retry or recover a preserved copy.": [
    "सहेजा डेटा क्षतिग्रस्त है। फिर प्रयास करें या सुरक्षित प्रति से पुनर्प्राप्त करें।",
    "Saved data kharab hai. Retry karein ya surakshit copy se recover karein.",
  ],
  "Recovery could not be saved. Your original data is unchanged.": [
    "पुनर्प्राप्ति सहेजी नहीं गई। आपका मूल डेटा नहीं बदला है।",
    "Recovery save nahi hui. Aapka original data nahi badla hai.",
  ],
  "Changes could not be saved. Please retry.": [
    "बदलाव सहेजे नहीं गए। फिर प्रयास करें।",
    "Changes save nahi hue. Phir try karein.",
  ],
  "Alarm settings could not be loaded. Please retry.": [
    "अलार्म सेटिंग लोड नहीं हुई। फिर प्रयास करें।",
    "Alarm settings load nahi hui. Phir try karein.",
  ],
  "Recover saved data?": [
    "सहेजा डेटा पुनर्प्राप्त करें?",
    "Saved data recover karein?",
  ],
  "Recover saved data": [
    "सहेजा डेटा पुनर्प्राप्त करें",
    "Saved data recover karein",
  ],
  "The original record will be backed up before recovery. Valid entries will be restored; unreadable entries may be unavailable.":
    [
      "पुनर्प्राप्ति से पहले मूल रिकॉर्ड की सुरक्षित प्रति बनेगी। सही प्रविष्टियां वापस मिलेंगी; अपठनीय प्रविष्टियां उपलब्ध नहीं हो सकतीं।",
      "Recovery se pehle original record ka backup banega. Valid entries restore hongi; unreadable entries shayad available na hon.",
    ],
  "Could not continue the ritual. Please retry.": [
    "साधना जारी नहीं हो सकी। फिर प्रयास करें।",
    "Sadhana jaari nahi ho saki. Phir try karein.",
  ],

  "Level {count} of 30": ["स्तर {count}, कुल 30", "Level {count}, kul 30"],
  "Tree {count}": ["वृक्ष {count}", "Ped {count}"],
  "Tree milestone bonus": [
    "इस वृक्ष की उपलब्धि का बोनस",
    "Is ped ki milestone ka bonus",
  ],
  "A new tree begins": [
    "एक नया वृक्ष शुरू होता है",
    "Ek naya ped shuru hota hai",
  ],
  missedTreeDays: [
    "{count} अधूरे दिन: वृक्ष का स्तर घटा है। दोनों अभ्यास पूरे करके फिर बढ़ाएं।",
    "{count} adhoore din: ped ka level ghata hai. Dono practices poori karke phir badhayein.",
  ],
  "Reach level 7 for +40 and level 30 for +100, once per tree. A completed tree starts a new seed the next day.":
    [
      "हर वृक्ष में स्तर 7 पर +40 और स्तर 30 पर +100 अंक एक बार मिलते हैं। पूरा वृक्ष अगले दिन नए बीज से शुरू होता है।",
      "Har ped mein level 7 par +40 aur level 30 par +100 points ek baar milte hain. Poora ped agle din naye beej se shuru hota hai.",
    ],
  "Each incomplete day lowers your tree by one level and resets the streak. Complete both practices to grow again. Partial days keep earned points.":
    [
      "हर अधूरे दिन वृक्ष एक स्तर घटता है और सिलसिला टूटता है। फिर बढ़ाने के लिए दोनों अभ्यास पूरे करें। अधूरे दिन के कमाए अंक बने रहते हैं।",
      "Har adhoore din ped ek level ghatta hai aur streak toot jaati hai. Phir badhane ke liye dono practices poori karein. Adhoore din ke kamaye points rehte hain.",
    ],
  "Ready to grow": ["बढ़ने को तैयार", "Badhne ko taiyaar"],
  "One more complete day": [
    "एक और पूरे अभ्यास वाला दिन",
    "Ek aur poore practice wala din",
  ],
  "Tree progress": ["वृक्ष की प्रगति", "Ped ki progress"],
  "Tree complete": ["वृक्ष पूरा हुआ", "Ped poora hua"],
  "One more complete day to reach Level {count}.": [
    "स्तर {count} तक पहुंचने के लिए एक और दिन दोनों अभ्यास पूरे करें।",
    "Level {count} tak pahunchne ke liye ek aur din dono practices poori karein.",
  ],
  "First milestone bonus": ["पहली उपलब्धि का बोनस", "Pehli milestone ka bonus"],
  "Today’s practice": ["आज का अभ्यास", "Aaj ki practice"],
  "One day of intention. A beginning.": [
    "संकल्प का पहला दिन। एक शुरुआत।",
    "Sankalp ka pehla din. Ek shuruaat.",
  ],
  "Playing growth": ["प्रगति चल रही है", "Growth chal rahi hai"],
  "{count} more complete days": [
    "{count} और पूरे अभ्यास वाले दिन",
    "{count} aur poore practice wale din",
  ],
  "Next growth milestone": [
    "प्रगति की अगली उपलब्धि",
    "Growth ki agli milestone",
  ],
  "Next level": ["अगला स्तर", "Agla level"],
  "Unlock at level {count}": [
    "स्तर {count} पर मिलेगा",
    "Level {count} par unlock hoga",
  ],
  "{current} / {target} levels": [
    "{current} / {target} स्तर",
    "{current} / {target} levels",
  ],
  "Bonus earned": ["बोनस मिल चुका है", "Bonus mil chuka hai"],
  "Day {count}": ["दिन {count}", "Din {count}"],
  "Rooted in practice": ["अभ्यास में गहरी जड़ें", "Practice mein gehri jadein"],
  "Growing stronger": ["और मजबूत होते हुए", "Aur mazboot hote hue"],
  "Taking root": ["जड़ें मजबूत हो रही हैं", "Jadein mazboot ho rahi hain"],
  "Your first leaves": ["आपकी पहली पत्तियां", "Aapki pehli pattiyan"],
  "View growth": ["प्रगति देखें", "Growth dekhein"],
  "First milestone bonus · +{count} points": [
    "पहली उपलब्धि का बोनस · +{count} अंक",
    "Pehli milestone ka bonus · +{count} points",
  ],
  "Both practices complete. Your tree has grown.": [
    "दोनों अभ्यास पूरे हुए। आपका वृक्ष बढ़ा है।",
    "Dono practices poori hui. Aapka ped badha hai.",
  ],
  "A little growth, every day.": [
    "हर दिन, थोड़ी प्रगति।",
    "Har din, thodi growth.",
  ],
  "Look how far you’ve grown.": [
    "देखें, आप कितना आगे बढ़े हैं।",
    "Dekhein, aap kitna aage badhe hain.",
  ],
  "Your first leaf.": ["आपकी पहली पत्ती।", "Aapki pehli patti."],
  "Today’s goal complete": ["आज का लक्ष्य पूरा हुआ", "Aaj ka goal poora hua"],
  "A milestone of intention": [
    "संकल्प की एक उपलब्धि",
    "Sankalp ki ek uplabdhi",
  ],
  "Replay growth": ["प्रगति फिर देखें", "Growth phir dekhein"],
  "Today’s growth is complete": [
    "आज की प्रगति पूरी हुई",
    "Aaj ki growth poori hui",
  ],
  "One more practice to grow": [
    "बढ़ने के लिए एक और अभ्यास",
    "Badhne ke liye ek aur practice",
  ],
  "Complete both to grow your tree": [
    "वृक्ष को बढ़ाने के लिए दोनों अभ्यास पूरे करें",
    "Ped ko badhane ke liye dono practices poori karein",
  ],
  "Your tree · {count} day streak": [
    "आपका वृक्ष · {count} दिन का सिलसिला",
    "Aapka ped · {count} din ki streak",
  ],
  "A seed, ready to grow": [
    "एक बीज, बढ़ने को तैयार",
    "Ek beej, badhne ko taiyaar",
  ],
  "A new beginning": ["एक नई शुरुआत", "Ek nayi shuruaat"],
  "Your daily growth": ["आपकी रोज़ की प्रगति", "Aapki roz ki growth"],
  "Alarm scheduling could not be confirmed. Open alarm setup and retry.": [
    "अलार्म निर्धारित होने की पुष्टि नहीं हुई। अलार्म सेटिंग खोलकर फिर कोशिश करें।",
    "Alarm schedule confirm nahi hua. Alarm setup kholkar phir try karein.",
  ],
  "Update the Android app to restore ritual progress.": [
    "साधना की प्रगति वापस पाने के लिए Android ऐप अपडेट करें।",
    "Sadhana progress restore karne ke liye Android app update karein.",
  ],
  "Saved practice could not be restored. This phase has restarted.": [
    "सहेजा गया अभ्यास वापस नहीं मिला। यह चरण फिर शुरू हुआ है।",
    "Saved practice restore nahi hui. Yeh phase phir shuru hua hai.",
  ],
  "Practice completed; points pending. Tap to retry.": [
    "अभ्यास पूरा हुआ; अंक जुड़ना बाकी है। फिर कोशिश करने के लिए छुएं।",
    "Practice poori hui; points pending hain. Retry ke liye tap karein.",
  ],
  "Resume practice": ["अभ्यास जारी रखें", "Practice jaari rakhein"],
  "Pause practice": ["अभ्यास रोकें", "Practice pause karein"],
  "Restart practice": ["अभ्यास फिर शुरू करें", "Practice phir shuru karein"],
  "Retry narration": ["पाठ फिर चलाएं", "Paath phir chalayein"],
  "Complete after reading": [
    "पढ़ने के बाद पूरा करें",
    "Padhne ke baad poora karein",
  ],
  "Audio is unavailable. You can retry or complete after reading.": [
    "ऑडियो उपलब्ध नहीं है। फिर चलाएं या पढ़ने के बाद पूरा करें।",
    "Audio available nahi hai. Retry karein ya padhkar poora karein.",
  ],
  "Reading confirmed": ["पढ़ने की पुष्टि हुई", "Padhne ki pushti hui"],
  "I have read and reflected on this teaching": [
    "मैंने इस शिक्षा को पढ़ा और उस पर मनन किया है",
    "Maine is shiksha ko padha aur manan kiya hai",
  ],
  "Finish narration to complete": [
    "पूरा करने के लिए पाठ सुनें",
    "Poora karne ke liye paath sunein",
  ],
  "Meaning unavailable": ["अर्थ उपलब्ध नहीं है", "Arth uplabdh nahi hai"],
  "Finish the narration or confirm offline reading.": [
    "पाठ पूरा सुनें या ऑफलाइन पढ़ने की पुष्टि करें।",
    "Paath poora sunein ya offline padhne ki pushti karein.",
  ],
  "Finish the narration or confirm offline reading. An alarm-led ritual earns 10 points once daily.":
    [
      "पाठ पूरा सुनें या ऑफलाइन पढ़ने की पुष्टि करें। अलार्म से शुरू साधना पर रोज़ एक बार 10 अंक मिलते हैं।",
      "Paath poora sunein ya offline padhne ki pushti karein. Alarm se shuru sadhana par roz ek baar 10 points milte hain.",
    ],
  "Quiz reward": ["क्विज़ पुरस्कार", "Quiz reward"],
  "Ritual reward": ["साधना पुरस्कार", "Ritual reward"],
  "Inactive-day deduction": [
    "निष्क्रिय दिन की कटौती",
    "Bina activity wale din ki katauti",
  ],
  "{count} points earned today": [
    "आज {count} अंक मिले",
    "Aaj {count} points mile",
  ],
  "10 points earned today": ["आज 10 अंक मिले", "Aaj 10 points mile"],
  "Quiz: +10 points once daily": [
    "क्विज़: रोज़ एक बार +10 अंक",
    "Quiz: roz ek baar +10 points",
  ],
  "Ritual: +10 points once daily": [
    "साधना: रोज़ एक बार +10 अंक",
    "Ritual: roz ek baar +10 points",
  ],
  "Complete a quiz round: +10 points once daily": [
    "क्विज़ का एक दौर पूरा करें: रोज़ एक बार +10 अंक",
    "Quiz ka ek round poora karein: roz ek baar +10 points",
  ],
  "Both activities complete—daily streak advanced.": [
    "दोनों गतिविधियां पूरी—दैनिक सिलसिला आगे बढ़ा।",
    "Dono activities poori—daily streak aage badhi.",
  ],
  "Each activity earns 10 points once daily. Complete both to start your streak. After that, only days with neither activity deduct up to 10 points. Partial days keep points but break the streak.":
    [
      "हर गतिविधि से रोज़ एक बार 10 अंक मिलते हैं। सिलसिला शुरू करने के लिए दोनों पूरी करें। उसके बाद केवल बिना किसी गतिविधि वाले दिन पर अधिकतम 10 अंक कटते हैं। एक गतिविधि वाले दिन अंक रहते हैं, लेकिन सिलसिला टूटता है।",
      "Har activity se roz ek baar 10 points milte hain. Streak shuru karne ke liye dono poori karein. Uske baad sirf bina activity wale din 10 tak points katenge. Ek activity wale din points rehte hain, par streak toot jaati hai.",
    ],
  "Partial days keep points but break the streak. Only inactive days deduct up to 10 points; points never fall below zero.":
    [
      "एक गतिविधि वाले दिन अंक रहते हैं, लेकिन सिलसिला टूटता है। केवल निष्क्रिय दिनों पर अधिकतम 10 अंक कटते हैं; अंक शून्य से नीचे नहीं जाते।",
      "Ek activity wale din points rehte hain, par streak toot jaati hai. Sirf inactive din 10 tak points katenge; points zero se neeche nahi jaate.",
    ],
  "Quiz points are available. Ritual points and the combined streak require native alarm support.":
    [
      "क्विज़ के अंक मिल सकते हैं। साधना के अंक और संयुक्त सिलसिले के लिए नेटिव अलार्म सहायता ज़रूरी है।",
      "Quiz points mil sakte hain. Ritual points aur combined streak ke liye native alarm support zaroori hai.",
    ],
  "Correct your clock before upgrading saved progress.": [
    "सहेजी गई प्रगति अपडेट करने से पहले अपनी घड़ी ठीक करें।",
    "Saved progress upgrade karne se pehle apni ghadi theek karein.",
  ],
  "Quiz History": ["क्विज़ का इतिहास", "Quiz History"],
  "Your latest 50 completed rounds are saved on this device.": [
    "आपके पिछले 50 पूरे किए गए क्विज़ दौर इस डिवाइस पर सहेजे जाते हैं।",
    "Aapke pichhle 50 poore kiye quiz rounds is device par save hote hain.",
  ],
  "{count} completed rounds": [
    "{count} पूरे किए गए दौर",
    "{count} poore kiye rounds",
  ],
  "All rounds": ["सभी दौर", "Saare rounds"],
  "Solo rounds": ["व्यक्तिगत दौर", "Solo rounds"],
  "Family rounds": ["परिवार के दौर", "Family rounds"],
  "Learning Journey": ["ज्ञान यात्रा", "Gyaan Yatra"],
  "Quick Quiz": ["छोटी क्विज़", "Quick Quiz"],
  Revision: ["दोहराने का अभ्यास", "Revision"],
  "Play Together": ["मिलकर खेलें", "Milkar khelein"],
  "Take Turns": ["बारी-बारी खेलें", "Baari-baari khelein"],
  "All Subjects": ["सभी विषय", "Saare subjects"],
  "Subject unavailable": ["विषय उपलब्ध नहीं है", "Subject available nahi hai"],
  "Any difficulty": ["कोई भी कठिनाई स्तर", "Koi bhi difficulty"],
  Easy: ["सरल", "Aasaan"],
  Medium: ["मध्यम", "Madhyam"],
  Advanced: ["गहन", "Advanced"],
  "Balanced Easy + Medium": [
    "संतुलित सरल + मध्यम प्रश्न",
    "Balanced aasaan + madhyam questions",
  ],
  "{score} of {total} correct": [
    "{total} में से {score} सही",
    "{total} mein se {score} sahi",
  ],
  "Knowledge cards unlocked: {count}": [
    "ज्ञान कार्ड खुले: {count}",
    "Knowledge cards khule: {count}",
  ],
  "No completed rounds yet": [
    "अभी कोई क्विज़ दौर पूरा नहीं हुआ है",
    "Abhi koi quiz round poora nahi hua hai",
  ],
  "Complete a quiz to see its summary here.": [
    "क्विज़ पूरा करें और उसका परिणाम यहां देखें।",
    "Quiz poora karein aur uska result yahan dekhein.",
  ],
  "No rounds match this filter": [
    "इस चयन के लिए कोई दौर नहीं मिला",
    "Is filter ke liye koi round nahi mila",
  ],
  "Show all rounds": ["सभी दौर दिखाएं", "Saare rounds dikhayein"],
  "Back to Quiz Home": ["क्विज़ होम पर जाएं", "Quiz Home par jaayein"],
  Progress: ["प्रगति", "Progress"],
  "Daily goal": ["दैनिक लक्ष्य", "Roz ka goal"],
  Points: ["अंक", "Points"],
  "Best streak": ["सबसे लंबा सिलसिला", "Best streak"],
  "Completed days": ["पूरे किए गए दिन", "Poore kiye din"],
  "Alarm-led ritual": [
    "अलार्म से शुरू किया गया अभ्यास",
    "Alarm se shuru kiya ritual",
  ],
  "Quiz round": ["क्विज़ का एक दौर", "Quiz ka ek round"],
  Close: ["बंद करें", "Band karein"],
  Complete: ["पूरा", "Poora"],
  Completed: ["पूर्ण", "Completed"],
  Partial: ["कुछ हिस्सा पूरा", "Kuch hissa poora"],
  Missed: ["छूटा हुआ दिन", "Chhoota din"],
  "Not started": ["शुरू नहीं हुआ", "Shuru nahi hua"],
  "Daily reward": ["दैनिक पुरस्कार", "Daily reward"],
  "Missed-day deduction": ["छूटे दिनों की कटौती", "Chhoote din ki katauti"],
  "Milestone bonus": ["उपलब्धि का बोनस", "Milestone bonus"],
  "Points history": ["अंकों का इतिहास", "Points history"],
  "No points transactions yet.": [
    "अभी अंकों का कोई लेन-देन नहीं है।",
    "Abhi points ka koi len-den nahi hai.",
  ],
  "Previous month": ["पिछला महीना", "Pichhla mahina"],
  "Next month": ["अगला महीना", "Agla mahina"],
  "Show more": ["और दिखाएं", "Aur dikhayein"],
  "Progress timezone": ["प्रगति का समय क्षेत्र", "Progress ka timezone"],
  "Your clock is behind your saved progress. Correct it to continue tracking.":
    [
      "आपकी घड़ी सहेजी गई प्रगति से पीछे है। आगे बढ़ने के लिए इसे ठीक करें।",
      "Aapki ghadi saved progress se peeche hai. Tracking ke liye ise theek karein.",
    ],
  "Progress could not be saved. Your data has not been reset.": [
    "प्रगति सहेजी नहीं जा सकी। आपका डेटा मिटाया नहीं गया है।",
    "Progress save nahi hui. Aapka data reset nahi hua hai.",
  ],
  "Could not save ritual progress. Please retry.": [
    "अभ्यास की प्रगति सहेजी नहीं जा सकी। फिर प्रयास करें।",
    "Ritual progress save nahi hui. Phir try karein.",
  ],
  "This daily goal needs the rebuilt Android app with native alarms. Other features remain available.":
    [
      "इस दैनिक लक्ष्य के लिए नेटिव अलार्म वाला नया Android बिल्ड चाहिए। अन्य सुविधाएं उपलब्ध रहेंगी।",
      "Is daily goal ke liye native alarms wala rebuilt Android app chahiye. Baaki features available hain.",
    ],
  "Complete an alarm-led ritual and a quiz today to earn 20 points.": [
    "आज अलार्म से शुरू किया गया अभ्यास और एक क्विज़ पूरा करके 20 अंक पाएं।",
    "Aaj alarm se shuru kiya ritual aur ek quiz poora karke 20 points paayein.",
  ],
  "Complete both to start. After your first completed day, each missed calendar day deducts up to 10 points. Points never go below zero.":
    [
      "शुरू करने के लिए दोनों पूरे करें। पहले पूरे दिन के बाद हर छूटे कैलेंडर दिन पर अधिकतम 10 अंक कटेंगे। अंक शून्य से नीचे नहीं जाएंगे।",
      "Shuru karne ke liye dono poore karein. Pehle poore din ke baad har chhoote calendar din par 10 tak points katenge. Points zero se neeche nahi jaayenge.",
    ],
  "A real alarm, full breathing session and Gita completion are required on the same day. Manual practices and test alarms do not count.":
    [
      "एक ही दिन वास्तविक अलार्म, पूरा श्वास अभ्यास और गीता अभ्यास पूरा करना ज़रूरी है। मैनुअल अभ्यास और टेस्ट अलार्म नहीं गिने जाते।",
      "Ek hi din real alarm, poora breathing session aur Gita practice poori karni hai. Manual practice aur test alarms nahi gine jaate.",
    ],
  "Every calendar day counts, even unscheduled alarm days. Set a daily alarm to maintain your streak.":
    [
      "हर कैलेंडर दिन गिना जाता है, चाहे उस दिन अलार्म न लगा हो। सिलसिला बनाए रखने के लिए रोज़ का अलार्म लगाएं।",
      "Har calendar din gina jaata hai, bina alarm wale din bhi. Streak ke liye roz ka alarm lagayein.",
    ],
  "First 7-day streak: +40. First 30-day streak: +100. Each bonus is earned once.":
    [
      "पहला 7-दिन का सिलसिला: +40। पहला 30-दिन का सिलसिला: +100। हर बोनस एक बार मिलता है।",
      "Pehli 7-day streak: +40. Pehli 30-day streak: +100. Har bonus ek baar milta hai.",
    ],
  "At zero, missed days still break your streak but cannot reduce points further.":
    [
      "शून्य अंक होने पर भी छूटे दिन सिलसिला तोड़ते हैं, लेकिन अंक और नहीं घटते।",
      "Zero points par bhi chhoote din streak todte hain, par points aur nahi ghatte.",
    ],
  "Daily goal complete: +20 points.": [
    "दैनिक लक्ष्य पूरा: +20 अंक।",
    "Roz ka goal poora: +20 points.",
  ],
  "Start ritual": ["साधना शुरू करें", "Ritual shuru karein"],
  "Play quiz": ["क्विज़ खेलें", "Quiz khelein"],
  "Current streak": ["वर्तमान सिलसिला", "Current streak"],
  "Rise with morning chants": [
    "पवित्र मंत्र और प्राणायाम से जागें",
    "Subah ke chants aur pranayama",
  ],
  "5 quick wisdom questions": [
    "5 सरल गीता ज्ञान प्रश्न",
    "5 quick Gita questions",
  ],
  "Tapasya milestone": ["तपस्या उपलब्धि", "Tapasya milestone"],
  "View full progress": [
    "पूरी प्रगति और कैलेंडर देखें",
    "View full progress & calendar",
  ],
  "Marks Gita practice complete. Daily points also require an alarm-led ritual and quiz.":
    [
      "गीता अभ्यास पूरा चिह्नित करता है। दैनिक अंकों के लिए अलार्म से शुरू अभ्यास और क्विज़ भी ज़रूरी है।",
      "Gita practice poori mark karta hai. Daily points ke liye alarm-led ritual aur quiz bhi zaroori hai.",
    ],
  "Save pending daily progress before resetting quiz.": [
    "क्विज़ रीसेट करने से पहले बाकी दैनिक प्रगति सहेजें।",
    "Quiz reset se pehle baaki daily progress save karein.",
  ],
  Language: ["भाषा", "Language"],
  "App language": ["ऐप की भाषा", "App ki language"],
  "App language saved. Alarm language could not sync. Please retry.": [
    "ऐप की भाषा सेव हुई। अलार्म की भाषा अपडेट नहीं हुई। फिर प्रयास करें।",
    "App language save hui. Alarm language sync nahi hui. Phir try karein.",
  ],
  Shloka: ["श्लोक", "Shloka"],
  Meaning: ["भावार्थ", "Bhavartha"],
  "Word meanings": ["पदार्थ", "Padartha"],
  "Battery management": ["बैटरी प्रबंधन", "Battery management"],
  "Auto-start": ["अपने आप शुरू होना", "Auto-start"],
  "Auto-launch": ["अपने आप खुलना", "Auto-launch"],
  Autostart: ["अपने आप शुरू होना", "Autostart"],
  "App launch": ["ऐप शुरू होना", "App launch"],
  "Lock-screen and background pop-ups": [
    "लॉक स्क्रीन और बैकग्राउंड पॉप-अप",
    "Lock-screen aur background pop-ups",
  ],
  "Review this app's battery settings. Allow background activity if alarms are delayed.":
    [
      "इस ऐप की बैटरी सेटिंग जांचें। अलार्म में देरी होने पर बैकग्राउंड कार्य की अनुमति दें।",
      "App ki battery settings check karein. Alarm late ho to background activity allow karein.",
    ],
  "Allow this app to start automatically in Security → Auto-start.": [
    "Security → Auto-start में ऐप को अपने आप शुरू होने दें।",
    "Security → Auto-start mein app ko automatically start hone dein.",
  ],
  "In app battery saver, choose No restrictions.": [
    "ऐप के battery saver में No restrictions चुनें।",
    "App battery saver mein No restrictions chunein.",
  ],
  "In Other permissions, allow lock-screen and background pop-ups where available.":
    [
      "Other permissions में उपलब्ध होने पर lock-screen और background pop-ups की अनुमति दें।",
      "Other permissions mein available ho to lock-screen aur background pop-ups allow karein.",
    ],
  "In Battery → Background usage limits, remove this app from Sleeping and Deep sleeping apps. Add it to Never sleeping apps if available.":
    [
      "Battery → Background usage limits में ऐप को Sleeping और Deep sleeping apps से हटाएं। उपलब्ध हो तो Never sleeping apps में जोड़ें।",
      "Battery → Background usage limits mein app ko Sleeping aur Deep sleeping apps se hatayein. Available ho to Never sleeping apps mein add karein.",
    ],
  "In app battery management, allow auto-launch and background activity where available.":
    [
      "ऐप के battery management में उपलब्ध होने पर auto-launch और background activity की अनुमति दें।",
      "App battery management mein available ho to auto-launch aur background activity allow karein.",
    ],
  "In iManager → App manager, allow autostart where available.": [
    "iManager → App manager में उपलब्ध होने पर autostart की अनुमति दें।",
    "iManager → App manager mein available ho to autostart allow karein.",
  ],
  "In Background power consumption management, allow this app to run in the background.":
    [
      "Background power consumption management में ऐप को बैकग्राउंड में चलने दें।",
      "Background power consumption management mein app ko background mein chalne dein.",
    ],
  "In App launch, manage this app manually and allow auto-launch, secondary launch, and background activity.":
    [
      "App launch में ऐप को खुद प्रबंधित करें और auto-launch, secondary launch व background activity की अनुमति दें।",
      "App launch mein app manually manage karein aur auto-launch, secondary launch aur background activity allow karein.",
    ],
  "Checking upcoming content…": [
    "आने वाली सामग्री जांच रहे हैं…",
    "Aane wala content check ho raha hai…",
  ],
  "Content refresh paused by publisher": [
    "प्रकाशक ने सामग्री अपडेट रोक दिया है",
    "Publisher ne content refresh pause kiya hai",
  ],
  "Upcoming content is ready": [
    "आने वाली सामग्री तैयार है",
    "Aane wala content taiyar hai",
  ],
  "Content refresh is running. Try again shortly.": [
    "सामग्री अपडेट चल रहा है। थोड़ी देर बाद प्रयास करें।",
    "Content refresh chal raha hai. Thodi der mein try karein.",
  ],
  "This saved teaching has no downloadable recording": [
    "इस सहेजी शिक्षा की डाउनलोड करने योग्य रिकॉर्डिंग नहीं है",
    "Is saved teaching ki downloadable recording nahi hai",
  ],
  "Connect to the internet to replay this expired recording": [
    "यह पुरानी रिकॉर्डिंग फिर चलाने के लिए इंटरनेट से जुड़ें",
    "Expired recording replay karne ke liye internet connect karein",
  ],
  "Waiting for Wi-Fi": ["वाई-फाई की प्रतीक्षा", "Wi-Fi ka intezaar"],
  "Publish and refresh the alarm catalogue first": [
    "पहले अलार्म सूची प्रकाशित और अपडेट करें",
    "Pehle alarm catalogue publish aur refresh karein",
  ],
  "Download paused": ["डाउनलोड रुका है", "Download pause hai"],
  "Not enough free storage for upcoming content": [
    "आने वाली सामग्री के लिए पर्याप्त जगह नहीं है",
    "Aane wale content ke liye enough storage nahi hai",
  ],
  "Sync ownership expired": [
    "अपडेट का समय समाप्त हुआ",
    "Sync session expire ho gaya",
  ],
  "Audio checksum verification failed": [
    "ऑडियो की सुरक्षा जांच विफल हुई",
    "Audio verification fail hui",
  ],
  "Offline — downloaded practices are still available": [
    "ऑफलाइन — डाउनलोड किए अभ्यास उपलब्ध हैं",
    "Offline — downloaded practices abhi bhi available hain",
  ],
  "A background refresh is running. Try again shortly.": [
    "बैकग्राउंड अपडेट चल रहा है। थोड़ी देर बाद प्रयास करें।",
    "Background refresh chal raha hai. Thodi der mein try karein.",
  ],
  "Saved quiz data could not be read.": [
    "सहेजा क्विज़ डेटा नहीं पढ़ सके।",
    "Saved quiz data nahi padha gaya.",
  ],
  "Could not reset quiz. Please retry.": [
    "क्विज़ रीसेट नहीं हुई। फिर प्रयास करें।",
    "Quiz reset nahi hui. Phir try karein.",
  ],
  "Unable to load quiz.": ["क्विज़ लोड नहीं हुई।", "Quiz load nahi hui."],
  "Could not save. Please try again.": [
    "सेव नहीं हुआ। फिर प्रयास करें।",
    "Save nahi hua. Phir try karein.",
  ],
  "Resume or discard the unfinished round first.": [
    "पहले अधूरा राउंड जारी रखें या छोड़ें।",
    "Pehle adhoora round resume karein ya chhodein.",
  ],
  "Lesson unavailable.": ["पाठ उपलब्ध नहीं है।", "Lesson available nahi hai."],
  "Choose two to four players.": [
    "दो से चार खिलाड़ी चुनें।",
    "Do se chaar khiladi chunein.",
  ],
  "No questions match this selection.": [
    "इस चयन के प्रश्न नहीं हैं।",
    "Is selection ke matching questions nahi hain.",
  ],
  "Not enough questions for this family round.": [
    "इस परिवार राउंड के लिए पर्याप्त प्रश्न नहीं हैं।",
    "Is family round ke liye enough questions nahi hain.",
  ],
  requirementsReady: [
    "3 में से {count} जरूरी सेटिंग तैयार",
    "3 mein se {count} required settings taiyar",
  ],
  openTask: ["{title} खोलें", "{title} kholein"],
  androidSettingsFor: [
    "{label} के लिए एंड्रॉयड सेटिंग खोलें",
    "{label} ke liye Android settings kholein",
  ],
  openedSettings: [
    "{destination} खुला। अनुमति फिर जांचने के लिए यहां लौटें।",
    "{destination} khula. Access phir check karne ke liye yahan lautein.",
  ],
  manualInstructions: [
    "नीचे दिए निर्देशों का पालन करें।",
    "Neeche diye instructions follow karein.",
  ],
  alarmSavedTime: ["{days}, {time} पर", "{days}, {time} par"],
  alarmTimePeriod: ["{value} का समय", "{value} time period"],
  progressAccessibility: [
    "आज की साधना: 2 में से {count} पूरे",
    "Aaj ki sadhana: 2 mein se {count} complete",
  ],
  "Morning Surya Namaskar & 10 min Dhyana": [
    "सुबह सूर्य नमस्कार और 10 मिनट ध्यान",
    "Subah Surya Namaskar aur 10 minute dhyan",
  ],
  "Finish project proposal": [
    "परियोजना प्रस्ताव पूरा करें",
    "Project proposal poora karein",
  ],
  "Gym & evening walk": ["व्यायाम और शाम की सैर", "Gym aur shaam ki sair"],
  "Read 10 pages of Upanishads": [
    "उपनिषद के 10 पृष्ठ पढ़ें",
    "Upanishads ke 10 pages padhein",
  ],
  completedSection: ["पूरे हुए · {count}", "Poore hue · {count}"],
  pendingCount: ["{count} बाकी", "{count} baaki"],
  editTask: ["{title} बदलें", "{title} edit karein"],
  "Morning ritual alarms": ["प्रातः साधना अलार्म", "Morning sadhana alarms"],
  "Shows an active Morning Ritual alarm": [
    "सक्रिय प्रातः साधना अलार्म दिखाता है",
    "Active morning sadhana alarm dikhata hai",
  ],
  "Choose your language": ["अपनी भाषा चुनें", "Apni language chunein"],
  "Language could not be saved. Please try again.": [
    "भाषा सेव नहीं हो सकी। फिर प्रयास करें।",
    "Language save nahi hui. Phir try karein.",
  ],
  "Recordings and published teachings stay in their available language.": [
    "रिकॉर्डिंग और प्रकाशित शिक्षाएं अपनी उपलब्ध भाषा में रहेंगी।",
    "Recordings aur published teachings apni available language mein rahengi.",
  ],
  Home: ["होम", "Home"],
  Today: ["आज", "Aaj"],
  Bhakti: ["भक्ति", "Bhakti"],
  Quiz: ["क्विज़", "Quiz"],
  Jaap: ["जप", "Jaap"],
  "Daily Goal": ["दैनिक लक्ष्य", "Daily Goal"],
  "Morning Ritual": ["प्रातः साधना", "Morning Sadhana"],
  Cancel: ["रद्द करें", "Cancel karein"],
  Clear: ["हटाएं", "Clear karein"],
  Retry: ["फिर प्रयास करें", "Phir try karein"],
  Reset: ["रीसेट करें", "Reset karein"],
  Save: ["सेव करें", "Save karein"],
  Remove: ["हटाएं", "Hatayein"],
  Pause: ["रोकें", "Pause karein"],
  Continue: ["आगे बढ़ें", "Aage badhein"],
  "Back to Home": ["होम पर वापस जाएं", "Home par wapas jayein"],
  "← Home": ["← होम", "← Home"],
  "Loading…": ["लोड हो रहा है…", "Load ho raha hai…"],
  "Saving…": ["सेव हो रहा है…", "Save ho raha hai…"],
  "Please try again.": ["कृपया फिर प्रयास करें।", "Please phir try karein."],
  Mon: ["सोम", "Som"],
  Tue: ["मंगल", "Mangal"],
  Wed: ["बुध", "Budh"],
  Thu: ["गुरु", "Guru"],
  Fri: ["शुक्र", "Shukra"],
  Sat: ["शनि", "Shani"],
  Sun: ["रवि", "Ravi"],
  "Every day": ["हर दिन", "Har din"],
  "Mon - Sat": ["सोम - शनि", "Som - Shani"],
  "Try again": ["फिर प्रयास करें", "Phir try karein"],
  "Preparing your ritual": [
    "आपकी साधना तैयार हो रही है",
    "Aapki sadhana taiyar ho rahi hai",
  ],
  "Checking your alarm and today's progress.": [
    "आपका अलार्म और आज की प्रगति जांच रहे हैं।",
    "Aapka alarm aur aaj ki progress check ho rahi hai.",
  ],
  "Today's ritual": ["आज की साधना", "Aaj ki sadhana"],
  "Begin your streak": [
    "अपना नियमित अभ्यास शुरू करें",
    "Apna daily practice shuru karein",
  ],
  "Good Morning": ["शुभ प्रभात", "Shubh Prabhat"],
  "Good Afternoon": ["शुभ मध्याह्न", "Shubh Madhyahan"],
  "Good Evening": ["शुभ संध्या", "Shubh Sandhya"],
  "Good Night": ["शुभ रात्रि", "Shubh Ratri"],
  "Shubh Prabhat": ["शुभ प्रभात", "Shubh Prabhat"],
  "Shubh Madhyahan": ["शुभ मध्याह्न", "Shubh Madhyahan"],
  "Shubh Sandhya": ["शुभ संध्या", "Shubh Sandhya"],
  "Shubh Ratri": ["शुभ रात्रि", "Shubh Ratri"],
  "Night reflection": ["रात्रि मनन", "Raat ka manan"],
  "Rise with calm intention": [
    "शांत संकल्प के साथ जागें",
    "Shaant sankalp ke saath jagein",
  ],
  "Rise with calm intention & pure presence.": [
    "शांत संकल्प और सजग मन से जागें।",
    "Shaant sankalp aur sajag mann se jagein.",
  ],
  "Open alarm setup": ["अलार्म सेटिंग खोलें", "Alarm settings kholein"],
  "Open alarm time, sound, and wake settings": [
    "अलार्म का समय, ध्वनि और जागने की सेटिंग खोलें",
    "Alarm ka time, sound aur wake settings kholein",
  ],
  "AWAKENING SANKALPA": ["जागरण संकल्प", "JAGRAN SANKALP"],
  "Alarm enabled": ["अलार्म चालू है", "Alarm on hai"],
  "Turn off your recurring alarm.": [
    "नियमित अलार्म बंद करें।",
    "Daily alarm off karein.",
  ],
  "Schedule your recurring alarm.": [
    "नियमित अलार्म लगाएं।",
    "Daily alarm set karein.",
  ],
  "Customize alarm": ["अलार्म बदलें", "Alarm customize karein"],
  "Customize tone & ritual": [
    "ध्वनि और साधना बदलें",
    "Sound aur sadhana chunein",
  ],
  UPDATING: ["अपडेट हो रहा है", "UPDATE HO RAHA HAI"],
  SCHEDULED: ["अलार्म लगा है", "ALARM SET HAI"],
  "ACTION REQUIRED": ["सेटिंग सुधारें", "SETTINGS CHECK KAREIN"],
  "ANDROID ONLY": ["केवल एंड्रॉयड", "SIRF ANDROID"],
  OFF: ["बंद", "OFF"],
  "Fix alarm permissions": [
    "अलार्म की अनुमति ठीक करें",
    "Alarm permissions theek karein",
  ],
  "Open the Android setting needed for this alarm": [
    "इस अलार्म के लिए जरूरी एंड्रॉयड सेटिंग खोलें",
    "Is alarm ki zaroori Android setting kholein",
  ],
  "Fix alarm": ["अलार्म ठीक करें", "Alarm theek karein"],
  "Alarms are available in the Android development or release app.": [
    "अलार्म एंड्रॉयड के डेवलपमेंट या रिलीज़ ऐप में उपलब्ध हैं।",
    "Alarms Android development ya release app mein available hain.",
  ],
  "AWAKENING VIBE": ["जागरण का भाव", "JAGRAN KA BHAAV"],
  "Inner Light Sanctuary": ["अंतर्मन का प्रकाश", "Antarmann ka prakash"],
  "Begin with a few quiet breaths before you enter today's ritual.": [
    "आज की साधना से पहले कुछ शांत श्वास लें।",
    "Aaj ki sadhana se pehle kuch shaant breaths lein.",
  ],
  "SACRED GATEWAYS": ["साधना के द्वार", "SADHANA KE DWAAR"],
  "Daily Rites": ["दैनिक साधना", "Daily sadhana"],
  "Set Alarm": ["अलार्म लगाएं", "Alarm lagayein"],
  Sadhana: ["साधना", "Sadhana"],
  "Daily Gita": ["दैनिक गीता", "Daily Gita"],
  "Night Rest": ["रात्रि विश्राम", "Raat ka aaram"],
  "Open Culture Quiz, 600 offline questions in Hindi and English": [
    "संस्कृति क्विज़ खोलें, तीन भाषाओं में 600 ऑफलाइन प्रश्न",
    "Culture Quiz kholein, teen languages mein 600 offline questions",
  ],
  "CULTURE QUIZ · संस्कृति क्विज़": ["संस्कृति क्विज़", "CULTURE QUIZ"],
  "Discover your traditions": [
    "अपनी परंपराओं को जानें",
    "Apni paramparaon ko janein",
  ],
  "600 प्रश्न · Hindi & English · Fully offline": [
    "600 प्रश्न · तीन भाषाएं · पूरी तरह ऑफलाइन",
    "600 questions · 3 languages · Fully offline",
  ],
  "Learn anytime, or play together with family →": [
    "कभी भी सीखें या परिवार के साथ खेलें →",
    "Kabhi bhi seekhein ya family ke saath khelein →",
  ],
  "Offline practice": ["ऑफलाइन अभ्यास", "Offline abhyas"],
  "Today’s downloaded practice": [
    "आज का डाउनलोड किया अभ्यास",
    "Aaj ka downloaded abhyas",
  ],
  "/7 days · Downloads →": ["/7 दिन · डाउनलोड →", "/7 din · Downloads →"],
  "Saved teachings →": ["सहेजी शिक्षाएं →", "Saved teachings →"],
  "TODAY'S SACRED SHLOKA": ["आज का पवित्र श्लोक", "AAJ KA PAVITRA SHLOKA"],
  Adhyaya: ["अध्याय", "Adhyaya"],
  "Reflect on today's verse": [
    "आज के श्लोक पर मनन करें",
    "Aaj ke shloka par manan karein",
  ],
  "Open today's Bhagavad Gita reflection": [
    "आज का भगवद्गीता मनन खोलें",
    "Aaj ka Bhagavad Gita manan kholein",
  ],
  "Reflect on Verse": ["श्लोक पर मनन करें", "Shloka par manan karein"],
  "Remove verse bookmark": [
    "श्लोक का बुकमार्क हटाएं",
    "Shloka bookmark hatayein",
  ],
  "Bookmark today's verse": ["आज का श्लोक सहेजें", "Aaj ka shloka save karein"],
  "Bookmark verse": ["श्लोक सहेजें", "Shloka save karein"],
  "Today's ritual ·": ["आज की साधना ·", "Aaj ki sadhana ·"],
  "Gita reflection complete": ["गीता मनन पूरा हुआ", "Gita manan poora hua"],
  "Gita reflection pending": ["गीता मनन बाकी है", "Gita manan baaki hai"],
  "Breathing complete": [
    "श्वास अभ्यास पूरा हुआ",
    "Breathing practice poori hui",
  ],
  "Breathing pending": ["श्वास अभ्यास बाकी है", "Breathing practice baaki hai"],
  "Allow Alarms & reminders so Android can schedule this wake-up.": [
    "यह अलार्म लगाने के लिए एंड्रॉयड में अलार्म और रिमाइंडर की अनुमति दें।",
    "Alarm set karne ke liye Android mein Alarms & reminders allow karein.",
  ],
  "Allow notifications so your alarm can appear over the lock screen.": [
    "लॉक स्क्रीन पर अलार्म दिखाने के लिए नोटिफिकेशन की अनुमति दें।",
    "Lock screen par alarm dikhane ke liye notifications allow karein.",
  ],
  "Full-screen access is off. Use the alarm notification to open or stop it.": [
    "फुल-स्क्रीन अनुमति बंद है। अलार्म खोलने या रोकने के लिए नोटिफिकेशन इस्तेमाल करें।",
    "Full-screen access off hai. Alarm kholne ya rokne ke liye notification use karein.",
  ],
  "Set the Morning Ritual alarm channel to High importance.": [
    "प्रातः साधना के अलार्म चैनल को उच्च प्राथमिकता दें।",
    "Morning Sadhana alarm channel ko High importance par set karein.",
  ],
  "This alarm needs attention before it can wake you reliably.": [
    "विश्वसनीय अलार्म के लिए इसकी सेटिंग ठीक करें।",
    "Reliable alarm ke liye iski settings theek karein.",
  ],
  "We could not confirm your alarm status. Try again before relying on it.": [
    "अलार्म की स्थिति जांच नहीं सके। भरोसा करने से पहले फिर जांचें।",
    "Alarm status check nahi hua. Is par bharosa karne se pehle phir check karein.",
  ],
  "We could not open Android settings. Please open the app settings manually.":
    [
      "एंड्रॉयड सेटिंग नहीं खुल सकी। ऐप की सेटिंग खुद खोलें।",
      "Android settings nahi khuli. App settings manually kholein.",
    ],
  Inhale: ["श्वास लें", "Saans lein"],
  Hold: ["श्वास रोकें", "Saans rokein"],
  Exhale: ["श्वास छोड़ें", "Saans chhodein"],
  "Inhale deeply & gently through nostrils, filling abdomen and chest.": [
    "नाक से धीरे गहरी श्वास लें, पेट और छाती को भरें।",
    "Naak se dheere gehri saans lein, pet aur chest ko bharein.",
  ],
  "Gently retain the breath at the crest, resting in absolute tranquility.": [
    "शांत रहते हुए सहज रूप से श्वास रोकें।",
    "Shaant rehkar aaram se saans rokein.",
  ],
  "Slowly release breath through nose, relaxing mind and shoulders.": [
    "मन और कंधों को ढीला छोड़कर नाक से धीरे श्वास छोड़ें।",
    "Mann aur shoulders relax karke naak se dheere saans chhodein.",
  ],
  "Could not open Gita practice": [
    "गीता अभ्यास नहीं खुल सका",
    "Gita practice nahi khuli",
  ],
  Round: ["चक्र", "Round"],
  "GET READY": ["तैयार हों", "TAIYAR HO JAYEIN"],
  "PREPARE YOUR BREATH": [
    "श्वास के लिए तैयार हों",
    "SAANS KE LIYE TAIYAR HO JAYEIN",
  ],
  "Sit comfortably. Follow Aru: inhale 4, hold 4, exhale 6.": [
    "आराम से बैठें। अरु के साथ: 4 में श्वास लें, 4 रोकें, 6 में छोड़ें।",
    "Aaram se baithein. Aru ke saath: 4 mein saans lein, 4 rokein, 6 mein chhodein.",
  ],
  "4 · 4 · 6 PRANAYAMA": ["4 · 4 · 6 प्राणायाम", "4 · 4 · 6 PRANAYAMA"],
  "Prana Awakened": ["प्राण जागृत", "Prana jagrit"],
  "rounds completed ·": ["चक्र पूरे ·", "rounds poore ·"],
  "of mindful breathing": ["का सजग श्वास अभ्यास", "ki mindful breathing"],
  "Continue to Gita": ["गीता की ओर बढ़ें", "Gita ki taraf badhein"],
  "Breathe Again": ["फिर अभ्यास करें", "Phir breathing karein"],
  "Offline downloads": ["ऑफलाइन डाउनलोड", "Offline downloads"],
  "Content delivery has not been configured. The bundled offline practice remains available.":
    [
      "सामग्री डाउनलोड अभी उपलब्ध नहीं है। ऐप में दिया ऑफलाइन अभ्यास उपलब्ध है।",
      "Content downloads abhi configured nahi hain. Bundled offline practice available hai.",
    ],
  "Ready offline": ["ऑफलाइन तैयार", "Offline taiyar"],
  "Not downloaded": ["डाउनलोड नहीं हुआ", "Download nahi hua"],
  "MB · Daily audio budget: 150 MB": [
    "MB · दैनिक ऑडियो सीमा: 150 MB",
    "MB · Daily audio limit: 150 MB",
  ],
  "Last refresh:": ["पिछला अपडेट:", "Last refresh:"],
  "Not yet": ["अभी नहीं", "Abhi nahi"],
  "Download on Wi-Fi only": [
    "केवल वाई-फाई पर डाउनलोड करें",
    "Sirf Wi-Fi par download karein",
  ],
  "Preference could not be saved": [
    "पसंद सेव नहीं हो सकी",
    "Preference save nahi hui",
  ],
  "Refresh failed": ["अपडेट नहीं हुआ", "Refresh nahi hua"],
  "Downloading…": ["डाउनलोड हो रहा है…", "Download ho raha hai…"],
  "Refresh downloads": ["डाउनलोड अपडेट करें", "Downloads refresh karein"],
  "Clear daily downloads?": [
    "दैनिक डाउनलोड हटाएं?",
    "Daily downloads hatayein?",
  ],
  "Saved teaching text, personal history, and the installed alarm sound will be kept.":
    [
      "सहेजी शिक्षा, व्यक्तिगत रिकॉर्ड और अलार्म ध्वनि सुरक्षित रहेंगे।",
      "Saved teaching text, personal history aur installed alarm sound safe rahenge.",
    ],
  "Could not clear downloads": ["डाउनलोड नहीं हट सके", "Downloads nahi hate"],
  "Clear daily downloads": ["दैनिक डाउनलोड हटाएं", "Daily downloads hatayein"],
  "Replay unavailable": [
    "रिकॉर्डिंग फिर चलाना उपलब्ध नहीं है",
    "Replay available nahi hai",
  ],
  "Saved teachings": ["सहेजी शिक्षाएं", "Saved teachings"],
  "Bookmark a teaching to keep its text available offline.": [
    "शिक्षा का पाठ ऑफलाइन रखने के लिए उसे बुकमार्क करें।",
    "Teaching ka text offline rakhne ke liye bookmark karein.",
  ],
  "Expired recordings download again when you choose replay.": [
    "फिर चलाने पर पुरानी रिकॉर्डिंग दोबारा डाउनलोड होगी।",
    "Replay chunne par expired recording phir download hogi.",
  ],
  "Preparing recording…": [
    "रिकॉर्डिंग तैयार हो रही है…",
    "Recording taiyar ho rahi hai…",
  ],
  "Replay recording": ["रिकॉर्डिंग फिर चलाएं", "Recording phir chalayein"],
  "Could not remove saved text": [
    "सहेजा पाठ नहीं हट सका",
    "Saved text nahi hata",
  ],
  "Remove bookmark": ["बुकमार्क हटाएं", "Bookmark hatayein"],
  "Shows a short morning blessing": [
    "सुबह का छोटा आशीर्वचन दिखाता है",
    "Subah ka chhota aashirvachan dikhata hai",
  ],
  "Aru reading the Gita": ["अरु गीता पढ़ रहा है", "Aru Gita padh raha hai"],
  "PADARTHA · SACRED ROOTS": ["पदार्थ · पवित्र मूल", "PADARTHA · PAVITRA MOOL"],
  "Tap to reveal depth": [
    "गहराई जानने के लिए छुएं",
    "Gehraai jaanne ke liye tap karein",
  ],
  "Reflect on how this applies to your actions today.": [
    "विचार करें कि यह आज आपके कर्मों में कैसे लागू होता है।",
    "Sochein ki yeh aaj aapke karmon mein kaise lagu hota hai.",
  ],
  "Preparing today’s contemplation…": [
    "आज का मनन तैयार हो रहा है…",
    "Aaj ka manan taiyar ho raha hai…",
  ],
  "Today’s Gita ·": ["आज की गीता ·", "Aaj ki Gita ·"],
  "MORNING ALARM RITUAL ·": [
    "सुबह की अलार्म साधना ·",
    "SUBAH KI ALARM SADHANA ·",
  ],
  "Offline practice — today’s download is unavailable.": [
    "ऑफलाइन अभ्यास — आज का डाउनलोड उपलब्ध नहीं है।",
    "Offline practice — aaj ka download available nahi hai.",
  ],
  "Share verse": ["श्लोक साझा करें", "Shloka share karein"],
  "SACRED BHAVARTHA": ["पवित्र भावार्थ", "PAVITRA BHAVARTHA"],
  "WORD-BY-WORD PADARTHA": ["शब्द-दर-शब्द पदार्थ", "SHABD-DAR-SHABD PADARTHA"],
  "GUIDED RECITATION": ["निर्देशित पाठ", "GUIDED PAATH"],
  "TODAY’S CONTEMPLATION": ["आज का मनन", "AAJ KA MANAN"],
  "Today’s reading": ["आज का पाठ", "Aaj ka paath"],
  "A reviewed recording is not available for this verse yet.": [
    "इस श्लोक की समीक्षा की गई रिकॉर्डिंग अभी उपलब्ध नहीं है।",
    "Is shloka ki reviewed recording abhi available nahi hai.",
  ],
  "Marks today’s Gita practice complete and updates your streak": [
    "आज का गीता अभ्यास पूरा करता है और नियमित अभ्यास रिकॉर्ड अपडेट करता है",
    "Aaj ki Gita practice complete karke streak update karta hai",
  ],
  "Complete today’s contemplation": [
    "आज का मनन पूरा करें",
    "Aaj ka manan poora karein",
  ],
  "TODAY’S SANKALPA · ACTION": ["आज का संकल्प · कर्म", "AAJ KA SANKALP · KARM"],
  "Listen to recitation again": ["पाठ फिर सुनें", "Paath phir sunein"],
  "Review today’s verse": [
    "आज का श्लोक फिर देखें",
    "Aaj ka shloka phir dekhein",
  ],
  "Close completion message": [
    "पूर्णता संदेश बंद करें",
    "Completion message band karein",
  ],
  "Reflection Complete": ["मनन पूरा हुआ", "Manan poora hua"],
  "Your thought is saved. Carry today’s Gita teaching gently into your day.": [
    "आपका विचार सहेजा गया। आज की गीता शिक्षा को दिनचर्या में अपनाएं।",
    "Aapka vichar save ho gaya. Aaj ki Gita teaching ko apne din mein apnayein.",
  ],
  "Today’s practice is complete": [
    "आज का अभ्यास पूरा हुआ",
    "Aaj ka abhyas poora hua",
  ],
  "Continue my morning": [
    "सुबह की साधना जारी रखें",
    "Subah ki sadhana jaari rakhein",
  ],
  "Deep Read": ["गहन अध्ययन", "Gehra adhyayan"],
  Recitation: ["पाठ", "Paath"],
  Breathe: ["श्वास अभ्यास", "Saans ka abhyas"],
  "NIGHT EDITION": ["रात्रि संस्करण", "RAAT KA SAMAY"],
  "SANDHYA & NIDRA": ["संध्या और निद्रा", "SANDHYA AUR NIDRA"],
  "Night Reflection": ["रात्रि मनन", "Raat ka manan"],
  "Close your day in stillness & gratitude": [
    "शांति और कृतज्ञता के साथ दिन पूरा करें",
    "Shaanti aur gratitude ke saath din poora karein",
  ],
  "Pradosha Kala": ["प्रदोष काल", "Pradosh kaal"],
  "Shanti & Visrama": ["शांति और विश्राम", "Shaanti aur vishram"],
  "Daily Mindful Review": ["दैनिक सजग समीक्षा", "Daily mindful review"],
  Loading: ["लोड हो रहा है", "Load ho raha hai"],
  "Open Today to recover your saved intentions.": [
    "सहेजे संकल्प वापस पाने के लिए आज का पृष्ठ खोलें।",
    "Saved intentions recover karne ke liye Aaj screen kholein.",
  ],
  "Preparing your intentions…": [
    "आपके संकल्प तैयार हो रहे हैं…",
    "Aapke sankalp taiyar ho rahe hain…",
  ],
  "No intentions for today. You can add one on Today.": [
    "आज कोई संकल्प नहीं है। आज के पृष्ठ पर जोड़ सकते हैं।",
    "Aaj koi sankalp nahi hai. Aaj screen par add kar sakte hain.",
  ],
  "Memory of Quiet Joy": ["शांत आनंद की स्मृति", "Shaant khushi ki yaad"],
  "TODAY’S SACRED PROMPT": ["आज का पवित्र प्रश्न", "AAJ KA PAVITRA SAWAAL"],
  Kritajnata: ["कृतज्ञता", "Kritajnata"],
  "“What brought you quiet joy today?”": [
    "“आज किस बात ने आपको शांत आनंद दिया?”",
    "“Aaj kis baat ne aapko shaant khushi di?”",
  ],
  "Write one quiet joy from your day...": [
    "दिन की एक शांत खुशी लिखें...",
    "Aaj ki ek shaant khushi likhein...",
  ],
  "Evening Journal Note": ["संध्या डायरी", "Shaam ki diary"],
  "Mindful Check-in": ["मन का हाल", "Mann ka haal"],
  "Write any lingering thoughts before sleep...": [
    "सोने से पहले मन में बचे विचार लिखें...",
    "Sone se pehle mann mein bache vichar likhein...",
  ],
  "Saved locally": ["इस फोन पर सेव हुआ", "Is phone par save hua"],
  "Mind State:": ["मन की स्थिति:", "Mann ki sthiti:"],
  "🕊️ Serene": ["🕊️ शांत", "🕊️ Shaant"],
  "🪷 Grounded": ["🪷 स्थिर", "🪷 Sthir"],
  "🙏 Grateful": ["🙏 कृतज्ञ", "🙏 Kritajna"],
  "Dawn Preparation": ["सुबह की तैयारी", "Subah ki taiyari"],
  "TOMORROW’S WAKE-UP": ["कल का जागरण", "KAL KA JAGRAN"],
  "Shankh & Sitar Wake Harmonics": [
    "शंख और सितार की जागरण ध्वनि",
    "Shankh aur sitar ki jagran dhun",
  ],
  "Adjust Time": ["समय बदलें", "Time badlein"],
  "Brahma Muhurta Target": [
    "ब्रह्म मुहूर्त का लक्ष्य",
    "Brahma muhurta ka lakshya",
  ],
  "Intention: Wake early for 20-min mindful breathwork and Surya namaskar.": [
    "संकल्प: जल्दी उठकर 20 मिनट सजग श्वास अभ्यास और सूर्य नमस्कार करें।",
    "Sankalp: jaldi uthkar 20-minute breathing practice aur Surya namaskar karein.",
  ],
  "Resting peacefully... Subha Ratri": [
    "शांति से विश्राम करें... शुभ रात्रि",
    "Shaanti se aaram karein... Shubh Ratri",
  ],
  "Complete Reflection & Sleep Well": [
    "मनन पूरा करें और अच्छी नींद लें",
    "Manan poora karein aur achhi neend lein",
  ],
  "May your night be peaceful and your morning luminous": [
    "आपकी रात्रि शांत और सुबह प्रकाशमय हो",
    "Aapki raat shaant aur subah prakashmay ho",
  ],
  "Completed today": ["आज पूरा हुआ", "Aaj poora hua"],
  "Not completed today": ["आज पूरा नहीं हुआ", "Aaj poora nahi hua"],
  "Continues tomorrow": ["कल जारी रहेगा", "Kal jaari rahega"],
  Pending: ["बाकी", "Baaki"],
  "daily habit": ["दैनिक आदत", "Daily aadat"],
  "one-time intention": ["एक बार का संकल्प", "Ek baar ka sankalp"],
  Daily: ["दैनिक", "Daily"],
  "Dawn 6:00 AM": ["भोर 6:00 AM", "Bhor 6:00 AM"],
  "Morning 8:30 AM": ["सुबह 8:30 AM", "Subah 8:30 AM"],
  "Noon 12:00 PM": ["दोपहर 12:00 PM", "Dopahar 12:00 PM"],
  "Evening 5:30 PM": ["शाम 5:30 PM", "Shaam 5:30 PM"],
  "Night 9:00 PM": ["रात 9:00 PM", "Raat 9:00 PM"],
  Hour: ["घंटा", "Hour"],
  Minute: ["मिनट", "Minute"],
  "Increase hour": ["घंटा बढ़ाएं", "Hour badhayein"],
  "Decrease hour": ["घंटा घटाएं", "Hour ghatayein"],
  "Increase minute": ["मिनट बढ़ाएं", "Minute badhayein"],
  "Decrease minute": ["मिनट घटाएं", "Minute ghatayein"],
  "Enter an intention between 1 and 120 characters.": [
    "1 से 120 अक्षरों का संकल्प लिखें।",
    "1 se 120 characters ka sankalp likhein.",
  ],
  "This intention could not be saved. Please try again.": [
    "यह संकल्प सेव नहीं हो सका। फिर प्रयास करें।",
    "Yeh sankalp save nahi hua. Phir try karein.",
  ],
  "Stop this daily habit?": [
    "यह दैनिक आदत बंद करें?",
    "Yeh daily aadat band karein?",
  ],
  "Remove this intention?": ["यह संकल्प हटाएं?", "Yeh sankalp hatayein?"],
  "Previous completion records will be kept.": [
    "पहले पूरे किए अभ्यास का रिकॉर्ड सुरक्षित रहेगा।",
    "Pehle ki completion history safe rahegi.",
  ],
  "Edit intention": ["संकल्प बदलें", "Sankalp edit karein"],
  "A mindful intention": ["एक सजग संकल्प", "Ek mindful sankalp"],
  "What would you like to do?": [
    "आप क्या करना चाहेंगे?",
    "Aap kya karna chahenge?",
  ],
  "Intention title": ["संकल्प का नाम", "Sankalp ka naam"],
  "Give your attention to…": ["अपना ध्यान दें…", "Apna dhyan dein…"],
  Category: ["श्रेणी", "Category"],
  Repeat: ["दोहराएं", "Repeat"],
  "One-time": ["एक बार", "Ek baar"],
  "Daily habit": ["दैनिक आदत", "Daily aadat"],
  "A fresh completion each day.": [
    "हर दिन नया अभ्यास रिकॉर्ड।",
    "Har din naya completion record.",
  ],
  "Stays on your list until completed.": [
    "पूरा होने तक सूची में रहेगा।",
    "Poora hone tak list mein rahega.",
  ],
  Time: ["समय", "Time"],
  Anytime: ["कभी भी", "Kabhi bhi"],
  "Set time": ["समय चुनें", "Time chunein"],
  "Times help organize your day. They do not create reminders.": [
    "समय दिन व्यवस्थित करने के लिए हैं। ये रिमाइंडर नहीं बनाते।",
    "Time aapka din organize karta hai. Isse reminders nahi bante.",
  ],
  "Save intention": ["संकल्प सेव करें", "Sankalp save karein"],
  "Remove intention": ["संकल्प हटाएं", "Sankalp hatayein"],
  "Your intentions": ["आपके संकल्प", "Aapke sankalp"],
  "Reset saved intentions?": [
    "सहेजे संकल्प रीसेट करें?",
    "Saved sankalp reset karein?",
  ],
  "Unreadable task data will be replaced with the four starter intentions. This cannot be undone.":
    [
      "अपठनीय डेटा की जगह चार शुरुआती संकल्प आएंगे। इसे वापस नहीं किया जा सकता।",
      "Unreadable data ki jagah chaar starter sankalp aayenge. Yeh undo nahi hoga.",
    ],
  "Reset intentions": ["संकल्प रीसेट करें", "Sankalp reset karein"],
  "DAILY INTENTIONS": ["दैनिक संकल्प", "DAILY SANKALP"],
  "· DAILY TEACHING": ["· दैनिक शिक्षा", "· DAILY TEACHING"],
  "Saved intentions couldn’t be opened.": [
    "सहेजे संकल्प नहीं खुल सके।",
    "Saved sankalp nahi khule.",
  ],
  "Your saved data has been kept. Retry, or reset to starter intentions.": [
    "आपका डेटा सुरक्षित है। फिर प्रयास करें या शुरुआती संकल्प पर रीसेट करें।",
    "Aapka data safe hai. Phir try karein ya starter sankalp par reset karein.",
  ],
  "Daily rhythm": ["दिन की लय", "Din ki lay"],
  "No intentions yet": ["अभी कोई संकल्प नहीं", "Abhi koi sankalp nahi"],
  "Today's intentions": ["आज के संकल्प", "Aaj ke sankalp"],
  "Make room for one meaningful action.": [
    "एक सार्थक कर्म के लिए जगह बनाएं।",
    "Ek meaningful action ke liye jagah banayein.",
  ],
  "All intentions fulfilled for today.": [
    "आज के सभी संकल्प पूरे हुए।",
    "Aaj ke saare sankalp poore hue.",
  ],
  "One thoughtful action at a time.": [
    "एक समय में एक सजग कर्म।",
    "Ek samay mein ek sajag karm.",
  ],
  "Changes haven’t been saved on this device yet.": [
    "बदलाव अभी इस फोन पर सेव नहीं हुए हैं।",
    "Changes abhi is device par save nahi hue.",
  ],
  "Retry save": ["फिर सेव करें", "Phir save karein"],
  collapse: ["समेटें", "Sametein"],
  expand: ["खोलें", "Kholein"],
  "Add mindful task": ["सजग कार्य जोड़ें", "Mindful task add karein"],
  "Open evening reflection": ["संध्या मनन खोलें", "Shaam ka manan kholein"],
  "Evening reflection": ["संध्या मनन", "Shaam ka manan"],
  "Close your day with a little gratitude.": [
    "थोड़ी कृतज्ञता के साथ दिन पूरा करें।",
    "Thodi gratitude ke saath din poora karein.",
  ],
  "Gita Awakening": ["गीता जागरण", "Gita jagran"],
  "Raag Bhairav & Sacred Flute": [
    "राग भैरव और पवित्र बांसुरी",
    "Raag Bhairav aur pavitra bansuri",
  ],
  "Morning shloka chant seamlessly blended with bamboo bansuri": [
    "सुबह के श्लोक पाठ के साथ बांसुरी की मधुर ध्वनि",
    "Subah ke shloka paath ke saath bansuri ki madhur dhun",
  ],
  "Gentle Shankh & Chants": ["मधुर शंख और मंत्र", "Madhur shankh aur mantra"],
  "Vedic resonance, deep conch overtone, and subtle tanpura drone": [
    "वैदिक गूंज, गहरा शंख स्वर और धीमा तानपुरा",
    "Vedic goonj, gehra shankh swar aur dheema tanpura",
  ],
  "Pranayama First": ["पहले प्राणायाम", "Pehle pranayama"],
  "Three gentle brass chimes transitioning into guided rhythmic breath": [
    "तीन मधुर घंटियों के बाद निर्देशित लयबद्ध श्वास",
    "Teen madhur bells ke baad guided rhythmic breathing",
  ],
  "Alarm not scheduled": ["अलार्म नहीं लगा है", "Alarm set nahi hai"],
  "Alarm rings in less than a minute": [
    "अलार्म एक मिनट से कम में बजेगा",
    "Alarm ek minute se kam mein bajega",
  ],
  Verified: ["जांच पूरी", "Verified"],
  "Needs action": ["सुधार जरूरी", "Action zaroori"],
  "User confirmed": ["आपने पुष्टि की", "Aapne confirm kiya"],
  "Not applicable": ["लागू नहीं", "Lagu nahi"],
  Review: ["देखें", "Dekhein"],
  "Set up": ["सेट करें", "Set karein"],
  "Open settings": ["सेटिंग खोलें", "Settings kholein"],
  "Loading your alarm…": ["अलार्म लोड हो रहा है…", "Alarm load ho raha hai…"],
  "Choose alarm days": ["अलार्म के दिन चुनें", "Alarm ke din chunein"],
  "Select at least one day of the week.": [
    "सप्ताह का कम से कम एक दिन चुनें।",
    "Week ka kam se kam ek din chunein.",
  ],
  "Alarm saved. Complete the highlighted Android setting so it can ring reliably.":
    [
      "अलार्म सेव हुआ। सही समय पर बजने के लिए दिखाई गई एंड्रॉयड सेटिंग पूरी करें।",
      "Alarm save hua. Reliable ringing ke liye highlighted Android setting poori karein.",
    ],
  "Alarm scheduled": ["अलार्म लग गया", "Alarm set ho gaya"],
  "The alarm could not be saved. Please try again.": [
    "अलार्म सेव नहीं हुआ। फिर प्रयास करें।",
    "Alarm save nahi hua. Phir try karein.",
  ],
  "Android native settings are unavailable in this build.": [
    "इस बिल्ड में एंड्रॉयड सेटिंग उपलब्ध नहीं है।",
    "Is build mein Android native settings available nahi hain.",
  ],
  "Open Settings manually and select this app.": [
    "सेटिंग खुद खोलकर यह ऐप चुनें।",
    "Settings manually kholkar yeh app chunein.",
  ],
  "Test alarm scheduled in 30 seconds. Lock your screen to check presentation. It stops after 30 seconds and keeps your saved alarm.":
    [
      "टेस्ट अलार्म 30 सेकंड में बजेगा। जांचने के लिए स्क्रीन लॉक करें। यह 30 सेकंड बाद रुकता है, सहेजा अलार्म नहीं बदलता।",
      "Test alarm 30 seconds mein bajega. Check karne ke liye screen lock karein. Yeh 30 seconds baad rukta hai, saved alarm nahi badalta.",
    ],
  "Test could not be scheduled.": [
    "टेस्ट अलार्म नहीं लगा।",
    "Test alarm set nahi hua.",
  ],
  "Go back": ["वापस जाएं", "Wapas jayein"],
  "Sacred Timing": ["पवित्र समय", "Pavitra samay"],
  "Save alarm": ["अलार्म सेव करें", "Alarm save karein"],
  "Wake-up time": ["जागने का समय", "Jaagne ka time"],
  "Weekly Recurrence": ["सप्ताह के दिन", "Week ke din"],
  selected: ["चुना गया", "Chuna gaya"],
  "not selected": ["नहीं चुना गया", "Nahi chuna gaya"],
  checking: ["जांच रहे हैं", "Check ho raha hai"],
  ready: ["तैयार", "Taiyar"],
  "Alarm readiness": ["अलार्म की तैयारी", "Alarm ki taiyari"],
  "Checking Android settings…": [
    "एंड्रॉयड सेटिंग जांच रहे हैं…",
    "Android settings check ho rahi hain…",
  ],
  "Required Android access verified": [
    "जरूरी एंड्रॉयड अनुमति जांची गई",
    "Required Android access verified",
  ],
  "Notifications and exact-alarm access are required. Full-screen access is optional; Android controls when an alarm screen appears.":
    [
      "नोटिफिकेशन और सटीक अलार्म की अनुमति जरूरी है। फुल-स्क्रीन वैकल्पिक है; अलार्म स्क्रीन एंड्रॉयड नियंत्रित करता है।",
      "Notifications aur exact-alarm access zaroori hain. Full-screen optional hai; alarm screen Android control karta hai.",
    ],
  "Alarm notifications": ["अलार्म नोटिफिकेशन", "Alarm notifications"],
  "Alarms & reminders": ["अलार्म और रिमाइंडर", "Alarms aur reminders"],
  "High-priority alarm channel": [
    "उच्च प्राथमिकता अलार्म चैनल",
    "High-priority alarm channel",
  ],
  "Full-screen alarms (optional)": [
    "फुल-स्क्रीन अलार्म (वैकल्पिक)",
    "Full-screen alarms (optional)",
  ],
  "Without full-screen access, use the alarm notification to open or stop the alarm.":
    [
      "फुल-स्क्रीन अनुमति के बिना अलार्म खोलने या रोकने के लिए नोटिफिकेशन इस्तेमाल करें।",
      "Full-screen access ke bina alarm kholne ya rokne ke liye notification use karein.",
    ],
  "A force-stopped app or powered-off phone cannot ring. Without full-screen access, Android shows a persistent alarm notification.":
    [
      "जबरन बंद ऐप या बंद फोन पर अलार्म नहीं बजेगा। फुल-स्क्रीन अनुमति न होने पर एंड्रॉयड लगातार अलार्म नोटिफिकेशन दिखाता है।",
      "Force-stopped app ya band phone par alarm nahi bajega. Full-screen access ke bina Android persistent alarm notification dikhata hai.",
    ],
  "Extra reliability on your phone": [
    "फोन पर अतिरिक्त विश्वसनीयता",
    "Phone par extra reliability",
  ],
  "Background activity allowed": [
    "बैकग्राउंड कार्य की अनुमति",
    "Background activity allowed",
  ],
  "Battery optimization exemption": [
    "बैटरी ऑप्टिमाइज़ेशन से छूट",
    "Battery optimization exemption",
  ],
  "These checks are separate. Battery exemption is advisory and does not verify your phone’s custom settings. Menu names vary by software version.":
    [
      "ये जांचें अलग हैं। बैटरी छूट सलाह है, फोन की विशेष सेटिंग की पुष्टि नहीं। मेनू नाम संस्करण के अनुसार बदलते हैं।",
      "Yeh checks alag hain. Battery exemption advisory hai, phone ki custom settings verify nahi karti. Menu names version ke saath badalte hain.",
    ],
  "Confirmation could not be saved. Try again.": [
    "पुष्टि सेव नहीं हुई। फिर प्रयास करें।",
    "Confirmation save nahi hui. Phir try karein.",
  ],
  "✓ User confirmed": ["✓ आपने पुष्टि की", "✓ Aapne confirm kiya"],
  "I checked this setting": [
    "मैंने यह सेटिंग जांची",
    "Maine yeh setting check ki",
  ],
  "Scheduling…": ["अलार्म लग रहा है…", "Alarm set ho raha hai…"],
  "Test alarm in 30 seconds": [
    "30 सेकंड में टेस्ट अलार्म",
    "30 seconds mein test alarm",
  ],
  "Morning Awakening Mode": ["सुबह जागने का तरीका", "Subah jaagne ka mode"],
  "Selected devotional flow upon waking": [
    "जागने पर चुनी गई साधना",
    "Jaagne par chuni gayi sadhana",
  ],
  "Save alarm and morning ritual": [
    "अलार्म और सुबह की साधना सेव करें",
    "Alarm aur subah ki sadhana save karein",
  ],
  "Scheduling Alarm…": ["अलार्म लग रहा है…", "Alarm set ho raha hai…"],
  "Checking Alarm…": ["अलार्म जांच रहे हैं…", "Alarm check ho raha hai…"],
  "Save Alarm & Morning Ritual": [
    "अलार्म और सुबह की साधना सेव करें",
    "Alarm aur subah ki sadhana save karein",
  ],
  Active: ["सक्रिय", "Active"],
  "The breathing screen is not ready. Please try again.": [
    "श्वास अभ्यास स्क्रीन तैयार नहीं है। फिर प्रयास करें।",
    "Breathing screen taiyar nahi hai. Phir try karein.",
  ],
  "Could not stop alarm": ["अलार्म नहीं रुक सका", "Alarm nahi ruka"],
  "Dawn Chimes": ["भोर की घंटियां", "Bhor ki bells"],
  "Silent Awakening": ["शांत जागरण", "Shaant jagran"],
  "Raag Bhairav": ["राग भैरव", "Raag Bhairav"],
  "Sacred Dawn": ["पवित्र भोर", "Pavitra Bhor"],
  "Morning Awakening": ["सुबह का जागरण", "Subah ka Jagran"],
  "Afternoon Pause": ["दोपहर का विराम", "Dopahar ka Viram"],
  "Evening Reflection": ["संध्या चिंतन", "Sandhya Chintan"],
  "Peaceful Night": ["शांत रात्रि", "Shaant Raat"],
  "Awaken with Dharma": ["धर्म के साथ जागें", "Dharma ke saath jagein"],
  "Alarm set for {time}": ["अलार्म का समय {time}", "Alarm ka samay {time}"],
  "BRAHMA MUHURTA · SACRED DAWN": [
    "ब्रह्म मुहूर्त · पवित्र भोर",
    "BRAHMA MUHURTA · PAVITRA BHOR",
  ],
  "Softly illuminated · Kartik Shukla · Awaken with Dharma": [
    "मृदु प्रकाश · कार्तिक शुक्ल · धर्म के साथ जागें",
    "Halka prakash · Kartik Shukla · Dharma ke saath jagein",
  ],
  "· Sacred Dawn": ["· पवित्र भोर", "· Pavitra bhor"],
  "GITA CH.": ["गीता अध्याय", "GITA ADHYAYA"],
  "Hold for 1.5 seconds to start morning ritual": [
    "सुबह की साधना शुरू करने के लिए 1.5 सेकंड दबाएं",
    "Subah ki sadhana shuru karne ke liye 1.5 seconds hold karein",
  ],
  "Awakening your day…": [
    "आपका दिन शुरू हो रहा है…",
    "Aapka din shuru ho raha hai…",
  ],
  "Keep holding to awaken…": [
    "जागने के लिए दबाए रखें…",
    "Jaagne ke liye hold karte rahein…",
  ],
  "Hold to start my day": [
    "दिन शुरू करने के लिए दबाए रखें",
    "Din shuru karne ke liye hold karein",
  ],
  "Keep holding for 1.5s to awaken mind & body": [
    "मन और शरीर को जगाने के लिए 1.5 सेकंड दबाए रखें",
    "Mann aur body ko jagane ke liye 1.5 seconds hold karein",
  ],
  Work: ["कार्य", "Kaam"],
  Health: ["स्वास्थ्य", "Sehat"],
  Mind: ["मन", "Mann"],
  Pranayama: ["प्राणायाम", "Pranayama"],
  Library: ["लाइब्रेरी", "Library"],
  Music: ["संगीत", "Sangeet"],
  "SACRED MUSIC & CHANTS": [
    "पवित्र संगीत और मंत्र",
    "Pavitra Sangeet aur Mantra",
  ],
  "Vedic Ragas & Shlokas": ["वैदिक राग और श्लोक", "Vedic Raag aur Shloka"],
  "Listen to morning ragas, sacred flute, and chanted Gita verses.": [
    "सुबह के राग, दिव्य बांसुरी और गीता के श्लोक सुनें।",
    "Subah ke raag, divya bansuri aur Geeta ke shloka sunein.",
  ],
  "Seed Stage": ["बीज अवस्था", "Seed Stage"],
  "First Sprout": ["पहला अंकुर", "Pehla Ankur"],
  "Young Sapling": ["नन्हा पौधा", "Nanha Paudha"],
  "Growing Tree": ["बढ़ता वृक्ष", "Badhta Ped"],
  "Sacred Tree": ["पवित्र वृक्ष", "Pavitra Vriksh"],
  "Sprouts at Level 1": [
    "स्तर 1 पर अंकुरित होगा",
    "Level 1 par sprout hoga",
  ],
  "View Growth & Calendar": [
    "प्रगति और कैलेंडर देखें",
    "Growth aur Calendar dekhein",
  ],
  "Unable to download content. Please check your internet connection.": [
    "सामग्री डाउनलोड नहीं हो सकी। कृपया अपना इंटरनेट कनेक्शन जांचें।",
    "Content download nahi ho saka. Apna internet connection check karein.",
  ],
  "Please check your internet connection and try again.": [
    "कृपया अपना इंटरनेट कनेक्शन जांचें और फिर प्रयास करें।",
    "Apna internet connection check karke phir try karein.",
  ],
  "Tap Retry to reconnect and continue your practice.": [
    "फिर से जुड़ने और अभ्यास जारी रखने के लिए पुनः प्रयास करें।",
    "Reconnect karne aur practice jaari rakhne ke liye Retry dabayein.",
  ],
  streakDays: ["{count} दिन का नियमित अभ्यास", "{count}-day streak"],
  completedCount: [
    "{total} में से {done} पूरे",
    "{total} mein se {done} complete",
  ],
  chapterVerse: [
    "अध्याय {chapter} · श्लोक {verse}",
    "Adhyaya {chapter} · Shloka {verse}",
  ],
  alarmIn: ["अलार्म {duration} में बजेगा", "Alarm {duration} mein bajega"],
  daysCount: ["{count} दिन", "{count} din"],
  hoursCount: ["{count} घंटे", "{count} ghante"],
  minutesCount: ["{count} मिनट", "{count} minute"],
} as const;
export type TranslationKey = keyof typeof catalog;
let activeLanguage: AppLanguage = "en";
export function setTranslationLanguage(language: AppLanguage) {
  activeLanguage = language;
}
export function getTranslationLanguage() {
  return activeLanguage;
}
export function translate(
  key: TranslationKey,
  params?: Record<string, string | number>,
  language = activeLanguage,
): string {
  const value =
    language === "en"
      ? (englishTemplates[key] ?? key)
      : catalog[key][language === "hi" ? 0 : 1];
  return interpolate(value, params);
}
const englishTemplates: Partial<Record<TranslationKey, string>> = {
  missedTreeDays:
    "{count} incomplete days. Your tree loses one level per day, down to zero. Complete both practices to grow again.",
  androidSettingsFor: "Opens Android settings for {label}",
  openedSettings: "Opened {destination}. Return here to recheck access.",
  manualInstructions: "Follow the manual instructions below.",
  alarmSavedTime: "{days} at {time}",
  alarmTimePeriod: "{value} time period",
  progressAccessibility: "Today's ritual progress: {count} of 2 complete",
  requirementsReady: "{count} of 3 required settings ready",
  openTask: "Open {title}",
  completedSection: "Completed · {count}",
  pendingCount: "{count} pending",
  editTask: "Edit {title}",
  streakDays: "{count}-day streak",
  completedCount: "{done} of {total} complete",
  chapterVerse: "Chapter {chapter} · Shloka {verse}",
  alarmIn: "Alarm rings in {duration}",
  daysCount: "{count} days",
  hoursCount: "{count} hrs",
  minutesCount: "{count} min",
};
/** For known system labels assembled by stores; unknown text is preserved, never guessed. */
export function translateText(
  text: string | undefined,
  language = activeLanguage,
): string {
  if (text === undefined) return "";
  if (text.startsWith("Error: ")) return translateText(text.slice(7), language);
  if (text.includes("\n"))
    return text
      .split("\n")
      .map((line) => translateText(line, language))
      .join("\n");
  return Object.hasOwn(catalog, text)
    ? translate(text as TranslationKey, undefined, language)
    : text;
}
