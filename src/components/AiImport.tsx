import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Check, LoaderCircle, Sparkles } from 'lucide-react';
import { parseNotes, type ParseResult } from '../lib/ai';
import type { MergeResult } from '../lib/shoot';
import { formatTime, timeToMinutes } from '../lib/time';
import type { ParsedShoot, Shoot } from '../lib/types';

type AiImportProps = {
  shoot: Shoot;
  onApply: (parsed: ParsedShoot) => MergeResult;
  onViewSheet: () => void;
};

const PREVIEW_LIMIT = 6;

const EXAMPLE = `Scene1 rooftop standoff — 06:45
Nadia 6:15
Scene 2 the morning after — 09:15
Theo Marsh 7:30
Scene 3 — kitchen argument`;

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function AiImport({ shoot, onApply, onViewSheet }: AiImportProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ParseResult | null>(null);
  const [applied, setApplied] = useState<MergeResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function resetOutput() {
    setError('');
    setResult(null);
    setApplied(null);
  }

  function handleTextChange(value: string) {
    setText(value);
    if (error || result || applied) resetOutput();
  }

  function fillExample() {
    setText(EXAMPLE);
    resetOutput();
    textareaRef.current?.focus();
  }

  async function run() {
    if (!text.trim() || loading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    resetOutput();
    try {
      const parsed = await parseNotes(text, controller.signal);
      setResult(parsed);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      setError(caught instanceof Error ? caught.message : 'Could not read those notes.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }

  function apply() {
    if (!result) return;
    const summary = onApply(result.parsed);
    setApplied(summary);
  }

  const parsed = result?.parsed;
  const willFill: string[] = [];
  if (parsed) {
    if (parsed.title && !shoot.title) willFill.push('title');
    if (parsed.date && !shoot.date) willFill.push('date');
    if (parsed.location && !shoot.location) willFill.push('location');
    if (parsed.callTime && !shoot.callTime) willFill.push('call time');
  }

  // Show the guesses before anything reaches the sheet, in the same time order
  // the sheet will use (untimed rows last, scenes before cast on a tie).
  const previewRows = parsed
    ? [
        ...parsed.scenes.map((scene, index) => ({
          key: `scene-${index}`,
          kind: `Scene ${scene.number}`,
          text: scene.description || 'Untitled scene',
          time: scene.time,
          order: index,
        })),
        ...parsed.cast.map((member, index) => ({
          key: `cast-${index}`,
          kind: 'Cast',
          text: member.character ? `${member.name} as ${member.character}` : member.name,
          time: member.time,
          order: 1000 + index,
        })),
      ].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time) || a.order - b.order)
    : [];
  const shownRows = previewRows.slice(0, PREVIEW_LIMIT);
  const hiddenRows = previewRows.length - shownRows.length;

  const skipped = applied ? applied.skippedScenes + applied.skippedCast : 0;

  return (
    <section className="ai-card" aria-labelledby="ai-title">
      <div className="ai-head">
        <span className="ai-icon" aria-hidden="true">
          <Sparkles size={17} strokeWidth={1.9} />
        </span>
        <div>
          <span className="micro micro-light">Step 04 · AI helper</span>
          <h2 id="ai-title">Paste a scene list</h2>
          <p className="ai-sub">
            Drop in messy notes. We pull out scenes, cast and times — you decide what to add.
          </p>
        </div>
      </div>

      <label className="sr-only" htmlFor="ai-notes">
        Production notes or scene list
      </label>
      <textarea
        ref={textareaRef}
        id="ai-notes"
        className="ai-textarea"
        value={text}
        onChange={(event) => handleTextChange(event.target.value)}
        placeholder={'SCENE 1 — Platform at dawn — 08:15\nMaya Chen as Maya — 07:45'}
        rows={7}
        maxLength={6000}
        spellCheck={false}
      />

      <div className="ai-actions">
        <button
          type="button"
          className="btn btn-accent"
          onClick={run}
          disabled={loading || !text.trim()}
        >
          {loading ? (
            <LoaderCircle size={16} strokeWidth={2} className="spin" aria-hidden="true" />
          ) : (
            <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
          )}
          {loading ? 'Reading notes…' : 'Parse with AI'}
        </button>
        <button type="button" className="ai-text-btn" onClick={fillExample} disabled={loading}>
          Try an example
        </button>
      </div>

      <p className="ai-privacy">
        Notes are only used to parse this sheet. They are never saved on a server.
      </p>

      {error && (
        <div className="ai-error" role="alert">
          <AlertCircle size={16} strokeWidth={2} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {result && parsed && !applied && (
        <div className="ai-preview" aria-live="polite">
          <div className="ai-preview-title">
            <span className="ai-check" aria-hidden="true">
              <Check size={13} strokeWidth={2.4} />
            </span>
            <span>
              Found {plural(parsed.scenes.length, 'scene')} and {plural(parsed.cast.length, 'cast member')}
            </span>
            <span className="ai-source">{result.source === 'ai' ? 'AI' : 'On-device'}</span>
          </div>
          {willFill.length > 0 && (
            <p className="ai-preview-line">Also fills: {willFill.join(', ')}.</p>
          )}
          {shownRows.length > 0 && (
            <ul className="ai-rows" aria-label="Parsed preview">
              {shownRows.map((row) => (
                <li key={row.key} className="ai-row">
                  <span className="ai-row-time">{row.time ? formatTime(row.time) : 'TBC'}</span>
                  <span className="ai-row-kind">{row.kind}</span>
                  <span className="ai-row-text">{row.text}</span>
                </li>
              ))}
              {hiddenRows > 0 && <li className="ai-row-more">+{hiddenRows} more</li>}
            </ul>
          )}
          <p className="ai-preview-line">
            Check the rows above. Add to sheet keeps existing rows and skips duplicates; you can edit
            anything afterwards.
          </p>
          {result.note && <p className="ai-note">{result.note}</p>}
          <div className="ai-preview-actions">
            <button type="button" className="btn btn-accent" onClick={apply}>
              Add to sheet
            </button>
            <button type="button" className="ai-text-btn" onClick={() => setResult(null)}>
              Discard
            </button>
          </div>
        </div>
      )}

      {applied && (
        <div className="ai-preview" aria-live="polite">
          <div className="ai-preview-title">
            <span className="ai-check" aria-hidden="true">
              <Check size={13} strokeWidth={2.4} />
            </span>
            <span>
              Added {plural(applied.addedScenes, 'scene')} and {plural(applied.addedCast, 'cast member')}
            </span>
          </div>
          {applied.filled.length > 0 && (
            <p className="ai-preview-line">Filled in: {applied.filled.join(', ')}.</p>
          )}
          {applied.renumberedScenes > 0 && (
            <p className="ai-preview-line">
              {plural(applied.renumberedScenes, 'scene number')} already in use, so{' '}
              {applied.renumberedScenes === 1 ? 'it was' : 'they were'} moved to the next free one.
            </p>
          )}
          {skipped > 0 && (
            <p className="ai-preview-line">
              Skipped {plural(skipped, 'duplicate')} already on the sheet.
            </p>
          )}
          <div className="ai-preview-actions">
            <button type="button" className="btn btn-accent" onClick={onViewSheet}>
              View the call sheet
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ai-text-btn"
              onClick={() => {
                setText('');
                resetOutput();
                textareaRef.current?.focus();
              }}
            >
              Add more notes
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
