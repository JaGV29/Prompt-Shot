"use client";

import { useEffect, useRef, useState } from 'react';
import { request } from '../../lib/api';
import type { PlaceholderType, PromptFragment } from '../../lib/api';
import { searchKey } from '../../lib/processor';
import type { DetectedPlaceholder, TemplateSelection } from '../../lib/processor';

type Props = {
  placeholder: DetectedPlaceholder;
  promptNumber?: number;
  type?: PlaceholderType;
  selection?: TemplateSelection;
  onApply: (selection: TemplateSelection | null) => void;
  onCancel: () => void;
};

export function FragmentPicker({ placeholder, promptNumber, type, selection, onApply, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [fragments, setFragments] = useState<PromptFragment[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(!!type);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<TemplateSelection | null>(selection ?? null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!type) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    request<PromptFragment[]>(`/api/prompt-fragments?typeId=${encodeURIComponent(type.id)}`, { signal: controller.signal, cache: 'no-store' })
      .then(setFragments)
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los fragmentos.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [type, attempt]);

  const visible = fragments.filter(fragment => searchKey(fragment.name).includes(searchKey(query)));

  return <dialog className="fragment-picker" ref={dialog} aria-labelledby="picker-title" aria-describedby="picker-description" onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="picker-content">
      <div className="picker-heading"><div><p className="eyebrow">ELEGIR FRAGMENTO{promptNumber && <> · PROMPT {promptNumber}</>}</p><h2 id="picker-title">{placeholder.name}</h2></div><button type="button" className="button secondary small" aria-label="Cerrar selector de fragmentos" onClick={onCancel}>✕</button></div>
      <p id="picker-description" className="muted">Elige un fragmento de este tipo para sustituir <code>{`{{${placeholder.name}}}`}</code>.</p>
      <label htmlFor="fragment-search">Buscar fragmentos de este tipo</label>
      <input autoFocus id="fragment-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre…" disabled={!type} autoComplete="off" />
      <div className="picker-results" aria-busy={loading}>
        {!type ? <p className="picker-empty">Este tipo de placeholder no está registrado. Se sustituirá por <code>EMPTY</code>.</p> :
          loading ? <p className="picker-empty" role="status">Cargando fragmentos…</p> :
          error ? <div className="picker-empty"><p className="error" role="alert">{error}</p><button className="button secondary small" onClick={() => setAttempt(previous => previous + 1)}>Reintentar</button></div> :
          visible.length === 0 ? <p className="picker-empty">{fragments.length === 0 ? 'Este tipo todavía no tiene fragmentos guardados.' : 'No hay fragmentos con ese nombre.'}</p> :
          <ul className="picker-list" aria-label="Fragmentos disponibles">{visible.map(fragment => <li key={fragment.id}>
            <button type="button" aria-pressed={draft?.id === fragment.id} onClick={() => setDraft({ id: fragment.id, name: fragment.name, content: fragment.content, characterName: fragment.characterName })}>{fragment.name}</button>
          </li>)}</ul>}
      </div>
      {type?.name.trim().toLowerCase() === 'character' && <div className="picker-preview">
        <label htmlFor="selected-character-name">Nombre Personaje</label>
        <input id="selected-character-name" value={draft?.characterName ?? ''} readOnly placeholder="Sin nombre de personaje" />
        <p className="field-help">Se usa para <code>{'{{character::name}}'}</code>. Si está vacío, se sustituye por EMPTY.</p>
      </div>}
      <div className="picker-preview">
        <label htmlFor="fragment-preview">Contenido del fragmento{draft ? ` · ${draft.name}` : ''}</label>
        <textarea id="fragment-preview" rows={6} value={draft?.content ?? ''} disabled={!draft || !type} onChange={event => setDraft(previous => previous ? { ...previous, content: event.target.value } : null)} placeholder="Selecciona un fragmento para ver su contenido." spellCheck={false} aria-describedby="picker-help" />
        <p id="picker-help" className="field-help">Puedes ajustar este texto solo para este procesamiento. Sin selección o con el contenido vacío se usará EMPTY.</p>
      </div>
      <div className="picker-actions"><button type="button" className="button secondary" onClick={() => onApply(null)}>Dejar vacío</button><div><button type="button" className="button secondary" onClick={onCancel}>Cancelar</button><button type="button" className="button primary" disabled={!draft || !type || loading || !!error} onClick={() => onApply(draft)}>Aplicar selección</button></div></div>
    </div>
  </dialog>;
}
