import React, { useEffect, useState } from 'react';
import { Check, Highlighter, Trash2, X } from 'lucide-react';
import type { Annotation, ReaderId, ReaderProfile } from '../types/newspaper';

export interface SelectionDraft {
  mode: 'create';
  blockId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  rect: { top: number; left: number; width: number; bottom: number };
}

export interface InspectDraft {
  mode: 'edit';
  annotations: Annotation[];
  rect: { top: number; left: number; width: number; bottom: number };
}

export type PopoverDraft = SelectionDraft | InspectDraft;

interface AnnotationPopoverProps {
  draft: PopoverDraft | null;
  activeReaderId: ReaderId;
  readers: Record<ReaderId, ReaderProfile>;
  onSwitchReader: (id: ReaderId) => void;
  onCreate: (payload: {
    readerId: ReaderId;
    blockId: string;
    startOffset: number;
    endOffset: number;
    quote: string;
    note: string;
  }) => void;
  onUpdate: (id: string, note: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const AnnotationPopover: React.FC<AnnotationPopoverProps> = ({
  draft,
  activeReaderId,
  readers,
  onSwitchReader,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const [noteText, setNoteText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  useEffect(() => {
    setNoteText('');
    if (draft?.mode === 'edit' && draft.annotations.length === 1) {
      setEditingId(draft.annotations[0].id);
      setEditDraft(draft.annotations[0].note);
    } else {
      setEditingId(null);
      setEditDraft('');
    }
  }, [draft]);

  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [draft, onClose]);

  if (!draft) return null;

  const left = Math.max(
    12,
    Math.min(window.innerWidth - 310, draft.rect.left + draft.rect.width / 2 - 145)
  );
  const top =
    draft.rect.bottom + 210 < window.innerHeight
      ? draft.rect.bottom + 8
      : Math.max(12, draft.rect.top - 190);

  const activeReader = readers[activeReaderId];

  return (
    <div
      className="no-print fixed z-50 w-72 rounded-lg border border-neutral-300 bg-white shadow-xl p-3 text-xs space-y-2.5"
      style={{ left: `${left}px`, top: `${top}px` }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      {draft.mode === 'create' ? (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {(['prajwal', 'nafisa'] as ReaderId[]).map((rid) => {
                const r = readers[rid];
                const selected = activeReaderId === rid;
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => onSwitchReader(rid)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer flex items-center gap-1 ${
                      selected
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-300 bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: r.color }}
                    />
                    {r.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-400 hover:text-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-neutral-500 italic line-clamp-2 border-l-2 pl-2" style={{ borderColor: activeReader.color }}>
            &ldquo;{draft.quote}&rdquo;
          </p>

          <textarea
            rows={2}
            autoFocus
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Add a margin/footnote as ${activeReader.name} (optional)…`}
            className="w-full rounded border border-neutral-300 p-1.5 text-xs focus:border-neutral-900 focus:outline-none"
          />

          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onCreate({
                  readerId: activeReaderId,
                  blockId: draft.blockId,
                  startOffset: draft.startOffset,
                  endOffset: draft.endOffset,
                  quote: draft.quote,
                  note: noteText.trim(),
                })
              }
              className="px-2.5 py-1 rounded text-white font-medium inline-flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: activeReader.color }}
            >
              <Highlighter className="w-3 h-3" />
              {noteText.trim() ? 'Highlight & Note' : 'Highlight'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-neutral-800">
              {draft.annotations.length === 1 ? 'Edit Annotation' : 'Annotations'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-400 hover:text-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {draft.annotations.map((ann) => {
              const r = readers[ann.readerId];
              const isEditing = editingId === ann.id;
              return (
                <div
                  key={ann.id}
                  className="rounded border border-neutral-200 p-2 space-y-1.5"
                  style={{ borderLeftWidth: '3px', borderLeftColor: r?.color || '#2563eb' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold" style={{ color: r?.color }}>
                      {r?.name || ann.readerId}
                    </span>
                    <div className="flex items-center gap-1">
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(ann.id);
                            setEditDraft(ann.note);
                          }}
                          className="text-[11px] text-neutral-600 hover:text-neutral-900 underline cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(ann.id)}
                        title="Delete"
                        className="text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-1.5">
                      <textarea
                        rows={2}
                        autoFocus
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        placeholder="Note text (leave blank for highlight only)"
                        className="w-full rounded border border-neutral-300 p-1.5 text-xs"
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
                          onClick={() => {
                            onUpdate(ann.id, editDraft.trim());
                            setEditingId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-neutral-700">
                      {ann.note || <span className="italic text-neutral-400">Highlight only</span>}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
