// Reads the runes aloud with eSpeak, fed with phonemes rather than text

// Our phonetic notation -> eSpeak mnemonics
const ESPEAK = {
  'æ': 'a', 'ɑ:': 'A:', 'ɒ': '0', 'eɪ': 'eI', 'e': 'E', 'i:': 'i:', 'ɪəʳ': 'i@3', 'ə': '@',
  'eəʳ': 'e@', 'ɪ': 'I', 'aɪ': 'aI', 'ɜ:ʳ': '3:', 'oʊ': 'oU', 'ɔɪ': 'OI', 'u:': 'u:', 'ʊ': 'U',
  'aʊ': 'aU', 'ʊəʳ': 'U@',
  'b': 'b', 'tʃ': 'tS', 'd': 'd', 'f': 'f', 'g': 'g', 'h': 'h', 'dʒ': 'dZ', 'k': 'k', 'l': 'l',
  'm': 'm', 'n': 'n', 'ŋ': 'N', 'p': 'p', 'r': 'r', 's': 's', 'ʃ': 'S', 't': 't', 'θ': 'T',
  'ð': 'D', 'v': 'v', 'w': 'w', 'j': 'j', 'z': 'z', 'ʒ': 'Z',
};
const VOWELS = new Set(['a', 'A:', '0', 'eI', 'E', 'i:', 'i@3', '@', 'e@', 'I', 'aI', '3:', 'oU', 'OI', 'u:', 'U', 'aU', 'U@']);

// words: for each word, its sounds in reading order, in our phonetic notation
export const toEspeak = words => words
  .map(sounds => {
    const codes = sounds.map(sound => ESPEAK[sound]).filter(Boolean);
    // Runes do not tell the stress: put it on the first vowel which is not a schwa
    const stressed = codes.findIndex(code => VOWELS.has(code) && code != '@');
    if (stressed >= 0) codes[stressed] = "'" + codes[stressed];
    return codes.join('|');
  })
  .filter(Boolean)
  .map(word => `[[${word}]]`)
  .join(' ');

let loading;
const load = () => loading || (loading = new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/mespeak.js';
  script.onload = () => resolve(window.meSpeak);
  script.onerror = () => {
    loading = null;
    reject(new Error('Speech synthesizer not loaded'));
  };
  document.body.appendChild(script);
}));

export const speak = async words => {
  const meSpeak = await load();
  meSpeak.stop();
  meSpeak.speak(toEspeak(words), { speed: 130 });
};
