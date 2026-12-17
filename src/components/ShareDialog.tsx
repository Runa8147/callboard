import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Download, Link2, Printer, Share2, X } from 'lucide-react';
import { buildShareUrl } from '../lib/share';
import { formatDateParts } from '../lib/time';
import type { Shoot } from '../lib/types';

type ShareDialogProps = {
  open: boolean;
  shoot: Shoot;
  onClose: () => void;
  onPrint: () => void;
  canInstall: boolean;
  onInstall: () => void;
};

export function ShareDialog({
  open,
  shoot,
  onClose,
  onPrint,
  canInstall,
  onInstall,
}: ShareDialogProps) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const url = useMemo(() => {
    if (!open) return '';
    return buildShareUrl(shoot, window.location.href);
  }, [open, shoot]);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return undefined;
    setCopied(false);
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input, [href], textarea, select, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      previousFocus.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const missing: string[] = [];
  if (!shoot.title.trim()) missing.push('title');
  if (!shoot.date) missing.push('date');
  if (!shoot.location.trim()) missing.push('location');
  if (!shoot.callTime) missing.push('general call');
  const missingText =
    missing.length <= 1
      ? (missing[0] ?? '')
      : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;

  async function copyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const input = inputRef.current;
      input?.focus();
      input?.select();
      try {
        document.execCommand('copy');
      } catch {
        // The link is selected so it can still be copied by hand.
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  async function shareNative() {
    const date = formatDateParts(shoot.date);
    try {
      await navigator.share({
        title: shoot.title || 'Call sheet',
        text: `Call sheet for ${shoot.title || 'the shoot'}${date ? ` · ${date.medium}` : ''}`,
        url,
      });
    } catch {
      // The share sheet was dismissed; nothing to do.
    }
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(shoot, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `callboard-${shoot.date || 'sheet'}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(href);
  }

  return (
    <div
      className="dialog-backdrop no-print"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="dialog-head">
          <div>
            <span className="micro">Share</span>
            <h2 id="share-title">Send the call sheet</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close share dialog">
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        <p className="dialog-sub">
          The whole sheet travels inside this link. Anyone can open it on their phone — no sign-in, no
          account.
        </p>

        {missing.length > 0 && (
          <p className="share-warning" role="note">
            <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>Missing {missingText}.</strong> Crew links will show placeholders like “Untitled
              shoot” and “--:--”. You can still share and fill {missing.length === 1 ? 'it' : 'them'} in
              later.
            </span>
          </p>
        )}

        <div className="link-row">
          <Link2 size={16} strokeWidth={1.8} aria-hidden="true" className="link-icon" />
          <input
            ref={inputRef}
            className="link-input mono"
            readOnly
            value={url}
            aria-label="Share link"
            onFocus={(event) => event.currentTarget.select()}
          />
          <button
            type="button"
            className={`btn btn-dark btn-sm${copied ? ' is-success' : ''}`}
            onClick={copyLink}
          >
            {copied ? (
              <Check size={15} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="share-actions">
          {canNativeShare && (
            <button type="button" className="btn btn-outline" onClick={shareNative}>
              <Share2 size={16} strokeWidth={1.8} aria-hidden="true" />
              Share…
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={onPrint}>
            <Printer size={16} strokeWidth={1.8} aria-hidden="true" />
            Print / PDF
          </button>
          <button type="button" className="btn btn-outline" onClick={downloadBackup}>
            <Download size={16} strokeWidth={1.8} aria-hidden="true" />
            Backup file
          </button>
        </div>

        {canInstall && (
          <button type="button" className="install-btn" onClick={onInstall}>
            <Download size={15} strokeWidth={1.8} aria-hidden="true" />
            Install Callboard on this device
          </button>
        )}

        <p className="dialog-note">
          This link is a snapshot: edits you make later won&apos;t change a link you&apos;ve already sent.
          For a paper copy, choose Print / PDF.
        </p>
      </div>
    </div>
  );
}
