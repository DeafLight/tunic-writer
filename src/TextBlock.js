// Punctuation or free text between two words in runes
export const TextBlock = ({ text, onChange, onDelete }) => (
  <div style={{ display: 'flex', alignItems: 'center', alignSelf: 'center', gap: 4 }} >
    <input
      aria-label={'Text'}
      autoFocus={!text}
      value={text}
      size={Math.max(2, text.length)}
      onChange={event => onChange(event.target.value)}
      onKeyDown={event => event.key == 'Enter' && event.target.blur()}
      style={{ font: 'inherit', fontSize: '1.4em', textAlign: 'center' }}
    />
    <button type={'button'} aria-label={'Delete this text'} title={'Delete this text'} onClick={onDelete} >×</button>
  </div>
);
