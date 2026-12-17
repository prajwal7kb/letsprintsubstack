import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Highlighter,
  MessageSquarePlus,
  Trash2,
} from 'lucide-react';
import type {
  Annotation,
  AnnotationDisplayMode,
  AnnotationState,
  ReaderId,
} from '../types/newspaper';

interface AnnotationPanelProps {
  state: AnnotationState;
  onChange: React.Dispatch<React.SetStateAction<AnnotationState>>;
  hasArticle: boolean;
}

export const AnnotationPanel: React.FC<AnnotationPanelProps> = ({
  state,
  onChange,
  hasArticle,
}) => {
  const [open, setOpen] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const updateReader = (id: ReaderId, patch: { name?: string; color?: string }) => {
    onChange((prev) => ({
      ...prev,
      readers: {
        ...prev.readers,
        [id]: {
          ...prev.readers[id],
          ...patch,
        },
      },
    }));
  };

  const handleDeleteAnnotation = (id: string) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const startEdit = (ann: Annotation) => {
    setEditingId(ann.id);
    setDraftNote(ann.note);
  };

  const saveEdit = (id: string) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id
          ? { ...item, note: draftNote.trim(), updatedAt: new Date().toISOString() }
          : item
      ),
    }));
    setEditingId(null);
    setDraftNote('');
  };

  return (
    <div className="border-b border-neutral-200 bg-amber-50/35">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-800 hover:bg-amber-50/70 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Highlighter className="w-3.5 h-3.5 text-amber-700" />
          Readers &amp; Notes ({state.items.length})
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3">
          {/* Active reader switcher & editable profiles */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-neutral-600">
              Active Reader (select text in article to mark)
            </div>
            <div className="space-y-1.5">
              {(['prajwal', 'nafisa'] as ReaderId[]).map((rid) => {
                const reader = state.readers[rid];
                const isActive = state.activeReaderId === rid;
                return (
                  <div
                    key={rid}
                    className={`flex items-center gap-1.5 rounded-md border p-1.5 transition ${
                      isActive
                        ? 'border-neutral-900 bg-white shadow-xs'
                        : 'border-neutral-200 bg-white/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({ ...prev, activeReaderId: rid }))
                      }
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        isActive
                          ? 'bg-neutral-900 text-white'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {isActive ? 'Active' : 'Use'}
                    </button>
                    <input
                      type="color"
                      value={reader.color}
                      onChange={(e) => updateReader(rid, { color: e.target.value })}
                      title="Edit reader ink color"
                      className="w-6 h-6 rounded border border-neutral-300 cursor-pointer p-0 shrink-0"
                    />
                    <input
                      type="text"
                      value={reader.name}
                      onChange={(e) => updateReader(rid, { name: e.target.value })}
                      aria-label={`${rid} name`}
                      className="flex-1 min-w-0 h-6 rounded border border-neutral-200 px-1.5 text-xs font-medium text-neutral-900"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Note display mode toggle */}
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-neutral-600">Notes Display</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['margin', 'Margin Notes'],
                  ['footnotes', 'Page Footnotes'],
                ] as Array<[AnnotationDisplayMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({ ...prev, displayMode: mode }))
                  }
                  className={`h-7 rounded border text-xs cursor-pointer ${
                    state.displayMode === mode
                      ? 'border-neutral-900 bg-neutral-900 text-white font-medium'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Include annotations in export toggle */}
          <label className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer pt-0.5">
            <span>Include annotations in export (WYSIWYG)</span>
            <input
              type="checkbox"
              checked={state.includeInExport}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  includeInExport: e.target.checked,
                }))
              }
              className="accent-neutral-900"
            />
          </label>

          {/* Optional Reader's Note box at top of page */}
          <div className="pt-2 border-t border-neutral-200/80 space-y-1.5">
            <label className="flex items-center justify-between text-xs font-medium text-neutral-700 cursor-pointer">
              <span className="inline-flex items-center gap-1.5">
                <MessageSquarePlus className="w-3.5 h-3.5 text-neutral-500" />
                Top Reader&apos;s Note Box
              </span>
              <input
                type="checkbox"
                checked={state.readersNote.enabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    readersNote: {
                      ...prev.readersNote,
                      enabled: e.target.checked,
                    },
                  }))
                }
                className="accent-neutral-900"
              />
            </label>

            {state.readersNote.enabled && (
              <div className="space-y-1.5">
                <select
                  value={state.readersNote.authorId}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      readersNote: {
                        ...prev.readersNote,
                        authorId: e.target.value as ReaderId,
                      },
                    }))
                  }
                  className="w-full h-7 rounded border border-neutral-300 bg-white px-2 text-xs"
                >
                  <option value="prajwal">{state.readers.prajwal.name}</option>
                  <option value="nafisa">{state.readers.nafisa.name}</option>
                </select>
                <textarea
                  rows={2}
                  value={state.readersNote.text}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      readersNote: {
                        ...prev.readersNote,
                        text: e.target.value,
                      },
                    }))
                  }
                  placeholder="Write an editor's note for the top of page 1…"
                  className="w-full rounded border border-neutral-300 bg-white p-2 text-xs focus:border-neutral-900 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Annotations list */}
          {hasArticle && (
            <div className="pt-2 border-t border-neutral-200/80 space-y-1.5">
              <div className="text-[11px] font-medium text-neutral-600">
                Highlights &amp; Margin Notes
              </div>
              {state.items.length === 0 ? (
                <p className="text-[11px] text-neutral-500 italic">
                  Drag across any text in the newspaper preview to highlight or add a note.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {state.items.map((ann) => {
                    const reader = state.readers[ann.readerId];
                    const isEditing = editingId === ann.id;
                    return (
                      <div
                        key={ann.id}
                        className="rounded border border-neutral-200 bg-white p-2 text-xs space-y-1"
                        style={{
                          borderLeftWidth: '3px',
                          borderLeftColor: reader?.color || '#2563eb',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-semibold text-[11px]"
                            style={{ color: reader?.color || '#2563eb' }}
                          >
                            {reader?.name || ann.readerId}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(ann)}
                              title="Edit note"
                              className="p-0.5 text-neutral-400 hover:text-neutral-800 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAnnotation(ann.id)}
                              title="Delete highlight"
                              className="p-0.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] text-neutral-500 italic line-clamp-2">
                          &ldquo;{ann.quote}&rdquo;
                        </p>

                        {isEditing ? (
                          <div className="space-y-1 pt-0.5">
                            <textarea
                              rows={2}
                              value={draftNote}
                              onChange={(e) => setDraftNote(e.target.value)}
                              className="w-full rounded border border-neutral-300 p-1 text-[11px]"
                            />
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-2 py-0.5 rounded border text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEdit(ann.id)}
                                className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          ann.note && <p className="text-neutral-800">{ann.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
