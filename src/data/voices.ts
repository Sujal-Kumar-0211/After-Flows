export type VoiceCategory =
  | 'narration'
  | 'conversational'
  | 'characters'
  | 'social'
  | 'advertisement'
  | 'education'

export type VoiceGender = 'female' | 'male' | 'neutral'

export interface Voice {
  id: string
  name: string
  tagline: string
  description: string
  gender: VoiceGender
  language: string
  locale: string
  flag: string
  categories: VoiceCategory[]
  gradient: string
  initials: string
  sample: string
  systemHints: string[]
  pitch: number
  rate: number
  kokoroId?: string
  featured?: boolean
}

export interface CustomVoice extends Voice {
  custom: true
  baseVoiceId: string
  design: {
    warmth: number
    energy: number
    pace: number
  }
}

export const voiceCategories: { id: VoiceCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All voices' },
  { id: 'narration', label: 'Narration' },
  { id: 'conversational', label: 'Conversational' },
  { id: 'characters', label: 'Characters' },
  { id: 'social', label: 'Social' },
  { id: 'advertisement', label: 'Advertising' },
  { id: 'education', label: 'Education' },
]

const narrationSample =
  'At the edge of the map, where the signal fades, a new story begins.'
const socialSample =
  "Three seconds. That's all you get. So make them feel something."
const conversationalSample =
  'Hey, I found a better way to do this. Want me to walk you through it?'
const advertisementSample =
  'Built for the bold. Designed for the everyday. Meet the new standard.'
const educationSample =
  "Today we'll explore how sound becomes language, one vibration at a time."

export const voices: Voice[] = [
  {
    id: 'aria',
    name: 'Aria',
    tagline: 'Warm, cinematic narration',
    description:
      'A grounded American voice with a gentle lift at the end of every line. Made for stories worth leaning into.',
    gender: 'female',
    language: 'English (US)',
    locale: 'en-US',
    flag: '🇺🇸',
    categories: ['narration', 'education'],
    gradient: 'linear-gradient(145deg, #f6b39c, #c96b55 58%, #74352c)',
    initials: 'AR',
    sample: narrationSample,
    systemHints: ['Samantha', 'Google US English', 'Microsoft Aria', 'Zira'],
    pitch: 1.02,
    rate: 0.96,
    kokoroId: 'af_heart',
    featured: true,
  },
  {
    id: 'nova',
    name: 'Nova',
    tagline: 'Bright, scroll-stopping energy',
    description:
      'Crisp and quick with a smile you can hear. A natural fit for social clips, explainers and launch films.',
    gender: 'female',
    language: 'English (US)',
    locale: 'en-US',
    flag: '🇺🇸',
    categories: ['social', 'advertisement'],
    gradient: 'linear-gradient(145deg, #d8ff79, #8fca39 55%, #406e17)',
    initials: 'NO',
    sample: socialSample,
    systemHints: ['Google US English', 'Samantha', 'Microsoft Jenny'],
    pitch: 1.08,
    rate: 1.06,
    kokoroId: 'af_bella',
    featured: true,
  },
  {
    id: 'juno',
    name: 'Juno',
    tagline: 'Easy, everyday conversation',
    description:
      'Like a friend who happens to explain things perfectly. Relaxed pacing, natural pauses, zero corporate gloss.',
    gender: 'female',
    language: 'English (US)',
    locale: 'en-US',
    flag: '🇺🇸',
    categories: ['conversational', 'education'],
    gradient: 'linear-gradient(145deg, #ffd6a6, #e89261 55%, #8d482d)',
    initials: 'JU',
    sample: conversationalSample,
    systemHints: ['Microsoft Jenny', 'Google US English', 'Samantha'],
    pitch: 1,
    rate: 1,
    kokoroId: 'af_nicole',
    featured: true,
  },
  {
    id: 'sol',
    name: 'Sol',
    tagline: 'Deep, unhurried documentary',
    description:
      'Low, steady and quietly confident. The voice that makes a 90-minute documentary feel like ten.',
    gender: 'male',
    language: 'English (US)',
    locale: 'en-US',
    flag: '🇺🇸',
    categories: ['narration', 'advertisement'],
    gradient: 'linear-gradient(145deg, #a6c8ff, #4f7fbf 56%, #223f6d)',
    initials: 'SO',
    sample: narrationSample,
    systemHints: ['Alex', 'Google US English', 'Microsoft Guy', 'David'],
    pitch: 0.9,
    rate: 0.9,
    kokoroId: 'am_michael',
    featured: true,
  },
  {
    id: 'atlas',
    name: 'Atlas',
    tagline: 'Confident, big-idea advertising',
    description:
      'A bright, grounded male read built for manifestos, trailers and the kind of ad that makes people look up.',
    gender: 'male',
    language: 'English (US)',
    locale: 'en-US',
    flag: '🇺🇸',
    categories: ['advertisement', 'social'],
    gradient: 'linear-gradient(145deg, #c6b5ff, #7c61dd 56%, #362573)',
    initials: 'AT',
    sample: advertisementSample,
    systemHints: ['Microsoft Guy', 'Google US English', 'Alex'],
    pitch: 0.96,
    rate: 1.02,
    kokoroId: 'am_fenrir',
    featured: true,
  },
  {
    id: 'theo',
    name: 'Theo',
    tagline: 'Refined British storytelling',
    description:
      'A poised British narrator with a dry sense of humour under the surface. Audiobooks, history, prestige docs.',
    gender: 'male',
    language: 'English (UK)',
    locale: 'en-GB',
    flag: '🇬🇧',
    categories: ['narration', 'characters'],
    gradient: 'linear-gradient(145deg, #b9e4d5, #4b9a80 56%, #1e4e3f)',
    initials: 'TH',
    sample: narrationSample,
    systemHints: ['Daniel', 'Google UK English Male', 'Microsoft Ryan'],
    pitch: 0.94,
    rate: 0.93,
    kokoroId: 'bm_george',
    featured: true,
  },
  {
    id: 'isla',
    name: 'Isla',
    tagline: 'Soft, intimate audiobook',
    description:
      'A close-mic British voice with a gentle, lilting cadence. Ideal for memoir, meditation and late-night stories.',
    gender: 'female',
    language: 'English (UK)',
    locale: 'en-GB',
    flag: '🇬🇧',
    categories: ['narration', 'education'],
    gradient: 'linear-gradient(145deg, #ffd1e4, #d2709d 56%, #762c4e)',
    initials: 'IS',
    sample: narrationSample,
    systemHints: ['Serena', 'Google UK English Female', 'Microsoft Sonia'],
    pitch: 1.04,
    rate: 0.88,
    kokoroId: 'bf_emma',
  },
  {
    id: 'kai',
    name: 'Kai',
    tagline: 'Sunny Australian social',
    description:
      'An upbeat Australian voice that feels like a road trip with good company. Perfect for casual brand content.',
    gender: 'male',
    language: 'English (AU)',
    locale: 'en-AU',
    flag: '🇦🇺',
    categories: ['social', 'conversational'],
    gradient: 'linear-gradient(145deg, #ffe18f, #d79b2f 56%, #6d4a0c)',
    initials: 'KA',
    sample: socialSample,
    systemHints: ['Karen', 'Google UK English Male', 'Microsoft William'],
    pitch: 1.01,
    rate: 1.03,
  },
  {
    id: 'priya',
    name: 'Priya',
    tagline: 'Warm Indian English',
    description:
      'Clear, friendly and naturally expressive. A versatile voice for learning, support and modern brand stories.',
    gender: 'female',
    language: 'English (India)',
    locale: 'en-IN',
    flag: '🇮🇳',
    categories: ['conversational', 'education'],
    gradient: 'linear-gradient(145deg, #ffc78e, #d8792d 56%, #773a0c)',
    initials: 'PR',
    sample: educationSample,
    systemHints: ['Veena', 'Google UK English Female', 'Microsoft Neerja'],
    pitch: 1.02,
    rate: 0.98,
  },
  {
    id: 'mateo',
    name: 'Mateo',
    tagline: 'Expressive Spanish',
    description:
      'A warm Castilian voice with cinematic range. From intimate narration to a room-filling campaign.',
    gender: 'male',
    language: 'Spanish (Spain)',
    locale: 'es-ES',
    flag: '🇪🇸',
    categories: ['narration', 'advertisement'],
    gradient: 'linear-gradient(145deg, #ffca8d, #d46b3a 56%, #70280f)',
    initials: 'MA',
    sample:
      'Al borde del mapa, donde se pierde la señal, comienza una nueva historia.',
    systemHints: ['Google español', 'Jorge', 'Microsoft Alvaro'],
    pitch: 0.94,
    rate: 0.98,
  },
  {
    id: 'camille',
    name: 'Camille',
    tagline: 'Effortless French',
    description:
      'A soft Parisian voice with a natural conversational rhythm. Made for fashion, food and beautiful ideas.',
    gender: 'female',
    language: 'French',
    locale: 'fr-FR',
    flag: '🇫🇷',
    categories: ['narration', 'advertisement'],
    gradient: 'linear-gradient(145deg, #e8c9ff, #9e68d1 56%, #4c2478)',
    initials: 'CA',
    sample:
      "Au bord de la carte, là où le signal s'efface, une nouvelle histoire commence.",
    systemHints: ['Google français', 'Amelie', 'Microsoft Audrey'],
    pitch: 1.03,
    rate: 0.95,
  },
  {
    id: 'lena',
    name: 'Lena',
    tagline: 'Precise German narration',
    description:
      'Clear, composed and quietly expressive. A dependable voice for explainers, documentaries and products.',
    gender: 'female',
    language: 'German',
    locale: 'de-DE',
    flag: '🇩🇪',
    categories: ['narration', 'education'],
    gradient: 'linear-gradient(145deg, #b5d9ff, #4d84b8 56%, #173a5c)',
    initials: 'LE',
    sample:
      'Am Rand der Karte, wo das Signal verblasst, beginnt eine neue Geschichte.',
    systemHints: ['Google Deutsch', 'Anna', 'Microsoft Katja'],
    pitch: 1,
    rate: 0.96,
  },
  {
    id: 'giulia',
    name: 'Giulia',
    tagline: 'Warm Italian character',
    description:
      'A rich Italian voice that makes every sentence feel like it has a hand on your shoulder. Food, family, film.',
    gender: 'female',
    language: 'Italian',
    locale: 'it-IT',
    flag: '🇮🇹',
    categories: ['conversational', 'characters'],
    gradient: 'linear-gradient(145deg, #ffd0a0, #d7793b 56%, #75320c)',
    initials: 'GI',
    sample:
      'Ai margini della mappa, dove il segnale svanisce, inizia una nuova storia.',
    systemHints: ['Google italiano', 'Alice', 'Microsoft Elsa'],
    pitch: 1.04,
    rate: 1,
  },
  {
    id: 'haruto',
    name: 'Haruto',
    tagline: 'Calm Japanese storytelling',
    description:
      'A measured, gentle Japanese voice with space around every thought. Ideal for calm brands and thoughtful stories.',
    gender: 'male',
    language: 'Japanese',
    locale: 'ja-JP',
    flag: '🇯🇵',
    categories: ['narration', 'conversational'],
    gradient: 'linear-gradient(145deg, #c7e8ff, #5c93b6 56%, #1e4256)',
    initials: 'HA',
    sample:
      '地図の端、信号が消える場所から、新しい物語が始まります。',
    systemHints: ['Google 日本語', 'Kyoko', 'Microsoft Haruka'],
    pitch: 0.95,
    rate: 0.93,
  },
  {
    id: 'minji',
    name: 'Minji',
    tagline: 'Bright Korean social',
    description:
      'Fresh, precise and full of momentum. A modern voice for short-form video and product storytelling.',
    gender: 'female',
    language: 'Korean',
    locale: 'ko-KR',
    flag: '🇰🇷',
    categories: ['social', 'advertisement'],
    gradient: 'linear-gradient(145deg, #ffc8e8, #cf70b0 56%, #71284f)',
    initials: 'MI',
    sample:
      '지도의 끝, 신호가 사라지는 곳에서 새로운 이야기가 시작됩니다.',
    systemHints: ['Google 한국의', 'Yuna', 'Microsoft Heami'],
    pitch: 1.05,
    rate: 1.02,
  },
  {
    id: 'mei',
    name: 'Mei',
    tagline: 'Natural Mandarin',
    description:
      'A clear, versatile Mandarin voice with a warm conversational edge. Learning, commerce and everyday stories.',
    gender: 'female',
    language: 'Mandarin Chinese',
    locale: 'zh-CN',
    flag: '🇨🇳',
    categories: ['conversational', 'education'],
    gradient: 'linear-gradient(145deg, #ffb7b7, #d75c5c 56%, #772121)',
    initials: 'ME',
    sample:
      '在地图的边缘，信号消失的地方，一个新的故事开始了。',
    systemHints: ['Google 普通话', 'Ting-Ting', 'Microsoft Huihui'],
    pitch: 1.03,
    rate: 0.98,
  },
  {
    id: 'amira',
    name: 'Amira',
    tagline: 'Elegant Arabic narration',
    description:
      'A poised, resonant Arabic voice with a storyteller’s patience. Built for heritage, culture and big ideas.',
    gender: 'female',
    language: 'Arabic',
    locale: 'ar-SA',
    flag: '🇸🇦',
    categories: ['narration', 'education'],
    gradient: 'linear-gradient(145deg, #ffe4a3, #c89a43 56%, #674a13)',
    initials: 'AM',
    sample:
      'عند حافة الخريطة، حيث تتلاشى الإشارة، تبدأ حكاية جديدة.',
    systemHints: ['Google العربية', 'Maged', 'Microsoft Hala'],
    pitch: 1,
    rate: 0.92,
  },
  {
    id: 'zoya',
    name: 'Zoya',
    tagline: 'Expressive Hindi',
    description:
      'A bright, modern Hindi voice that moves easily between conversation, education and entertainment.',
    gender: 'female',
    language: 'Hindi',
    locale: 'hi-IN',
    flag: '🇮🇳',
    categories: ['conversational', 'social'],
    gradient: 'linear-gradient(145deg, #ffc59d, #df7a44 56%, #7b3413)',
    initials: 'ZO',
    sample:
      'नक्शे के किनारे, जहाँ संकेत धुँधला होता है, एक नई कहानी शुरू होती है।',
    systemHints: ['Google हिन्दी', 'Lekha', 'Microsoft Swara'],
    pitch: 1.02,
    rate: 1,
  },
  {
    id: 'lucas',
    name: 'Lucas',
    tagline: 'Energetic Brazilian Portuguese',
    description:
      'A friendly Brazilian voice with a natural smile and plenty of drive. Social, sport, culture and more.',
    gender: 'male',
    language: 'Portuguese (Brazil)',
    locale: 'pt-BR',
    flag: '🇧🇷',
    categories: ['social', 'conversational'],
    gradient: 'linear-gradient(145deg, #baf5b1, #4aa84c 56%, #1c5722)',
    initials: 'LU',
    sample:
      'Na borda do mapa, onde o sinal se apaga, começa uma nova história.',
    systemHints: ['Google português', 'Luciana', 'Microsoft Daniel'],
    pitch: 0.96,
    rate: 1.01,
  },
  {
    id: 'freya',
    name: 'Freya',
    tagline: 'Serene Swedish',
    description:
      'Calm, clear and close. A Nordic voice with a softness that never disappears into the background.',
    gender: 'female',
    language: 'Swedish',
    locale: 'sv-SE',
    flag: '🇸🇪',
    categories: ['narration', 'conversational'],
    gradient: 'linear-gradient(145deg, #c8e6ff, #5d93ba 56%, #22445f)',
    initials: 'FR',
    sample:
      'Vid kartans kant, där signalen bleknar, börjar en ny berättelse.',
    systemHints: ['Google svenska', 'Alva', 'Microsoft Hedda'],
    pitch: 1,
    rate: 0.94,
  },
  {
    id: 'noor',
    name: 'Noor',
    tagline: 'Modern Turkish',
    description:
      'A composed Turkish voice with a modern, conversational warmth. Perfect for products with something to say.',
    gender: 'female',
    language: 'Turkish',
    locale: 'tr-TR',
    flag: '🇹🇷',
    categories: ['conversational', 'advertisement'],
    gradient: 'linear-gradient(145deg, #ffc7b0, #d16b53 56%, #6d2a1c)',
    initials: 'NO',
    sample:
      'Haritanın kenarında, sinyalin solduğu yerde yeni bir hikâye başlar.',
    systemHints: ['Google Türkçe', 'Yelda', 'Microsoft Tolga'],
    pitch: 1.01,
    rate: 1,
  },
  {
    id: 'oskar',
    name: 'Oskar',
    tagline: 'Grounded Polish documentary',
    description:
      'A low, deliberate Polish narrator with a documentary soul. History, science and stories with weight.',
    gender: 'male',
    language: 'Polish',
    locale: 'pl-PL',
    flag: '🇵🇱',
    categories: ['narration', 'education'],
    gradient: 'linear-gradient(145deg, #cdd4ff, #6d78c6 56%, #30386c)',
    initials: 'OS',
    sample:
      'Na skraju mapy, gdzie sygnał słabnie, zaczyna się nowa historia.',
    systemHints: ['Google polski', 'Paulina', 'Microsoft Marek'],
    pitch: 0.93,
    rate: 0.92,
  },
  {
    id: 'sanne',
    name: 'Sanne',
    tagline: 'Friendly Dutch',
    description:
      'A bright, approachable Dutch voice. Clear enough for learning, relaxed enough for everyday listening.',
    gender: 'female',
    language: 'Dutch',
    locale: 'nl-NL',
    flag: '🇳🇱',
    categories: ['conversational', 'education'],
    gradient: 'linear-gradient(145deg, #c7ffdf, #56b786 56%, #1c5e3f)',
    initials: 'SA',
    sample:
      'Aan de rand van de kaart, waar het signaal vervaagt, begint een nieuw verhaal.',
    systemHints: ['Google Nederlands', 'Xander', 'Microsoft Fenna'],
    pitch: 1.02,
    rate: 0.98,
  },
  {
    id: 'emeka',
    name: 'Emeka',
    tagline: 'Bold Nigerian English',
    description:
      'An energetic, resonant voice with a natural storyteller’s confidence. Made to be remembered.',
    gender: 'male',
    language: 'English (Nigeria)',
    locale: 'en-NG',
    flag: '🇳🇬',
    categories: ['advertisement', 'characters'],
    gradient: 'linear-gradient(145deg, #c6f4a8, #6aad42 56%, #2b5a15)',
    initials: 'EM',
    sample: advertisementSample,
    systemHints: ['Google UK English Male', 'Microsoft Guy', 'Alex'],
    pitch: 0.94,
    rate: 0.98,
  },
  {
    id: 'lucia',
    name: 'Lucía',
    tagline: 'Playful Latin American Spanish',
    description:
      'A bright Mexican voice with a quick smile and natural bounce. Social video, lifestyle and young brands.',
    gender: 'female',
    language: 'Spanish (Mexico)',
    locale: 'es-MX',
    flag: '🇲🇽',
    categories: ['social', 'conversational'],
    gradient: 'linear-gradient(145deg, #ffd38f, #d28a36 56%, #704209)',
    initials: 'LU',
    sample:
      'Al borde del mapa, donde se pierde la señal, comienza una nueva historia.',
    systemHints: [
      'Google español de Estados Unidos',
      'Google español',
      'Paulina',
      'Microsoft Sabina',
    ],
    pitch: 1.05,
    rate: 1.02,
  },
]

export const voiceCount = voices.length

export const voiceLanguageCount = new Set(
  voices.map((voice) => voice.language),
).size

export const featuredVoices = voices.filter((voice) => voice.featured)

export const getVoiceById = (id: string): Voice | undefined =>
  voices.find((voice) => voice.id === id)

export const getVoiceCategories = (voice: Voice) =>
  voice.categories.map(
    (category) =>
      voiceCategories.find((item) => item.id === category)?.label ?? category,
  )
