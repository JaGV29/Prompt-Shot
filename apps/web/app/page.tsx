"use client";
import { useEffect, useState } from 'react';
export default function Home() {
  const [status, setStatus] = useState('Comprobando conexión…');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('API no disponible'); return response.json(); })
      .then(data => setStatus(data.status === 'ok' && data.database === 'sqlite' ? 'API y SQLite conectados' : 'Revisar conexión'))
      .catch(error => { if (error.name !== 'AbortError') setStatus('No se pudo conectar con la API'); });
    return () => controller.abort();
  }, []);
  return <main><p className="eyebrow">TU ESPACIO CREATIVO</p><h1>PromptShot<span>.</span></h1>
    <p className="intro">Tu biblioteca personal de prompts para Stable Diffusion.</p>
    <section><h2>Todo listo para empezar</h2><p>La base del proyecto está preparada. Construiremos paso a paso los prompts, fragmentos reutilizables y plantillas.</p><div className="status" role="status">{status}</div></section>
  </main>;
}
