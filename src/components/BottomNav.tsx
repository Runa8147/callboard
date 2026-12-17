import { Clapperboard, Pencil } from 'lucide-react';
import type { Mode } from './TopBar';

type BottomNavProps = {
  mode: Mode;
  onMode: (mode: Mode) => void;
};

export function BottomNav({ mode, onMode }: BottomNavProps) {
  return (
    <nav className="bottom-nav no-print" aria-label="Views">
      <div className="bottom-nav-pill">
        <button
          type="button"
          className={mode === 'sheet' ? 'is-active' : ''}
          aria-current={mode === 'sheet' ? 'page' : undefined}
          onClick={() => onMode('sheet')}
        >
          <Clapperboard size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>Call sheet</span>
        </button>
        <button
          type="button"
          className={mode === 'edit' ? 'is-active' : ''}
          aria-current={mode === 'edit' ? 'page' : undefined}
          onClick={() => onMode('edit')}
        >
          <Pencil size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>Edit</span>
        </button>
      </div>
    </nav>
  );
}
