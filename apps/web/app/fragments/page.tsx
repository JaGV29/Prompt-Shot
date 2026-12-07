"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { request } from '../../lib/api';
import type { PlaceholderType, PromptFragment } from '../../lib/api';

const endpoint = '/api/prompt-fragments';
const blank = { typeId: '', name: '', content: '', characterName: '' };
const isCharacterType = (type?: PlaceholderType) => type?.name.trim().normalize('NFC').toLowerCase() === 'character';
const sorted = (fragments: PromptFragment[]) => [...fragments].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));

export default function FragmentsPage() {
  const [types, setTypes] = useState<PlaceholderType[]>([]);
  const [fragments, setFragments] = useState<PromptFragment[]>([]);
  const [fields, setFields] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<PromptFragment | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function load(signal?: AbortSignal) {
    setLoading(true); setLoadError('');
    try {
      const [loadedTypes, loadedFragments] = await Promise.all([
        request<PlaceholderType[]>('/api/placeholder-types', { signal, cache: 'no-store' }),
        request<PromptFragment[]>(endpoint, { signal, cache: 'no-store' }),
      ]);
      setTypes(loadedTypes); setFragments(sorted(loadedFragments));
    } catch (error) {
      if (!signal?.aborted) setLoadError(error instanceof Error ? error.message : 'No se pudieron cargar los fragmentos.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (deleting && !dialog.current?.open) dialog.current?.showModal();
    if (!deleting && dialog.current?.open) dialog.current.close();
  }, [deleting]);

  function edit(fragment: PromptFragment) {
    setEditingId(fragment.id);
    setFields({ typeId: fragment.typeId, name: fragment.name, content: fragment.content, characterName: fragment.characterName ?? '' });
    setFormError(''); setNotice('');
    nameInput.current?.focus();
  }

  function cancelEdit() {
    setEditingId(null); setFields(blank); setFormError('');
    heading.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setFormError(''); setNotice('');
    try {
      const saved = await request<PromptFragment>(editingId ? `${endpoint}/${editingId}` : endpoint, {
        method: editingId ? 'PUT' : 'POST', body: JSON.stringify({ ...fields, characterName: isCharacter ? fields.characterName : null }),
      });
      setFragments(previous => sorted(editingId ? previous.map(fragment => fragment.id === saved.id ? saved : fragment) : [...previous, saved]));
      if (filterType) setFilterType(saved.typeId);
      setNotice(`Fragmento «${saved.name}» ${editingId ? 'actualizado' : 'creado'}.`);
      setEditingId(null);
      setFields({ ...blank, typeId: saved.typeId });
      heading.current?.focus();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el fragmento.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true); setDeleteError(''); setNotice('');
    try {
      await request<void>(`${endpoint}/${deleting.id}`, { method: 'DELETE' });
      setFragments(previous => previous.filter(fragment => fragment.id !== deleting.id));
      if (editingId === deleting.id) { setEditingId(null); setFields(blank); setFormError(''); }
      setNotice(`Fragmento «${deleting.name}» eliminado.`);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'No se pudo eliminar el fragmento.');
    } finally { setBusy(false); }
  }

  const isCharacter = isCharacterType(types.find(type => type.id === fields.typeId));
  const visible = fragments.filter(fragment => !filterType || fragment.typeId === filterType);
  const disabled = busy || loading || !!loadError || types.length === 0;

  return <>
    <header className="page-header"><p className="eyebrow">PIEZAS PARA TUS PROMPTS</p><h1>Fragmentos de prompt</h1>
      <p>Guarda personajes, estilos y otras piezas para reutilizarlas en tus plantillas.</p>
    </header>
    <div className="workspace fragments-workspace">
      <section className="panel create-panel" aria-labelledby="fragment-form-heading">
        <div className="section-icon" aria-hidden="true">{editingId ? '✎' : '＋'}</div>
        <h2 id="fragment-form-heading">{editingId ? 'Editar fragmento' : 'Nuevo fragmento'}</h2>
        <p className="muted">Elige su tipo, dale un nombre y guarda el texto del prompt.</p>
        {!loading && !loadError && types.length === 0 && <p className="inline-info">Primero necesitas un tipo de placeholder. <Link href="/">Crear mi primer tipo →</Link></p>}
        <form className="fragment-form" onSubmit={save} aria-describedby={formError ? 'fragment-form-error' : undefined}>
          <div className="form-field"><label htmlFor="fragment-type">Tipo de placeholder</label>
            <select id="fragment-type" value={fields.typeId} required disabled={disabled} onChange={event => { const typeId = event.target.value; setFields(previous => ({ ...previous, typeId, characterName: isCharacterType(types.find(type => type.id === typeId)) ? previous.characterName : '' })); }}>
              <option value="">Selecciona un tipo</option>{types.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </div>
          <div className="form-field"><label htmlFor="fragment-name">Nombre del fragmento</label>
            <input ref={nameInput} id="fragment-name" value={fields.name} required maxLength={120} disabled={disabled} placeholder="Ej. Zelda, Sumia, Calidad alta…" autoComplete="off" onChange={event => setFields(previous => ({ ...previous, name: event.target.value }))} />
          </div>
          {isCharacter && <div className="form-field"><label htmlFor="fragment-character-name">Nombre Personaje <span className="muted">(opcional)</span></label>
            <input id="fragment-character-name" value={fields.characterName} maxLength={120} disabled={disabled} placeholder="Ej. Zelda, Sumia…" autoComplete="off" onChange={event => setFields(previous => ({ ...previous, characterName: event.target.value }))} />
          </div>}
          <div className="form-field"><label htmlFor="fragment-content">Contenido del prompt</label>
            <textarea id="fragment-content" value={fields.content} required maxLength={20000} rows={7} disabled={disabled} placeholder="zelda,the legend of zelda: tears of the kingdom" aria-describedby="content-help" spellCheck={false} onChange={event => setFields(previous => ({ ...previous, content: event.target.value }))} />
            <p className="field-help" id="content-help">Se conservarán las comas, los saltos de línea y la sintaxis del prompt. Hasta 20.000 caracteres.</p>
          </div>
          {formError && <p className="error" id="fragment-form-error" role="alert">{formError}</p>}
          <div className="form-actions"><button className="button primary create-button" type="submit" disabled={disabled || !fields.typeId || !fields.name.trim() || !fields.content.trim()}>{busy ? 'Guardando…' : editingId ? 'Guardar cambios' : '＋ Crear fragmento'}</button>
            {editingId && <button className="button secondary" type="button" disabled={busy} onClick={cancelEdit}>Cancelar edición</button>}
          </div>
        </form>
      </section>

      <section className="panel list-panel" aria-labelledby="fragment-list-heading" aria-busy={loading}>
        <div className="list-header"><h2 ref={heading} tabIndex={-1} id="fragment-list-heading">Tus fragmentos <span className="count">{loading || loadError ? '—' : visible.length}</span></h2>
          <p className="muted">Cada fragmento pertenece a un tipo de placeholder.</p>
          <div className="filter-field"><label htmlFor="filter-type">Filtrar por tipo</label><select id="filter-type" value={filterType} disabled={loading || !!loadError || busy} onChange={event => setFilterType(event.target.value)}>
            <option value="">Todos los tipos</option>{types.map(type => <option value={type.id} key={type.id}>{type.name}</option>)}
          </select></div>
        </div>
        {loading ? <div className="empty-state" role="status">Cargando fragmentos…</div> :
          loadError ? <div className="empty-state"><p role="alert">{loadError}</p><button className="button secondary" onClick={() => void load()}>Reintentar</button></div> :
          visible.length === 0 ? <div className="empty-state"><span className="empty-icon" aria-hidden="true">≡</span><h3>{filterType ? 'Este tipo aún no tiene fragmentos' : 'Guarda tu primer fragmento'}</h3>
            <p>{types.length === 0 ? 'Crea primero un tipo como character o style para poder asociarle tus prompts.' : 'Por ejemplo: selecciona character, escribe Zelda como nombre y añade su prompt.'}</p>
          </div> :
          <ul className="fragment-list">{visible.map(fragment => <li className={editingId === fragment.id ? 'is-editing' : ''} key={fragment.id}>
            <div className="fragment-card-heading"><h3>{fragment.name}</h3><span className="type-badge">{types.find(type => type.id === fragment.typeId)?.name ?? 'Tipo no disponible'}</span></div>
            {fragment.characterName && <p className="muted">Personaje: {fragment.characterName}</p>}
            <pre className="prompt-content">{fragment.content}</pre>
            <div className="fragment-actions"><button className="button secondary small" aria-label={`Editar fragmento ${fragment.name}`} disabled={busy} onClick={() => edit(fragment)}>Editar</button>
              <button className="button danger-text small" aria-label={`Eliminar fragmento ${fragment.name}`} disabled={busy} onClick={() => { setDeleting(fragment); setDeleteError(''); }}>Eliminar</button></div>
          </li>)}</ul>}
      </section>
    </div>
    <div className="feedback"><p className="success" role="status" aria-atomic="true">{notice}</p></div>

    <dialog ref={dialog} onClose={() => heading.current?.focus()} aria-labelledby="delete-fragment-title" aria-describedby="delete-fragment-description" onCancel={event => { if (busy) event.preventDefault(); else setDeleting(null); }}>
      <div className="dialog-content"><span className="delete-symbol" aria-hidden="true">×</span><h2 id="delete-fragment-title">¿Eliminar este fragmento?</h2>
        <p id="delete-fragment-description">Se eliminará <strong>{deleting?.name}</strong> y su contenido. El tipo de placeholder se conservará. Esta acción no se puede deshacer.</p>
        {deleteError && <p className="error" role="alert">{deleteError}</p>}
        <div className="dialog-actions"><button autoFocus className="button secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancelar</button><button className="button danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Eliminando…' : 'Eliminar fragmento'}</button></div>
      </div>
    </dialog>
  </>;
}
