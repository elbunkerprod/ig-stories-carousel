# Integración en el panel admin (Next.js App Router)

No hace falta crear un proyecto Next nuevo. Estos archivos son para pegar en un proyecto Next.js existente con App Router.

## Archivos

- `historias/page.tsx` → pegar como `app/historias/page.tsx` (o `src/app/historias/page.tsx`).
- `components/admin/historias-composer-client.tsx` → pegar como `components/admin/historias-composer-client.tsx` (o `src/components/admin/...`).

## Assets del compositor

Esta carpeta ya trae los assets listos en `next-admin/public/ig-story/`. Copiar ese subdirectorio al `public/` del proyecto Next:

```
public/ig-story/ig-story.js
public/ig-story/ig-story.defaults.js
public/ig-story/fonts/VertigoFLF-Bold.woff2
```

Si se copian desde la raíz de `ig-story`, usar esos mismos tres archivos; no copiar `index.html`, `README.md` ni `test-captura.png`.

La ruta del script en el componente cliente es `/ig-story/ig-story.js`. La fuente se resuelve sola porque el módulo usa `new URL('./fonts/VertigoFLF-Bold.woff2', import.meta.url)`.

## Auth / flash

El página mantiene el patrón del modelo:

- `await requireNeonAdmin()` protege la ruta.
- `export const instant = false`.
- `metadata.title = "Historias"`.
- Lee el cookie `bunker_historias_flash` y muestra `FormMessage` con `status: "success"`.
- El componente cliente escribe ese cookie cuando el web component dispara `story:export`.

Si tu `AdminHeaderClient` no acepta `current="historias"`, agregalo a su tipo/unión de valores o cambiá el valor por el que corresponda en tu nav.

## Diferencia con el modelo

Se cambió `SocialLinksForm` / `getPublicSocialLinks()` por el compositor de historias, porque esta pantalla no edita redes: genera el PNG. El resto (auth, header, metadata, cookie flash, estilos Tailwind) quedó igual.

## Uso rápido

Desde el panel: abrir `/historias`, subir imagen, editar textos, prender `promo` si querés el `3x2`, elegir layout y descargar PNG (1080×1920).
