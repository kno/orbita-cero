# Órbita Cero — Run & Gun 2D de alta resolución (navegable)

Run-and-gun 2D de desplazamiento lateral, jugable en navegador, estética retro de alta resolución, universo original "Órbita Cero". Phaser 3 + TypeScript + Vite. Recursos (imágenes y audio) generados con Pollinations API.

## Specs

- **S1 — Estilo de juego.** "Videojuego 2D de desplazamiento lateral (Run & Gun)." "Estética retro." "Ambientación, personajes y universo originales." "Jugable desde el navegador." Decisión del usuario: "no cumplas la regla de pixelart y resolución, usa buena resolución." → Alta resolución, arte limpio, alma retro (paleta, música, cámara), NO pixel-art bajo.
- **S2 — Personajes.** "Mínimo 3 personajes seleccionables." "Cada personaje debe tener habilidades, atributos y apariencia diferentes." "Animaciones de movimiento, salto, disparo, daño y muerte."
- **S3 — Mecánicas.** "Correr, saltar y agacharse." "Disparar en múltiples direcciones." "Plataformas y obstáculos." "Sistema de colisiones." "Tres vidas por partida." "Invulnerabilidad temporal al recibir daño." "Checkpoints."
- **S4 — Armas y potenciadores.** "Como mínimo, cinco tipos de armas: Disparo convencional, Disparo múltiple, Láser, Lanzallamas, Lanzacohetes." "deberán existir potenciadores de velocidad, protección y vidas adicionales."
- **S5 — Los 10 niveles.** Cada nivel ambientación diferente + dificultad/mecánica nueva: 1 Selva (intro/combate básico), 2 Ciudad destruida (enemigos desde edificios), 3 Cavernas (plataformas móviles), 4 Base militar (trampas y torretas), 5 Desierto (vehículos enemigos), 6 Montaña nevada (superficies resbaladizas), 7 Fábrica (cintas transportadoras), 8 Laboratorio (enemigos mutantes), 9 Nave espacial (gravedad reducida), 10 Fortaleza final (combate definitivo).
- **S6 — Enemigos y jefes.** "Mínimo 8 tipos de enemigos con comportamientos diferentes." "Enemigos terrestres, voladores y a distancia." "Un jefe al final de cada nivel." "Cada jefe debe tener un patrón de ataque diferente." "El jefe final debe tener al menos tres fases."
- **S7 — Interfaz y experiencia.** "Pantalla de inicio." "Selector de personajes." "Instrucciones y controles." "HUD con vidas, arma, puntuación y nivel." "Menú de pausa." "Pantalla de Game Over." "Pantalla de victoria." "Ranking local de puntuaciones."
- **S8 — Sonido.** "Música de estilo retro." "Efectos de sonido para disparos, explosiones, saltos y daño." "Música especial para los jefes." "Posibilidad de silenciar el juego."
- **S9 — Reglas técnicas.** "Pueden utilizar cualquier lenguaje, framework o motor." "Pueden generar sus propios recursos gráficos y sonoros con IA." "No se permite descargar un juego terminado y modificarlo." "No se permite copiar personajes, mapas, música ni recursos originales de otros videojuegos." "El juego debe ser completamente funcional y poder terminarse."
- **S10 — Extras (elegidos: recomendados).** Compatibilidad con joystick (gamepad). Compatibilidad con dispositivos móviles (táctil). Escenarios destructibles. Código Konami con sorpresa original.
- **S11 — Recursos con Pollinations.** "usa pollinations para generar las imágenes y sonidos, en el txt tienes la key." Key en `pollinations.txt` (secret `sk_…`), usar SOLO en script de build (Node), nunca en el bundle del navegador. "paraleliza cuando sea posible."
- **S12 — Entrega.** Nombre del videojuego, enlace para jugar en navegador, repositorio GitHub, tecnologías utilizadas, herramientas de IA utilizadas, tiempo de desarrollo.

## Design (decisiones bloqueadas por el usuario)

- **Universo — Órbita Cero:** una IA de defensa orbital (enemiga) se vuelve contra la humanidad; la resistencia avanza por 10 zonas hasta la fortaleza espacial. Jefe final = la IA Núcleo, 3 fases.
- **Estilo visual — Mezcla:** fondos ilustrados/pintados (panorámicos, alta resolución) + personajes/enemigos como sprites HD nítidos. Paleta retro-neón. UI en español; código/identificadores en inglés.
- **Personajes:** Vega (equilibrado), Torvo (tanque, lanzacohetes inicial), Farero (veloz, doble salto, disparo múltiple inicial).
- **Animación:** poses clave generadas por Pollinations + animación en motor (sprite-swap, tweens, partículas, offsets). No se esperan sprite-sheets perfectos.
- **Stack:** Phaser 3 + TypeScript + Vite. Canvas alta resolución. Input: teclado + gamepad + táctil. Audio Web Audio. Build estático hosteable.
- **Pipeline de recursos:** `tools/generate-assets/` (Node, fetch nativo, sin deps npm) llama `gen.pollinations.ai/image/{prompt}` y `/audio/{text}` con la key, en paralelo respetando rate-limit, escribe en `assets/generated/` + `assets/manifest.json`.

### Manifiesto de recursos (resumen; prompts completos en assets/manifest.json)
- **Personajes (3 × poses):** idle, run, jump, fall, shoot, hurt, dead (sprite HD + fondo transparente o recortado).
- **Fondos (10):** panorámicos por nivel (selva, ciudad, cavernas, base, desierto, nieve, fábrica, laboratorio, nave, fortaleza).
- **Enemigos (8+):** soldado, crawler, torreta, dron, francotirador, pesado, kamikaze, artillero (+variantes).
- **Jefes (10):** uno por nivel, patrón único; Núcleo final 3 fases.
- **Armas (5) + potenciadores (3):** iconos/sprites.
- **UI:** logo, botones, HUD, marcos, screen backgrounds.
- **Audio:** tema principal, 10 temas de nivel (o reutilización con variación), 1 tema de jefe, SFX (disparo, explosión, salto, daño, muerte, powerup, victoria, game over).

## Tasks

- **T1** — S1,S9 · writer · scaffold: package.json, tsconfig, vite.config, index.html, .gitignore, estructura src/, escena base Phaser. Commit: pendiente.
- **T2** — S11 · writer · pipeline `tools/generate-assets/` (image+audio, paralelo, rate-limit, manifest, reintentos) + `assets/manifest.json`. Commit: pendiente.
- **T3** — S11,S2,S5,S6,S7,S8 · writer · ejecutar pipeline: generar TODOS los assets (batch validación primero, luego completo). Commit: pendiente.
- **T4** — S3 · writer · núcleo motor: escenas, máquina de estados, input (kb/gamepad/táctil), cámara, física, colisiones. Commit: pendiente.
- **T5** — S2,S3 · writer · jugador: 3 personajes, correr/saltar/agacharse, disparo multidireccional, animaciones, daño/invulnerabilidad, 3 vidas, checkpoints. Commit: pendiente.
- **T6** — S4 · writer · armas (5) + potenciadores (3). Commit: pendiente.
- **T7** — S6 · writer · enemigos (8+ comportamientos) + spawners por nivel. Commit: pendiente.
- **T8** — S6 · writer · jefes (10 patrones, final 3 fases). Commit: pendiente.
- **T9** — S5 · writer · 10 niveles (temática + mecánica nueva, plataformas/obstáculos, checkpoints). Commit: pendiente.
- **T10** — S7 · writer · UI/UX: inicio, selector, instrucciones, HUD, pausa, game over, victoria, ranking local. Commit: pendiente.
- **T11** — S8 · writer · audio: música por nivel/jefe, SFX, silenciar. Commit: pendiente.
- **T12** — S10 · writer · extras: gamepad, táctil, Konami, destructibles. Commit: pendiente.
- **T13** — S9,S12 · writer+orchestrator · integración, pulido, playtest, README, build, entrega. Commit: pendiente.

## Log

- **L1 (user, verbatim):** [consignas completas del run & gun — ver mensaje original] + "usa pollinations para generar las imágenes y sonidos, en el txt tienes la key. no cumplas la regla de pixelart y resolución, usa buena resolución. paraleliza cuando sea posible. dame propuestas de diseño antes de generar todos los recursos"
- **L2 (decisiones usuario):** Estilo = Mezcla (fondos pintados + sprites HD). Universo = Órbita Cero. Extras = Recomendados (gamepad, móvil/táctil, Konami, destructibles).
- **L3 (incidente workspace + auth):** Writers W1/W2 fallaron con 0 tool calls: auth del backend de subagentes (CLI `claude`, OAuth Claude Code) caducó y no es renovable sin re-login del humano. Incidente aparte: la raíz de git era `/Volumes/Externo` (unidad externa completa, sin commits, con archivos ajenos); corregido con `git init` dentro de `contra2` → repo propio, branch `main`, subagentes con workspace correcto. Seguridad: `pollinations.txt` (API key `sk_…`) agregado a `.git/info/exclude` para jamás commitearse; el `.gitignore` definitivo (T1/W1) DEBE incluirlo también. Bloqueado (T1/T2) hasta que el humano re-autentique el backend.
- **L8 (publicación):** Repo público creado en GitHub bajo el usuario `kno`: https://github.com/kno/orbita-cero (branch `main`). GitHub Actions (`.github/workflows/deploy.yml`) construye y despliega `dist/` a GitHub Pages: **https://kno.github.io/orbita-cero/** (HTTP 200; bundle JS + assets generado 200). Run 51262358400 en verde. Key de Pollinations NO publicada (`pollinations.txt` ignorado).
- **L7 (cierre — commits y verificación):** Las 13 tareas cerradas y verificadas por el parent (typecheck + build exit 0; 88/88 tests; dist con 90/90 assets; smoke HTTP 200 index/asset/audio). 9 commits de unidades en branch `feat/orbita-cero` (a6a079a scaffold/assets → 698571d integración). Native assess (RDD): resultado `nativeRisk: unassessable` (archivos sin trackear requerían declaración explícita); el plan devuelto fue writerSelfVerification únicamente, sin verifier independiente — la auto-verificación de los writers (evidencia RED→GREEN + builds) queda como verificación válida. Pendiente del humano: crear repo GitHub, push, y publicar (Pages) para el enlace jugable.
- **L6 (límite de concurrencia del modelo Vora):** T8 (jefes) murió con 429 `account_pool_concurrency`: `qwen4-35b-a3b` permite **1 request concurrente por modelo** en todo el pool. T7 y T8 en paralelo colisionaron (T7 ganó, T8 murió con 0 tool calls, sin archivos). Regla para el resto del build: **writers secuenciales** (uno a la vez); la paralelización real solo sería posible con un segundo modelo en los perfiles. T8 relanzado solo.
- **L5 (riesgo T4 — assets en build):** `vite build` NO copia `assets/generated/` a `dist/` (vite.config.ts fuera de superficies de T4). T13 DEBE arreglarlo: `publicDir` o paso de copia tras build. BootScene/GameScene caen a textura placeholder si falta el asset. Además: `playSfx` es stub hasta T11; gamepad poll-only contra `pad1` (sin rumble); botones táctiles renderizados pero sin gating por dispositivo aún (T12).
- **L4 (decisión: sin Claude):** El humano decidió "no usaremos Claude". Causa raíz: todos los `model_profiles` en `~/.pi/agent-kno/subagents.json` apuntaban a `claude-bridge/*` (bridge sobre CLI `claude`). Reasignados los 11 perfiles + frontmatter de `~/.pi/agent-kno/agents/*.md` a `vora/qwen4-35b-a3b` (efforts conservados); backup reversible en `~/.pi/agent-kno/backup-noclaude-20261222/`. T1/T2 relanzados en ese backend. NOTA: `gentle_review` (RDD) usa su propio mecanismo de relay; si la review nativa falla por falta de backend, se reporta como unavailable, nunca se inventa.