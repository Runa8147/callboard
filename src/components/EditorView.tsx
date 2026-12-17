import { useState } from 'react';
import { ArrowRight, MapPin, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { AiImport } from './AiImport';
import { makeId, nextSceneNumber, type MergeResult } from '../lib/shoot';
import type { CastMember, ParsedShoot, Scene, Shoot } from '../lib/types';

type EditorViewProps = {
  shoot: Shoot;
  onChange: (next: Shoot) => void;
  onApplyParsed: (parsed: ParsedShoot) => MergeResult;
  onViewSheet: () => void;
  onLoadSample: () => void;
  onStartBlank: () => void;
};

export function EditorView({
  shoot,
  onChange,
  onApplyParsed,
  onViewSheet,
  onLoadSample,
  onStartBlank,
}: EditorViewProps) {
  const [confirmingBlank, setConfirmingBlank] = useState(false);

  const hasContent =
    Boolean(shoot.title || shoot.date || shoot.location || shoot.callTime) ||
    shoot.scenes.length > 0 ||
    shoot.cast.length > 0;

  function update(patch: Partial<Shoot>) {
    onChange({ ...shoot, ...patch });
  }

  function updateScene(id: string, patch: Partial<Scene>) {
    update({ scenes: shoot.scenes.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene)) });
  }

  function removeScene(id: string) {
    update({ scenes: shoot.scenes.filter((scene) => scene.id !== id) });
  }

  function addScene() {
    update({
      scenes: [
        ...shoot.scenes,
        { id: makeId('scene'), number: nextSceneNumber(shoot.scenes), description: '', time: '' },
      ],
    });
  }

  function updateCast(id: string, patch: Partial<CastMember>) {
    update({ cast: shoot.cast.map((member) => (member.id === id ? { ...member, ...patch } : member)) });
  }

  function removeCast(id: string) {
    update({ cast: shoot.cast.filter((member) => member.id !== id) });
  }

  function addCast() {
    update({
      cast: [...shoot.cast, { id: makeId('cast'), name: '', character: '', time: shoot.callTime }],
    });
  }

  return (
    <div className="editor-view">
      <div className="editor-head">
        <div>
          <span className="micro">Editor</span>
          <h1>Edit the sheet</h1>
          <p className="page-sub">Changes save in this browser automatically. No account needed.</p>
        </div>
        <div className="editor-head-actions no-print">
          {hasContent ? (
            confirmingBlank ? (
              <div className="confirm-row" role="group" aria-label="Confirm starting blank">
                <span>Clear everything?</span>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setConfirmingBlank(false);
                    onStartBlank();
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setConfirmingBlank(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmingBlank(true)}
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                Start blank
              </button>
            )
          ) : (
            <button type="button" className="text-btn" onClick={onLoadSample}>
              Load an example
            </button>
          )}
        </div>
      </div>

      <section className="card form-card" aria-labelledby="shoot-title">
        <div className="card-head">
          <span className="step" aria-hidden="true">
            01
          </span>
          <div>
            <h2 id="shoot-title">The shoot</h2>
            <p>Where and when everyone starts.</p>
          </div>
        </div>

        <div className="form-grid">
          <label className="field span-2">
            <span className="field-label">Production</span>
            <input
              className="input"
              value={shoot.title}
              onChange={(event) => update({ title: event.target.value })}
              placeholder="e.g. The Long Way Home"
              maxLength={120}
              autoComplete="off"
            />
          </label>

          <label className="field">
            <span className="field-label">Shoot date</span>
            <input
              className="input"
              type="date"
              value={shoot.date}
              onChange={(event) => update({ date: event.target.value })}
            />
          </label>

          <label className="field">
            <span className="field-label">General call</span>
            <input
              className="input mono"
              type="time"
              value={shoot.callTime}
              onChange={(event) => update({ callTime: event.target.value })}
            />
          </label>

          <label className="field span-2">
            <span className="field-label">Location</span>
            <span className="input-with-icon">
              <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
              <input
                className="input"
                value={shoot.location}
                onChange={(event) => update({ location: event.target.value })}
                placeholder="Stage, address, or both"
                maxLength={200}
                autoComplete="off"
              />
            </span>
          </label>
        </div>
      </section>

      <section className="card form-card" aria-labelledby="scenes-title">
        <div className="card-head">
          <span className="step" aria-hidden="true">
            02
          </span>
          <div className="card-head-grow">
            <h2 id="scenes-title">Scenes</h2>
            <p>What you are shooting. Add them in any order.</p>
          </div>
          <span className="count-badge" aria-label={`${shoot.scenes.length} scenes`}>
            {shoot.scenes.length}
          </span>
        </div>

        {shoot.scenes.length > 0 && (
          <div className="row-labels scene-labels" aria-hidden="true">
            <span>No.</span>
            <span>Description</span>
            <span>Shoot time</span>
            <span />
          </div>
        )}

        <div className="rows">
          {shoot.scenes.map((scene, index) => {
            const label = scene.number ? `scene ${scene.number}` : `scene ${index + 1}`;
            return (
              <div className="edit-row scene-row" key={scene.id}>
                <input
                  className="input mono scene-number"
                  aria-label={`${label} number`}
                  value={scene.number}
                  onChange={(event) => updateScene(scene.id, { number: event.target.value })}
                  placeholder="01"
                  maxLength={8}
                  autoComplete="off"
                />
                <input
                  className="input scene-desc-input"
                  aria-label={`${label} description`}
                  value={scene.description}
                  onChange={(event) => updateScene(scene.id, { description: event.target.value })}
                  placeholder="What happens in the scene"
                  maxLength={240}
                  autoComplete="off"
                />
                <input
                  className="input mono scene-time"
                  type="time"
                  aria-label={`${label} shoot time`}
                  value={scene.time}
                  onChange={(event) => updateScene(scene.id, { time: event.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn danger row-delete"
                  aria-label={`Remove ${label}`}
                  title={`Remove ${label}`}
                  onClick={() => removeScene(scene.id)}
                >
                  <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        <button type="button" className="add-btn" onClick={addScene}>
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          {shoot.scenes.length === 0 ? 'Add the first scene' : 'Add scene'}
        </button>
      </section>

      <section className="card form-card" aria-labelledby="cast-title">
        <div className="card-head">
          <span className="step" aria-hidden="true">
            03
          </span>
          <div className="card-head-grow">
            <h2 id="cast-title">Cast</h2>
            <p>Who is needed, and when to call them.</p>
          </div>
          <span className="count-badge" aria-label={`${shoot.cast.length} cast members`}>
            {shoot.cast.length}
          </span>
        </div>

        {shoot.cast.length > 0 && (
          <div className="row-labels cast-labels" aria-hidden="true">
            <span>Name</span>
            <span>Character</span>
            <span>Call time</span>
            <span />
          </div>
        )}

        <div className="rows">
          {shoot.cast.map((member, index) => {
            const label = member.name ? member.name : `cast member ${index + 1}`;
            return (
              <div className="edit-row cast-row" key={member.id}>
                <input
                  className="input cast-name-input"
                  aria-label={`${label} name`}
                  value={member.name}
                  onChange={(event) => updateCast(member.id, { name: event.target.value })}
                  placeholder="Full name"
                  maxLength={80}
                  autoComplete="off"
                />
                <input
                  className="input cast-character-input"
                  aria-label={`${label} character`}
                  value={member.character}
                  onChange={(event) => updateCast(member.id, { character: event.target.value })}
                  placeholder="Plays"
                  maxLength={80}
                  autoComplete="off"
                />
                <input
                  className="input mono cast-time"
                  type="time"
                  aria-label={`${label} call time`}
                  value={member.time}
                  onChange={(event) => updateCast(member.id, { time: event.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn danger row-delete"
                  aria-label={`Remove ${label}`}
                  title={`Remove ${label}`}
                  onClick={() => removeCast(member.id)}
                >
                  <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        <button type="button" className="add-btn" onClick={addCast}>
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          {shoot.cast.length === 0 ? 'Add the first cast member' : 'Add cast member'}
        </button>
      </section>

      <AiImport shoot={shoot} onApply={onApplyParsed} onViewSheet={onViewSheet} />

      <div className="editor-done no-print">
        <button type="button" className="btn btn-dark btn-lg" onClick={onViewSheet}>
          View the call sheet
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
