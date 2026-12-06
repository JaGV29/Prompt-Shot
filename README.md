# PromptShot

Herramienta personal de prompts de Stable Diffusion. Esta primera etapa prepara el entorno; los prompts y plantillas se implementarán después.

## Requisitos y desarrollo

Node.js 24 LTS. Desde la raíz, ejecuta en PowerShell:

```powershell
.\npm.cmd install
.\npm.cmd run dev
```

El lanzador local permite usar npm aunque no esté en el PATH. Si ya tienes npm instalado puedes usarlo directamente.

Abre http://localhost:3000. Desde tu red usa http://IP-DEL-EQUIPO:3000. Si Windows solicita acceso, permite Node.js en redes privadas. La API escucha en 127.0.0.1:3001 y Next.js reenvía /api hacia ella.

## Estructura

- apps/web: Next.js, React y TypeScript con App Router.
- apps/api: NestJS, TypeORM y validación de solicitudes.
- data/promptshot.sqlite: SQLite, creado automáticamente al iniciar la API y excluido de Git.

Las variables opcionales están en los archivos .env.example. Para personalizarlas, copia el de la API como .env y el del frontend como .env.local dentro de sus carpetas.

## Verificación y producción local

```powershell
.\npm.cmd run typecheck
.\npm.cmd run build
.\npm.cmd start
```

GET /api/health comprueba la conexión real con SQLite. No hay tablas de prompts ni plantillas todavía. El esquema se añadirá mediante migraciones; no se activa sincronización automática.

La aplicación es para una red local de confianza y todavía no incluye autenticación.
