import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from 'react-aria';
import { Row, RowItem } from 'elements/Row';
import { Word } from './Word';
import { RunePalette } from './runes';
import { speak, VOICES } from './speech';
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

  // Deleting runes or words can leave the selection past the end
  const activeWord = Math.min(selected.word, words.length -1);
  const activeRune = words.length
    ? Math.min(selected.rune, words[activeWord].length -1)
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

  // For each word, its sounds in reading order
  const sounds = useMemo(
    () => words.map(
      runes => runes.flatMap(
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

  const sentence = sounds.map(word => word.join('')).join(' ');
  return (
    <div lang={locale} dir={direction} >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '1.2em', marginBottom: 16 }} >
        <button type={'button'} disabled={!sentence.trim()} onClick={() => speak(sounds, voice, setSpeechStatus)} >Listen</button>
        <select aria-label={'Voice'} value={voice} onChange={onVoiceChange} >
          {Object.entries(VOICES).map(([id, name]) => <option key={id} value={id} >{name}</option>)}
        </select>
        <span>{sentence}</span>
        <span role={'status'} style={{ fontSize: '0.8em', opacity: 0.6 }} >{speechStatus}</span>
      </div>
      <Row wrap spacing={24} alignItems={'flex-start'}>
        {words.map(
          (runes, wordIndex) => (
            <RowItem key={wordIndex} inflexible >
              <Word
                runes={runes}
                wordIndex={wordIndex}
                onRuneChange={onRuneChange}
                onRuneInsert={onRuneInsert}
                onRuneDelete={onRuneDelete}
                onAddWord={onAddWord}
                activeRune={wordIndex === activeWord ? activeRune : null}
                onActivate={onActivate}
              />
            </RowItem>
          )
        )}
      </Row>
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
