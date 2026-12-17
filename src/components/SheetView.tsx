import { useMemo } from 'react';
import { ArrowRight, Clapperboard, MapPin, UserRound } from 'lucide-react';
import { formatDateParts, formatTime, formatTimeParts, timeAgo } from '../lib/time';
import { mergeTimeline } from '../lib/shoot';
import type { Shoot, TimelineItem } from '../lib/types';

type SheetViewProps = {
  shoot: Shoot;
  isSample: boolean;
  readOnly?: boolean;
  onEdit: () => void;
  onLoadSample: () => void;
};

function mapsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

function TimelineRow({ item }: { item: TimelineItem }) {
  const { clock, period } = formatTimeParts(item.time);
  const untimed = !period;

  return (
    <li className={`timeline-row kind-${item.kind}`}>
      <div className="timeline-time" aria-label={untimed ? 'Time to be confirmed' : formatTime(item.time)}>
        <span className={`time-clock${untimed ? ' is-tbc' : ''}`}>{untimed ? 'TBC' : clock}</span>
        {!untimed && <span className="time-period">{period}</span>}
      </div>

      {item.kind === 'scene' ? (
        <article className="timeline-card">
          <span className="timeline-icon scene" aria-hidden="true">
            <Clapperboard size={16} strokeWidth={1.8} />
          </span>
          <div className="timeline-body">
            <div className="timeline-top">
              <span className="tag tag-scene">Scene {item.scene.number || '—'}</span>
              <span className="micro timeline-kind">Shoot</span>
            </div>
            <p className="scene-desc">{item.scene.description || 'Untitled scene'}</p>
          </div>
        </article>
      ) : (
        <article className="timeline-card">
          <span className="timeline-icon cast" aria-hidden="true">
            <UserRound size={16} strokeWidth={1.8} />
          </span>
          <div className="timeline-body">
            <div className="timeline-top">
              <span className="tag tag-cast">Cast call</span>
            </div>
            <p className="cast-name">{item.member.name || 'Unnamed cast'}</p>
            {item.member.character && <p className="cast-character">as {item.member.character}</p>}
          </div>
        </article>
      )}
    </li>
  );
}

export function SheetView({ shoot, isSample, readOnly = false, onEdit, onLoadSample }: SheetViewProps) {
  const timeline = useMemo(() => mergeTimeline(shoot), [shoot]);
  const date = formatDateParts(shoot.date);
  const call = formatTimeParts(shoot.callTime);
  const isBlank =
    !shoot.title && !shoot.date && !shoot.location && !shoot.callTime && timeline.length === 0;

  if (isBlank) {
    return (
      <section className="empty-sheet card" aria-labelledby="empty-title">
        <span className="micro">Call sheet</span>
        <h1 id="empty-title" className="empty-title">
          Nothing called yet.
        </h1>
        <p className="empty-copy">
          Add the shoot day, a few scenes and who is needed. First Call sorts it all into one clean
          sheet, in time order.
        </p>
        <div className="empty-actions">
          <button type="button" className="btn btn-dark btn-lg" onClick={onEdit}>
            {readOnly ? 'Copy and edit' : 'Open the editor'}
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
          {!readOnly && (
            <button type="button" className="text-btn" onClick={onLoadSample}>
              Or load a sample shoot
            </button>
          )}
        </div>
        <div className="empty-art" aria-hidden="true">
          <span className="empty-art-time">07:30</span>
          <span className="empty-art-line" />
          <span className="empty-art-card" />
          <span className="empty-art-dot" />
        </div>
      </section>
    );
  }

  return (
    <div className="sheet-view">
      <header className="sheet-head card">
        <div className="sheet-kicker">
          <span>Call sheet</span>
          <span className="sheet-kicker-rule" aria-hidden="true" />
          <span className={date ? '' : 'is-muted'}>{date ? date.short.toUpperCase() : 'DATE TO SET'}</span>
          {isSample && <span className="tag tag-sample">Sample</span>}
        </div>

        <h1 className="sheet-title">{shoot.title || 'Untitled shoot'}</h1>
        {date && <p className="sheet-date print-only">{date.long}</p>}

        <div className="sheet-location">
          <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
          {shoot.location ? (
            <a href={mapsUrl(shoot.location)} target="_blank" rel="noreferrer" title="Open in Maps">
              {shoot.location}
            </a>
          ) : (
            <span className="is-muted">Location to set</span>
          )}
        </div>

        <div className="call-block">
          <div className="call-meta">
            <span className="call-label">
              <span className="rec-dot" aria-hidden="true" />
              General call
            </span>
            <span className="call-sub">{date ? date.weekday : 'Shoot day'}</span>
          </div>
          <div className="call-time" aria-label={`General call ${formatTime(shoot.callTime)}`}>
            <span className="call-clock">{call.clock}</span>
            {call.period && <span className="call-period">{call.period}</span>}
          </div>
        </div>
      </header>

      <section className="timeline-section" aria-labelledby="day-title">
        <div className="section-head">
          <div>
            <h2 id="day-title">The day</h2>
            <p>Scenes and cast, earliest first.</p>
          </div>
          {timeline.length > 0 && (
            <span className="count-pill">
              {timeline.length} {timeline.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
        </div>

        {timeline.length === 0 ? (
          <div className="timeline-empty card">
            <p>Nothing scheduled yet. Add scenes and cast, and they will line up here by time.</p>
            <button type="button" className="btn btn-dark btn-sm" onClick={onEdit}>
              {readOnly ? 'Copy and edit' : 'Add scenes and cast'}
            </button>
          </div>
        ) : (
          <ol className="timeline">
            {timeline.map((item) => (
              <TimelineRow key={item.id} item={item} />
            ))}
          </ol>
        )}
      </section>

      <p className="sheet-updated no-print">Updated {timeAgo(shoot.updatedAt) || 'just now'}</p>

      <footer className="print-footer print-only">
        <span>First Call · call sheet</span>
        <span>Times are local. Check in with the 1st AD on arrival.</span>
      </footer>
    </div>
  );
}
