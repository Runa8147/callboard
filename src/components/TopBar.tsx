import { Pencil, Printer, Share2 } from 'lucide-react';
import { Logo } from './Logo';

export type Mode = 'sheet' | 'edit';

type TopBarProps = {
  mode: Mode;
  onMode: (mode: Mode) => void;
  readOnly: boolean;
  onShare: () => void;
  onPrint: () => void;
  onEditCopy: () => void;
};

export function TopBar({ mode, onMode, readOnly, onShare, onPrint, onEditCopy }: TopBarProps) {
  return (
    <header className="topbar no-print">
      <div className="topbar-inner">
        <button
          type="button"
          className="wordmark"
          onClick={() => onMode('sheet')}
          aria-label="First Call — open the call sheet"
        >
          <Logo size={24} />
          <span className="wordmark-text">
            First Call
            <span className="wordmark-sub">Call sheets</span>
          </span>
        </button>

        {!readOnly && (
          <nav className="desk-tabs" aria-label="Views">
            <button
              type="button"
              className={mode === 'sheet' ? 'is-active' : ''}
              aria-current={mode === 'sheet' ? 'page' : undefined}
              onClick={() => onMode('sheet')}
            >
              Call sheet
            </button>
            <button
              type="button"
              className={mode === 'edit' ? 'is-active' : ''}
              aria-current={mode === 'edit' ? 'page' : undefined}
              onClick={() => onMode('edit')}
            >
              <Pencil size={13} strokeWidth={2} aria-hidden="true" />
              Edit
            </button>
          </nav>
        )}

        <div className="topbar-actions">
          {readOnly ? (
            <button type="button" className="btn btn-dark btn-sm" onClick={onEditCopy}>
              Edit a copy
            </button>
          ) : (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={onPrint}
                aria-label="Print call sheet"
                title="Print call sheet"
              >
                <Printer size={17} strokeWidth={1.8} />
              </button>
              <button type="button" className="btn btn-dark btn-sm" onClick={onShare}>
                <Share2 size={15} strokeWidth={2} aria-hidden="true" />
                Share
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
