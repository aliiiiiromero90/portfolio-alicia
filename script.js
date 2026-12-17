/* =========================================================
   Portfolio Alicia Romero Flores — interacciones
   ========================================================= */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Alto de pantalla que no cambia al aparecer y desaparecer la barra
     del navegador en móvil (eso daba saltos en lo que va con el
     scroll). En táctil solo se actualiza si cambia el ancho. */
  var stableViewH = (function () {
    var touch = window.matchMedia('(pointer: coarse)').matches;
    var w = window.innerWidth, h = window.innerHeight;
    return function () {
      if (!touch || window.innerWidth !== w) {
        w = window.innerWidth;
        h = window.innerHeight;
      }
      return h;
    };
  })();

  /* -------------------------------------------------------
     1. Rotador de titular ("diseñadora gráfica" → ...)
     ------------------------------------------------------- */
  /* Transición entre frases: "Cursor Scramble", la variación 01 de
     "Text Character Animations" de Codrops. Un cursor de bloque escribe
     la frase letra a letra, con unas cuantas letras al azar por delante
     (como si fuera adivinando), y cada letra se ilumina poco a poco
     según el cursor se aleja. Al acabar parpadea dos veces y se va. La
     frase que sale la borra el mismo cursor, de derecha a izquierda.
     La idea del cursor con letras al azar viene del panel de ayuda de
     SQNCR, de halfof8 (seq.halfof8.com).

     Adaptación del original:
       Copyright (c) 2009 - 2026 Codrops (https://codrops.com)
       Licencia MIT: se permite usar, copiar, modificar y distribuir
       este software siempre que se incluya este aviso de copyright y
       de permiso. Se entrega "tal cual", sin garantía de ningún tipo.
     Cambios: sin SplitText (las letras se separan aquí), una sola
     línea, cursor y letras al azar en el rosa de la frase, y borrado
     de la frase que sale. */
  function createScramble(items) {
    var GLYPHS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>=+*'.split('');
    function glyph() { return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]; }

    var S = {
      letter: 0.045,  // s por letra al escribir
      erase: 0.022,   // s por letra al borrar
      shuffle: 0.05,  // s entre una tanda de letras al azar y la siguiente
      guesses: 3,     // letras al azar por delante del cursor
      fade: 4,        // letras que tarda una letra nueva en verse del todo
      blink: 0.25,    // s apagado y encendido del cursor al despedirse
      blinks: 2
    };

    // Cada frase, separada en letras, con su cursor. Las letras van
    // ocultas a los lectores de pantalla, que leen la frase entera.
    var lines = items.map(function (item) {
      var text = item.textContent.trim();
      item.textContent = '';
      var sr = document.createElement('span');
      sr.className = 'rotator__sr';
      sr.textContent = text;
      var word = document.createElement('span');
      word.setAttribute('aria-hidden', 'true');
      var chars = text.split('').map(function (ch) {
        var c = document.createElement('span');
        c.className = 'rotator__char';
        c.textContent = ch;
        word.appendChild(c);
        return c;
      });
      var typer = document.createElement('span');
      typer.className = 'rotator__typer';
      typer.setAttribute('aria-hidden', 'true');
      var guesses = document.createElement('span');
      guesses.className = 'rotator__guesses';
      var cursor = document.createElement('span');
      cursor.className = 'rotator__cursor';
      typer.appendChild(guesses);
      typer.appendChild(cursor);
      item.appendChild(sr);
      item.appendChild(word);
      item.appendChild(typer);
      return { item: item, chars: chars, typer: typer, guesses: guesses, cursor: cursor,
               stops: [], head: -1, glyphs: [], last: -1, tl: null };
    });

    // Dónde va el cursor antes de cada letra, y después de la última
    function measure(L) {
      var base = L.item.getBoundingClientRect();
      L.stops = L.chars.map(function (c) {
        var r = c.getBoundingClientRect();
        return { x: r.left - base.left, y: r.top - base.top };
      });
      var last = L.chars[L.chars.length - 1].getBoundingClientRect();
      L.stops.push({ x: last.right - base.left, y: last.top - base.top });
    }

    function place(L) {
      var stop = L.stops[Math.min(L.head, L.chars.length)] || { x: 0, y: 0 };
      gsap.set(L.typer, { x: stop.x, y: stop.y });
    }

    // typing: las letras se iluminan detrás del cursor, con las letras
    // al azar delante. Si no, borra: quedan solo las de antes del cursor.
    function render(L, progress, typing) {
      var total = L.chars.length;
      var head = Math.max(0, Math.floor(progress));
      var now = gsap.ticker.time;
      var due = typing && now - L.last >= S.shuffle;
      if (head === L.head && !due) return;
      for (var i = 0; i < total; i++) {
        L.chars[i].style.opacity = typing
          ? Math.max(0, Math.min(1, (head - i) / S.fade))
          : (i < head ? 1 : 0);
      }
      if (due) {
        L.glyphs = [glyph(), glyph(), glyph()];
        L.last = now;
      }
      L.guesses.textContent = typing
        ? L.glyphs.slice(0, Math.min(S.guesses, Math.max(0, total - head))).join('')
        : '';
      L.head = head;
      place(L);
    }

    function start(L) {
      if (L.tl) L.tl.kill();
      measure(L);
      L.head = -1;
      L.last = -1;
      gsap.set(L.cursor, { opacity: 1 });
      gsap.set(L.typer, { autoAlpha: 1 });
      L.tl = gsap.timeline();
      return L.tl;
    }

    function type(index, done) {
      var L = lines[index];
      var total = L.chars.length;
      L.chars.forEach(function (c) { c.style.opacity = 0; });
      L.item.classList.add('is-active');
      var tl = start(L);
      var p = { head: 0 };
      render(L, 0, true);
      tl.to(p, {
        head: total + S.fade,
        duration: (total + S.fade) * S.letter,
        ease: 'none',
        onUpdate: function () { render(L, p.head, true); },
        onComplete: function () {
          L.chars.forEach(function (c) { c.style.opacity = ''; });
          L.guesses.textContent = '';
          L.head = total;
          place(L);
          if (done) done();
        }
      }, 0);
      // Al final de la frase el cursor parpadea y se va
      var end = total * S.letter;
      for (var i = 0; i < S.blinks; i++) {
        tl.set(L.cursor, { opacity: 0 }, end + S.blink * (2 * i + 1))
          .set(L.cursor, { opacity: 1 }, end + S.blink * (2 * i + 2));
      }
      tl.set(L.typer, { autoAlpha: 0 }, end + S.blink * (2 * S.blinks + 1));
    }

    // El cursor aparece al final, parpadea una vez y borra la frase
    function erase(index, done) {
      var L = lines[index];
      var total = L.chars.length;
      var tl = start(L);
      var p = { head: total };
      render(L, total, false);
      tl.set(L.cursor, { opacity: 0 }, S.blink)
        .set(L.cursor, { opacity: 1 }, S.blink * 2)
        .to(p, {
          head: 0,
          duration: total * S.erase,
          ease: 'none',
          onUpdate: function () { render(L, p.head, false); },
          onComplete: function () {
            gsap.set(L.typer, { autoAlpha: 0 });
            L.item.classList.remove('is-active');
            L.chars.forEach(function (c) { c.style.opacity = ''; });
            if (done) done();
          }
        }, S.blink * 2.4);
    }

    return { type: type, erase: erase };
  }

  function initRotator() {
    var rotator = document.getElementById('rotator');
    if (!rotator) return;

    var items = Array.prototype.slice.call(rotator.querySelectorAll('.rotator__item'));
    if (items.length < 2 || reduceMotion) return;

    var index = 0;
    var fx = window.gsap ? createScramble(items) : null;

    // Sin GSAP, el cambio sencillo de siempre (CSS)
    if (!fx) {
      setInterval(function () {
        var current = items[index];
        index = (index + 1) % items.length;
        current.classList.remove('is-active');
        current.classList.add('is-leaving');
        items[index].classList.add('is-active');
        setTimeout(function () { current.classList.remove('is-leaving'); }, 550);
      }, 2600);
      return;
    }

    rotator.classList.add('rotator--fx');

    // Solo se anima con el inicio a la vista y la pestaña delante
    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }).observe(rotator);
    }

    var busy = false;
    function swap() {
      if (busy || !visible || document.hidden) return;
      busy = true;
      var current = index;
      index = (index + 1) % items.length;
      fx.erase(current, function () {
        fx.type(index, function () { busy = false; });
      });
    }

    setInterval(swap, 4200);   // ms por frase: ~1,7 s de borrar y escribir, y el resto quieta
  }

  /* -------------------------------------------------------
     2. Avatar: alien ↔ foto real
        hover en desktop, tap en táctil
     ------------------------------------------------------- */
  function initAvatar() {
    var avatar = document.getElementById('avatar');
    if (!avatar) return;

    var canHover = window.matchMedia('(hover: hover)').matches;

    if (canHover) {
      avatar.addEventListener('mouseenter', function () {
        avatar.classList.add('is-flipped');
      });
      avatar.addEventListener('mouseleave', function () {
        avatar.classList.remove('is-flipped');
      });
    }

    avatar.addEventListener('click', function () {
      avatar.classList.toggle('is-flipped');
    });
  }

  /* -------------------------------------------------------
     3. Mis trabajos — revelado de imágenes con el scroll

        Las imágenes van apiladas dentro del marco fijo. La de encima
        se recorta de abajo hacia arriba (`clip-path: inset`) para ir
        descubriendo la siguiente, sincronizado con los paneles de
        texto que pasan por la izquierda.

        Sin GSAP ni Lenis: reescribir el scroll de la página entera
        rompería el apilado de secciones y la galería 3D, que dependen
        del scroll nativo. Aquí basta un bucle de rAF sobre la
        posición de cada panel.
     ------------------------------------------------------- */
  function initWorksReveal() {
    var scroller = document.getElementById('works-scroll');
    if (!scroller) return;

    var panels = Array.prototype.slice.call(scroller.querySelectorAll('.works__panel'));
    var images = Array.prototype.slice.call(scroller.querySelectorAll('.works__img'));
    if (panels.length < 2 || images.length < 2) return;

    // Con movimiento reducido se quedan apiladas sin recorte: se ve la
    // última, que es un estado válido y legible
    if (reduceMotion) return;

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function frame() {
      var viewportH = stableViewH();

      panels.forEach(function (panel, i) {
        // La última imagen no se recorta nunca: es el fondo del stack
        if (i >= images.length - 1) return;

        var rect = panel.getBoundingClientRect();

        /* Progreso del panel a través de la pantalla: 0 cuando su
           borde inferior toca el borde inferior de la ventana, 1
           cuando ya lo ha cruzado del todo por arriba. */
        var travel = rect.height || viewportH;
        var progress = clamp((viewportH - rect.bottom) / travel, 0, 1);

        // De `inset(0)` (imagen entera) a `inset(0 0 100%)` (oculta),
        // recortando desde abajo — igual que el demo de referencia
        images[i].style.clipPath =
          'inset(0px 0px ' + (progress * 100).toFixed(2) + '%)';
      });
    }

    var pending = 0;

    function request() {
      if (pending) window.cancelAnimationFrame(pending);
      pending = window.requestAnimationFrame(function () {
        pending = 0;
        frame();
      });
    }

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);

    frame();
  }

  /* -------------------------------------------------------
     3b. Logos de experiencia
         Si el archivo del logo no existe todavía, se retira la
         imagen y queda la inicial sobre el círculo violeta.
     ------------------------------------------------------- */
  function initExperienceLogos() {
    var logos = document.querySelectorAll('.exp-card__logo img');

    Array.prototype.forEach.call(logos, function (image) {
      function drop() {
        if (image.parentNode) image.parentNode.removeChild(image);
      }

      if (image.complete && image.naturalWidth === 0) {
        drop();
        return;
      }
      image.addEventListener('error', drop);
    });
  }

  /* -------------------------------------------------------
     3c. Altura reservada de las tarjetas de experiencia

         El panel crece en posición absoluta al hacer hover, así
         que la tarjeta debe reservar de antemano la altura del
         panel más alto. Se mide desplegándolos sin transición.
     ------------------------------------------------------- */
  function initExperienceHeights() {
    var timeline = document.querySelector('.timeline');
    if (!timeline) return;

    // En táctil los paneles ya van desplegados y en flujo normal
    if (!window.matchMedia('(hover: hover)').matches) return;

    var panels = Array.prototype.slice.call(timeline.querySelectorAll('.exp-card__panel'));
    if (!panels.length) return;

    function measure() {
      var tallest = 0;

      panels.forEach(function (panel) {
        var detail = panel.querySelector('.exp-card__detail');
        if (!detail) return;

        var previous = detail.style.cssText;
        detail.style.transition = 'none';
        detail.style.gridTemplateRows = '1fr';
        detail.style.opacity = '1';

        tallest = Math.max(tallest, panel.offsetHeight);

        detail.style.cssText = previous;
      });

      timeline.style.setProperty('--exp-card-h', Math.ceil(tallest) + 16 + 'px');
    }

    var timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(measure, 150);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }

    measure();
  }

  /* -------------------------------------------------------
     3d. Botones con destellos

         Las 12 partículas se generan aquí en vez de repetirlas
         en el HTML: son el mismo SVG doce veces por botón y
         solo cambian las variables CSS de posición y ritmo.
     ------------------------------------------------------- */
  /* -------------------------------------------------------
     4. Scroll reveal
     ------------------------------------------------------- */
  function initReveal() {
    var targets = document.querySelectorAll('.reveal');
    if (!targets.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(targets, function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });

    Array.prototype.forEach.call(targets, function (el) {
      observer.observe(el);
    });
  }

  /* -------------------------------------------------------
     5. Header: sombra al hacer scroll + enlace activo
     ------------------------------------------------------- */
  function initHeader() {
    var header = document.getElementById('site-header');
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav__link'));

    var sections = links
      .map(function (link) {
        var id = link.getAttribute('href');
        return id && id.charAt(0) === '#' ? document.querySelector(id) : null;
      })
      .filter(Boolean);

    var ticking = false;

    function update() {
      if (header) {
        // El menú va siempre oscuro: solo cambia al despegarse de arriba
        header.classList.toggle('is-stuck', window.scrollY > 8);
      }

      if (sections.length) {
        var probe = window.scrollY + window.innerHeight * 0.35;
        var currentId = null;

        sections.forEach(function (section) {
          if (section.offsetTop <= probe) currentId = section.id;
        });

        links.forEach(function (link) {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + currentId);
        });
      }

      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    update();
  }

  /* -------------------------------------------------------
     6. Parallax suave de los blobs del hero
     ------------------------------------------------------- */
  function initBlobParallax() {
    if (reduceMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var hero = document.querySelector('.hero');
    if (!hero) return;

    var blobs = hero.querySelectorAll('.hero__blob');
    if (!blobs.length) return;

    hero.addEventListener('mousemove', function (event) {
      var rect = hero.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - 0.5;
      var y = (event.clientY - rect.top) / rect.height - 0.5;

      Array.prototype.forEach.call(blobs, function (blob, i) {
        var depth = (i + 1) * 18;
        blob.style.translate = (x * depth).toFixed(1) + 'px ' + (y * depth).toFixed(1) + 'px';
      });
    });

    hero.addEventListener('mouseleave', function () {
      Array.prototype.forEach.call(blobs, function (blob) {
        blob.style.translate = '';
      });
    });
  }

  /* -------------------------------------------------------
     6a2. El avatar persigue el ratón, solo en el hero

         Mismo patrón que el parallax de los blobs (posición del
         ratón relativa al hero, en −0.5..0.5), pero con recorrido
         mayor y una transición CSS propia en vez de seguir 1:1: así
         el avatar LLEGA con un pequeño retraso suave en vez de
         saltar con el ratón, que es lo que lo hace sentir fluido.
     ------------------------------------------------------- */
  function initAvatarFollow() {
    if (reduceMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var hero = document.querySelector('.hero');
    if (!hero) return;

    var follow = document.getElementById('avatarFollow');
    if (!follow) return;

    /* Recorrido máximo del avatar. x/y del ratón caen en −0.5..0.5,
       así que la amplitud es el doble del desplazamiento real.
       En vertical va más corto que en horizontal: con el hero
       centrado y compacto, ±65px de bajada llegaba a pisar el
       título que tiene justo debajo. */
    var AMPLITUDE_X = 130;
    var AMPLITUDE_Y = 46;

    var targetX = 0, targetY = 0;   // a dónde apunta el ratón
    var currentX = 0, currentY = 0; // dónde está el avatar ahora
    var running = false;
    var idleTimer = null;

    // Si el ratón se queda quieto (sin salir del hero) 600ms, el
    // avatar suelta el objetivo y vuelve solo al centro
    function scheduleIdleReturn() {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(function () {
        targetX = 0;
        targetY = 0;
        start();
      }, 600);
    }

    /* Interpolación en bucle en vez de una transición CSS: la
       transición arrancaba de cero en cada `mousemove`, así que el
       avatar siempre iba medio segundo por detrás y parecía derivar
       solo. Persiguiendo la posición cada frame, se siente pegado al
       ratón pero con inercia. */
    function loop() {
      currentX += (targetX - currentX) * 0.09;
      currentY += (targetY - currentY) * 0.09;

      follow.style.setProperty('--fx', currentX.toFixed(2) + 'px');
      follow.style.setProperty('--fy', currentY.toFixed(2) + 'px');

      // Se para al llegar: nada de un rAF eterno consumiendo batería
      if (Math.abs(targetX - currentX) < 0.1 && Math.abs(targetY - currentY) < 0.1) {
        running = false;
        return;
      }
      window.requestAnimationFrame(loop);
    }

    function start() {
      if (running) return;
      running = true;
      window.requestAnimationFrame(loop);
    }

    hero.addEventListener('mousemove', function (event) {
      var rect = hero.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - 0.5;
      var y = (event.clientY - rect.top) / rect.height - 0.5;

      targetX = x * AMPLITUDE_X;
      targetY = y * AMPLITUDE_Y;
      start();
      scheduleIdleReturn();
    });

    hero.addEventListener('mouseleave', function () {
      window.clearTimeout(idleTimer);
      targetX = 0;
      targetY = 0;
      start();
    });
  }

  /* -------------------------------------------------------
     6b. Galería 3D en scroll

         La onda seno es posición: desplaza cada pieza en
         horizontal y en profundidad, y la columna serpentea.
         Eso es estático, se calcula una vez por tamaño.

         Lo que anima es el giro: la pieza entra por abajo
         volcada (rotateX 70–120°, rotateY/Z ±20°) y llega
         plana al centro de la pantalla. De ahí hacia arriba se
         queda plana; al subir el scroll el giro se deshace solo.

         Sin GSAP ni Lenis: un único bucle de requestAnimationFrame.
     ------------------------------------------------------- */
  function initRotoGallery() {
    var gallery = document.getElementById('roto-gallery');
    if (!gallery) return;

    var items = Array.prototype.slice.call(gallery.querySelectorAll('.roto__item'));
    if (!items.length) return;

    var mark = document.getElementById('roto-mark');
    var captionLayer = document.getElementById('roto-captions');
    var cta = document.getElementById('roto-cta');

    // La galaxia sustituye a la imagen del último titular
    var galaxyCanvas = document.getElementById('roto-galaxy');
    var galaxyReady = false;

    if (galaxyCanvas && window.AliciaGalaxy) {
      galaxyReady = window.AliciaGalaxy.init(galaxyCanvas);
    }

    if (reduceMotion) return;

    /* Alto de pantalla estable, como en el scroll apilado: en móvil la
       barra del navegador cambia el alto de la ventana al hacer scroll,
       el centro de la pantalla se movía 40px de golpe y la línea de
       titulares y las piezas daban un salto. En táctil solo se vuelve a
       medir al cambiar el ancho (girar el móvil). */
    var touch = window.matchMedia('(pointer: coarse)').matches;
    var stableW = window.innerWidth;
    var stableH = window.innerHeight;
    function viewH() {
      if (!touch || window.innerWidth !== stableW) {
        stableW = window.innerWidth;
        stableH = window.innerHeight;
      }
      return stableH;
    }

    // Giro de partida de cada pieza. Aleatorio pero determinista:
    // el mismo índice da siempre el mismo valor, así no cambia
    // entre recargas ni al redimensionar.
    function pseudoRandom(seed) {
      var x = Math.sin(seed * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    }

    var finale = document.getElementById('roto-finale');
    var titles = mark ? Array.prototype.slice.call(mark.querySelectorAll('.roto__title')) : [];
    var separators = mark ? Array.prototype.slice.call(mark.querySelectorAll('.roto__sep')) : [];
    var captions = captionLayer
      ? Array.prototype.slice.call(captionLayer.querySelectorAll('.roto__caption'))
      : [];

    // La onda del original es `sin(i * 0.45)`. Con 20 piezas oscila a
    // ambos lados; con 5 se quedaría toda desviada a la derecha, así
    // que se centra el índice y la columna serpentea simétrica.
    var middle = (items.length - 1) / 2;

    var config = items.map(function (item, i) {
      return {
        el: item,
        box: item.querySelector('.roto__box'),
        rotX: 70 + pseudoRandom(i + 1) * 50,        // 70° – 120°
        rotY: -20 + pseudoRandom(i + 7) * 40,       // −20° – 20°
        rotZ: -20 + pseudoRandom(i + 13) * 40,      // −20° – 20°
        wave: Math.sin((i - middle) * 0.45)
      };
    });

    // Centro de cada titular dentro de la línea, para poder centrarlo
    var titleCenters = [];

    function measure() {
      // Desplazamiento horizontal máximo: 20% del ancho de ventana
      var amplitude = window.innerWidth * 0.2;

      config.forEach(function (entry) {
        entry.el.style.transform =
          'translate3d(' + (entry.wave * amplitude).toFixed(1) + 'px, 0, 0)';
      });

      titleCenters = titles.map(function (title) {
        return title.offsetLeft + title.offsetWidth / 2;
      });
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function frame() {
      var viewportH = viewH();
      var viewportCenter = viewportH / 2;

      // Índice continuo: 2 = la tercera pieza está recta y centrada,
      // 2.5 = a medio camino entre la tercera y la cuarta.
      var centers = [];

      /* Primero se leen TODAS las posiciones y después se escriben los
         giros. Antes se leía una, se giraba, se leía la siguiente...: cada
         lectura después de una escritura obliga al navegador a recalcular
         la página entera, cinco veces por fotograma. En el móvil eso no
         daba tiempo y el scroll iba a saltos. */
      var rects = config.map(function (entry) { return entry.el.getBoundingClientRect(); });
      var runway = finale ? finale.offsetHeight : 0;

      config.forEach(function (entry, i) {
        var rect = rects[i];
        centers[i] = rect.top + rect.height / 2 - viewportCenter;

        // Fuera de pantalla con margen: no gastamos cálculo
        if (rect.bottom < -viewportH || rect.top > viewportH * 2) return;

        // Mismo tramo que el original: de `top bottom+=20%`
        // a `bottom top-=20%`.
        var start = viewportH * 1.2;
        var end = -viewportH * 0.2 - rect.height;
        var progress = clamp((start - rect.top) / (start - end), 0, 1);

        // rotationX → −rotationX. Queda plana justo en el centro.
        var turn = 1 - progress * 2;

        // Se aleja 50px justo cuando está recta
        var z = Math.sin(progress * Math.PI) * -50;

        entry.box.style.transform =
          'translateZ(' + z.toFixed(1) + 'px)' +
          ' rotateX(' + (entry.rotX * turn).toFixed(2) + 'deg)' +
          ' rotateY(' + (entry.rotY * turn).toFixed(2) + 'deg)' +
          ' rotateZ(' + (entry.rotZ * turn).toFixed(2) + 'deg)';
      });

      var index = resolveIndex(centers);
      var last = config.length - 1;

      // Progreso del cierre: 0 cuando la última pieza queda centrada,
      // 1 al final del tramo extra. centers[last] ya es la distancia
      // al centro de pantalla, y se vuelve negativa al pasar de largo.
      var closing = runway ? clamp(-centers[last] / runway, 0, 1) : 0;

      // Durante el cierre el titular se queda quieto en el último
      moveMark(closing > 0 ? last : index, closing);
      fadeCaptions(index, closing, last);
      fadeTitles(closing);
      runFinale(closing, last);
    }

    /* --- El cierre, por fases ---
       0.00 – 0.18  el titular se planta, los demás se apagan
       0.05 – 1.00  la galaxia entra y se acerca con el scroll
       0.62 – 0.92  aparece el botón                              */
    function runFinale(closing, last) {
      var appear = clamp(closing / 0.28, 0, 1);

      // Se cambia nada más arrancar el cierre, mientras la galaxia
      // aún está apagada: hacerlo más tarde daría un salto de color
      // sobre el fondo ya brillante.
      if (mark && mark.parentElement) {
        mark.parentElement.classList.toggle('is-final', closing > 0.02);
      }

      if (galaxyReady) {
        galaxyCanvas.style.opacity = appear.toFixed(3);
        window.AliciaGalaxy.setVisibility(appear);
        window.AliciaGalaxy.setZoom(closing);
      }

      if (cta) {
        var button = clamp((closing - 0.62) / 0.3, 0, 1);
        cta.style.opacity = button.toFixed(3);
        cta.style.transform = 'translateY(' + ((1 - button) * 18).toFixed(1) + 'px)';
      }

      // Ya no hay pieza: su sitio lo ocupa la galaxia
      var lastBox = config[last].box;
      if (lastBox) {
        lastBox.style.opacity = (1 - clamp(closing / 0.12, 0, 1)).toFixed(3);
      }
    }

    // Los titulares anteriores se apagan y queda solo el último
    function fadeTitles(closing) {
      var fade = clamp(closing / 0.18, 0, 1);
      var lastTitle = titles.length - 1;

      titles.forEach(function (title, i) {
        if (i === lastTitle) return;
        title.style.opacity = (1 - fade).toFixed(3);
      });

      separators.forEach(function (separator) {
        separator.style.opacity = ((1 - fade) * 0.55).toFixed(3);
      });
    }

    // Convierte las distancias al centro en un índice fraccionario.
    // Fuera de rango extrapola, para que la línea entre y salga
    // de pantalla en vez de quedarse pegada al primer o último título.
    function resolveIndex(centers) {
      var last = centers.length - 1;

      if (centers[0] >= 0) {
        var firstGap = centers[1] - centers[0];
        return firstGap ? -centers[0] / firstGap : 0;
      }

      for (var i = 0; i < last; i++) {
        if (centers[i] <= 0 && centers[i + 1] >= 0) {
          var gap = centers[i + 1] - centers[i];
          return gap ? i + (-centers[i] / gap) : i;
        }
      }

      var lastGap = centers[last] - centers[last - 1];
      return lastGap ? last + (-centers[last] / lastGap) : last;
    }

    /* Centro del titular para un índice fraccionario. Antes era una
       recta entre cada par de titulares: como unos son más largos que
       otros, la velocidad de la línea cambiaba de golpe cada vez que una
       foto pasaba por el centro, y el desplazamiento se notaba a
       trompicones. Ahora es una curva suave que pasa por los mismos
       puntos (interpolación cúbica monótona): la velocidad cambia poco
       a poco y cada titular sigue quedando centrado con su foto. */
    function smoothCenter(index) {
      var y = titleCenters;
      var n = y.length;
      if (n < 2) return y[0] || 0;
      var last = n - 1;

      // Pendientes en cada titular (Fritsch–Carlson, paso 1)
      var d = [], m = [];
      for (var k = 0; k < last; k++) d.push(y[k + 1] - y[k]);
      m[0] = d[0];
      // Pendiente 0 en el último: la línea frena suavemente hasta
      // posarse en "Hay más ahí fuera", donde se queda durante el
      // cierre, en vez de pararse en seco
      m[last] = 0;
      for (var j = 1; j < last; j++) {
        m[j] = d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2;
      }
      for (var q = 0; q < last; q++) {
        if (!d[q]) { m[q] = m[q + 1] = 0; continue; }
        var a = m[q] / d[q], b = m[q + 1] / d[q], h = a * a + b * b;
        if (h > 9) {
          var t = 3 / Math.sqrt(h);
          m[q] = t * a * d[q];
          m[q + 1] = t * b * d[q];
        }
      }

      // Fuera del recorrido, en línea recta con la misma pendiente
      if (index <= 0) return y[0] + m[0] * index;
      if (index >= last) return y[last] + m[last] * (index - last);

      var i = Math.floor(index), s = index - i;
      var s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * m[i] +
             (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * m[i + 1];
    }

    function moveMark(index, closing) {
      if (!mark || !titleCenters.length) return;

      var target = smoothCenter(index);

      var x = window.innerWidth / 2 - target;

      // En el cierre el titular sube y encoge, y deja el centro
      // libre para la galaxia. Ease-out cúbico: arranca decidido
      // y se posa, en vez de llegar de golpe.
      var lift = clamp((closing - 0.06) / 0.34, 0, 1);
      var eased = 1 - Math.pow(1 - lift, 3);

      // 0.28 y no 0.355: acaba centrado sobre el 22% de la pantalla en
      // vez del 14%, que lo dejaba pegado al borde superior sin aire.
      var y = -eased * viewH() * 0.28;
      var scale = 1 - eased * 0.6;

      // El origen va sobre el titular activo: si se escalara desde el
      // centro de la línea (que mide varios miles de px), el texto se
      // saldría de pantalla al encoger.
      markGoal = { x: x, y: y, s: scale };
      if (!markNow) {
        markNow = { x: x, y: y, s: scale };
        paintMark();
      }
      if (!markLoop) markLoop = window.requestAnimationFrame(stepMark);
    }

    /* La línea de titulares persigue su sitio con un poco de suavizado
       en vez de saltar a él. El scroll del móvil (y la rueda del ratón)
       llega a tirones; colocándola de golpe en cada evento, los
       titulares avanzaban dando saltos. Así se deslizan. */
    var markNow = null, markGoal = null, markLoop = 0, markTime = 0;
    // Constante de tiempo del suavizado, en segundos. Se calcula con el
    // tiempo real entre fotogramas: si el móvil va a 30 fps en vez de a
    // 60, la línea avanza lo mismo por segundo y no a saltos.
    var MARK_TAU = 0.085;

    function paintMark() {
      // El origen va sobre el titular activo (ver arriba): sale de la x
      var origin = window.innerWidth / 2 - markNow.x;
      mark.style.transformOrigin = origin.toFixed(1) + 'px 50%';
      mark.style.transform =
        'translate3d(' + markNow.x.toFixed(1) + 'px, ' + markNow.y.toFixed(1) + 'px, 0)' +
        ' scale(' + markNow.s.toFixed(4) + ')';
    }

    function stepMark(now) {
      markLoop = 0;
      var dt = markTime ? Math.min(0.1, (now - markTime) / 1000) : 1 / 60;
      markTime = now;
      var ease = 1 - Math.exp(-dt / MARK_TAU);
      var dx = markGoal.x - markNow.x;
      var dy = markGoal.y - markNow.y;
      var ds = markGoal.s - markNow.s;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3 && Math.abs(ds) < 0.0005) {
        markNow.x = markGoal.x; markNow.y = markGoal.y; markNow.s = markGoal.s;
        markTime = 0;
        paintMark();
        return;
      }
      markNow.x += dx * ease;
      markNow.y += dy * ease;
      markNow.s += ds * ease;
      paintMark();
      markLoop = window.requestAnimationFrame(stepMark);
    }

    // El descriptor solo se ve cuando su pieza está prácticamente recta.
    // El último se queda durante todo el cierre, hasta que sale el botón.
    function fadeCaptions(index, closing, last) {
      captions.forEach(function (caption, i) {
        var visible = clamp(1 - Math.abs(i - index) * 2.4, 0, 1);

        if (i === last && closing > 0) {
          visible = 1 - clamp((closing - 0.62) / 0.25, 0, 1);
        }

        caption.style.opacity = visible.toFixed(3);
        caption.style.transform = 'translateY(' + ((1 - visible) * 10).toFixed(1) + 'px)';
      });
    }

    var pendingFrame = 0;

    // Cancelar y volver a pedir, en vez de un booleano de guarda: así
    // no existe el estado "pedido pero nunca servido", que dejaba la
    // galería congelada si un frame se perdía o lanzaba.
    function request() {
      if (pendingFrame) window.cancelAnimationFrame(pendingFrame);

      pendingFrame = window.requestAnimationFrame(function () {
        pendingFrame = 0;
        frame();
      });
    }

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', function () {
      measure();
      request();
    });

    // Los centros de los titulares dependen del ancho real del texto, y
    // ese ancho cambia cuando entra la tipografía o cambia el viewport.
    // Medir solo al arrancar deja los centros desfasados y el titular
    // no queda centrado. Observar la línea lo corrige solo.
    if ('ResizeObserver' in window) {
      var trackObserver = new ResizeObserver(function () {
        measure();
        request();
      });
      if (mark) trackObserver.observe(mark);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measure();
        request();
      });
    }

    measure();
    frame();
  }

  /* -------------------------------------------------------
     7. Scroll apilado
        Cada sección queda fija y la siguiente se superpone.

        El truco: una sección más alta que la ventana no puede
        llevar `top: 0`, porque se quedaría clavada nada más
        entrar y su parte inferior sería inalcanzable. Por eso
        el top es min(0, alturaVentana - altoSección): la sección
        se desplaza con normalidad hasta que su borde inferior
        toca el de la ventana, y ahí se queda fija.
     ------------------------------------------------------- */
  function initStackedScroll() {
    var sections = Array.prototype.slice.call(document.querySelectorAll('.stack-section'));
    if (!sections.length) return;

    if (reduceMotion) {
      sections.forEach(function (section) {
        section.style.position = 'relative';
        section.style.top = 'auto';
      });
      return;
    }

    /* Alto de pantalla estable. En móvil la barra del navegador se
       esconde y reaparece al hacer scroll, y cada vez cambia el alto de
       la ventana: recalcular el `top` en ese momento movía de golpe la
       sección que estaba fija (los saltos de "Mi formación"). En
       pantallas táctiles solo se vuelve a medir si cambia el ancho
       (girar el móvil); en ordenador, siempre. */
    var touch = window.matchMedia('(pointer: coarse)').matches;
    var lastWidth = window.innerWidth;
    var stableH = window.innerHeight;

    function layout() {
      var viewportH = stableH;

      sections.forEach(function (section) {
        // Un `top` negativo solo es seguro en sticky. Si el CSS ha
        // pisado el position (por orden de cascada), en relative ese
        // top arrastraría la sección hacia arriba y taparía la página.
        if (window.getComputedStyle(section).position !== 'sticky') {
          section.style.top = '';
          return;
        }

        var height = section.offsetHeight;
        section.style.top = Math.min(0, viewportH - height) + 'px';
      });
    }

    var resizeTimer;
    window.addEventListener('resize', function () {
      if (touch && window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      stableH = window.innerHeight;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 150);
    });

    // Imágenes y fuentes cambian la altura al cargar: recalcular
    if ('ResizeObserver' in window) {
      var observer = new ResizeObserver(function () {
        layout();
      });
      sections.forEach(function (section) {
        observer.observe(section);
      });
    }

    window.addEventListener('load', layout);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(layout);
    }

    layout();
  }

  /* -------------------------------------------------------
     Volver arriba
     ------------------------------------------------------- */
  function initToTop() {
    var button = document.getElementById('to-top');
    if (!button) return;

    var intro = document.getElementById('intro');

    /* Durante la intro el scroll ya pasa de una pantalla (la fase 1 se
       recorre bajando), así que este botón se encendía encima del
       vídeo, justo sobre el de "saltar intro", que ocupa esa misma
       esquina. Mientras la intro siga en pantalla, no se muestra. */
    function introEnPantalla() {
      return !!intro && document.body.contains(intro) && intro.style.display !== 'none';
    }

    function update() {
      var procede = window.scrollY > window.innerHeight && !introEnPantalla();
      button.classList.toggle('is-visible', procede);
    }

    button.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* -------------------------------------------------------
     Imagen que rebota por la sección de contacto

     Rebote clásico tipo salvapantallas: velocidad constante y
     reflexión al tocar cada borde de la sección. Va por `translate`
     (no `top`/`left`) para que el navegador lo resuelva en la capa
     de composición y no recalcule layout en cada frame.
     ------------------------------------------------------- */
  function initContactFloater() {
    var floater = document.getElementById('contact-floater');
    if (!floater) return;

    var section = floater.parentNode;

    // Sin movimiento: se queda quieta en una esquina, que es un
    // estado válido y no molesta la lectura
    if (reduceMotion) return;

    var x = 0, y = 0;
    var vx = 0.42, vy = 0.33;   // px por milisegundo
    var angle = 0;
    var spin = 0.014;           // grados por milisegundo (~5 s por vuelta)
    var maxX = 0, maxY = 0;
    var last = 0;
    var frameId = 0;

    function measure() {
      maxX = Math.max(0, section.clientWidth - floater.offsetWidth);
      maxY = Math.max(0, section.clientHeight - floater.offsetHeight);
      // Si la sección encoge, la imagen puede quedar fuera
      x = Math.min(x, maxX);
      y = Math.min(y, maxY);
    }

    function step(now) {
      if (!last) last = now;
      // Acotado: al volver de una pestaña en segundo plano el salto
      // sería de segundos y la imagen aparecería teletransportada
      var dt = Math.min(now - last, 32);
      last = now;

      x += vx * dt;
      y += vy * dt;

      if (x <= 0) { x = 0; vx = Math.abs(vx); }
      else if (x >= maxX) { x = maxX; vx = -Math.abs(vx); }

      if (y <= 0) { y = 0; vy = Math.abs(vy); }
      else if (y >= maxY) { y = maxY; vy = -Math.abs(vy); }

      /* Sentido constante. Probé a invertirlo en cada rebote, pero con
         un rebote cada pocos segundos el ángulo nunca pasaba de ±45°:
         se leía como un temblor, no como que gire. Girando siempre
         igual acumula vuelta y sí se nota. */
      angle = (angle + spin * dt) % 360;

      floater.style.setProperty('--fx', x.toFixed(1) + 'px');
      floater.style.setProperty('--fy', y.toFixed(1) + 'px');
      floater.style.setProperty('--fr', angle.toFixed(2) + 'deg');

      frameId = window.requestAnimationFrame(step);
    }

    function start() {
      measure();
      // Arranque en un punto al azar: si no, siempre sale de la misma
      // esquina y con la misma trayectoria
      x = Math.random() * maxX;
      y = Math.random() * maxY;
      if (Math.random() < 0.5) vx = -vx;
      if (Math.random() < 0.5) vy = -vy;

      last = 0;
      frameId = window.requestAnimationFrame(step);
    }

    // Se para cuando la pestaña no se ve: no tiene sentido gastar
    // frames en una animación que nadie está mirando
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (!frameId) {
        last = 0;
        frameId = window.requestAnimationFrame(step);
      }
    });

    window.addEventListener('resize', measure);

    if (floater.complete) start();
    else floater.addEventListener('load', start);
  }

  /* -------------------------------------------------------
     Manifiesto del hero: texto grande que sube línea a línea
     y se ondula con la velocidad del scroll

     Inspirado en el demo de Codrops "Responsive and Accessible
     WebGL Text" (Three.js + Troika). Aquí sin WebGL: el texto sigue
     siendo HTML de verdad y la onda la hace un filtro SVG
     (#fx-wave en index.html), así no hay librerías nuevas y no hay
     que sincronizar un canvas con las secciones apiladas.

       1. Cada párrafo se parte en líneas (según cómo caiga el texto
          a ese ancho) y cada línea sube desde abajo al entrar en
          pantalla, y vuelve a esconderse al salir, como en el demo.
       2. La velocidad del scroll, suavizada (lerp 0.15, el mismo
          factor del demo), mueve la intensidad de la onda y el leve
          desdoble del canal rojo. Quieto = filtro quitado del todo,
          para que el texto se vea nítido y no cueste nada.
     ------------------------------------------------------- */
  /* Qué textos se parten en líneas que suben al entrar: los párrafos
     del hero y cualquier elemento con el atributo `data-split` (los
     textos de "Mis trabajos"). */
  var SPLIT_SELECTOR = '.manifesto__p, [data-split]';

  function initManifesto() {
    var paragraphs = Array.prototype.slice.call(document.querySelectorAll(SPLIT_SELECTOR));
    if (!paragraphs.length || reduceMotion) return;

    // Copia del HTML original de cada párrafo: al cambiar el ancho de
    // la ventana se vuelve a partir desde aquí, no desde las líneas
    var originals = paragraphs.map(function (p) { return p.innerHTML; });
    var BREAK = {};   // marca de <br> dentro de la lista de palabras

    /* Palabras sueltas. Cada palabra es una lista de trozos con su
       marca de <strong>: así "UX/UI" en negrita + "," normal siguen
       siendo UNA palabra ("UX/UI,") y no se cuela un espacio antes
       de la coma. `state.glue` dice si el texto anterior terminó sin
       espacio, es decir, si lo siguiente va pegado. */
    function collectWords(node, strong, out, state) {
      Array.prototype.forEach.call(node.childNodes, function (child) {
        if (child.nodeType === 3) {
          var text = child.textContent;
          var tokens = text.split(/\s+/);
          tokens.forEach(function (token, i) {
            if (!token) return;
            var part = { text: token, strong: strong };
            if (i === 0 && state.glue && out.length) {
              out[out.length - 1].push(part);
            } else {
              out.push([part]);
            }
          });
          if (text.length) state.glue = !/\s$/.test(text);
        } else if (child.tagName === 'BR') {
          // Salto de línea forzado ("Solbyte<br>Desarrollo de…"): se
          // guarda como marca y la línea se corta ahí
          out.push(BREAK);
          state.glue = false;
        } else if (child.nodeType === 1) {
          collectWords(child, strong || child.tagName === 'STRONG', out, state);
        }
      });
      return out;
    }

    function makeWord(parts) {
      var el = document.createElement('span');
      el.className = 'm-word';
      parts.forEach(function (part) {
        if (part.strong) {
          var b = document.createElement('strong');
          b.textContent = part.text;
          el.appendChild(b);
        } else {
          el.appendChild(document.createTextNode(part.text));
        }
      });
      return el;
    }

    function split(p, html) {
      p.innerHTML = html;
      var words = collectWords(p, false, [], { glue: false });

      // 1º pasada: palabras sueltas para medir en qué línea cae cada una
      p.textContent = '';
      var spans = words.map(function (word) {
        if (word === BREAK) {
          p.appendChild(document.createElement('br'));
          return null;
        }
        var el = makeWord(word);
        p.appendChild(el);
        p.appendChild(document.createTextNode(' '));
        return el;
      });

      var lines = [];
      var lastTop = null;
      var forceNew = false;
      spans.forEach(function (el, i) {
        if (!el) { forceNew = true; return; }
        var top = el.offsetTop;
        if (forceNew || lastTop === null || Math.abs(top - lastTop) > 4) {
          lines.push([]);
          lastTop = top;
          forceNew = false;
        }
        lines[lines.length - 1].push(words[i]);
      });

      // 2ª pasada: cada línea en su máscara (.m-line) con el
      // contenido que sube (.m-line__in)
      p.textContent = '';
      lines.forEach(function (lineWords, i) {
        var line = document.createElement('span');
        line.className = 'm-line';
        var inner = document.createElement('span');
        inner.className = 'm-line__in';
        inner.style.setProperty('--i', i);
        lineWords.forEach(function (word, j) {
          if (j) inner.appendChild(document.createTextNode(' '));
          inner.appendChild(makeWord(word));
        });
        line.appendChild(inner);
        p.appendChild(line);
      });
      p.classList.add('is-split');
    }

    function splitAll() {
      paragraphs.forEach(function (p, i) { split(p, originals[i]); });
    }

    // --- Aparición al entrar / salir de pantalla ---
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });

    var lastWidth = window.innerWidth;
    var resizeTimer;
    window.addEventListener('resize', function () {
      // Solo si cambia el ancho: en móvil la barra del navegador
      // cambia el alto al hacer scroll y no hay que repartir nada
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(splitAll, 200);
    });

    // Partir cuando la fuente display ya está cargada: con la de
    // reserva los cortes de línea serían otros
    var fontsReady = document.fonts && document.fonts.ready
      ? document.fonts.ready
      : Promise.resolve();
    fontsReady.then(function () {
      splitAll();
      paragraphs.forEach(function (p) { observer.observe(p); });
    });

    /* --- Onda en pantallas táctiles: letra a letra ---
       Misma onda que el filtro SVG del ordenador, pero hecha moviendo
       cada letra (transform), que el móvil mueve sin esfuerzo:
         - el empuje vertical cambia a lo ancho de la pantalla (cada
           letra sube o baja según su posición x) y la letra se inclina
           con la pendiente de la onda, así parece que se dobla;
         - el horizontal cambia a lo alto (cada línea se desliza);
         - la copia roja es una sombra de texto que se separa con la
           velocidad, como el desdoble rojo del filtro.
       Mismas cuentas que el filtro: periodos según la pantalla, fase que
       corre con el tiempo y amplitud según el tamaño de cada letra. Los
       titulares que cruzan "Formación" en horizontal se quedan fuera:
       ya se mueven solos y son enormes. */
    function initTouchWave(fontsReady) {
      var hosts = [];
      Array.prototype.forEach.call(document.querySelectorAll('[data-distort]'), function (host) {
        if (host.tagName === 'IMG' || host.classList.contains('roto__title')) return;
        var inner = host.querySelectorAll(SPLIT_SELECTOR);
        if (inner.length) Array.prototype.push.apply(hosts, inner);
        else hosts.push(host);
      });
      if (!hosts.length) return;

      // Cada palabra en un bloque que no se parte; cada letra, en el suyo
      function wrapChars(el) {
        var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (node) {
          if (!node.textContent.trim()) return;
          var frag = document.createDocumentFragment();
          node.textContent.split(/(\s+)/).forEach(function (token) {
            if (!token) return;
            if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(token)); return; }
            var word = document.createElement('span');
            word.className = 'wv-w';
            Array.from(token).forEach(function (ch) {
              var c = document.createElement('span');
              c.className = 'wv-c';
              c.textContent = ch;
              word.appendChild(c);
            });
            frag.appendChild(word);
          });
          node.parentNode.replaceChild(frag, node);
        });
      }

      var items = [];
      var TAU = Math.PI * 2;
      var periodX = 360, periodY = 1000;

      function prepare() {
        var w = window.innerWidth, h = window.innerHeight;
        periodY = h * Math.PI * 2 / 4;
        periodX = Math.max(360, w * Math.PI * 2 / 20);
        items = hosts.map(function (el) {
          // Partir otra vez solo si el reparto en líneas lo ha rehecho
          if (!el.querySelector('.wv-c')) wrapChars(el);
          if (!el.classList.contains('wv-ready')) el.classList.add('wv-ready');
          el.style.textShadow = '';
          var nodes = el.querySelectorAll('.wv-c');
          Array.prototype.forEach.call(nodes, function (c) { c.style.transform = ''; });
          // Todas las medidas después de las escrituras: una sola maquetación
          var box = el.getBoundingClientRect();
          var fs = parseFloat(getComputedStyle(el).fontSize) || 16;
          var chars = Array.prototype.map.call(nodes, function (c) {
            var r = c.getBoundingClientRect();
            return { el: c, x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, moved: false };
          });
          return {
            el: el,
            chars: chars,
            lines: el.querySelectorAll('.m-line').length,
            fs: fs,
            // Misma amplitud que el filtro: `scale` de 8 a 24 según la
            // letra, y el desplazamiento real es la mitad
            amp: Math.min(24, Math.max(8, fs * 0.4)) / 2,
            on: false,
            inAt: 0
          };
        });
      }

      fontsReady.then(prepare);
      var lastWidth = window.innerWidth, prepTimer;
      window.addEventListener('resize', function () {
        if (window.innerWidth === lastWidth) return;   // barra del navegador
        lastWidth = window.innerWidth;
        clearTimeout(prepTimer);
        prepTimer = setTimeout(prepare, 260);   // después del re-split (200 ms)
      });

      /* Las líneas van dentro de una máscara (para la subida al entrar)
         que recortaría las letras al ondular. Cuando el texto ya ha
         subido del todo, la máscara se abre (.wv-free); al salir de
         pantalla se cierra al instante (el CSS pide también .is-in). */
      /* Ojo: tocar la clase SOLO si cambia. Quitar una clase que no
         está también cuenta como cambio para el MutationObserver de
         abajo, y se llamaban el uno al otro sin fin (la página se
         colgaba). */
      function setFree(el, on) {
        if (el.classList.contains('wv-free') !== on) el.classList.toggle('wv-free', on);
      }
      function syncMask(item, now) {
        var el = item.el;
        if (!el.classList.contains('is-split')) return;
        if (!el.classList.contains('is-in')) {
          item.inAt = 0;
          setFree(el, false);
          return;
        }
        if (!item.inAt) { item.inAt = now; setFree(el, false); return; }
        if (now - item.inAt > 1500 + item.lines * 90) setFree(el, true);
      }
      // Si la línea vuelve a esconderse y a entrar sin scroll de por medio
      var mo = new MutationObserver(function (list) {
        list.forEach(function (m) {
          items.forEach(function (item) {
            if (item.el === m.target && !item.el.classList.contains('is-in')) {
              item.inAt = 0;
              setFree(item.el, false);
            }
          });
        });
      });
      hosts.forEach(function (el) { mo.observe(el, { attributes: true, attributeFilter: ['class'] }); });

      function rest(item) {
        if (!item.on) return;
        item.on = false;
        item.el.style.textShadow = '';
        item.chars.forEach(function (c) {
          if (c.moved) { c.moved = false; c.el.style.transform = ''; }
        });
      }

      var lastY = window.scrollY, pool = 0, velocity = 0, running = false;
      var start = performance.now();

      function tick(now) {
        var y = window.scrollY;
        var raw = y - lastY;
        lastY = y;
        // Misma inercia y mismo freno que la onda del ordenador
        pool = pool * 0.94 + raw;
        var target = Math.max(-90, Math.min(90, pool * 0.08));
        velocity += (target - velocity) * 0.15;
        var amount = Math.tanh(velocity / 10);
        var active = Math.abs(velocity) > 0.4;

        var time = (now - start) / 1000;
        var phaseY = time * periodY / TAU;
        var phaseX = time * 0.8 * periodX / TAU;
        var h = window.innerHeight;

        // Lecturas primero, escrituras después
        var rects = items.map(function (item) { return item.el.getBoundingClientRect(); });
        items.forEach(function (item, i) {
          var r = rects[i];
          syncMask(item, now);
          var visible = active && r.bottom > -40 && r.top < h + 40;
          if (!visible) { rest(item); return; }
          item.on = true;

          var a = amount * item.amp;
          item.el.style.textShadow = '0 ' + (amount * 0.06 * item.fs).toFixed(2) + 'px 0 #fd0000';

          /* Medido a 375 px con el manifiesto en pantalla (~450 letras):
             así, ~3 ms por fotograma; con las mismas cuentas en CSS
             (sin() y var() en cada letra) eran ~5,5 ms. Y solo se mueven
             las letras que se ven: un párrafo largo puede tener la
             mitad fuera de pantalla. */
          var kx = TAU / periodX, ky = TAU / periodY;
          var slope = a * kx;
          item.chars.forEach(function (c) {
            var cy = r.top + c.y;
            if (cy < -60 || cy > h + 60) {
              if (c.moved) { c.moved = false; c.el.style.transform = ''; }
              return;
            }
            var px = (r.left + c.x + phaseX) * kx;
            var dy = Math.sin(px) * a;
            var dx = Math.sin((cy + phaseY) * ky) * a;
            // Inclinación = pendiente de la onda en esa letra
            var tilt = Math.atan(Math.cos(px) * slope) * 57.2958;
            c.moved = true;
            c.el.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) +
              'px) skewY(' + tilt.toFixed(1) + 'deg)';
          });
        });

        if (Math.abs(velocity) > 0.05 || Math.abs(pool) > 0.5 || raw !== 0) {
          requestAnimationFrame(tick);
        } else {
          pool = 0;
          velocity = 0;
          items.forEach(rest);
          running = false;
        }
      }

      window.addEventListener('scroll', function () {
        if (running || !items.length) return;
        running = true;
        requestAnimationFrame(tick);
      }, { passive: true });
    }

    // --- Onda según la velocidad del scroll ---
    var wave = document.getElementById('fx-wave');
    if (!wave) return;

    // Cada párrafo lleva su propio filtro (clon de la plantilla del
    // HTML): así el mapa de la onda se coloca respecto a ese párrafo y
    // solo se filtra lo que está en pantalla, que pesa mucho menos que
    // filtrar el bloque entero.
    var PAD = 140;   // margen del filtro: hasta dónde puede salirse la onda
    /* Dos plantillas de filtro, según el atributo del bloque:
         data-distort        → #fx-wave: texto claro sobre fondo oscuro
                               (el hero). La copia roja sale del canal
                               rojo del propio texto, como en el demo.
         data-distort="ink"  → #fx-wave-ink: texto oscuro sobre fondo
                               claro ("Mis trabajos"). Un texto oscuro
                               casi no tiene rojo, así que ahí la copia
                               roja se pinta tal cual debajo. */
    var inkWave = document.getElementById('fx-wave-ink');
    var targets = [];
    /* En pantallas táctiles, la onda va por letras (initTouchWave) y no
       con el filtro SVG: el filtro se recalcula sin tarjeta gráfica en
       cada fotograma de scroll, y en iPhone (Safari y Chrome usan allí
       el mismo motor) además recortaba el texto y trababa la web. */
    if (window.matchMedia('(pointer: coarse)').matches) {
      initTouchWave(fontsReady);
      return;
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-distort]'), function (host) {
      var template = host.getAttribute('data-distort') === 'ink' && inkWave ? inkWave : wave;
      var inner = host.querySelectorAll(SPLIT_SELECTOR);
      var list = inner.length ? Array.prototype.slice.call(inner) : [host];
      list.forEach(function (el) {
        var f = template.cloneNode(true);
        f.id = 'fx-wave-' + targets.length;
        wave.parentNode.appendChild(f);
        targets.push({
          el: el,
          filter: f,
          url: 'url(#' + f.id + ')',
          map: f.querySelector('.fx-wave-map'),
          displace: f.querySelector('feDisplacementMap'),
          red: f.querySelector('.fx-wave-red'),
          on: false,
          // Titulares de "Formación": mientras pasan en horizontal solo
          // llevan el desdoble de color, sin onda (ahí ya hay mucho
          // movimiento y mareaba). En el cierre ("Hay más ahí fuera"
          // encogiendo, .roto__mark.is-final) vuelven a llevar la onda.
          mark: el.classList.contains('roto__title') ? el.closest('.roto__mark') : null
        });
      });
    });
    if (!targets.length) return;

    /* --- El mapa de la onda ---
       Traducción directa del shader del demo, donde uv va de 0 a 1 en
       toda la pantalla:
         uv.x += sin(uv.y * 4      + t)       * amplitud
         uv.y += sin(uv.x * 4 * 5  + t * 0.8) * amplitud
       En píxeles, cada seno se repite cada 2π/frecuencia de pantalla:
         rojo  (empuja en x) → periodo vertical   = alto  · 2π / 4
         verde (empuja en y) → periodo horizontal = ancho · 2π / 20
       La amplitud del demo es la misma fracción de pantalla en los
       dos ejes; feDisplacementMap usa una sola `scale`, así que el
       verde se dibuja con menos contraste (alto/ancho) para que el
       empuje vertical salga proporcional al alto, como en el shader.

       El mapa mide lo que el párrafo más grande + un periodo entero de
       cada onda: así, desplazándolo menos de un periodo, siempre cubre
       el párrafo entero en cualquier posición de la onda. Se dibuja a
       1/4 de resolución (son ondas suaves) y el filtro lo estira. */
    var periodX = 1, periodY = 1, mapW = 1, mapH = 1;
    var MAP_RES = 4;

    function buildMap() {
      var w = window.innerWidth;
      var h = window.innerHeight;
      periodY = h * Math.PI * 2 / 4;
      // Mínimo de 360 px: en móvil la pantalla es tan estrecha que las
      // ondas salían muy juntas y cada letra iba a su aire
      periodX = Math.max(360, w * Math.PI * 2 / 20);
      var ratio = Math.min(1, h / w);

      var maxW = 0, maxH = 0;
      targets.forEach(function (t) {
        // En las fotos no hay "tamaño de letra": el desdoble rojo va en
        // proporción a su alto (máx. ~3% de la foto, como un leve
        // desfase de color, no una copia roja entera)
        t.fs = t.el.tagName === 'IMG'
          ? t.el.offsetHeight * 0.3
          : parseFloat(getComputedStyle(t.el).fontSize) || 16;
        /* Onda máxima de cada elemento (en unidades de `scale` del
           filtro; el desplazamiento real es la mitad). Va en proporción
           a su letra, no a la pantalla: con una sola onda para todo, un
           texto de 36 px se movía más que su propia altura y mareaba.
           40% del cuerpo, entre 8 y 24 (los titulares enormes de
           "Formación" no pasan de 24); las fotos, 28. */
        t.maxDisp = t.el.tagName === 'IMG'
          ? 28
          : Math.min(24, Math.max(8, t.fs * 0.4));
        maxW = Math.max(maxW, t.el.offsetWidth);
        maxH = Math.max(maxH, t.el.offsetHeight);
      });
      mapW = Math.ceil(maxW + PAD * 2 + periodX);
      mapH = Math.ceil(maxH + PAD * 2 + periodY);

      var cw = Math.ceil(mapW / MAP_RES);
      var ch = Math.ceil(mapH / MAP_RES);
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      var img = ctx.createImageData(cw, ch);
      var data = img.data;

      var greens = new Array(cw);
      for (var x = 0; x < cw; x++) {
        greens[x] = Math.round(127.5 + 127.5 * ratio * Math.sin(x * MAP_RES / periodX * Math.PI * 2));
      }
      for (var y = 0; y < ch; y++) {
        var red = Math.round(127.5 + 127.5 * Math.sin(y * MAP_RES / periodY * Math.PI * 2));
        for (var x2 = 0; x2 < cw; x2++) {
          var i = (y * cw + x2) * 4;
          data[i] = red;
          data[i + 1] = greens[x2];
          data[i + 2] = 128;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      var url = canvas.toDataURL('image/png');
      targets.forEach(function (t) {
        t.map.setAttribute('href', url);
        t.map.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url); // Safari antiguo
        t.map.setAttribute('width', mapW);
        t.map.setAttribute('height', mapH);
      });
    }

    // Tras el reparto en líneas (cambia la altura de los párrafos)
    fontsReady.then(buildMap);
    var mapTimer;
    window.addEventListener('resize', function () {
      clearTimeout(mapTimer);
      mapTimer = setTimeout(buildMap, 260);   // después del re-split (200 ms)
    });

    function mod(n, m) { return ((n % m) + m) % m; }

    /* --- Velocidad con inercia ---
       El demo usa Lenis (scroll suave de 2 s): la página sigue
       deslizándose un rato después de soltar la rueda y la onda dura
       todo ese rato. Aquí el scroll es el nativo del navegador (Lenis
       chocaría con la intro y con las secciones apiladas), así que la
       inercia se le da solo a la onda: cada salto de scroll se suma a
       un depósito que se vacía poco a poco (~1 s). */
    var lastY = window.scrollY;
    var pool = 0;          // scroll acumulado, se vacía con el tiempo
    var velocity = 0;      // lo que lee la onda, como la de Lenis
    var running = false;
    var start = performance.now();

    function setOn(t, on) {
      if (t.on === on) return;
      t.on = on;
      t.el.style.filter = on ? t.url : '';
    }

    function tick(now) {
      var y = window.scrollY;
      var raw = y - lastY;
      lastY = y;

      pool = pool * 0.94 + raw;
      var target = Math.max(-90, Math.min(90, pool * 0.08));
      velocity += (target - velocity) * 0.15;   // el lerp del demo

      var time = (now - start) / 1000;
      var w = window.innerWidth;
      var h = window.innerHeight;
      var active = Math.abs(velocity) > 0.4;

      // Amplitud de la onda: mismo factor que el shader (0.0009 de
      // pantalla por unidad de velocidad)
      /* Intensidad contra el mareo: antes la onda crecía con la
         velocidad sin límite (hasta ~230 px con scroll rápido). Con
         tanh sube igual que antes al empezar a hacer scroll y se
         aplana enseguida: por rápido que vayas, cada elemento no pasa
         de su t.maxDisp (ver buildMap). */
      var amount = Math.tanh(velocity / 10);   // -1…1, se aplana rápido
      // Desdoble del rojo: en el shader es una fracción de la PANTALLA,
      // pensada para su titular gigante; con letra más pequeña la copia
      // roja se salía entera de la letra y lo teñía todo. Aquí va en
      // proporción al tamaño de la letra (máx. 6% del cuerpo), así
      // siempre se ve como el relieve rojo del demo.
      var redK = amount * 0.06;   // copia roja: como mucho el 6% de la letra
      // La onda corre con el tiempo: +t en el rojo, +0.8·t en el verde
      var phaseY = time * periodY / (Math.PI * 2);
      var phaseX = time * 0.8 * periodX / (Math.PI * 2);

      // Lecturas primero, escrituras después (ver la galería de Formación)
      var rects = targets.map(function (t) { return t.el.getBoundingClientRect(); });
      var sizes = targets.map(function (t) { return [t.el.offsetWidth, t.el.offsetHeight]; });
      targets.forEach(function (t, ti) {
        var r = rects[ti];
        // También en horizontal: los titulares de "Formación" pasan de
        // lado a lado y los que están fuera no necesitan filtro
        var visible = active && r.bottom > -PAD && r.top < h + PAD &&
          r.right > -PAD && r.left < window.innerWidth + PAD;
        if (visible) {
          var f = t.filter;
          f.setAttribute('x', -PAD);
          f.setAttribute('y', -PAD);
          // Medidas propias del elemento, no las de pantalla: las fotos
          // de "Formación" van giradas en 3D y su caja en pantalla no
          // coincide con la suya
          f.setAttribute('width', (sizes[ti][0] || r.width) + PAD * 2);
          f.setAttribute('height', (sizes[ti][1] || r.height) + PAD * 2);
          // Ancla el mapa a la pantalla: el punto (x, y) del párrafo
          // lee la onda en su posición real en pantalla + la fase
          t.map.setAttribute('x', (-PAD - mod(r.left - PAD + phaseX, periodX)).toFixed(1));
          t.map.setAttribute('y', (-PAD - mod(r.top - PAD + phaseY, periodY)).toFixed(1));
          var waveOff = t.mark && !t.mark.classList.contains('is-final');
          t.displace.setAttribute('scale', waveOff ? '0' : (amount * t.maxDisp).toFixed(2));
          t.red.setAttribute('dy', (redK * t.fs).toFixed(2));
        }
        setOn(t, visible);
      });

      if (Math.abs(velocity) > 0.05 || Math.abs(pool) > 0.5 || raw !== 0) {
        requestAnimationFrame(tick);
      } else {
        pool = 0;
        velocity = 0;
        targets.forEach(function (t) { setOn(t, false); });
        running = false;
      }
    }

    window.addEventListener('scroll', function () {
      if (running) return;
      running = true;
      // lastY NO se reinicia aquí: guarda dónde se quedó el scroll la
      // última vez, así el primer fotograma ya mide el salto real
      requestAnimationFrame(tick);
    }, { passive: true });
  }

  /* -------------------------------------------------------
     Init
     ------------------------------------------------------- */
  /* -------------------------------------------------------
     Botones magnéticos
     El efecto del CodePen de GreenSock "Overwrite / Dynamic Tweens"
     (variante "dynamic", overwrite: true, sin wiggle), en TODOS los
     botones de la web:
       - Cada botón tiene una zona invisible alrededor (ZONE px). Dentro,
         el botón se va hacia el cursor el 40% de la distancia y su
         contenido un 24% más (efecto de profundidad), 0.4 s power2.out.
       - Al salir de la zona vuelve a su sitio con rebote elástico,
         0.7 s elastic.out(1, 0.4).
     En el CodePen cada botón va dentro de un div-zona; aquí la zona se
     calcula a partir del propio botón, así que no hay que tocar el HTML
     de ninguna página. El movimiento va en la propiedad CSS `translate`
     (vía --mag-x/--mag-y), no en `transform`: varios botones ya usan
     transform para lo suyo (el giro de la estrella, la entrada de la
     flecha de subir) y así no se pisan.
     Solo con ratón (no en pantallas táctiles) y sin movimiento reducido.
     ------------------------------------------------------- */
  function initMagnetic() {
    if (!window.gsap) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var SELECTOR = '.replay-chip, .to-top, .styleguide__btn, .nav__link';
    var ZONE = 44;              // px de zona alrededor del botón
    var STRENGTH = 0.4;         // los mismos que el CodePen
    var LABEL_STRENGTH = 0.24;

    var items = Array.prototype.map.call(document.querySelectorAll(SELECTOR), function (btn) {
      // El contenido va en su propia capa, como el .label del CodePen,
      // para que pueda moverse un poco más que el botón
      var label = document.createElement('span');
      label.className = 'mag-label';
      while (btn.firstChild) label.appendChild(btn.firstChild);
      btn.appendChild(label);
      btn.classList.add('is-magnetic');

      var item = { btn: btn, pos: { x: 0, y: 0 }, lab: { x: 0, y: 0 }, active: false };
      item.applyPos = function () {
        btn.style.setProperty('--mag-x', item.pos.x.toFixed(2) + 'px');
        btn.style.setProperty('--mag-y', item.pos.y.toFixed(2) + 'px');
      };
      item.applyLab = function () {
        btn.style.setProperty('--mag-lx', item.lab.x.toFixed(2) + 'px');
        btn.style.setProperty('--mag-ly', item.lab.y.toFixed(2) + 'px');
      };
      return item;
    });
    if (!items.length) return;

    function pull(item, dx, dy) {
      item.active = true;
      gsap.to(item.pos, { x: dx * STRENGTH, y: dy * STRENGTH, duration: 0.4,
        ease: 'power2.out', overwrite: true, onUpdate: item.applyPos });
      gsap.to(item.lab, { x: dx * LABEL_STRENGTH, y: dy * LABEL_STRENGTH, duration: 0.4,
        ease: 'power2.out', overwrite: true, onUpdate: item.applyLab });
    }

    function release(item) {
      item.active = false;
      gsap.to(item.pos, { x: 0, y: 0, duration: 0.7,
        ease: 'elastic.out(1, 0.4)', overwrite: true, onUpdate: item.applyPos });
      gsap.to(item.lab, { x: 0, y: 0, duration: 0.7,
        ease: 'elastic.out(1, 0.4)', overwrite: true, onUpdate: item.applyLab });
    }

    var px = null, py = null, queued = false;

    function update() {
      queued = false;
      var best = null, bestDist = Infinity;

      items.forEach(function (item) {
        item.hit = false;
        if (px === null) return;
        var r = item.btn.getBoundingClientRect();
        if (!r.width || !r.height) return;          // oculto (hidden, display:none)
        // Centro SIN el desplazamiento magnético: getBoundingClientRect
        // ya lo incluye, y si no se resta la zona se iría con el botón
        var cx = r.left + r.width / 2 - item.pos.x;
        var cy = r.top + r.height / 2 - item.pos.y;
        var dx = px - cx, dy = py - cy;
        if (Math.abs(dx) <= r.width / 2 + ZONE && Math.abs(dy) <= r.height / 2 + ZONE) {
          var d = dx * dx + dy * dy;
          // Zonas que se solapan (Inicio / Contacto): gana la más cercana
          if (d < bestDist) { bestDist = d; best = item; item.dx = dx; item.dy = dy; }
        }
      });

      items.forEach(function (item) {
        if (item === best) pull(item, item.dx, item.dy);
        else if (item.active) release(item);
      });
    }

    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      px = e.clientX;
      py = e.clientY;
      schedule();
    }, { passive: true });

    // Al hacer scroll los botones se mueven bajo un ratón quieto
    window.addEventListener('scroll', function () { if (px !== null) schedule(); }, { passive: true });

    // El ratón sale de la ventana: todos vuelven a su sitio
    document.documentElement.addEventListener('mouseleave', function () {
      px = py = null;
      schedule();
    });
  }

  /* Desplegable "mis trabajos" del menú. Con ratón se abre solo al pasar
     por encima (CSS); este código lo abre y cierra al pulsar (móvil y
     teclado) y lo cierra con Escape o al pulsar fuera. */
  function initNavDrop() {
    var drops = Array.prototype.slice.call(document.querySelectorAll('.nav__drop'));
    if (!drops.length) return;

    function set(drop, open) {
      drop.classList.toggle('is-open', open);
      drop.querySelector('.nav__drop-btn').setAttribute('aria-expanded', String(open));
    }

    drops.forEach(function (drop) {
      drop.querySelector('.nav__drop-btn').addEventListener('click', function () {
        set(drop, !drop.classList.contains('is-open'));
      });
      drop.querySelectorAll('.nav__menu-link').forEach(function (link) {
        link.addEventListener('click', function () { set(drop, false); });
      });
    });

    document.addEventListener('click', function (e) {
      drops.forEach(function (drop) { if (!drop.contains(e.target)) set(drop, false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      drops.forEach(function (drop) {
        if (drop.classList.contains('is-open')) {
          set(drop, false);
          drop.querySelector('.nav__drop-btn').focus();
        }
      });
    });
  }

  function init() {
    initNavDrop();
    initMagnetic();
    initRotator();
    initManifesto();
    initAvatar();
    initWorksReveal();
    initExperienceLogos();
    initExperienceHeights();
    initReveal();
    initHeader();
    initBlobParallax();
    initAvatarFollow();
    initRotoGallery();
    initStackedScroll();
    initToTop();
    initContactFloater();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
