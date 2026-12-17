import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { EditorView } from './components/EditorView';
import { Logo } from './components/Logo';
import { ShareDialog } from './components/ShareDialog';
import { SheetView } from './components/SheetView';
import { Toast, type ToastMessage } from './components/Toast';
import { TopBar, type Mode } from './components/TopBar';
import { readShareHash } from './lib/share';
import { emptyShoot, mergeParsed, sampleShoot, type MergeResult } from './lib/shoot';
import { clearStoredShoot, readStoredShoot, writeStoredShoot } from './lib/storage';
import type { ParsedShoot, Shoot } from './lib/types';

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export default function App() {
  const [stored] = useState<Shoot | null>(() => readStoredShoot());
  const [initialShare] = useState<Shoot | null>(() => readShareHash(window.location.hash));
  const [shoot, setShoot] = useState<Shoot>(() => stored ?? sampleShoot());
  const [isSample, setIsSample] = useState(() => stored === null && initialShare === null);
  const [shared, setShared] = useState<Shoot | null>(initialShare);
  const [mode, setMode] = useState<Mode>('sheet');
  const [shareOpen, setShareOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const toastId = useRef(0);

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    toastId.current += 1;
    setToast({ id: toastId.current, message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Persist edits locally. A shared sheet is read-only and never overwrites the
  // sheet saved on this device.
  useEffect(() => {
    if (shared) return;
    writeStoredShoot(shoot);
  }, [shoot, shared]);

  // Drop a damaged share hash instead of leaving a dead fragment in the URL.
  useEffect(() => {
    if (shared || !window.location.hash) return;
    const lookedLikeShare = /^#s\d+\./.test(window.location.hash);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (lookedLikeShare) {
      showToast('That share link was damaged, so this is the sheet saved on this device.', 'info');
    }
  }, [shared, showToast]);

  // Pasting a different share link into the same tab should just work.
  useEffect(() => {
    function handleHashChange() {
      const next = readShareHash(window.location.hash);
      if (next) {
        setShared(next);
        setMode('sheet');
        setShareOpen(false);
        scrollTop();
        showToast('Opened a shared call sheet.', 'info');
      } else {
        setShared(null);
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [showToast]);

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    }
    function handleInstalled() {
      setInstallPrompt(null);
      showToast('First Call is installed on this device.');
    }
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [showToast]);

  const handleMode = useCallback((next: Mode) => {
    setMode(next);
    scrollTop();
  }, []);

  const handleChange = useCallback((next: Shoot) => {
    setShoot({ ...next, updatedAt: new Date().toISOString() });
    setIsSample(false);
  }, []);

  const handleStartBlank = useCallback(() => {
    setShoot(emptyShoot());
    setIsSample(false);
    clearStoredShoot();
    setMode('edit');
    scrollTop();
    showToast('Blank sheet ready. Add the shoot details.', 'info');
  }, [showToast]);

  const handleLoadSample = useCallback(() => {
    setShoot(sampleShoot());
    setIsSample(true);
    setMode('sheet');
    scrollTop();
    showToast('Loaded a sample shoot. Edit it or start blank.', 'info');
  }, [showToast]);

  const handleApplyParsed = useCallback(
    (parsed: ParsedShoot): MergeResult => {
      const result = mergeParsed(shoot, parsed);
      const parts: string[] = [];
      if (result.addedScenes > 0) parts.push(plural(result.addedScenes, 'scene'));
      if (result.addedCast > 0) parts.push(plural(result.addedCast, 'cast member'));
      if (result.filled.length > 0) parts.push(`filled in ${result.filled.join(', ')}`);

      if (result.shoot !== shoot) {
        setShoot(result.shoot);
        setIsSample(false);
      }

      if (parts.length === 0) {
        showToast('Those notes are already on the sheet.', 'info');
      } else {
        showToast(`Added ${parts.join(' · ')}.`, 'success');
      }
      return result;
    },
    [shoot, showToast],
  );

  const handleEditCopy = useCallback(() => {
    if (!shared) return;
    setShoot({ ...shared, updatedAt: new Date().toISOString() });
    setIsSample(false);
    setShared(null);
    setMode('edit');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    scrollTop();
    showToast('Shared sheet copied to this browser. Make it yours.', 'success');
  }, [shared, showToast]);

  const handleShare = useCallback(() => setShareOpen(true), []);
  const handleCloseShare = useCallback(() => setShareOpen(false), []);
  const handlePrint = useCallback(() => window.print(), []);
  const handlePrintFromDialog = useCallback(() => {
    setShareOpen(false);
    window.setTimeout(() => window.print(), 80);
  }, []);

  const handleInstall = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  }, [installPrompt]);

  const readOnly = shared !== null;
  const displayed = shared ?? shoot;

  return (
    <div className="app">
      <TopBar
        mode={mode}
        onMode={handleMode}
        readOnly={readOnly}
        onShare={handleShare}
        onPrint={handlePrint}
        onEditCopy={handleEditCopy}
      />

      {readOnly && (
        <div className="shared-banner no-print" role="status">
          <div className="banner-inner">
            <span className="banner-text">
              <span className="banner-dot" aria-hidden="true" />
              You&apos;re viewing a shared call sheet. It&apos;s read-only.
            </span>
            <button type="button" className="btn btn-dark btn-sm" onClick={handleEditCopy}>
              Edit a copy
            </button>
          </div>
        </div>
      )}

      {!readOnly && isSample && mode === 'sheet' && (
        <div className="sample-banner no-print">
          <div className="banner-inner">
            <span className="banner-text">
              <strong>Sample shoot.</strong> Poke around, then make it yours.
            </span>
            <div className="banner-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleMode('edit')}
              >
                Make it yours
              </button>
              <button type="button" className="text-btn" onClick={handleStartBlank}>
                Start blank
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="main">
        {readOnly ? (
          <SheetView
            shoot={displayed}
            isSample={false}
            readOnly
            onEdit={handleEditCopy}
            onLoadSample={handleLoadSample}
          />
        ) : mode === 'sheet' ? (
          <SheetView
            shoot={shoot}
            isSample={isSample}
            onEdit={() => handleMode('edit')}
            onLoadSample={handleLoadSample}
          />
        ) : (
          <>
            <EditorView
              shoot={shoot}
              onChange={handleChange}
              onApplyParsed={handleApplyParsed}
              onViewSheet={() => handleMode('sheet')}
              onLoadSample={handleLoadSample}
              onStartBlank={handleStartBlank}
            />
            {/* Hidden on screen; lets Ctrl/Cmd+P work from the editor too. */}
            <div className="print-sheet" aria-hidden="true">
              <SheetView
                shoot={shoot}
                isSample={false}
                onEdit={() => undefined}
                onLoadSample={() => undefined}
              />
            </div>
          </>
        )}
      </main>

      <footer className="site-footer no-print">
        <div className="site-footer-inner">
          <span className="footer-brand">
            <Logo size={17} />
            First Call
          </span>
          <span className="footer-copy">Call sheets for small crews.</span>
          <span className="footer-meta">{readOnly ? 'Shared sheet' : 'Saved on this device'}</span>
        </div>
      </footer>

      {!readOnly && <BottomNav mode={mode} onMode={handleMode} />}

      <Toast toast={toast} onDismiss={dismissToast} />

      <ShareDialog
        open={shareOpen}
        shoot={displayed}
        onClose={handleCloseShare}
        onPrint={handlePrintFromDialog}
        canInstall={Boolean(installPrompt)}
        onInstall={handleInstall}
      />
    </div>
  );
}
