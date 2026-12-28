import { RUNE_LABEL } from './Enum';
import { RuneContainer } from './RuneContainer';
import './RunePad.scss';

const LINES = Object.entries(RUNE_LABEL)
  .map(([key, label]) => ({ key, label }));

export const RunePad = (props) => {
  const {
    rune,
    onRuneChange,
    onRuneInsert,
    onRuneDelete,
    onActivate,
    isActive,
  } = props;
  
  // Not on focus: hovering a line focuses it, which must not change the active rune
  return (
    <div
      className={isActive ? 'rune-pad-slot rune-pad-slot--active' : 'rune-pad-slot'}
      onPointerDownCapture={onActivate}
      onKeyDownCapture={onActivate}
    >
      <RuneContainer
        onRuneInsert={onRuneInsert}
        onRuneDelete={onRuneDelete}
        selectedKeys={rune}
        onSelectionChange={onRuneChange}
        shouldFocusOnHover={true}
        shouldFocusWrap={true}
        selectionMode={'multiple'}
        disallowEmptySelection={false}
        items={LINES}
      />
    </div>
  );
};
