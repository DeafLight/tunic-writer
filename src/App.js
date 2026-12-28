import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from 'react-aria';
import { Row, RowItem } from 'elements/Row';
import { Word } from './Word';
import { RunePalette } from './runes';
import { speak, VOICES } from './speech';
import { assemble, candidates, isPunctuation, parseDictionary, pronounce } from './transcribe';
import { TextBlock } from './TextBlock';
import { GET_PARTS_OF_RUNE, RUNE_KEY } from './runes/Enum';

const EDIT_WORD = (index, cb) => words => {
  words = [...words];
  words[index] = cb(words[index]);
  return words;
};

const EDIT_RUNE = (index, rune) => runes => {
  runes = [...runes];
  runes[index] = rune;
  return runes;
};

// Replaces the vowel ('V') or consonant ('C') half of a rune, or clears it if it already is this sound
const TOGGLE_PART = (rune, half, keys) => {
  const current = [...rune].filter(key => key[0] == half);
  const other = [...rune].filter(key => key[0] != half && key != RUNE_KEY.SWAP);
  const isSame = current.length == keys.length && keys.every(key => rune.has(key));
  const next = new Set([...other, ...(isSame ? [] : keys)]);
  // A second sound added to the rune comes after the first one; a replaced sound keeps the order
  const swap = !current.length && other.length
    ? half == 'C'
    : rune.has(RUNE_KEY.SWAP);
  if (swap) next.add(RUNE_KEY.SWAP);
  return next;
};

// Besides words, which are arrays of runes, the line holds texts: { text }
const isWord = Array.isArray;
const isEmptyWord = word => isWord(word) && word.length == 1 && !word[0].size;
const PUNCTUATION = [',', '.', '?', '!', ':', ';', '…'];

const assemblePhonemes = items => items
  .map(item => isWord(item) ? item.join('') : item.text.trim())
  .filter(Boolean)
  .reduce((all, part) => all + (!all || isPunctuation(part) ? '' : ' ') + part, '');

export const App = () => {
  const [words, setWords] = useState(
    () => [
      [new Set()]
    ]
  );

  const [selected, setSelected] = useState(() => ({ word: 0, rune: 0 }));

  const [voice, setVoice] = useState(
    () => VOICES[localStorage.getItem('voice')] ? localStorage.getItem('voice') : Object.keys(VOICES)[0]
  );
  const [speechStatus, setSpeechStatus] = useState('');
  const onVoiceChange = event => {
    localStorage.setItem('voice', event.target.value);
    setVoice(event.target.value);
  };

  const [dictionary, setDictionary] = useState(null);
  const [dictionaryFailed, setDictionaryFailed] = useState(false);
  useEffect(
    () => {
      fetch('/en_UK.txt')
        .then(response => {
          if (!response.ok) throw new Error(`Dictionary: ${response.status}`);
          return response.text();
        })
        .then(text => setDictionary(parseDictionary(text)))
        .catch(error => {
          console.warn(error);
          setDictionaryFailed(true);
        });
    },
    []
  );
  // Words picked by hand between those which sound alike, by their sounds
  const [choices, setChoices] = useState({});

  // Deleting runes or words can leave the selection past the end
  const activeWord = Math.min(selected.word, words.length -1);
  const activeRune = words.length
    ? Math.min(selected.rune, (words[activeWord].length || 0) -1)
    : -1;
  const rune = words[activeWord]?.[activeRune];

  const onActivate = useCallback(
    (word, rune) => setSelected({ word, rune }),
    [setSelected]
  );

  const onRuneChange = useCallback(
    (wordIndex, runeIndex) => rune => setWords(
      EDIT_WORD(
        wordIndex,
        EDIT_RUNE(
          runeIndex,
          rune
        )
      )
    ),
    [setWords]
  );
  
  const onRuneInsert = useCallback(
    (wordIndex, runeIndex) => () => setWords(
      EDIT_WORD(
        wordIndex,
        runes => [...runes.slice(0, runeIndex +1), new Set(), ...runes.slice(runeIndex +1)]
      )
    ),
    [setWords]
  );

  const onAddWord = useCallback(
    wordIndex => () => setWords(
      words => [...words.slice(0, wordIndex +1), [new Set()], ...words.slice(wordIndex +1)]
    ),
    [setWords]
  );

  const onRuneDelete = useCallback(
    (wordIndex, runeIndex) => () => setWords(
      words => {
        words = [...words];
        if (words[wordIndex].length == 1) {
          words = [...words.slice(0, wordIndex), ...words.slice(wordIndex +1)];
          return words;
        }
        let runes = words[wordIndex];
        words[wordIndex] = [...runes.slice(0, runeIndex), ...runes.slice(runeIndex +1)];
        return words;
      }
    ),
    [setWords]
  );

  const onTextChange = index => text => setWords(EDIT_WORD(index, () => ({ text })));

  const onTextDelete = index => () => setWords(words => words.filter((_, i) => i != index));

  // Before the current word if it is still empty, after it otherwise, with a new word to go on writing
  const onInsertText = text => {
    const current = words[activeWord];
    const next = [...words];
    if (!current) {
      next.push({ text }, [new Set()]);
      setSelected({ word: next.length -1, rune: 0 });
    } else if (isEmptyWord(current)) {
      next.splice(activeWord, 0, { text });
      setSelected({ word: activeWord +1, rune: 0 });
    } else {
      next.splice(activeWord +1, 0, { text });
      if (activeWord == words.length -1) {
        next.push([new Set()]);
        setSelected({ word: activeWord +2, rune: 0 });
      }
    }
    setWords(next);
  };

  const onTogglePart = half => ({ keys }) => rune &&
    onRuneChange(activeWord, activeRune)(TOGGLE_PART(rune, half, keys));

  const onToggleSwap = () => {
    if (!rune) return;
    const next = new Set(rune);
    next.has(RUNE_KEY.SWAP) ? next.delete(RUNE_KEY.SWAP) : next.add(RUNE_KEY.SWAP);
    onRuneChange(activeWord, activeRune)(next);
  };

  const onNewWord = () => {
    // Do not stack empty words
    if (rune && !rune.size) return;
    onAddWord(activeWord)();
    setSelected({ word: activeWord +1, rune: 0 });
  };

  const onNextRune = () => {
    if (!rune) return onNewWord();
    if (activeRune == words[activeWord].length -1) {
      if (!rune.size) return;
      onRuneInsert(activeWord, activeRune)();
    }
    setSelected({ word: activeWord, rune: activeRune +1 });
  };

  useEffect(
    () => {
      const onKeyDown = event => {
        if (event.ctrlKey || event.metaKey || event.target.closest('input, select, textarea')) return;
        if (PUNCTUATION.includes(event.key)) {
          event.preventDefault();
          return onInsertText(event.key);
        }
        if (event.key != 'Enter' && event.key != ' ') return;
        // Rune lines and buttons keep their own use of these keys
        if (event.target.closest('button, input, [role="option"]')) return;
        event.preventDefault();
        event.key == 'Enter' ? onNextRune() : onNewWord();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  );

  const {
    locale,
    direction
  } = useLocale();

  // For each word, its sounds in reading order; texts stay as they are
  const sounds = useMemo(
    () => words.map(
      runes => !isWord(runes) ? runes : runes.flatMap(
        rune => {
          const {
            vowel: { phonetic: vowel } = {},
            consonant: { phonetic: consonant } = {}
          } = GET_PARTS_OF_RUNE(rune);

          return (rune.has(RUNE_KEY.SWAP)
            ? [vowel, consonant]
            : [consonant, vowel]
          ).filter(Boolean);
        }
      )
    ),
    [words]
  );

  const phonemes = assemblePhonemes(sounds);

  // The English reading: for each word, the words which may be meant
  const transcript = useMemo(
    () => sounds.map(item => {
      if (!isWord(item)) return { text: item.text };
      if (!item.length) return { text: '' };
      const key = item.join(' ');
      const options = dictionary ? candidates(dictionary, item) : [];
      // Unknown words stay in phonemes
      if (!options.length) return { text: `[${item.join('')}]` };
      return { text: options.includes(choices[key]) ? choices[key] : options[0], key, options };
    }),
    [sounds, dictionary, choices]
  );
  const english = assemble(transcript.map(part => part.text));

  const onListen = () => speak(
    sounds.flatMap(item => isWord(item) ? [item] : pronounce(dictionary, item.text)),
    voice,
    setSpeechStatus
  );

  return (
    <div lang={locale} dir={direction} >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '1.2em', marginBottom: 8 }} >
        <button type={'button'} disabled={!phonemes} onClick={onListen} >Listen</button>
        <select aria-label={'Voice'} value={voice} onChange={onVoiceChange} >
          {Object.entries(VOICES).map(([id, name]) => <option key={id} value={id} >{name}</option>)}
        </select>
        <span>{phonemes}</span>
        <span role={'status'} style={{ fontSize: '0.8em', opacity: 0.6 }} >{speechStatus}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 32, marginBottom: 16 }} >
        <span aria-label={'English'} style={{ fontSize: '1.4em' }} >{english}</span>
        {!dictionary && phonemes && (
          <span style={{ opacity: 0.6 }} >{dictionaryFailed ? 'Dictionary unavailable' : 'Loading the dictionary…'}</span>
        )}
        {transcript.map(({ text, key, options }, i) => options?.length > 1 && (
          <select
            key={i}
            aria-label={`Other words for ${text}`}
            title={'Other words which sound alike'}
            value={text}
            onChange={event => setChoices({ ...choices, [key]: event.target.value })}
          >
            {options.map(option => <option key={option} value={option} >{option}</option>)}
          </select>
        ))}
      </div>
      <Row wrap spacing={24} alignItems={'flex-start'}>
        {words.map(
          (runes, wordIndex) => (
            <RowItem key={wordIndex} inflexible >
              {!isWord(runes) ? (
                <TextBlock
                  text={runes.text}
                  onChange={onTextChange(wordIndex)}
                  onDelete={onTextDelete(wordIndex)}
                />
              ) : <Word
                runes={runes}
                wordIndex={wordIndex}
                onRuneChange={onRuneChange}
                onRuneInsert={onRuneInsert}
                onRuneDelete={onRuneDelete}
                onAddWord={onAddWord}
                activeRune={wordIndex === activeWord ? activeRune : null}
                onActivate={onActivate}
              />}
            </RowItem>
          )
        )}
      </Row>
      <div role={'group'} aria-label={'Punctuation and text'} style={{ display: 'flex', gap: 8, margin: '16px 0' }} >
        {PUNCTUATION.map(sign => (
          <button key={sign} type={'button'} style={{ minWidth: 32 }} onClick={() => onInsertText(sign)} >{sign}</button>
        ))}
        <button type={'button'} onClick={() => onInsertText('')} >Add text</button>
      </div>
      <RunePalette
        rune={rune}
        onToggleConsonant={onTogglePart('C')}
        onToggleVowel={onTogglePart('V')}
        onToggleSwap={onToggleSwap}
        onNextRune={onNextRune}
        onNewWord={onNewWord}
      />
    </div>
  );
};
