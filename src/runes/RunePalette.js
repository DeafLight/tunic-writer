import classNames from 'classnames';
import { RUNE_KEY, VOWELS, CONSONANTS, GET_PARTS_OF_RUNE } from './Enum';
import './RunePalette.scss';

// Edges of a rune in a 100 x 120 box, the word line being at y = 60
const EDGES = {
  [RUNE_KEY.VTL]: 'M8 26L50 4',
  [RUNE_KEY.VTR]: 'M50 4L92 26',
  [RUNE_KEY.VL]: 'M8 26V94',
  [RUNE_KEY.VBL]: 'M8 94L50 116',
  [RUNE_KEY.VBR]: 'M50 116L92 94',
  [RUNE_KEY.CTL]: 'M8 26L50 48',
  [RUNE_KEY.CTT]: 'M50 4V60',
  [RUNE_KEY.CTR]: 'M50 48L92 26',
  [RUNE_KEY.CBL]: 'M50 72L8 94',
  [RUNE_KEY.CBB]: 'M50 60V116',
  [RUNE_KEY.CBR]: 'M50 72L92 94',
};

const Glyph = ({ keys }) => (
  <svg viewBox={'-4 -4 108 128'} width={22} height={26} aria-hidden={true} >
    <path d={'M4 60H96'} />
    {keys.map(key => <path key={key} d={EDGES[key]} />)}
  </svg>
);

// Clicking a palette button must not leave the focus on it (or on a rune line),
// so that Enter and Space stay available as shortcuts
const releaseFocus = event => {
  event.preventDefault();
  document.activeElement?.blur();
};

const PaletteButton = ({ part, selected, onClick }) => (
  <button
    type={'button'}
    className={classNames('rune-palette__part', { 'rune-palette__part--selected': selected })}
    title={part.description}
    aria-pressed={selected}
    onMouseDown={releaseFocus}
    onClick={onClick}
  >
    <Glyph keys={part.keys} />
    <span className={'rune-palette__letter'} >{part.letter}</span>
    <span className={'rune-palette__example'} >{part.example}</span>
  </button>
);

export const RunePalette = ({
  rune,
  onToggleConsonant,
  onToggleVowel,
  onToggleSwap,
  onNextRune,
  onNewWord
}) => {
  const { vowel, consonant } = GET_PARTS_OF_RUNE(rune);
  const section = (title, parts, current, onToggle) => (
    <section className={'rune-palette__section'} >
      <h2>{title}</h2>
      <div className={'rune-palette__grid'} >
        {parts.map(part => (
          <PaletteButton
            key={part.keys.join()}
            part={part}
            selected={current?.phonetic == part.phonetic && current?.letter == part.letter}
            onClick={() => onToggle(part)}
          />
        ))}
      </div>
    </section>
  );

  return (
    <div className={'rune-palette'} >
      <div className={'rune-palette__toolbar'} >
        <label>
          <input
            type={'checkbox'}
            checked={!!rune?.has(RUNE_KEY.SWAP)}
            disabled={!rune}
            onMouseDown={releaseFocus}
            onChange={onToggleSwap}
          />
          Vowel sound first
        </label>
        <button type={'button'} onMouseDown={releaseFocus} onClick={onNextRune} >Next rune (Enter)</button>
        <button type={'button'} onMouseDown={releaseFocus} onClick={onNewWord} >New word (Space)</button>
      </div>
      <div className={'rune-palette__sections'} >
        {section('Consonants', CONSONANTS, consonant, onToggleConsonant)}
        {section('Vowels', VOWELS, vowel, onToggleVowel)}
      </div>
    </div>
  );
};
