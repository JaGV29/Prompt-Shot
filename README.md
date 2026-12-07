# PromptShot

Herramienta personal de prompts de Stable Diffusion. Incluye gestión de tipos de placeholder: crear, listar, renombrar y eliminar categorías. También permite crear, editar, filtrar y eliminar fragmentos de prompt asociados a un tipo. Incluye escenas para guardar el prompt general con sus etiquetas. El procesador permite combinar escenas y fragmentos mediante etiquetas.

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

GET /api/health comprueba la conexión real con SQLite. Las migraciones de placeholder_types, prompt_fragments y scenes se aplican automáticamente al arrancar la API, sin activar sincronización automática. Los tipos tienen un UUID estable y un nombre único de 1 a 80 caracteres; se recortan los espacios exteriores y se comparan nombres sin distinguir mayúsculas.

API de tipos: GET y POST /api/placeholder-types; PATCH y DELETE /api/placeholder-types/:id. POST y PATCH reciben { "name": "style" }. DELETE devuelve 204.

Cada fragmento tiene un tipo obligatorio, un nombre de 1 a 120 caracteres y un contenido no vacío de hasta 20.000 caracteres. El contenido se conserva tal como se envía, incluidos espacios exteriores, saltos de línea, comas y sintaxis de Stable Diffusion. El nombre es único dentro de su tipo, sin distinguir mayúsculas; puede repetirse en otros tipos. Al editar se puede cambiar cualquiera de los tres campos. Los tipos con fragmentos no se pueden eliminar hasta mover o eliminar sus fragmentos. Renombrar un tipo conserva sus asociaciones.

API de fragmentos: GET /api/prompt-fragments (opcional: ?typeId=UUID), POST /api/prompt-fragments, PUT /api/prompt-fragments/:id y DELETE /api/prompt-fragments/:id. POST y PUT reciben { "typeId": "UUID", "name": "Zelda", "content": "zelda,the legend of zelda: tears of the kingdom" }; PUT reemplaza los tres campos. DELETE devuelve 204.

Abre /fragments o elige Fragmentos de prompt en el menú.

Las escenas se gestionan en /scenes desde la opción Escenas del menú. Cada una tiene un nombre único de 1 a 120 caracteres y un prompt de texto libre no vacío de hasta 20.000 caracteres. El prompt se guarda exactamente como se envía, sin validar ni sustituir etiquetas y sin requerir tipos o fragmentos existentes. Se pueden crear, listar, editar y eliminar con confirmación.

API de escenas: GET y POST /api/scenes; PUT y DELETE /api/scenes/:id. POST y PUT reciben { "name": "Retrato en el bosque", "prompt": "{{style}}, {{character}}, forest, {{expression}}" }; PUT reemplaza ambos campos. DELETE devuelve 204.

Ejecuta .\npm.cmd test para verificar los tres módulos, sus relaciones, la actualización de una base existente mediante migraciones y la persistencia después de reiniciar. Las pruebas usan bases SQLite temporales independientes de tus datos.

La aplicación es para una red local de confianza y todavía no incluye autenticación.

## Procesador de prompts

Abre /processor desde el menú. La primera columna busca escenas por nombre; al elegir una, su prompt se copia al editor temporal de la segunda columna. Editar aquí nunca modifica la escena guardada. La tercera columna detecta etiquetas completas como {{style}} o {{character}} en tiempo real. Las etiquetas repetidas dentro de una misma línea comparten una selección y se muestran con su número de apariciones; los nombres se comparan sin distinguir mayúsculas y recortando espacios exteriores.

Al pulsar un tipo se abre un modal con buscador de fragmentos de ese tipo. Los resultados muestran solo nombres; selecciona uno para ver su contenido. Puedes ajustar temporalmente ese contenido, aplicar la selección, dejarla vacía o cancelar sin cambios. El texto guardado del fragmento no se modifica.

Procesar plantilla sustituye cada etiqueta por el contenido seleccionado, o por EMPTY si no hay selección, el contenido está vacío o el tipo no está registrado. Las sustituciones se realizan una sola vez: las etiquetas dentro del contenido de un fragmento se conservan como texto literal. El texto y formato fuera de las etiquetas se mantienen. Puedes copiar el resultado; si el navegador no permite el portapapeles en la red local, el campo de salida permite seleccionarlo y copiarlo manualmente.

Cambiar el texto o una selección descarta el resultado anterior para evitar copiar una versión desactualizada. Cambiar de escena reinicia texto, selecciones y resultado. No se guarda el estado del procesador.

Las pruebas se pueden ejecutar con npm test, o por separado con npm run test:api y npm run test:web.

## Nombre de personaje

Los fragmentos cuyo tipo se llama character (sin distinguir mayúsculas) pueden guardar el campo opcional Nombre Personaje, independiente del nombre del fragmento. Acepta hasta 120 caracteres y se puede editar o borrar. La API lo recibe como characterName y lo devuelve como texto o null. Los fragmentos existentes reciben null mediante una migración sin modificar su contenido. Al mover un fragmento a otro tipo, el formulario limpia este campo; la API rechaza nombres de personaje no vacíos en tipos distintos de character. En el procesador, {{character}} inserta el contenido del fragmento y {{character::name}} inserta su Nombre Personaje. Ambas etiquetas comparten la misma selección de character, incluso si solo aparece {{character::name}}. Si no hay selección o el dato solicitado está vacío, se inserta EMPTY; el nombre del fragmento no se utiliza como sustituto del nombre del personaje.

## Prompts por línea

Cada línea no vacía de la plantilla tiene un contenedor independiente de tipos detectados (Prompt 1, Prompt 2, etc.). El mismo tipo puede usar fragmentos distintos en cada prompt. Dentro de una línea, character y character::name usan la misma selección. No se heredan selecciones de otras líneas y los valores faltantes se convierten en EMPTY.

Se conservan los saltos de línea, los espacios y las líneas vacías en el resultado. Las líneas vacías no generan contenedores. Los fragmentos con saltos de línea se insertan literalmente, sin crear grupos adicionales ni volver a procesar su contenido. La edición sigue siendo temporal.
