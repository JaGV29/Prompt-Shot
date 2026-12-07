"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { request } from '../../lib/api';
import type { PlaceholderType, Scene } from '../../lib/api';
import { detectPromptGroups, isPlaceholderResolved, placeholderKey, processPromptLines, reconcilePromptLines, retainLineSelections, searchKey } from '../../lib/processor';
import type { DetectedPlaceholder, PromptLine, TemplateSelection } from '../../lib/processor';
import { FragmentPicker } from './fragment-picker';

export default function ProcessorPage() {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [types, setTypes] = useState<PlaceholderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [scene, setScene] = useState<Scene | null>(null);
  const [lines, setLines] = useState<PromptLine[]>([]);
  const template = lines.map(line => line.text + line.ending).join('');
  const [selections, setSelections] = useState<Map<string, Map<string, TemplateSelection>>>(new Map());
  const [output, setOutput] = useState<string | null>(null);
  const [active, setActive] = useState<{ lineId: string; placeholder: DetectedPlaceholder; promptNumber: number } | null>(null);
  const [notice, setNotice] = useState('');
  const opener = useRef<HTMLButtonElement | null>(null);

  async function load(signal?: AbortSignal) {
    setLoading(true); setError('');
    try {
      const [loadedScenes, loadedTypes] = await Promise.all([
        request<Scene[]>('/api/scenes', { signal, cache: 'no-store' }),
        request<PlaceholderType[]>('/api/placeholder-types', { signal, cache: 'no-store' }),
      ]);
      setScenes(loadedScenes); setTypes(loadedTypes);
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : 'No se pudo cargar la biblioteca.');
    } finally { if (!signal?.aborted) setLoading(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  const groups = detectPromptGroups(lines);
  const placeholderCount = groups.reduce((total, group) => total + group.placeholders.length, 0);
  const visibleScenes = scenes.filter(item => searchKey(item.name).includes(searchKey(query)));
  const typesByKey = new Map(types.map(type => [placeholderKey(type.name), type]));
  const missingCount = groups.reduce((total, group) => total + group.placeholders.filter(placeholder => !isPlaceholderResolved(placeholder, selections.get(group.lineId)?.get(placeholder.key))).length, 0);

  function selectScene(selected: Scene) {
    setScene(selected); setLines(reconcilePromptLines([], selected.prompt)); setSelections(new Map());
    setOutput(null); setNotice(''); setActive(null);
  }

  function changeTemplate(value: string) {
    const next = reconcilePromptLines(lines, value);
    setLines(next);
    setSelections(previous => retainLineSelections(next, previous));
    setOutput(null); setNotice('');
  }

  function closePicker() {
    setActive(null);
    opener.current?.focus();
  }

  function applySelection(selection: TemplateSelection | null) {
    if (!active) return;
    setSelections(previous => {
      const next = new Map(previous);
      const choices = new Map(next.get(active.lineId));
      if (selection) choices.set(active.placeholder.key, selection);
      else choices.delete(active.placeholder.key);
      if (choices.size) next.set(active.lineId, choices);
      else next.delete(active.lineId);
      return next;
    });
    setOutput(null); setNotice('');
    closePicker();
  }

  async function copyOutput() {
    if (output === null) return;
    try {
      await navigator.clipboard.writeText(output);
      setNotice('Prompt copiado.');
    } catch {
      setNotice('No se pudo copiar automáticamente. Selecciona el resultado y cópialo manualmente.');
    }
  }

  return <>
    <header className="page-header"><p className="eyebrow">DE LA IDEA AL PROMPT</p><h1>Procesador de prompts</h1>
      <p>Elige una escena, ajusta su plantilla y combina tus fragmentos.</p>
    </header>
    {error && <div className="processor-error"><p className="error" role="alert">{error}</p><button type="button" className="button secondary" onClick={() => void load()}>Reintentar</button></div>}
    <div className="processor-grid">
      <section className="panel processor-scenes" aria-labelledby="scene-search-heading" aria-busy={loading}>
        <div className="processor-panel-heading"><span className="step-number">01</span><h2 id="scene-search-heading">Escenas</h2></div>
        <div className="processor-search"><label htmlFor="scene-search">Buscar escenas</label><input id="scene-search" type="search" value={query} disabled={loading || !!error} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nombre…" autoComplete="off" /></div>
        {loading ? <p className="processor-empty" role="status">Cargando escenas…</p> :
          error ? <p className="processor-empty">No se pudo cargar la biblioteca.</p> :
          scenes.length === 0 ? <div className="processor-empty"><p>Aún no tienes escenas guardadas.</p><Link className="text-link" href="/scenes">Crear una escena →</Link></div> :
          visibleScenes.length === 0 ? <p className="processor-empty">No hay escenas con ese nombre.</p> :
          <><p className="results-caption">{visibleScenes.length} {visibleScenes.length === 1 ? 'escena disponible' : 'escenas disponibles'}</p><ul className="scene-results" aria-label="Escenas disponibles">{visibleScenes.map(item => <li key={item.id}>
            <button type="button" aria-pressed={scene?.id === item.id} onClick={() => selectScene(item)}><span aria-hidden="true">◇</span><span>{item.name}</span></button>
          </li>)}</ul></>}
      </section>

      <section className="panel processor-template" aria-labelledby="template-heading">
        <div className="processor-panel-heading"><span className="step-number">02</span><h2 id="template-heading">Plantilla de escena</h2></div>
        <div className="processor-editor">
          <p className="selected-scene">{scene ? scene.name : 'Selecciona una escena para empezar'}</p>
          <label className="sr-only" htmlFor="scene-template">Texto de la plantilla</label>
          <textarea id="scene-template" rows={10} value={template} onChange={event => changeTemplate(event.target.value)} disabled={!scene} placeholder="El prompt de tu escena aparecerá aquí." spellCheck={false} aria-describedby="template-help" />
          <p className="field-help" id="template-help">Edición temporal: no cambia la escena guardada. Usa <code>{'{{character}}'}</code> para el contenido o <code>{'{{character::name}}'}</code> para el nombre del personaje. Cada salto de línea inicia un prompt con selecciones independientes.</p>
          <div className="process-actions"><button type="button" className="button primary" disabled={!scene || !template.trim()} onClick={() => { setOutput(processPromptLines(lines, selections)); setNotice('Plantilla procesada.'); }}>Procesar plantilla <span aria-hidden="true">→</span></button>
            {scene && <span className="processing-note">{missingCount ? `${missingCount} ${missingCount === 1 ? 'selección pendiente' : 'selecciones pendientes'} → EMPTY` : placeholderCount ? 'Todas las selecciones están completas' : 'Sin etiquetas: se conservará el texto'}</span>}
          </div>
          <div className="output-heading"><label htmlFor="processed-prompt">Prompt procesado</label><button type="button" className="button secondary small" disabled={output === null} onClick={() => void copyOutput()}>Copiar</button></div>
          <textarea className="processor-output" id="processed-prompt" value={output ?? ''} readOnly rows={10} placeholder="El resultado aparecerá al procesar la plantilla." spellCheck={false} aria-describedby="output-help" />
          <p className="field-help" id="output-help">Las etiquetas sin selección, contenido o nombre de personaje se sustituyen por EMPTY, según el dato que soliciten.</p>
          <p className="processor-notice" role="status" aria-atomic="true">{notice}</p>
        </div>
      </section>

      <section className="processor-placeholder-groups" aria-labelledby="detected-heading">
        <div className="processor-panel-heading"><span className="step-number">03</span><h2 id="detected-heading">Tipos placeholder detectados <span className="count">{placeholderCount}</span></h2></div>
        <p className="processor-instructions">Cada prompt tiene sus propias selecciones. Pulsa un tipo para elegir un fragmento.</p>
        {groups.length === 0 ? <div className="panel"><p className="processor-empty">{scene ? 'Escribe un prompt para detectar sus etiquetas.' : 'Aquí aparecerán los tipos de cada línea de la escena que selecciones.'}</p></div> :
          groups.map(group => <section className="panel processor-placeholders" key={group.lineId} aria-labelledby={`prompt-heading-${group.lineId}`}>
            <div className="prompt-group-heading"><h3 id={`prompt-heading-${group.lineId}`}>Prompt {group.number} <span className="count">{group.placeholders.length}</span></h3><p>Línea {group.sourceLine} de la plantilla</p></div>
            {group.placeholders.length === 0 ? <p className="processor-empty">Este prompt no contiene etiquetas.</p> :
              <ul className="placeholder-buttons">{group.placeholders.map(placeholder => {
                const selected = selections.get(group.lineId)?.get(placeholder.key);
                const hasContent = isPlaceholderResolved(placeholder, selected);
                const known = typesByKey.has(placeholder.key);
                return <li key={placeholder.key}><button type="button" className={hasContent ? 'has-selection' : ''} aria-label={`Seleccionar fragmento para ${placeholder.name} en prompt ${group.number}`} onClick={event => { opener.current = event.currentTarget; setActive({ lineId: group.lineId, placeholder, promptNumber: group.number }); }}>
                  <span className="placeholder-name"><code>{`{{${placeholder.name}}}`}</code>{placeholder.occurrences > 1 && <span className="occurrences">×{placeholder.occurrences}</span>}</span>
                  <span className="placeholder-selection">{!known ? 'Tipo no registrado · EMPTY' : selected ? selected.name : 'Sin selección · EMPTY'}</span>
                  {placeholder.usesCharacterName && <span className="placeholder-selection">Nombre Personaje: {selected?.characterName?.trim() ? selected.characterName : 'EMPTY'}</span>}
                  {placeholder.usesContent && selected && !selected.content.trim() && <span className="placeholder-selection">Contenido: EMPTY</span>}
                </button></li>;
              })}</ul>}
          </section>)}
      </section>
    </div>
    {active && <FragmentPicker key={active.lineId + active.placeholder.key} placeholder={active.placeholder} promptNumber={active.promptNumber} type={typesByKey.get(active.placeholder.key)} selection={selections.get(active.lineId)?.get(active.placeholder.key)} onApply={applySelection} onCancel={closePicker} />}
  </>;
}
