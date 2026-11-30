// Display wording for bundled quiz templates. Keep the authored templates for saved-round revisions.
const templates = new Map([
  ["Which place is associated with {s} in the Mahabharata?", "Which place is linked to {s} in the Mahabharata?"],
  ["What name did {s} use during the incognito year?", "What name did {s} use during the year in hiding?"],
  ["Which figure is {s} in the Mahabharata?", "Who is {s} in the Mahabharata?"],
  ["What is the commonly depicted mount of {s}?", "Which animal or being does {s} usually ride?"],
  ["Which Vishnu incarnation is represented by {s}?", "Which avatar of Vishnu is shown as {s}?"],
  ["Which figure is linked with {s} in Hindu sacred narratives?", "Who is linked to {s} in Hindu stories?"],
  ["Which deity or sacred figure is especially honored at {s}?", "Who is especially honoured at {s}?"],
  ["Which region or state is especially associated with {s}?", "Which region or state is best known for {s}?"],
  ["Which practice is characteristic of {s}?", "What custom is common at {s}?"],
  ["What does {s} signify in its traditional festival context?", "What does {s} mean in this festival tradition?"],
  ["Which teaching or event appears in Bhagavad Gita {s}?", "What teaching or event is described in Bhagavad Gita {s}?"],
  ["Who adopted {s} as his daughter in the Ramayana?", "Who raised {s} as his daughter in the Ramayana?"],
  ["परंपरागत रूप से {s} किस देवता से जुड़ा है?", "परंपरा में {s} किस देवता से जुड़ा है?"],
  ["{s} का सामान्यतः चित्रित वाहन क्या है?", "{s} का वाहन आम तौर पर किसे दिखाया जाता है?"],
  ["{s} में मुख्यतः किस देवता या रूप की पूजा होती है?", "{s} में मुख्य रूप से किसकी पूजा होती है?"],
  ["पारंपरिक उत्सव के संदर्भ में {s} का क्या अर्थ है?", "इस त्योहार की परंपरा में {s} का क्या मतलब है?"],
  ["भगवद्गीता {s} में कौन सा उपदेश या प्रसंग है?", "भगवद्गीता {s} में कौन सी सीख या घटना बताई गई है?"],
  ["रामायण में {s} को अपनी पुत्री के रूप में किसने अपनाया?", "रामायण में {s} को अपनी बेटी बनाकर किसने पाला?"],
  ["{s} concealed their identity using the name {a}.", "{s} hid their identity by using the name {a}."],
  ["{s} means {a}. Sanskrit terms can carry additional meanings in different texts.", "{s} means {a}. It can have other meanings in different Sanskrit texts."],
  ["Bhagavad Gita {s}: {a}. Read this idea within its dialogue between Krishna and Arjuna.", "Bhagavad Gita {s}: {a}. Read it as part of the conversation between Krishna and Arjuna."],
  ["भगवद्गीता {s}: {a}। इसे कृष्ण और अर्जुन के संवाद के संदर्भ में समझें।", "भगवद्गीता {s}: {a}। इसे कृष्ण और अर्जुन की बातचीत के साथ पढ़ें।"],
]);

export function plainQuizTemplate(template: string): string {
  return templates.get(template) ?? template;
}
