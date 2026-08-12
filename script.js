/* =========================================================
   Portfolio Alicia Romero Flores — interacciones
   ========================================================= */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------------------------------------------------------
     1. Rotador de titular ("diseñadora gráfica" → ...)
     ------------------------------------------------------- */
  function initRotator() {
    var rotator = document.getElementById('rotator');
    if (!rotator) return;

    var items = Array.prototype.slice.call(rotator.querySelectorAll('.rotator__item'));
    if (items.length < 2 || reduceMotion) return;

    var index = 0;
    var DURATION = 2600;

    setInterval(function () {
      var current = items[index];
      index = (index + 1) % items.length;
      var next = items[index];

      current.classList.remove('is-active');
      current.classList.add('is-leaving');
      next.classList.add('is-active');

      setTimeout(function () {
        current.classList.remove('is-leaving');
      }, 550);
    }, DURATION);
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
      var viewportH = window.innerHeight;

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
      var viewportH = window.innerHeight;
      var viewportCenter = viewportH / 2;

      // Índice continuo: 2 = la tercera pieza está recta y centrada,
      // 2.5 = a medio camino entre la tercera y la cuarta.
      var centers = [];

      config.forEach(function (entry, i) {
        var rect = entry.el.getBoundingClientRect();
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
      var runway = finale ? finale.offsetHeight : 0;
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

    function moveMark(index, closing) {
      if (!mark || !titleCenters.length) return;

      var last = titleCenters.length - 1;
      var target;

      if (index <= 0) {
        target = lerp(titleCenters[0], titleCenters[Math.min(1, last)], index);
      } else if (index >= last) {
        target = lerp(titleCenters[Math.max(last - 1, 0)], titleCenters[last], index - last + 1);
      } else {
        var i = Math.floor(index);
        target = lerp(titleCenters[i], titleCenters[i + 1], index - i);
      }

      var x = window.innerWidth / 2 - target;

      // En el cierre el titular sube y encoge, y deja el centro
      // libre para la galaxia. Ease-out cúbico: arranca decidido
      // y se posa, en vez de llegar de golpe.
      var lift = clamp((closing - 0.06) / 0.34, 0, 1);
      var eased = 1 - Math.pow(1 - lift, 3);

      // 0.28 y no 0.355: acaba centrado sobre el 22% de la pantalla en
      // vez del 14%, que lo dejaba pegado al borde superior sin aire.
      var y = -eased * window.innerHeight * 0.28;
      var scale = 1 - eased * 0.6;

      // El origen va sobre el titular activo: si se escalara desde el
      // centro de la línea (que mide varios miles de px), el texto se
      // saldría de pantalla al encoger.
      mark.style.transformOrigin = target.toFixed(1) + 'px 50%';
      mark.style.transform =
        'translate3d(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px, 0)' +
        ' scale(' + scale.toFixed(4) + ')';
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

    function layout() {
      var viewportH = window.innerHeight;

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
     Init
     ------------------------------------------------------- */
  function init() {
    initRotator();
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
