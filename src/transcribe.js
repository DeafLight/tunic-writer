// Finds the English words behind the sounds, with the British pronunciations of ipa-dict (public/en_UK.txt, MIT)

// Commonest first: what to prefer between words which sound alike
const COMMON = ('the be to of and a in that have i it for not on with he as you do at this but his by from they we '
  + 'say her she or an will my one all would there their what so up out if about who get which go me when make can '
  + 'like time no just him know take people into year your good some could them see other than then now look only '
  + 'come its over think also back after use two how our work first well way even new want because any these give '
  + 'day most us is are was were been has had did said more very here where why yes too once again never always '
  + 'door key path light dark old little great long right left through each many down off still own under last '
  + 'found eye hand heart sword shield fox page book secret golden gold fire water stone tree sun moon night '
  + 'zero three four five six seven eight nine ten eleven twelve thirteen hundred thousand times departed '
  + 'open close find lost hero soul spirit power prayer bell treasure chest friend enemy place world life death '
  + 'sleep wake fight run walk turn hold press read write word rune land sea sky east west north south soft feather'
).split(' ');
// Missing from the dictionary, or said otherwise in a sentence
const EXTRA = { a: ['ə', 'eɪ'], i: ['aɪ'] };

const TOKENS = /tʃ|dʒ|eɪ|aɪ|ɔɪ|əʊ|aʊ|ɪə|iə|eə|ʊə|./g;
const SAME = { 'e': 'ɛ', 'ɐ': 'ə', 'ʌ': 'ə', 'a': 'æ', 'r': 'ɹ', 'g': 'ɡ', 'iə': 'ɪə', 'eə': 'ɛə' };
const fromDictionary = ipa => (ipa.replace(/[ˈˌː̃ ]/g, '').match(TOKENS) || []).map(token => SAME[token] || token);

// Our phonetic notation -> the same tokens
const RUNES = {
  'ɑ:': 'ɑ', 'i:': 'i', 'u:': 'u', 'ɜ:ʳ': 'ɜ', 'ʊəʳ': 'ɔ', 'ɪəʳ': 'ɪə', 'eəʳ': 'ɛə', 'e': 'ɛ', 'oʊ': 'əʊ',
  'r': 'ɹ', 'g': 'ɡ',
};
const VOWEL = /^(æ|ɑ|ɒ|eɪ|ɛ|i|ɪə|ɛə|ɪ|aɪ|ɜ|əʊ|ɔɪ|u|ʊ|aʊ|ɔ|ə)$/;
const fromRunes = sounds => sounds.flatMap((sound, i) => {
  const token = RUNES[sound] || sound;
  // Linking r, as in "correct"
  const next = sounds[i + 1];
  return sound.endsWith('ʳ') && next && VOWEL.test(RUNES[next] || next) ? [token, 'ɹ'] : [token];
});

// Sounds easily taken one for the other, and how much it costs to do so
const CLOSE = {};
[
  ['ɪ', 'i', .3], ['ɪ', 'ə', .3], ['ʊ', 'u', .3], ['θ', 'ð', .3], ['ɒ', 'ɔ', .4], ['ɑ', 'æ', .4], ['ɜ', 'ə', .4],
  ['s', 'z', .4], ['ɒ', 'ə', .5], ['ɪ', 'ɛ', .5], ['ɛ', 'ə', .5], ['æ', 'ə', .5], ['ʊ', 'ə', .5], ['ɔ', 'ə', .6],
].forEach(([a, b, cost]) => CLOSE[a + b] = CLOSE[b + a] = cost);
const substitute = (a, b) => a == b ? 0 : CLOSE[a + b] || 1.2;
const skip = sound => sound == 'ɹ' ? .4 : sound == 'ə' ? .6 : 1;

const distance = (a, b) => {
  let row = [0];
  b.forEach((sound, j) => row.push(row[j] + skip(sound)));
  for (const x of a) {
    const next = [row[0] + skip(x)];
    b.forEach((y, j) => next.push(Math.min(row[j] + substitute(x, y), row[j + 1] + skip(x), next[j] + skip(y))));
    row = next;
  }
  return row[b.length];
};

export const parseDictionary = text => {
  const entries = [];
  const pronunciations = new Map();
  const add = (word, ipa) => entries.push({ word, sounds: fromDictionary(ipa), rank: COMMON.indexOf(word) });
  Object.entries(EXTRA).forEach(([word, all]) => all.forEach(ipa => add(word, ipa)));
  for (const line of text.split('\n')) {
    const [word, all] = line.split('\t');
    if (!all) continue;
    const ipas = all.split(',').map(ipa => ipa.replace(/\//g, '').trim());
    pronunciations.set(word.toLowerCase(), ipas[0]);
    ipas.forEach(ipa => add(word.toLowerCase(), ipa));
  }
  return { entries, pronunciations, cache: new Map() };
};

// The words which may be written with these sounds, best first
export const candidates = (dictionary, sounds) => {
  const tokens = fromRunes(sounds);
  const key = tokens.join(' ');
  if (dictionary.cache.has(key)) return dictionary.cache.get(key);
  const limit = Math.max(.6, tokens.length * .25);
  const found = new Map();
  for (const entry of dictionary.entries) {
    if (Math.abs(entry.sounds.length - tokens.length) > 2) continue;
    const cost = distance(tokens, entry.sounds);
    if (cost > limit) continue;
    const score = cost - (entry.rank < 0 ? 0 : .4 - entry.rank * .0002);
    if (!found.has(entry.word) || score < found.get(entry.word)) found.set(entry.word, score);
  }
  const sorted = [...found].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]));
  const words = sorted.filter(([, score]) => score <= sorted[0][1] + .6).slice(0, 8).map(([word]) => word);
  dictionary.cache.set(key, words);
  return words;
};

// Punctuation which sticks to the word before it
export const isPunctuation = text => /^\s*[,.;:!?…)»]/.test(text);

// Assembles { text } items into a sentence, with capitals
export const assemble = texts => {
  let start = true;
  return texts.reduce((all, text) => {
    let part = text.trim();
    if (!part) return all;
    if (part == 'i') part = 'I';
    if (start) part = part.replace(/\p{L}/u, letter => letter.toUpperCase());
    start = /[.!?…]$/.test(part);
    return all + (!all || isPunctuation(part) ? '' : ' ') + part;
  }, '');
};

// The pronunciation of a typed text, punctuation kept; unknown words are left out
export const pronounce = (dictionary, text) => (text.match(/[\p{L}'’]+|[,.;:!?…]/gu) || [])
  .map(token => /[,.;:!?…]/.test(token)
    ? token
    : (EXTRA[token.toLowerCase()]?.[0] || dictionary?.pronunciations.get(token.toLowerCase().replace('’', "'"))))
  .filter(Boolean);
