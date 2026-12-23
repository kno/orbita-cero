# Órbita Cero

Run & Gun 2D de desplazamiento lateral, jugable en el navegador. Una IA
de defensa orbital, el Núcleo, se vuelve contra la humanidad y la
resistencia avanza por 10 zonas hasta su fortaleza espacial para
derrotarla en un combate final de tres fases.

## Cómo jugar

- Desarrollo: `npm run dev` y abre la URL que muestra Vite.
- Producción: `npm run build` genera `dist/` (incluye los 90 recursos
  generados en `dist/assets/generated/`); sirve esa carpeta con
  cualquier servidor estático, por ejemplo `npm run preview`, y abre
  `dist/index.html` (o la URL de preview).

## Controles

| Acción | Teclado | Gamepad | Táctil |
| --- | --- | --- | --- |
| Mover | Flechas / A-D | Stick / cruceta | Botones izquierdo / derecho |
| Saltar | Espacio / Z / ↑ | A | Botón de salto |
| Agacharse | ↓ / S | Cruceta abajo | Botón de agacharse |
| Disparar | X | B | Botón de disparo |
| Apuntar arriba / abajo | W / V (con disparo) | X / Y | — |
| Pausa | P / Esc | Start | — |
| Confirmar | Enter | A | Toque en botones |
| Silenciar | M | — | Botón del HUD |

Secreto: el código Konami (↑ ↑ ↓ ↓ ← → ← → B A) activa el **Modo
Leyenda** en el menú y en los niveles.

## Personajes

- **Vega** — equilibrado.
- **Torvo** — tanque, con lanzacohetes inicial.
- **Farero** — veloz, doble salto y disparo múltiple inicial.

Cada personaje tiene atributos y apariencia propios, animaciones de
movimiento, salto, disparo, daño y muerte, 3 vidas por partida e
invulnerabilidad temporal al recibir daño. Hay checkpoints en cada
nivel.

## Armas y potenciadores

Armas: Convencional, Disparo múltiple, Láser, Lanzallamas y
Lanzacohetes. Potenciadores: Velocidad, Protección y Vida adicional.
Además: escenarios destructibles, gamepad y controles táctiles.

## Niveles

1. Selva · 2. Ciudad destruida · 3. Cavernas · 4. Base militar ·
5. Desierto · 6. Montaña nevada · 7. Fábrica · 8. Laboratorio ·
9. Nave espacial · 10. Fortaleza final.

Cada nivel tiene ambientación, dificultad y mecánica nuevas
(plataformas móviles, trampas, superficies resbaladizas, cintas
transportadoras, gravedad reducida…) y un jefe con su patrón de
ataque; el jefe final, el Núcleo, tiene tres fases. Incluye HUD
(vidas, arma, puntuación y nivel), pausa, game over, victoria y
ranking local.

## Tecnologías

- **Phaser 3 + TypeScript + Vite** (Canvas de alta resolución, física
  Arcade, gamepad).
- Pipeline de recursos en **Node** (`tools/generate-assets/`, sin
  dependencias npm) que genera imágenes y audio con la **API de
  Pollinations** (`flux.1-schnell` para imágenes, `elevenlabs` para
  audio) y escribe `assets/generated/` + `assets/manifest.json`.
- El build de Vite copia `assets/generated/` a
  `dist/assets/generated/` mediante un plugin inline.

## Herramientas de IA utilizadas

- Desarrollo asistido por IA con **Pi + subagentes gentle-ai-worker**
  (modelo Vora Qwen4 35B), orquestados según
  `odd/tasks/orbita-cero.md`.
- Recursos generados con **Pollinations**: imágenes con
  `flux.1-schnell` y audio con `elevenlabs` (90 recursos: 78 imágenes
  y 12 audios).

## Tiempo de desarrollo

Sesión de desarrollo asistida por IA (ver `odd/tasks/orbita-cero.md`).

## Notas de entrega

- La clave de Pollinations vive solo en `pollinations.txt` en la raíz
  y está en `.gitignore`: **no forma parte del repositorio ni del
  bundle del navegador**; solo la lee el script Node de generación
  de recursos.
- Los recursos generados se regeneran con el pipeline de
  `tools/generate-assets/` a partir de `assets/manifest.json`.
- `dist/` es salida de build (también ignorado por Git); publica la
  carpeta generada con `npm run build` para jugar en navegador.
