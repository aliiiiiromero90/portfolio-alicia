# Portfolio — Alicia Romero Flores

## Register

**Brand.** El diseño *es* el producto. Es el portfolio de una diseñadora: lo que el visitante siente al recorrerlo es la muestra de trabajo.

## Usuarios y propósito

Reclutadores, estudios de diseño y clientes potenciales que llegan desde LinkedIn o Instagram, casi siempre con poco tiempo y a menudo desde el móvil. Vienen a resolver una pregunta: *¿esta persona sabe diseñar?*

La web tiene que contestarla antes de que lean nada. Por eso el recorrido pesa más que el texto: secciones que se apilan al hacer scroll, piezas que giran en 3D, un cierre con galaxia. La prueba está en cómo se mueve, no en lo que dice.

La sección *Mi formación en diseño y más* ya no es una rejilla de tarjetas: es este mismo bloque oscuro de galería 3D. El título va fijo y en flujo normal — se ve y se desplaza como cualquier otro título — justo antes de que arranque la animación de scroll pinneada.

Objetivo final: que el visitante acabe en LinkedIn.

## Personalidad

**Cósmica, gamberra, precisa.**

No es un portfolio serio de estudio. El avatar es un alien rosa con gafas de sol, el handle es *@vomitosaa*, y el sistema de color entero está nombrado como si fuera un atlas estelar: *luz de Errigal, vacío profundo, violeta andrómeda, rosa quasar, neblina lunar, ceniza estelar*. Ese vocabulario ya existía antes que la web — no es decoración añadida, es la identidad.

Lo "preciso" es el contrapeso: la maquetación es limpia, con filos negros de 1 px separando secciones y una retícula que se comporta. Sin eso, lo gamberro se leería como descuido.

## Anti-referencias

- Portfolio de plantilla: rejilla de tarjetas iguales con icono, título y párrafo.
- Editorial-tipográfico (serif display en cursiva + etiquetas mono + filetes). Es la estética saturada de 2026 y no tiene nada que ver con esta marca.
- Minimalismo tibio: gris, blanco roto, un acento tímido. Aquí el color es la voz.
- Cualquier cosa que parezca hecha con un builder.

## Identidad ya comprometida

No es un proyecto nuevo. Estas decisiones vienen de su Figma y **no se replantean** salvo que ella misma pida el cambio (ya ha pasado una vez: ver más abajo):

- **Color base**: `--rosa-quasar-100 #FF6ABE`, `--violeta-andromeda-100 #9747FF` / `-200 #AD00FF`, `--neblina-lunar-100 #FEEDFF`, `--luz-de-errigal-100` blanco, `--vacio-profundo-100` negro, `--ceniza-estelar-100 #767676`.
- **Rosa neón** — `--rosa-neon-100 #FF8FD6`. Variante más clara y saturada de `rosa-quasar-100`, añadida a petición suya para todo lo que va sobre fondo oscuro (texto, resplandores, degradados de botón), donde el rosa base se apagaba. El rosa base sigue intacto en el resto de la web (blobs, badge, botones sobre fondo claro).
- **Tipografía**: Poppins para cuerpo de texto. La condensada de la galería final (Archivo ExtraCondensed, sustituta de la *scale-variable* de pago del demo de referencia) se promovió a `--display-font` y ahora es la tipografía de **todos los títulos de sección** ("Mis trabajos", "Mi experiencia profesional", "Mi formación...") — mayúsculas, peso 800. El saludo del hero sigue en Poppins; no se tocó porque cambiar el primer contacto visual de la web es una decisión mayor que no se pidió explícitamente.
- **Estrategia de color**: comprometida. Rosa y violeta cargan el peso; los neutros no lo diluyen.

## Restricciones técnicas

- **HTML + CSS + JS puro.** Sin build, sin npm, sin framework. Se abre con doble clic.
- **Cero dependencias externas en runtime.** El portfolio se comparte como artifact, y ahí el CSP bloquea scripts de CDN. Por eso la galaxia es WebGL2 a mano y no Three.js, y las fuentes van incrustadas en base64.
- **Responsive real**, no una réplica del lienzo de 2028 px del Figma.
- `prefers-reduced-motion` respetado en todos los efectos.

## Principios de diseño

1. **El movimiento es el argumento.** Cada sección se gana su animación; nada de "fade-in en todo" por reflejo.
2. **Un golpe por pantalla.** Scroll largo, ritmo deliberado, una idea dominante por pliegue.
3. **Rendimiento o no se hace.** Los efectos van sobre `transform` y `opacity`, con `requestAnimationFrame` y un solo bucle.
4. **Lo raro es la marca.** Ante la duda entre lo correcto y lo memorable, memorable — mientras siga siendo legible y accesible.
