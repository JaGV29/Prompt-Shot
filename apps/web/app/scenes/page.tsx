"use client";

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { request } from '../../lib/api';
import type { Scene } from '../../lib/api';
import { ScenePlaceholders } from './scene-placeholders';

const endpoint = '/api/scenes';
const blank = { name: '', prompt: '' };
const sorted = (scenes: Scene[]) => [...scenes].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));

export default function ScenesPage() {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [fields, setFields] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Scene | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function load(signal?: AbortSignal) {
    setLoading(true); setLoadError('');
    try {
      setScenes(sorted(await request<Scene[]>(endpoint, { signal, cache: 'no-store' })));
    } catch (error) {
      if (!signal?.aborted) setLoadError(error instanceof Error ? error.message : 'No se pudieron cargar las escenas.');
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

  function edit(scene: Scene) {
    setEditingId(scene.id);
    setFields({ name: scene.name, prompt: scene.prompt });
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
      const saved = await request<Scene>(editingId ? `${endpoint}/${editingId}` : endpoint, {
        method: editingId ? 'PUT' : 'POST', body: JSON.stringify(fields),
      });
      setScenes(previous => sorted(editingId ? previous.map(scene => scene.id === saved.id ? saved : scene) : [...previous, saved]));
      setNotice(`Escena «${saved.name}» ${editingId ? 'actualizada' : 'creada'}.`);
      setEditingId(null); setFields(blank);
      heading.current?.focus();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar la escena.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true); setDeleteError(''); setNotice('');
    try {
      await request<void>(`${endpoint}/${deleting.id}`, { method: 'DELETE' });
      setScenes(previous => previous.filter(scene => scene.id !== deleting.id));
      if (editingId === deleting.id) { setEditingId(null); setFields(blank); setFormError(''); }
      setNotice(`Escena «${deleting.name}» eliminada.`);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'No se pudo eliminar la escena.');
    } finally { setBusy(false); }
  }

  const disabled = busy || loading || !!loadError;

  return <>
    <header className="page-header"><p className="eyebrow">EL PUNTO DE PARTIDA</p><h1>Escenas</h1>
      <p>Guarda el prompt general de cada escena y las etiquetas que usarás después.</p>
    </header>
    <div className="scenes-layout">
    <div className="scene-main-column">
    <div className="workspace scenes-workspace">
      <section className="panel create-panel" aria-labelledby="scene-form-heading">
        <div className="section-icon" aria-hidden="true">{editingId ? '✎' : '＋'}</div>
        <h2 id="scene-form-heading">{editingId ? 'Editar escena' : 'Nueva escena'}</h2>
        <p className="muted">Dale un nombre a tu escena y escribe su prompt general.</p>
        <form className="fragment-form" onSubmit={save} aria-describedby={formError ? 'scene-form-error' : undefined}>
          <div className="form-field"><label htmlFor="scene-name">Nombre de la escena</label>
            <input ref={nameInput} id="scene-name" value={fields.name} required maxLength={120} disabled={disabled} placeholder="Ej. Retrato en el bosque" autoComplete="off" onChange={event => setFields(previous => ({ ...previous, name: event.target.value }))} />
          </div>
          <div className="form-field"><label htmlFor="scene-prompt">Prompt</label>
            <textarea id="scene-prompt" value={fields.prompt} required maxLength={20000} rows={10} disabled={disabled} placeholder="{{style}}, {{character}}, walking through a forest, {{expression}}" aria-describedby="scene-prompt-help" spellCheck={false} onChange={event => setFields(previous => ({ ...previous, prompt: event.target.value }))} />
            <p className="field-help" id="scene-prompt-help">Texto libre, con o sin etiquetas. Se guarda tal como lo escribas, sin sustituirlas todavía. Hasta 20.000 caracteres.</p>
          </div>
          {formError && <p className="error" id="scene-form-error" role="alert">{formError}</p>}
          <div className="form-actions"><button className="button primary create-button" type="submit" disabled={disabled || !fields.name.trim() || !fields.prompt.trim()}>{busy ? 'Guardando…' : editingId ? 'Guardar cambios' : '＋ Crear escena'}</button>
            {editingId && <button className="button secondary" type="button" disabled={busy} onClick={cancelEdit}>Cancelar edición</button>}
          </div>
        </form>
      </section>

      <section className="panel list-panel" aria-labelledby="scene-list-heading" aria-busy={loading}>
        <div className="list-header"><h2 ref={heading} tabIndex={-1} id="scene-list-heading">Tus escenas <span className="count">{loading || loadError ? '—' : scenes.length}</span></h2>
          <p className="muted">Tus prompts generales, listos para seguir construyendo.</p>
        </div>
        {loading ? <div className="empty-state" role="status">Cargando escenas…</div> :
          loadError ? <div className="empty-state"><p role="alert">{loadError}</p><button className="button secondary" onClick={() => void load()}>Reintentar</button></div> :
          scenes.length === 0 ? <div className="empty-state"><span className="empty-icon" aria-hidden="true">◇</span><h3>Imagina tu primera escena</h3>
            <p>Guarda un prompt general con texto libre y etiquetas como <code>{'{{character}}'}</code> o <code>{'{{style}}'}</code>.</p>
          </div> :
          <ul className="fragment-list">{scenes.map(scene => <li className={editingId === scene.id ? 'is-editing' : ''} key={scene.id}>
            <div className="fragment-card-heading"><h3>{scene.name}</h3></div>
            <pre className="prompt-content">{scene.prompt}</pre>
            <div className="fragment-actions"><button className="button secondary small" aria-label={`Editar escena ${scene.name}`} disabled={busy} onClick={() => edit(scene)}>Editar</button>
              <button className="button danger-text small" aria-label={`Eliminar escena ${scene.name}`} disabled={busy} onClick={() => { setDeleting(scene); setDeleteError(''); }}>Eliminar</button></div>
          </li>)}</ul>}
      </section>
    </div>
    <div className="feedback"><p className="success" role="status" aria-atomic="true">{notice}</p></div>

    </div>
    <ScenePlaceholders />
    </div>

    <dialog ref={dialog} onClose={() => heading.current?.focus()} aria-labelledby="delete-scene-title" aria-describedby="delete-scene-description" onCancel={event => { if (busy) event.preventDefault(); else setDeleting(null); }}>
      <div className="dialog-content"><span className="delete-symbol" aria-hidden="true">×</span><h2 id="delete-scene-title">¿Eliminar esta escena?</h2>
        <p id="delete-scene-description">Se eliminará <strong>{deleting?.name}</strong> y su prompt. Esta acción no se puede deshacer.</p>
        {deleteError && <p className="error" role="alert">{deleteError}</p>}
        <div className="dialog-actions"><button autoFocus className="button secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancelar</button><button className="button danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Eliminando…' : 'Eliminar escena'}</button></div>
      </div>
    </dialog>
  </>;
}
