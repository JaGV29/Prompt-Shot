"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <div className="app-shell">
    <aside className="sidebar">
      <Link className="brand" href="/" aria-label="PromptShot, inicio"><span className="brand-icon" aria-hidden="true">P<span>✦</span></span>PromptShot<span className="brand-dot">.</span></Link>
      <p className="nav-label">BIBLIOTECA PERSONAL</p>
      <nav aria-label="Navegación principal">
        <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><span aria-hidden="true">▦</span> Tipos de placeholder</Link>
        <Link href="/fragments" aria-current={pathname === '/fragments' ? 'page' : undefined}><span aria-hidden="true">≡</span> Fragmentos de prompt</Link>
        <Link href="/scenes" aria-current={pathname === '/scenes' ? 'page' : undefined}><span aria-hidden="true">◇</span> Escenas</Link>
        <Link href="/processor" aria-current={pathname === '/processor' ? 'page' : undefined}><span aria-hidden="true">✦</span> Procesador de prompts</Link>
      </nav>
      <div className="sidebar-note"><span className="local-dot" aria-hidden="true" />Tu espacio local</div>
    </aside>
    <main className={pathname === '/processor' ? 'processor-main' : pathname === '/scenes' ? 'scenes-main' : undefined}>{children}<footer>PromptShot <span aria-hidden="true">/</span> Tu biblioteca, a tu manera.</footer></main>
  </div>;
}
