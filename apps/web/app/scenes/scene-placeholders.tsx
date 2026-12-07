"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { request } from '../../lib/api';
import type { PlaceholderType } from '../../lib/api';
import { copyText } from '../../lib/clipboard';

export function ScenePlaceholders() {
  const [types, setTypes] = useState<PlaceholderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState('');
  const [manualTag, setManualTag] = useState('');

  async function load(signal?: AbortSignal) {
    setLoading(true); setError('');
    try {
      setTypes(await request<PlaceholderType[]>('/api/placeholder-types', { signal, cache: 'no-store' }));
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los tipos.');
    } finally { if (!signal?.aborted) setLoading(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  async function copy(name: string) {
    if (copying) return;
    const tag = `{{${name}}}`;
    setCopying(true); setMessage(''); setManualTag('');
    try {
      if (await copyText(tag)) setMessage(`Copiado: ${tag}`);
      else {
        setManualTag(tag);
        setMessage('Tu navegador no permitió copiar. Selecciona la etiqueta de abajo y cópiala manualmente.');
      }
    } finally { setCopying(false); }
  }

  return <aside className="panel scene-placeholder-sidebar" aria-labelledby="available-types-heading">
    <div className="list-header"><h2 id="available-types-heading">Tipos de placeholder <span className="count">{loading || error ? '—' : types.length}</span></h2>
      <p className="muted">Pulsa una etiqueta para copiarla y pégala en el prompt de tu escena.</p>
    </div>
    <div className="scene-placeholder-content" aria-busy={loading}>
      {loading ? <p className="muted" role="status">Cargando tipos…</p> :
        error ? <><p className="error" role="alert">{error}</p><button type="button" className="button secondary small" onClick={() => void load()}>Reintentar tipos</button></> :
        types.length === 0 ? <p className="muted">Todavía no hay tipos disponibles. <Link className="text-link" href="/">Crear un tipo →</Link></p> :
        <ul className="scene-placeholder-list">{types.map(type => {
          const tag = `{{${type.name}}}`;
          return <li key={type.id}><button type="button" disabled={copying} aria-label={`Copiar ${tag}`} onClick={() => void copy(type.name)}><code>{tag}</code><span aria-hidden="true">⧉</span></button></li>;
        })}</ul>}
      <p className="scene-copy-notice" role="status" aria-atomic="true">{message}</p>
      {manualTag && <div className="scene-manual-copy"><label htmlFor="manual-placeholder-tag">Etiqueta para copiar</label><input id="manual-placeholder-tag" readOnly value={manualTag} onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} /></div>}
    </div>
  </aside>;
}
