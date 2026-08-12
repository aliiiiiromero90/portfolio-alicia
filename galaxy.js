/* =========================================================
   Galaxia espiral en WebGL2 — sin dependencias

   El original (dgreenheck/webgpu-galaxy) usa Three.js + WebGPU
   + TSL con 750.000 partículas en compute shaders. Aquí se
   reconstruye el mismo modelo con WebGL2 plano: las posiciones
   se generan una vez en CPU y la rotación va por uniform, que
   para 45.000 partículas sobra y funciona en cualquier
   navegador con WebGL2 (~98%).
   ========================================================= */

window.AliciaGalaxy = (function () {
  'use strict';

  /* --- Parámetros de la galaxia --- */
  var STARS = 60000;        // partículas del disco
  var BULGE = 9000;         // bulbo denso del núcleo
  var NEBULA = 7000;        // polvo difuso sobre los brazos
  var FIELD = 3000;         // estrellas de fondo
  var ARMS = 4;             // brazos espirales
  var RADIUS = 5;           // radio del disco
  var SPIN = 0.85;          // curvatura del brazo
  var SPREAD = 0.3;         // dispersión alrededor del brazo
  var SPREAD_POWER = 2.6;   // concentración hacia el brazo
  var THICKNESS = 0.22;     // grosor del disco
  var BRIGHT = 0.82;        // atenuación por el blending aditivo

  /* Rotación diferencial: en una galaxia real lo de dentro orbita más
     rápido que lo de fuera, y es lo que hace que los brazos se enrosquen
     en vez de girar como un plato. ORBIT_BASE es la parte rígida (todo
     gira junto) y ORBIT_DIFF la que depende del radio. La proporción
     entre centro y borde queda en ~2,5x: suficiente para que el giro se
     lea, sin que en un minuto los brazos se deshagan del todo. */
  var ORBIT_BASE = 0.10;
  var ORBIT_DIFF = 0.22;
  var ORBIT_SOFT = 0.9;     // evita velocidad infinita en el centro

  /* Tamaño de punto en pantalla = aSize * POINT_SCALE * alto / distancia.
     Con distancia 12 y alto 900, un aSize de 8 da ~1 px y uno de 22 da ~3 px. */
  var POINT_SCALE = 0.0016;

  /* --- Colores (paleta de Alicia) --- */
  var CORE = [1.0, 0.93, 0.98];   // casi blanco, núcleo
  var MID = [1.0, 0.56, 0.84];    // rosa neón (más claro que el rosa quasar base)
  var EDGE = [0.55, 0.05, 1.0];   // violeta andrómeda

  var VERT = [
    '#version 300 es',
    'in vec3 aPos;',
    'in vec3 aColor;',
    'in float aSize;',
    'in float aSpin;',          // velocidad angular orbital de esta partícula
    'in float aSeed;',          // fase propia del parpadeo
    'uniform mat4 uProj;',
    'uniform mat4 uView;',
    'uniform float uScale;',
    'uniform float uTime;',
    'out vec3 vColor;',
    'out float vTwinkle;',
    'void main(){',
    // Órbita: giro alrededor del eje Y, con la velocidad de cada una
    '  float a = aSpin * uTime;',
    '  float c = cos(a);',
    '  float s = sin(a);',
    '  vec3 p = vec3(aPos.x * c - aPos.z * s, aPos.y, aPos.x * s + aPos.z * c);',
    '  vec4 mv = uView * vec4(p, 1.0);',
    '  gl_Position = uProj * mv;',
    // Centelleo: cada partícula late a su ritmo, desfasada por su semilla
    '  float tw = 0.72 + 0.28 * sin(uTime * 1.7 + aSeed * 6.2831);',
    '  vTwinkle = tw;',
    '  gl_PointSize = aSize * uScale * tw / max(-mv.z, 0.001);',
    '  vColor = aColor;',
    '}'
  ].join('\n');

  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    'in vec3 vColor;',
    'in float vTwinkle;',
    'uniform float uOpacity;',
    'out vec4 frag;',
    'void main(){',
    '  float d = length(gl_PointCoord - 0.5);',
    '  if (d > 0.5) discard;',
    '  float t = 1.0 - d * 2.0;',
    // Dos caídas superpuestas: el halo ancho da el polvo, el núcleo
    // cerrado da el punto de luz. Juntas se leen como brillo real en
    // vez de como un disco plano difuminado.
    '  float halo = pow(t, 2.5);',
    '  float core = pow(t, 12.0);',
    // El centro de cada partícula tira a blanco: es lo que hace que
    // las más brillantes parezcan quemadas y no solo de su color
    '  vec3 col = vColor + vec3(core) * 0.55;',
    '  frag = vec4(col, (halo + core * 0.8) * uOpacity * vTwinkle);',
    '}'
  ].join('\n');

  var gl, program, vao, canvas;
  var uProj, uView, uScale, uOpacity, uTime;
  var total = 0;
  var startTime = 0;
  var running = false;
  var opacity = 0;

  /* Estado de la cámara */
  var yaw = 0.6;
  var pitch = 0.62;
  var yawVel = 0;
  var pitchVel = 0;
  var dragging = false;
  var lastX = 0;
  var lastY = 0;

  /* Zoom: la cámara se acerca según avanza el scroll del cierre */
  var FAR = 26;
  var NEAR = 6.2;
  var distance = FAR;
  var targetDistance = FAR;

  /* Parallax al pasar el ratón, sin llegar a arrastrar */
  var hoverX = 0;
  var hoverY = 0;
  var hoverTargetX = 0;
  var hoverTargetY = 0;

  /* ---------------------------------------------------------
     Matrices
     --------------------------------------------------------- */

  function perspective(fov, aspect, near, far) {
    var f = 1 / Math.tan(fov / 2);
    var out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  }

  // Cámara orbital: rota el mundo y lo aleja `distance`
  function orbitView(distance, yawAngle, pitchAngle) {
    var cy = Math.cos(yawAngle), sy = Math.sin(yawAngle);
    var cp = Math.cos(pitchAngle), sp = Math.sin(pitchAngle);
    var out = new Float32Array(16);

    // rotY(yaw) seguido de rotX(pitch), y traslación en Z
    out[0] = cy;        out[1] = sp * sy;   out[2] = -cp * sy;  out[3] = 0;
    out[4] = 0;         out[5] = cp;        out[6] = sp;        out[7] = 0;
    out[8] = sy;        out[9] = -sp * cy;  out[10] = cp * cy;  out[11] = 0;
    out[12] = 0;        out[13] = 0;        out[14] = -distance; out[15] = 1;

    return out;
  }

  /* ---------------------------------------------------------
     Generación de partículas
     --------------------------------------------------------- */

  function offset() {
    // Potencia alta = la mayoría de partículas pegadas al brazo,
    // unas pocas muy dispersas. Es lo que da el aspecto de polvo.
    return Math.pow(Math.random(), SPREAD_POWER) * (Math.random() < 0.5 ? 1 : -1);
  }

  function mix(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  // Velocidad angular según la distancia real al eje: rápido dentro,
  // lento fuera. Es lo que enrosca los brazos con el tiempo.
  function orbitSpeed(x, z) {
    return ORBIT_BASE + ORBIT_DIFF / (Math.sqrt(x * x + z * z) + ORBIT_SOFT);
  }

  function build() {
    total = STARS + BULGE + NEBULA + FIELD;

    var positions = new Float32Array(total * 3);
    var colors = new Float32Array(total * 3);
    var sizes = new Float32Array(total);
    var spins = new Float32Array(total);
    var seeds = new Float32Array(total);

    var i, p, c, t, theta, phi;
    var index = 0;

    /* --- Disco: los brazos espirales --- */
    for (i = 0; i < STARS; i++, index++) {
      p = index * 3;

      // Más densidad hacia el centro
      var radius = Math.pow(Math.random(), 1.7) * RADIUS;
      var branch = ((i % ARMS) / ARMS) * Math.PI * 2;
      var angle = branch + radius * SPIN;

      var spread = SPREAD * radius + 0.05;

      positions[p] = Math.cos(angle) * radius + offset() * spread;
      positions[p + 1] = offset() * spread * THICKNESS * 4;
      positions[p + 2] = Math.sin(angle) * radius + offset() * spread;

      // Gradiente: núcleo casi blanco → rosa → violeta en el borde
      t = radius / RADIUS;
      c = t < 0.5 ? mix(CORE, MID, t * 2) : mix(MID, EDGE, (t - 0.5) * 2);

      // El blending es aditivo: si el color va a tope, 60.000
      // partículas suman hasta blanco y se pierde la galaxia.
      // Se atenúa aquí y el núcleo ya satura solo por densidad.
      colors[p] = c[0] * BRIGHT;
      colors[p + 1] = c[1] * BRIGHT;
      colors[p + 2] = c[2] * BRIGHT;

      sizes[index] = 10 + Math.random() * 18;
      spins[index] = orbitSpeed(positions[p], positions[p + 2]);
      seeds[index] = Math.random();
    }

    /* --- Bulbo: el núcleo denso y caliente ---
       Una esfera achatada muy concentrada. Es lo que da el punto de
       luz del centro, que solo con el disco quedaba plano. */
    for (i = 0; i < BULGE; i++, index++) {
      p = index * 3;

      var br = Math.pow(Math.random(), 2.4) * 1.15;
      theta = Math.random() * Math.PI * 2;
      phi = Math.acos(2 * Math.random() - 1);

      positions[p] = br * Math.sin(phi) * Math.cos(theta);
      positions[p + 1] = br * Math.cos(phi) * 0.55;   // achatado
      positions[p + 2] = br * Math.sin(phi) * Math.sin(theta);

      c = mix(CORE, MID, Math.min(1, br / 1.15));
      colors[p] = c[0] * BRIGHT;
      colors[p + 1] = c[1] * BRIGHT;
      colors[p + 2] = c[2] * BRIGHT;

      sizes[index] = 8 + Math.random() * 14;
      spins[index] = orbitSpeed(positions[p], positions[p + 2]);
      seeds[index] = Math.random();
    }

    /* --- Nebulosas: polvo grande y tenue sobre los brazos ---
       Pocas partículas, muy anchas y con poquísimo color: al sumarse
       de forma aditiva tiñen el hueco entre estrellas y la galaxia
       deja de verse como puntos sueltos sobre negro. */
    for (i = 0; i < NEBULA; i++, index++) {
      p = index * 3;

      var nr = 0.4 + Math.pow(Math.random(), 1.2) * RADIUS;
      var nbranch = ((i % ARMS) / ARMS) * Math.PI * 2;
      var nangle = nbranch + nr * SPIN;
      var nspread = SPREAD * nr * 1.6 + 0.15;

      positions[p] = Math.cos(nangle) * nr + offset() * nspread;
      positions[p + 1] = offset() * nspread * THICKNESS * 3;
      positions[p + 2] = Math.sin(nangle) * nr + offset() * nspread;

      t = nr / RADIUS;
      c = t < 0.5 ? mix(CORE, MID, t * 2) : mix(MID, EDGE, (t - 0.5) * 2);

      // Muy por debajo del resto: son un velo, no estrellas
      colors[p] = c[0] * 0.085;
      colors[p + 1] = c[1] * 0.085;
      colors[p + 2] = c[2] * 0.085;

      sizes[index] = 90 + Math.random() * 150;
      spins[index] = orbitSpeed(positions[p], positions[p + 2]);
      seeds[index] = Math.random();
    }

    /* --- Estrellas lejanas de fondo, repartidas en una esfera ---
       Estas NO orbitan: son el cielo detrás, y si girasen con el disco
       delataría que todo es el mismo sistema de partículas. */
    for (i = 0; i < FIELD; i++, index++) {
      p = index * 3;

      theta = Math.random() * Math.PI * 2;
      phi = Math.acos(2 * Math.random() - 1);
      var dist = 14 + Math.random() * 16;

      positions[p] = dist * Math.sin(phi) * Math.cos(theta);
      positions[p + 1] = dist * Math.cos(phi);
      positions[p + 2] = dist * Math.sin(phi) * Math.sin(theta);

      var shade = (0.5 + Math.random() * 0.5) * BRIGHT;
      colors[p] = shade;
      colors[p + 1] = shade * 0.92;
      colors[p + 2] = shade;

      sizes[index] = 5 + Math.random() * 7;
      spins[index] = 0;
      seeds[index] = Math.random();
    }

    return {
      positions: positions,
      colors: colors,
      sizes: sizes,
      spins: spins,
      seeds: seeds
    };
  }

  /* ---------------------------------------------------------
     WebGL
     --------------------------------------------------------- */

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Galaxia — shader:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function attribute(name, data, size) {
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

    var location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  }

  function resize() {
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var width = Math.round(canvas.clientWidth * ratio);
    var height = Math.round(canvas.clientHeight * ratio);

    if (canvas.width === width && canvas.height === height) return;

    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }

  function render() {
    if (!running) return;

    resize();

    /* Deriva lenta de la cámara, más lo que arrastre el usuario.
       Mucho más suave que antes: ahora la galaxia gira sola en el
       shader, y sumar los dos giros a la velocidad de antes mareaba. */
    if (!dragging) {
      yaw += 0.0003 + yawVel;
      pitch += pitchVel;
      yawVel *= 0.94;
      pitchVel *= 0.94;
    }

    pitch = Math.max(-1.45, Math.min(1.45, pitch));

    // Suavizado exponencial: el zoom y el parallax persiguen su
    // objetivo en vez de saltar con cada evento de scroll o ratón
    distance += (targetDistance - distance) * 0.08;
    hoverX += (hoverTargetX - hoverX) * 0.06;
    hoverY += (hoverTargetY - hoverY) * 0.06;

    var aspect = canvas.width / canvas.height || 1;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);

    gl.uniformMatrix4fv(uProj, false, perspective(Math.PI / 4, aspect, 0.1, 100));
    gl.uniformMatrix4fv(uView, false, orbitView(distance, yaw + hoverX, pitch + hoverY));
    gl.uniform1f(uScale, canvas.height * POINT_SCALE);
    gl.uniform1f(uOpacity, opacity);
    gl.uniform1f(uTime, ((window.performance || Date).now() - startTime) / 1000);

    gl.drawArrays(gl.POINTS, 0, total);

    requestAnimationFrame(render);
  }

  /* ---------------------------------------------------------
     Arrastre
     Solo con ratón: en táctil, capturar el gesto secuestraría
     el scroll de la página. Ahí la galaxia gira sola.
     --------------------------------------------------------- */

  function bindDrag() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    canvas.addEventListener('pointerdown', function (event) {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener('pointerleave', function () {
      hoverTargetX = 0;
      hoverTargetY = 0;
    });

    canvas.addEventListener('pointermove', function (event) {
      if (!dragging) {
        // Sin arrastrar: la galaxia se asoma hacia el cursor
        var rect = canvas.getBoundingClientRect();
        hoverTargetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.5;
        hoverTargetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.28;
        return;
      }

      var dx = event.clientX - lastX;
      var dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      yaw += dx * 0.005;
      pitch += dy * 0.005;

      // se guarda como velocidad para que siga girando al soltar
      yawVel = dx * 0.0012;
      pitchVel = dy * 0.0012;
    });

    function release(event) {
      if (!dragging) return;
      dragging = false;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    }

    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  /* ---------------------------------------------------------
     API
     --------------------------------------------------------- */

  function init(target) {
    canvas = target;
    if (!canvas) return false;

    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false
    });

    if (!gl) {
      console.warn('Galaxia — este navegador no tiene WebGL2');
      return false;
    }

    var vertex = compile(gl.VERTEX_SHADER, VERT);
    var fragment = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vertex || !fragment) return false;

    program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Galaxia — enlace:', gl.getProgramInfoLog(program));
      return false;
    }

    gl.useProgram(program);

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    var data = build();
    attribute('aPos', data.positions, 3);
    attribute('aColor', data.colors, 3);
    attribute('aSize', data.sizes, 1);
    attribute('aSpin', data.spins, 1);
    attribute('aSeed', data.seeds, 1);

    uProj = gl.getUniformLocation(program, 'uProj');
    uView = gl.getUniformLocation(program, 'uView');
    uScale = gl.getUniformLocation(program, 'uScale');
    uOpacity = gl.getUniformLocation(program, 'uOpacity');
    uTime = gl.getUniformLocation(program, 'uTime');

    startTime = (window.performance || Date).now();

    // Aditivo: donde se acumulan partículas, se enciende
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(0, 0, 0, 0);

    bindDrag();
    return true;
  }

  // La llama la galería en cada frame de scroll
  function setVisibility(value) {
    opacity = value;

    var shouldRun = value > 0.01;
    if (shouldRun === running) return;

    running = shouldRun;
    canvas.style.pointerEvents = running ? 'auto' : 'none';

    if (running) requestAnimationFrame(render);
  }

  // 0 = lejos y pequeña · 1 = encima. La curva es ease-out quint:
  // se acerca rápido al principio y frena al final, que es lo que
  // hace que el zoom se sienta con peso en vez de lineal.
  function setZoom(value) {
    var t = Math.max(0, Math.min(1, value));
    var eased = 1 - Math.pow(1 - t, 5);
    targetDistance = FAR + (NEAR - FAR) * eased;
  }

  return { init: init, setVisibility: setVisibility, setZoom: setZoom };
})();
