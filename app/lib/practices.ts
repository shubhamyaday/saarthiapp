// The fixed practice library and the rules that pick from it. AI never invents a practice.
// STARTER CONTENT, NOT YET REVIEWED: have a pandit check every line here before launch.
// House rules: free, safe for everyone, no fasting, no gemstones, no promised results, nothing about illness.
import { Chart, Planet, lordOf } from './kundli';

export type T = { en: string; hi: string };
export type Lang = keyof T;
export type ConcernId = 'work' | 'study' | 'marriage' | 'money' | 'home';
export type Plan = { base: 'lagna' | 'moon'; house: number; sign: number; mantra: Planet; seva: Planet; via: 'dasha' | 'weekday' | 'self' };

export const DAYS = 41;
export const SIGNS: T[] = ([['Mesh', 'मेष'], ['Vrishabh', 'वृषभ'], ['Mithun', 'मिथुन'], ['Kark', 'कर्क'], ['Simha', 'सिंह'], ['Kanya', 'कन्या'], ['Tula', 'तुला'], ['Vrishchik', 'वृश्चिक'], ['Dhanu', 'धनु'], ['Makar', 'मकर'], ['Kumbh', 'कुंभ'], ['Meen', 'मीन']] as const).map(([en, hi]) => ({ en, hi }));

export const PLANETS: Record<Planet, { name: T; mantra: T; seva: T }> = {
  sun: { name: { en: 'Surya', hi: 'सूर्य' }, mantra: { en: 'Om Suryaya Namah', hi: 'ॐ सूर्याय नमः' }, seva: { en: 'Greet your father or an elder with respect today.', hi: 'आज पिता या किसी बड़े को आदर से प्रणाम करें।' } },
  moon: { name: { en: 'Chandra', hi: 'चंद्र' }, mantra: { en: 'Om Chandraya Namah', hi: 'ॐ चंद्राय नमः' }, seva: { en: 'Offer someone a glass of water, or call your mother.', hi: 'किसी को पानी पिलाएँ, या माँ को फ़ोन करें।' } },
  mars: { name: { en: 'Mangal', hi: 'मंगल' }, mantra: { en: 'Om Angarakaya Namah', hi: 'ॐ अंगारकाय नमः' }, seva: { en: 'Help someone with a physical task, and speak without anger.', hi: 'किसी के काम में हाथ बँटाएँ, और बिना ग़ुस्से के बोलें।' } },
  mercury: { name: { en: 'Budh', hi: 'बुध' }, mantra: { en: 'Om Budhaya Namah', hi: 'ॐ बुधाय नमः' }, seva: { en: 'Water a plant, and speak only what is true and kind.', hi: 'एक पौधे को पानी दें, और सच्ची व मीठी बात बोलें।' } },
  jupiter: { name: { en: 'Guru', hi: 'गुरु' }, mantra: { en: 'Om Gurave Namah', hi: 'ॐ गुरवे नमः' }, seva: { en: 'Thank a teacher, or teach someone one small thing.', hi: 'किसी शिक्षक को धन्यवाद दें, या किसी को एक छोटी बात सिखाएँ।' } },
  venus: { name: { en: 'Shukra', hi: 'शुक्र' }, mantra: { en: 'Om Shukraya Namah', hi: 'ॐ शुक्राय नमः' }, seva: { en: 'Clean one corner of your home and make it beautiful.', hi: 'घर का एक कोना साफ़ करके सजाएँ।' } },
  saturn: { name: { en: 'Shani', hi: 'शनि' }, mantra: { en: 'Om Shanaishcharaya Namah', hi: 'ॐ शनैश्चराय नमः' }, seva: { en: 'Thank someone whose work makes your day easier.', hi: 'जिसके काम से आपका दिन आसान होता है, उसे धन्यवाद दें।' } },
  rahu: { name: { en: 'Rahu', hi: 'राहु' }, mantra: { en: 'Om Rahave Namah', hi: 'ॐ राहवे नमः' }, seva: { en: 'Clear out one thing you no longer use. Give it away if you can.', hi: 'एक बेकार पड़ी चीज़ हटाएँ। हो सके तो किसी को दे दें।' } },
  ketu: { name: { en: 'Ketu', hi: 'केतु' }, mantra: { en: 'Om Ketave Namah', hi: 'ॐ केतवे नमः' }, seva: { en: 'Keep food or water out for a street animal or birds.', hi: 'किसी पशु या पक्षियों के लिए खाना या पानी रखें।' } },
};

const s = (en: string, hi: string): T => ({ en, hi });
export const CONCERNS: { id: ConcernId; house: number; title: T; line: T; note?: T; steps: T[] }[] = [
  { id: 'work', house: 10, title: s('Work and job', 'काम और नौकरी'), line: s('Looking for a job, or stuck at work', 'नौकरी की तलाश, या काम में रुकावट'), steps: [
    s('Apply to one job, or finish one task you have put off.', 'एक नौकरी के लिए आवेदन करें, या एक टला हुआ काम पूरा करें।'),
    s('Improve one line of your CV or work profile.', 'अपने CV या प्रोफ़ाइल की एक लाइन बेहतर करें।'),
    s('Message one person who could guide you.', 'एक ऐसे व्यक्ति को संदेश भेजें जो राह दिखा सके।'),
    s('Spend 20 minutes learning one skill for your work.', 'काम का एक हुनर 20 मिनट सीखें।'),
    s('Write three things you did well at work.', 'काम में की गई तीन अच्छी बातें लिखें।'),
    s('Practise one interview answer aloud.', 'इंटरव्यू का एक जवाब बोलकर अभ्यास करें।'),
    s('Plan your three most important tasks for tomorrow.', 'कल के तीन सबसे ज़रूरी काम तय करें।')] },
  { id: 'study', house: 5, title: s('Studies and exams', 'पढ़ाई और परीक्षा'), line: s('Focus, exam pressure, or results', 'ध्यान, परीक्षा का दबाव, या नतीजे'), steps: [
    s('Study one topic for 25 minutes with your phone away.', 'फ़ोन दूर रखकर एक विषय 25 मिनट पढ़ें।'),
    s('Solve five old exam questions.', 'पुरानी परीक्षा के पाँच सवाल हल करें।'),
    s('Explain today’s topic aloud, as if you were teaching it.', 'आज का विषय ऐसे समझाएँ जैसे किसी को पढ़ा रहे हों।'),
    s('Revise what you studied yesterday.', 'कल पढ़ा हुआ दोहराएँ।'),
    s('Ask one doubt to a teacher or friend.', 'एक सवाल शिक्षक या दोस्त से पूछें।'),
    s('Write the one topic you fear most, and study its first page.', 'सबसे मुश्किल विषय लिखें और उसका पहला पन्ना पढ़ें।'),
    s('Sleep on time tonight. Rest helps you remember.', 'आज समय पर सोएँ। आराम से याद रहता है।')] },
  { id: 'marriage', house: 7, title: s('Marriage and relationships', 'विवाह और रिश्ते'), line: s('Finding a partner, or growing closer', 'जीवनसाथी की तलाश, या रिश्ते में नज़दीकी'), note: s('If you feel afraid or unsafe with someone, call Women Helpline 181 or 112. A practice is not the answer to that.', 'अगर किसी से डर या ख़तरा लगता है तो महिला हेल्पलाइन 181 या 112 पर कॉल करें। उसका हल कोई उपाय नहीं है।'), steps: [
    s('Write three qualities that truly matter to you in a partner.', 'जीवनसाथी के तीन गुण लिखें जो आपके लिए सच में ज़रूरी हैं।'),
    s('Listen to someone close for ten minutes without interrupting.', 'किसी अपने की बात दस मिनट बिना टोके सुनें।'),
    s('Tell someone one thing you appreciate about them.', 'किसी को बताएँ कि उनकी कौन सी बात आपको अच्छी लगती है।'),
    s('Say clearly what you need, calmly and without blame.', 'अपनी ज़रूरत शांति से और बिना दोष दिए बताएँ।'),
    s('Meet or call someone you enjoy talking to.', 'जिससे बात करना अच्छा लगता है उससे मिलें या फ़ोन करें।'),
    s('Write one habit you want to bring into a good marriage.', 'एक आदत लिखें जो आप अच्छे रिश्ते में लाना चाहते हैं।'),
    s('Forgive one small thing today, for your own peace.', 'अपनी शांति के लिए आज एक छोटी बात माफ़ करें।')] },
  { id: 'money', house: 2, title: s('Money habits', 'पैसों की आदतें'), line: s('Saving, spending, or feeling stuck', 'बचत, ख़र्च, या पैसों की उलझन'), steps: [
    s('Write down everything you spent today.', 'आज का सारा ख़र्च लिखें।'),
    s('Put a small amount aside, even ₹20.', 'थोड़ा पैसा अलग रखें, चाहे ₹20 ही हो।'),
    s('Find one payment or subscription you can stop.', 'एक ऐसा ख़र्च या सब्सक्रिप्शन ढूँढें जो बंद हो सके।'),
    s('List what you owe and when it is due.', 'किसे कितना और कब देना है, इसकी सूची बनाएँ।'),
    s('Wait a day before buying something you want.', 'कुछ ख़रीदने से पहले एक दिन रुकें।'),
    s('Spend 20 minutes on a way to earn a little more.', 'थोड़ा और कमाने के एक तरीक़े पर 20 मिनट दें।'),
    s('Set your spending limit for this week.', 'इस हफ़्ते के ख़र्च की सीमा तय करें।')] },
  { id: 'home', house: 4, title: s('Peace at home', 'घर में शांति'), line: s('Arguments, distance, or restlessness', 'झगड़े, दूरी, या बेचैनी'), note: s('If anyone at home hurts or threatens you, call Women Helpline 181 or 112. A practice is not the answer to that.', 'अगर घर में कोई मारता या धमकाता है तो महिला हेल्पलाइन 181 या 112 पर कॉल करें। उसका हल कोई उपाय नहीं है।'), steps: [
    s('Eat one meal together without phones.', 'एक बार का खाना बिना फ़ोन के साथ खाएँ।'),
    s('When you feel angry, take five slow breaths before you speak.', 'ग़ुस्सा आए तो बोलने से पहले पाँच गहरी साँसें लें।'),
    s('Do one chore without being asked.', 'घर का एक काम बिना कहे करें।'),
    s('Ask someone at home how their day was, and listen.', 'घर में किसी से दिन का हाल पूछें और सुनें।'),
    s('Say sorry for one thing, without explaining it away.', 'एक बात के लिए बिना सफ़ाई दिए माफ़ी माँगें।'),
    s('Thank someone at home for something they do daily.', 'घर में किसी को रोज़ के काम के लिए धन्यवाद दें।'),
    s('Take a 15-minute walk, alone or together.', '15 मिनट टहलें, अकेले या साथ में।')] },
];
export const concern = (id: string) => CONCERNS.find((c) => c.id === id) ?? CONCERNS[0];

/** The house for the concern gives the mantra; the running mahadasha gives the kindness. */
export function makePlan(id: ConcernId, ch: Chart): Plan {
  const house = concern(id).house, self = ch.lagnaSign ?? ch.moonSign;
  const sign = (self + house - 1) % 12, mantra = lordOf(sign);
  const options: [Planet | null, Plan['via']][] = [[ch.dasha, 'dasha'], [ch.weekday, 'weekday'], [lordOf(self), 'self'], [mantra === 'moon' ? 'jupiter' : 'moon', 'self']];
  const [seva, via] = options.find(([p]) => p && p !== mantra) as [Planet, Plan['via']];
  return { base: ch.lagnaSign === null ? 'moon' : 'lagna', house, sign, mantra, seva, via };
}
const TH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
export function explain(p: Plan, id: ConcernId, l: Lang) {
  const c = concern(id).title[l], m = PLANETS[p.mantra].name[l], v = PLANETS[p.seva].name[l], g = SIGNS[p.sign][l];
  if (l === 'hi') return {
    mantra: `${c} के लिए परंपरा में ${p.house}वाँ भाव देखा जाता है। ${p.base === 'lagna' ? 'आपके लग्न' : 'आपकी चंद्र राशि'} से यह ${g} में है, जिसके स्वामी ${m} हैं।`,
    seva: p.via === 'dasha' ? `अभी आपकी ${v} महादशा चल रही है।` : p.via === 'weekday' ? `आपका जन्म ${v} के दिन हुआ था।` : `${v} मन और स्वभाव से जुड़े माने जाते हैं।`,
  };
  return {
    mantra: `For ${c.toLowerCase()}, tradition looks at the ${TH[p.house]} house. Counted from your ${p.base === 'lagna' ? 'lagna' : 'Moon sign'}, yours falls in ${g}, ruled by ${m}.`,
    seva: p.via === 'dasha' ? `You are in ${v} mahadasha now.` : p.via === 'weekday' ? `You were born on the day of ${v}.` : `${v} is linked with your nature and mind.`,
  };
}
