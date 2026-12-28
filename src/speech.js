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

// words: for each word, its sounds in reading order, in our phonetic notation
export const toChunks = words => words
  .map(toWord)
  .filter(Boolean)
  .reduce((chunks, word) => {
    const last = chunks[chunks.length - 1];
    if (last && last.length + word.length < CHUNK) chunks[chunks.length - 1] = `${last} ${word}`;
    else chunks.push(word);
    return chunks;
  }, [])
  .map(chunk => chunk + '.');

let worker, context, current = 0, playAt = 0, sources = [], report = () => {};

const stop = () => {
  sources.forEach(source => source.stop());
  sources = [];
  playAt = 0;
};

const play = (audio, rate) => {
  const buffer = context.createBuffer(1, audio.length, rate);
  buffer.getChannelData(0).set(audio);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  playAt = Math.max(playAt, context.currentTime);
  source.start(playAt);
  playAt += buffer.duration;
  sources.push(source);
};

const fail = message => {
  console.warn(message);
  report('Speech synthesis failed');
};

const onMessage = ({ data }) => {
  if (data.progress !== undefined) return report(`Loading the voice… ${Math.round(data.progress)} %`);
  // An older request, replaced by a new click
  if (data.id != current) return;
  if (data.error) fail(data.error);
  else if (data.generating) report('Preparing…');
  else if (data.audio) play(data.audio, data.rate);
  else if (data.done) report('');
};

// onStatus is called with what is going on, then with '' once the audio is ready
export const speak = (words, voice, onStatus) => {
  report = onStatus;
  // Created on the click itself, else the browser keeps it muted
  context = context || new AudioContext();
  context.resume();
  if (!worker) {
    worker = new Worker('/tts-worker.js', { type: 'module' });
    worker.onmessage = onMessage;
    worker.onerror = event => {
      worker = null;
      fail(event.message);
    };
  }
  stop();
  report('Loading the voice…');
  worker.postMessage({ id: ++current, chunks: toChunks(words), voice });
};
