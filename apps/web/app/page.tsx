"use client";

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { request } from '../lib/api';
import type { PlaceholderType } from '../lib/api';

const endpoint = '/api/placeholder-types';
const sorted = (types: PlaceholderType[]) => [...types].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));

export default function Home() {
  const [types, setTypes] = useState<PlaceholderType[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleting, setDeleting] = useState<PlaceholderType | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const editInput = useRef<HTMLInputElement>(null);
  const createInput = useRef<HTMLInputElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);

  async function load(signal?: AbortSignal) {
    setLoading(true);
    setLoadError('');
    try {
      setTypes(sorted(await request<PlaceholderType[]>(endpoint, { signal, cache: 'no-store' })));
    } catch (cause) {
      if (!signal?.aborted) setLoadError(cause instanceof Error ? cause.message : 'No se pudieron cargar los tipos.');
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
    if (editing) { editInput.current?.focus(); editInput.current?.select(); }
  }, [editing]);

  useEffect(() => {
    if (deleting && !dialog.current?.open) dialog.current?.showModal();
    if (!deleting && dialog.current?.open) dialog.current.close();
  }, [deleting]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const created = await request<PlaceholderType>(endpoint, { method: 'POST', body: JSON.stringify({ name }) });
      setTypes(previous => sorted([...previous, created]));
      setName('');
      setNotice(`Tipo «${created.name}» creado.`);
      createInput.current?.focus();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear el tipo.');
    } finally { setBusy(false); }
  }

  async function rename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const updated = await request<PlaceholderType>(`${endpoint}/${id}`, { method: 'PATCH', body: JSON.stringify({ name: editName }) });
      setTypes(previous => sorted(previous.map(type => type.id === id ? updated : type)));
      setEditing(null);
      setNotice(`Nombre actualizado a «${updated.name}».`);
      listHeading.current?.focus();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el nombre.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true); setDeleteError(''); setNotice('');
    try {
      await request<void>(`${endpoint}/${deleting.id}`, { method: 'DELETE' });
      setTypes(previous => previous.filter(type => type.id !== deleting.id));
      setNotice(`Tipo «${deleting.name}» eliminado.`);
      setDeleting(null);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'No se pudo eliminar el tipo.');
    } finally { setBusy(false); }
  }

  return <>
      <header className="page-header"><p className="eyebrow">ORGANIZA TUS IDEAS</p><h1>Tipos de placeholder</h1>
        <p>Define las categorías que darán forma a tus prompts.</p>
      </header>
      <div className="workspace">
        <section className="panel create-panel" aria-labelledby="create-heading">
          <div className="section-icon" aria-hidden="true">＋</div><h2 id="create-heading">Nuevo tipo</h2>
          <p className="muted">Un tipo agrupa los prompts que podrás utilizar en tus plantillas.</p>
          <form onSubmit={create}>
            <label htmlFor="type-name">Nombre del tipo</label>
            <input ref={createInput} id="type-name" value={name} onChange={event => setName(event.target.value)} placeholder="Ej. style, character, expression…" required maxLength={80} disabled={busy || loading || !!loadError} aria-describedby="name-help" autoComplete="off" />
            <p className="field-help" id="name-help">Hasta 80 caracteres. Cada nombre debe ser único.</p>
            <button className="button primary create-button" disabled={busy || loading || !!loadError || !name.trim()} type="submit">＋ Crear tipo</button>
          </form>
          <div className="example"><span className="example-label">ASÍ PODRÁS USARLO</span><code>{'{{style}}'}</code><p>Crea fragmentos asociados a cada tipo para reutilizarlos después en tus plantillas.</p></div>
        </section>

        <section className="panel list-panel" aria-labelledby="list-heading" aria-busy={loading}>
          <div className="list-header"><div><h2 id="list-heading" tabIndex={-1} ref={listHeading}>Tus tipos <span className="count">{loading || loadError ? '—' : types.length}</span></h2><p className="muted">Categorías disponibles para tus placeholders.</p></div></div>
          {loading ? <div className="empty-state" role="status">Cargando tipos…</div> : loadError ?
            <div className="empty-state"><p role="alert">{loadError}</p><button className="button secondary" onClick={() => void load()}>Reintentar</button></div> :
            types.length === 0 ? <div className="empty-state"><span className="empty-icon" aria-hidden="true">{'{ }'}</span><h3>El primer tipo empieza aquí</h3><p>Crea una categoría como <strong>style</strong> o <strong>character</strong> con el formulario.</p></div> :
            <ul className="type-list">{types.map(type => <li key={type.id}>
              {editing === type.id ? <form className="edit-form" onSubmit={event => void rename(event, type.id)}>
                <label className="sr-only" htmlFor={`edit-${type.id}`}>Nuevo nombre de {type.name}</label>
                <input ref={editInput} id={`edit-${type.id}`} value={editName} onChange={event => setEditName(event.target.value)} required maxLength={80} disabled={busy} />
                <div className="row-actions"><button className="button primary small" disabled={busy || !editName.trim()} type="submit">Guardar</button><button className="button secondary small" type="button" disabled={busy} onClick={() => { setEditing(null); setError(''); listHeading.current?.focus(); }}>Cancelar</button></div>
              </form> : <>
                <div className="type-info"><span className="type-icon" aria-hidden="true">{'{ }'}</span><div><h3>{type.name}</h3><p>Tipo de placeholder</p></div></div>
                <div className="row-actions"><button className="button secondary small" disabled={busy} aria-label={`Editar ${type.name}`} onClick={() => { setEditing(type.id); setEditName(type.name); setError(''); setNotice(''); }}>Editar</button>
                  <button className="button danger-text small" disabled={busy} aria-label={`Eliminar ${type.name}`} onClick={() => { setDeleting(type); setDeleteError(''); setError(''); }}>Eliminar</button></div>
              </>}
            </li>)}</ul>}
        </section>
      </div>
      <div className="feedback" aria-atomic="true">{error && <p className="error" role="alert">{error}</p>}<p className="success" role="status">{notice}</p></div>

    <dialog ref={dialog} onClose={() => listHeading.current?.focus()} aria-labelledby="delete-title" aria-describedby="delete-description" onCancel={event => { if (busy) event.preventDefault(); else setDeleting(null); }}>
      <div className="dialog-content"><span className="delete-symbol" aria-hidden="true">×</span><h2 id="delete-title">¿Eliminar este tipo?</h2>
        <p id="delete-description">Se eliminará el tipo <strong>{deleting?.name}</strong>. Si tiene fragmentos asociados, primero deberás eliminarlos o moverlos a otro tipo. Esta acción no se puede deshacer.</p>
        {deleteError && <p className="error" role="alert">{deleteError}</p>}
        <div className="dialog-actions"><button autoFocus className="button secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancelar</button><button className="button danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Eliminando…' : 'Eliminar tipo'}</button></div>
      </div>
    </dialog>
  </>;
}
