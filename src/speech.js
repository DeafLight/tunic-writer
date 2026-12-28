// Reads the runes aloud with Kokoro, fed with phonemes rather than text

export const VOICES = { bf_emma: 'Emma', bm_george: 'George' };

// Our phonetic notation -> the one of Kokoro (British English), when they differ
const IPA = {
  'ɑ:': 'ɑː', 'i:': 'iː', 'u:': 'uː', 'ɜ:ʳ': 'ɜː', 'ʊəʳ': 'ɔː', 'ɪəʳ': 'ɪə', 'eəʳ': 'ɛː', 'e': 'ɛ', 'oʊ': 'əʊ',
  'tʃ': 'ʧ', 'dʒ': 'ʤ', 'r': 'ɹ', 'g': 'ɡ',
};
// Without the schwa, which never takes the stress
const VOWELS = new Set(['æ', 'ɑ:', 'ɒ', 'eɪ', 'e', 'i:', 'ɪəʳ', 'eəʳ', 'ɪ', 'aɪ', 'ɜ:ʳ', 'oʊ', 'ɔɪ', 'u:', 'ʊ', 'aʊ', 'ʊəʳ']);
// Kokoro takes a limited number of phonemes at once
const CHUNK = 300;

const toWord = sounds => {
  // Runes do not tell the stress: put it on the first vowel
  const stressed = sounds.findIndex(sound => VOWELS.has(sound));
  return sounds.map((sound, i) =>
    (i == stressed ? 'ˈ' : '') +
    (IPA[sound] || sound) +
    // Linking r, as in "correct"
    (sound.endsWith('ʳ') && VOWELS.has(sounds[i + 1]) ? 'ɹ' : '')
  ).join('');
};

// items: for each word, its sounds in reading order, in our phonetic notation; or phonemes ready to be said
export const toChunks = items => items
  .map(item => typeof item == 'string' ? item : toWord(item))
  .filter(Boolean)
  .reduce((chunks, word) => {
    const last = chunks[chunks.length - 1];
    const space = /^[,.;:!?…]$/.test(word) ? '' : ' ';
    if (last && last.length + word.length < CHUNK) chunks[chunks.length - 1] = `${last}${space}${word}`;
    else chunks.push(word);
    return chunks;
  }, [])
  .map(chunk => /[.!?…]$/.test(chunk) ? chunk : chunk + '.');

let context, source, current = 0;

// onStatus is called with what is going on, then with '' once the audio plays
export const speak = async (words, voice, onStatus) => {
  const request = ++current;
  // Created on the click itself, else the browser keeps it muted
  context = context || new AudioContext();
  context.resume();
  if (source) source.stop();
  onStatus('Preparing…');
  try {
    const response = await fetch('/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice, chunks: toChunks(words) }),
    });
    if (!response.ok) throw new Error(`Speech service: ${response.status}`);
    const audio = await context.decodeAudioData(await response.arrayBuffer());
    // An older request, replaced by a new click
    if (request != current) return;
    source = context.createBufferSource();
    source.buffer = audio;
    source.connect(context.destination);
    source.start();
    onStatus('');
  } catch (error) {
    console.warn(error);
    if (request == current) onStatus('Speech synthesis failed');
  }
};
