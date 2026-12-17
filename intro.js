/* =========================================================
   Intro: nave → portal → vídeo
   GSAP + ScrollTrigger

   FASE 1  el scroll controla el acercamiento a la ventana.
   FASE 2  el vídeo se reproduce con su propia línea temporal,
           sin ninguna relación con el scroll.
   ========================================================= */

(function () {
  'use strict';

  /* =======================================================
     CONFIG — todo lo ajustable, en un solo sitio
     ======================================================= */

  var CONFIG = {

    /* --- Assets --- */
    assets: {
      windowMask:  'assets/Cabecera/window-mask.png',
      portalImage: 'assets/Cabecera/portal-image.jpg',
      portalVideo: 'assets/Cabecera/portal-video.mp4',
      /* En móvil, la versión a 720p: pesa un 40% menos (8 MB y no 14),
         así que llega a tiempo con datos móviles */
      portalVideoMobile: 'assets/Cabecera/portal-video-720.mp4'
    },

    /* --- Centro de la ventana circular ---
       Medido sobre el canal alfa de window-mask.png: la zona
       transparente es un círculo de 662x662 px cuyo centro cae en
       el 49.94% / 50.05% de la imagen. El transform-origin tiene
       que coincidir con esto o el zoom se va de eje. */
    windowCenterX: '49.94%',
    windowCenterY: '50.05%',

    /* Escala final de la nave. La ventana ocupa el 39.6% del ancho
       de la imagen, así que hacen falta ~2.5x solo para que llene
       el ancho; se sube bastante más para que el marco y el negro
       salgan del todo por las esquinas. */
    windowZoom: 9,

    /* Deriva del fondo mientras nos acercamos. Muy poca a propósito:
       el paisaje debe quedarse casi quieto para que la sensación sea
       que avanzamos nosotros, no que el fondo huye. */
    portalDrift: 1.06,

    /* Recorrido de scroll de la fase 1, en múltiplos de la altura de
       pantalla. GSAP no frena el scroll físico del navegador: un
       trackpad con inercia o incluso un "Av Pág" puede recorrer de
       golpe una distancia corta entera, y entonces la fase 2 arranca
       antes de que se vea ni un fotograma del zoom — no es que el
       efecto esté roto, es que el recorrido era corto y se saltaba
       entero de un tirón. Con más recorrido hace falta más scroll
       físico real para cruzarlo, así que es mucho más difícil que
       pase inadvertido. */
    scrollDistance: 3,

    /* Suavizado del scrub, en segundos: con `true` (sin número) la
       animación queda pegada 1:1 al scroll, sin ningún margen. Con un
       recorrido corto (scrollDistance) y una rueda de ratón rápida o
       un trackpad con inercia, el zoom entero pasaba en una fracción
       de segundo — se sentía como si no estuviera. Con un número, la
       animación persigue el scroll con este retraso en vez de
       saltar con él, así que se ve pase lo que pase con la rapidez
       del gesto. Sube el valor para más suavizado, 0 para volver al
       comportamiento 1:1 de antes. */
    scrubSmoothing: 0.45,

    /* --- Fase 2 --- */
    crossfadeDuration: 0.7,   // segundos, cada disolución (imagen→vídeo y vídeo→portfolio)

    /* Cuánto ANTES del final del vídeo arranca la disolución hacia el
       portfolio. Con 0 el vídeo se congelaba en su último fotograma
       antes de empezar a irse; solapándolo, el vídeo aún se mueve
       mientras el hero aparece. */
    tailLead: 0,

    menuDelay: 0.1,           // desde que arranca la disolución final
    contentDelay: 0,          // el hero entra a la vez que el vídeo se va

    /* Si el vídeo nunca dispara "ended" (falla la carga, el autoplay
       queda bloqueado del todo...) nadie debe quedarse sin poder hacer
       scroll para siempre. Pasado este tiempo se continúa igual. */
    videoSafetyTimeout: 30
  };

  /* =======================================================
     Fin de CONFIG
     ======================================================= */

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var intro = document.getElementById('intro');
  if (!intro) return;

  var track = document.getElementById('intro-track');
  var stage = document.getElementById('intro-stage');
  var mask = document.getElementById('intro-mask');
  var portalImage = document.getElementById('intro-portal-image');
  var portalVideo = document.getElementById('intro-portal-video');
  var hint = document.getElementById('intro-hint');
  var replayBtn = document.getElementById('intro-replay');
  var soundBtn = document.getElementById('intro-sound');
  var skipBtn = document.getElementById('intro-skip');

  var header = document.getElementById('site-header');
  var main = document.getElementById('main');
  var footer = document.querySelector('.site-footer');

  var gated = [header, main, footer].filter(Boolean);

  var navReplayBtn = document.getElementById('nav-replay');
  var html = document.documentElement;

  /* -------------------------------------------------------
     Sin GSAP o con movimiento reducido: no hay intro.
     El portfolio se ve directamente, que es lo que importa.
     ------------------------------------------------------- */
  function skipIntro() {
    intro.remove();
    gated.forEach(function (el) {
      el.classList.remove('intro-gate');
      el.classList.add('is-open');
    });
    document.body.style.removeProperty('overflow');

    // El enlace del menú no tiene nada que reproducir: sin esto se
    // quedaría ahí, roto, para quien pidió justo lo contrario a
    // movimiento (o no tiene GSAP disponible)
    if (navReplayBtn) navReplayBtn.remove();
  }

  if (reduceMotion || !window.gsap || !window.ScrollTrigger) {
    if (!window.gsap || !window.ScrollTrigger) {
      console.warn('Intro — falta GSAP o ScrollTrigger; se muestra el portfolio sin intro');
    }
    skipIntro();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // En móvil la barra del navegador aparece y desaparece al hacer
  // scroll, y eso cuenta como cambio de tamaño: sin esto ScrollTrigger
  // lo recalculaba todo a cada momento y la página daba saltos
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* Las fuentes de los assets salen de CONFIG, no del HTML, para que
     cambiarlas ahí baste */
  mask.src = CONFIG.assets.windowMask;
  portalImage.src = CONFIG.assets.portalImage;
  /* El vídeo se descarga ENTERO desde el primer momento, mientras se
     baja por la ventana de la nave, y solo entonces se le da al
     <video>. Dejándolo en manos del navegador, la primera visita
     fallaba: los móviles (Safari sobre todo) apenas precargan, así que
     al llegar al final del zoom el vídeo no tenía nada que enseñar y
     la pantalla se quedaba negra. La segunda vez ya estaba en caché y
     salía bien; pero quien ve el portfolio lo ve una sola vez. */
  var videoUrl = window.matchMedia('(max-width: 900px)').matches
    ? CONFIG.assets.portalVideoMobile
    : CONFIG.assets.portalVideo;
  var videoSrcSet = false;
  var videoWaiters = [];

  function setVideoSrc(src) {
    if (videoSrcSet) return;
    videoSrcSet = true;
    portalVideo.src = src;
    portalVideo.load();
    videoWaiters.splice(0).forEach(function (fn) { fn(); });
  }

  function whenVideoSrc(fn) {
    if (videoSrcSet) fn();
    else videoWaiters.push(fn);
  }

  if (window.fetch && window.URL && URL.createObjectURL) {
    fetch(videoUrl)
      .then(function (response) {
        if (!response.ok) throw new Error(response.status);
        return response.blob();
      })
      .then(function (blob) { setVideoSrc(URL.createObjectURL(blob)); })
      // Si la descarga falla, que lo cargue el navegador como siempre
      .catch(function () { setVideoSrc(videoUrl); });
  } else {
    setVideoSrc(videoUrl);
  }

  gated.forEach(function (el) { el.classList.add('intro-gate'); });

  /* -------------------------------------------------------
     FASE 1 — scroll
     ------------------------------------------------------- */

  var scrollTrigger = null;
  var phaseTwoStarted = false;

  function buildPhaseOne() {
    /* El track NO lleva altura propia. La pone ScrollTrigger con su
       pin-spacer: escena (100vh) + recorrido del pin. Fijarla a mano
       rompe por los dos lados — de más deja un tramo negro muerto, y
       de menos estrangula al spacer y el portfolio empieza a subir
       mientras la intro sigue clavada. */
    track.style.removeProperty('height');

    gsap.set(mask, {
      transformOrigin: CONFIG.windowCenterX + ' ' + CONFIG.windowCenterY,
      scale: 1
    });
    gsap.set(portalImage, {
      transformOrigin: CONFIG.windowCenterX + ' ' + CONFIG.windowCenterY,
      scale: 1
    });

    var timeline = gsap.timeline({
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: '+=' + (CONFIG.scrollDistance * window.innerHeight),
        pin: stage,
        pinSpacing: true,
        scrub: CONFIG.scrubSmoothing || true,
        invalidateOnRefresh: true,
        onLeave: startPhaseTwo
      }
    });

    /* duration: 1 en las dos, explícito. Sin él GSAP les pone 0.5 por
       defecto, y como el aviso se apaga en 0.88 la línea temporal mide
       1: el zoom acababa a MITAD del recorrido y la otra mitad era
       scroll muerto, con la pantalla quieta, hasta que arrancaba el
       vídeo. Parecía que la web se había quedado bloqueada. Ahora el
       zoom ocupa todo el recorrido y el vídeo entra justo al acabar. */

    // La nave crece hasta que marco y negro se salen de pantalla
    timeline.to(mask, { scale: CONFIG.windowZoom, ease: 'power2.in', duration: 1 }, 0);

    // El fondo apenas se mueve: avanzamos nosotros, no huye el paisaje
    timeline.to(portalImage, { scale: CONFIG.portalDrift, ease: 'none', duration: 1 }, 0);

    /* El aviso se mantiene durante toda la fase 1 y solo se apaga al
       final del recorrido, justo antes de que arranque el vídeo. Antes
       se desvanecía en el primer 15% del scroll y desaparecía casi
       nada más empezar a bajar. */
    /* En móvil la ventana es más ancha que la pantalla: el marco negro
       desaparece casi al empezar y el aviso se quedaba flotando encima
       del collage claro, ilegible. Ahí se apaga mucho antes. */
    var hintFadeAt = window.matchMedia('(max-width: 700px)').matches ? 0.1 : 0.88;
    timeline.to(hint, { opacity: 0, duration: 0.12, ease: 'none' }, hintFadeAt);

    scrollTrigger = timeline.scrollTrigger;
  }

  /* -------------------------------------------------------
     Bloqueo de scroll mientras dura el vídeo

     GSAP suelta el pin él solo en cuanto el scroll cruza el final del
     recorrido — antes de que este código llegue a reaccionar. Medido:
     al final exacto, el stage pasa de `position: fixed` a `relative`
     en el mismo evento; si el scroll llevaba aunque fuera 5px de más,
     el stage ya aparecía con el borde superior cortado esos 5px. Por
     eso NO se puede confiar en el pin durante la fase 2: el stage se
     fija por su cuenta (clase `--locked`, más abajo), y el scroll se
     bloquea del todo hasta que el vídeo termina de verdad.
     ------------------------------------------------------- */

  function preventScroll(event) { event.preventDefault(); }

  // flechas, av/re pág, inicio/fin, espacio — todo lo que mueve la página
  var SCROLL_KEYS = { 32: 1, 33: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1 };
  function preventScrollKeys(event) {
    if (SCROLL_KEYS[event.keyCode]) event.preventDefault();
  }

  function lockScroll() {
    html.classList.add('intro-locked');
    document.body.classList.add('intro-locked');
    window.addEventListener('wheel', preventScroll, { passive: false });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('keydown', preventScrollKeys);
  }

  function unlockScroll() {
    html.classList.remove('intro-locked');
    document.body.classList.remove('intro-locked');
    window.removeEventListener('wheel', preventScroll, { passive: false });
    window.removeEventListener('touchmove', preventScroll, { passive: false });
    window.removeEventListener('keydown', preventScrollKeys);
  }

  /* -------------------------------------------------------
     FASE 2 — vídeo

     El stage queda fijo a pantalla completa por su cuenta (no por el
     pin de GSAP, que ya se ha soltado) y el scroll está bloqueado.
     Solo cuando el vídeo termina de verdad (evento "ended", o la red
     de seguridad si nunca llega) se suelta todo y arranca el
     portfolio. El vídeo nunca corre atado al scroll.
     ------------------------------------------------------- */

  // Se incrementa en cada repetición de la intro: invalida cualquier
  // "ended" o red de seguridad que quedara pendiente de una vuelta
  // anterior, para que un replay a mitad de vídeo no dispare luego un
  // finishPhaseTwo() fantasma de la reproducción que se abandonó.
  var introRun = 0;

  // La deja puesta waitForVideoEnd; la usa el botón de saltar
  var finishNow = null;

  function startPhaseTwo() {
    if (phaseTwoStarted) return;
    phaseTwoStarted = true;
    introRun++;

    lockScroll();
    stage.classList.add('intro__stage--locked');

    // GSAP, al soltar el pin, deja un `transform: translateY(...)`
    // puesto a mano en el propio stage para compensar el offset del
    // spacer. Se suma por encima de nuestro `position:fixed` y manda
    // el vídeo cientos de píxeles fuera de la pantalla. Medido: con
    // 1152px de recorrido de pin, el stage aparecía desplazado esos
    // mismos 1152px hacia abajo. clearProps lo quita del todo.
    gsap.set(stage, { clearProps: 'transform' });

    /* El zoom SIEMPRE termina antes de que entre el vídeo. En móvil, un
       deslizamiento rápido cruza el final del recorrido de golpe y el
       zoom (que sigue al scroll con un poco de retraso) se quedaba a
       medias: el vídeo arrancaba dentro de la ventana redonda, con el
       negro de la nave alrededor. Ahora el ScrollTrigger se desactiva
       (ni el scroll ni un recálculo pueden ya mover el zoom) y la
       animación se completa sola desde donde estuviera. */
    var zoomLeft = 0;
    if (scrollTrigger) {
      var phaseOne = scrollTrigger.animation;
      var scrub = scrollTrigger.getTween && scrollTrigger.getTween();
      if (scrub) scrub.kill();
      scrollTrigger.disable(false);
      if (phaseOne) {
        var done = phaseOne.progress();
        if (done < 1) {
          zoomLeft = Math.max(0.25, (1 - done) * 1.1);
          gsap.to(phaseOne, { progress: 1, duration: zoomLeft, ease: 'power2.out' });
        }
      }
    }

    portalVideo.currentTime = 0;

    /* El vídeo arranca ya, pero sigue invisible debajo de la imagen
       hasta que de verdad tiene fotogramas que enseñar. Antes el
       fundido empezaba a la vez que el play(): con el vídeo aún sin
       cargar (datos móviles, o Safari en iPhone, que apenas precarga)
       se fundía a un vídeo vacío y la pantalla se quedaba negra. La
       imagen es el primer fotograma del vídeo, así que la espera no se
       nota: el paisaje sigue ahí hasta que el vídeo puede tomar el
       relevo. */
    var run = introRun;
    var revealed = false;

    /* Solo con el vídeo reproduciéndose de verdad (evento "playing"). En
       iPhone un vídeo parado que aún no ha empezado se pinta en negro:
       si el navegador no deja arrancarlo con sonido, se queda la imagen
       con el botón de sonido delante, y el vídeo entra al pulsarlo. */
    function reveal() {
      if (revealed || run !== introRun) return;
      if (portalVideo.paused || portalVideo.readyState < 2) return;
      revealed = true;
      portalVideo.removeEventListener('playing', reveal);
      portalVideo.removeEventListener('timeupdate', reveal);

      gsap.timeline()
        .to(portalImage, {
          opacity: 0,
          duration: CONFIG.crossfadeDuration,
          ease: 'power1.inOut'
        }, 0)
        .to(portalVideo, {
          opacity: 1,
          duration: CONFIG.crossfadeDuration,
          ease: 'power1.inOut'
        }, 0);
    }

    /* Si la descarga aún no ha terminado (conexión muy lenta), la
       imagen se queda hasta que termine. Pasados 12 s se deja de
       esperar y el navegador lo reproduce a medida que lo baja. */
    var giveUp = window.setTimeout(function () { setVideoSrc(videoUrl); }, 12000);

    // El vídeo no arranca hasta que el zoom ha terminado del todo
    gsap.delayedCall(zoomLeft, function () {
      whenVideoSrc(function () {
        window.clearTimeout(giveUp);
        if (run !== introRun) return;
        portalVideo.addEventListener('playing', reveal);
        // Red por si "playing" llega antes de que haya fotograma
        portalVideo.addEventListener('timeupdate', reveal);
        portalVideo.currentTime = 0;
        playVideo();
        reveal();
      });
    });

    // El aviso de "baja para atravesar la ventana" solo tiene sentido
    // en la fase 1: en cuanto arranca el vídeo, fuera
    gsap.to(hint, { opacity: 0, duration: 0.3, ease: 'none' });

    // Sin botón flotante "Ver intro" durante el vídeo: estorba la
    // pieza y además el menú ya trae el suyo al terminar.
    // El de saltar sí: quien ya ha visto el vídeo no tiene por qué
    // tragárselo entero cada vez que refresca.
    skipBtn.hidden = false;
    requestAnimationFrame(function () { skipBtn.classList.add('is-visible'); });

    waitForVideoEnd(introRun);
  }

  // Al salir de la intro se van los dos botones flotantes: el de
  // saltar y, si salió, el de sonido (si no, se quedaba encima de la
  // web cuando el vídeo había ido en silencio)
  function hideSkip() {
    window.clearTimeout(noAutoplay);
    skipBtn.classList.remove('is-visible');
    soundBtn.classList.remove('is-visible');
    window.setTimeout(function () {
      skipBtn.hidden = true;
      soundBtn.hidden = true;
    }, 500);
  }

  function waitForVideoEnd(runId) {
    var settled = false;

    function finish() {
      if (settled || runId !== introRun) return;
      settled = true;
      portalVideo.removeEventListener('ended', finish);
      portalVideo.removeEventListener('timeupdate', watchTail);
      window.clearTimeout(safety);
      finishPhaseTwo();
    }

    /* El botón de saltar reutiliza este mismo `finish` en vez de llamar
       a finishPhaseTwo() por su cuenta: así pasa por el mismo cerrojo
       (`settled`) y por la misma retirada de escuchas. Si no, al saltar
       quedaban vivos el "ended" y la red de seguridad, y el portfolio
       se abría por segunda vez a mitad de camino. */
    finishNow = finish;

    /* Arrancar en "ended" dejaba un corte: el vídeo terminaba, se
       congelaba en su último fotograma, y solo entonces empezaba la
       disolución. Adelantándolo, el vídeo aún se está moviendo
       mientras se funde con el hero — sin momento muerto. */
    function watchTail() {
      if (settled) return;

      var duration = portalVideo.duration;
      if (!duration || !isFinite(duration)) return;

      if (duration - portalVideo.currentTime <= CONFIG.tailLead) finish();
    }

    portalVideo.addEventListener('timeupdate', watchTail);
    portalVideo.addEventListener('ended', finish);
    var safety = window.setTimeout(finish, CONFIG.videoSafetyTimeout * 1000);
  }

  /* Coloca la página en su sitio definitivo MIENTRAS el vídeo aún
     tapa la pantalla entera (opacidad 1), antes de destaparla.

     Antes esto se hacía al final del fundido: durante todo el fundido
     la página de debajo seguía colocada como la dejó el recorrido de
     la intro (medido a 1440x900: el menú a 588 px del borde superior y
     el hero a 672 px, en la mitad de abajo), así que se veía aparecer
     abajo y, al terminar, saltaba arriba de golpe.

     Todo esto es síncrono: el navegador no pinta entre medias, así que
     nada de lo que se mueve aquí llega a verse. */
  /* Mientras el vídeo se funde, la página se queda arriba pase lo que
     pase. Medido: el scroll se ponía a 0 sin problema, pero al quitar
     el pin ScrollTrigger recalcula (refresh) y DEVUELVE el scroll a la
     posición que tenía guardada (3000 px, el final de la intro), así
     que el hero volvía a quedar fuera de la pantalla. El evento
     'refresh' llega al final de ese recálculo, en el mismo instante,
     antes de que se pinte nada: ahí se corrige. */
  var holdTop = false;
  ScrollTrigger.addEventListener('refresh', function () {
    if (holdTop) forceTop();
  });

  function settleUnderVideo() {
    holdTop = true;
    if (scrollTrigger) {
      // Quita el pin-spacer: el documento recupera su alto real
      scrollTrigger.kill(true);
      scrollTrigger = null;
    }
    // kill(true) devuelve la línea de tiempo de la fase 1 a su inicio
    // (ventana sin zoom, foto visible, aviso encendido). Se repone el
    // estado final en el mismo instante, antes de que se pinte nada.
    gsap.set(mask, { scale: CONFIG.windowZoom });
    gsap.set(portalImage, { opacity: 0 });
    gsap.set(hint, { opacity: 0 });
    // Fuera cualquier estilo que dejara el pin: el stage queda fijo a
    // pantalla completa solo por su clase
    gsap.set(stage, { clearProps: 'all' });
    stage.classList.add('intro__stage--locked');
    // La intro ya no ocupa sitio (el stage, fijo, sigue viéndose)
    intro.style.height = '0';
    forceTop();
  }

  // El vídeo se disuelve mientras el portfolio aparece por debajo,
  // ya colocado en su sitio.
  function finishPhaseTwo() {
    hideSkip();
    settleUnderVideo();

    // El portfolio se destapa YA, a la vez que el vídeo empieza a
    // irse. Esperar al final de la disolución dejaba un hueco visible
    // entre que el vídeo desaparecía y el hero entraba.
    openPortfolio();

    gsap.to(portalVideo, {
      opacity: 0,
      duration: CONFIG.crossfadeDuration,
      ease: 'power1.inOut',
      onComplete: function () {
        // La intro ha cumplido su cometido. `display:none` y no solo
        // opacidad, para que no quede nada suyo por encima de la web.
        intro.style.display = 'none';
        intro.style.removeProperty('height');
        stage.classList.remove('intro__stage--locked');
        forceTop();
        unlockScroll();
        // Un fotograma de margen por si queda algún recálculo en cola
        requestAnimationFrame(function () { holdTop = false; });
      }
    });
  }

  /* El navegador puede rechazar el play() con sonido si no ha habido
     un toque previo. En iPhone (Safari y Chrome, que allí usa el mismo
     motor) pasa SIEMPRE: bajar con el dedo no cuenta como toque.
     Antes el vídeo se quedaba parado esperando al botón de sonido, y en
     iPhone eso era la web congelada (o en negro, porque un vídeo que
     nunca ha arrancado se pinta negro). Ahora, si no deja con sonido,
     arranca en silencio (eso sí lo permite) y el botón activa el
     sonido sin cortar nada. */
  function playVideo() {
    portalVideo.muted = false;

    var attempt = portalVideo.play();

    if (!attempt || typeof attempt.then !== 'function') return;

    attempt.catch(function () {
      portalVideo.muted = true;
      showSoundBtn();

      var silent = portalVideo.play();
      if (!silent || typeof silent.then !== 'function') return;

      /* Ni en silencio (iPhone en modo ahorro de batería bloquea todo
         vídeo automático): se queda la imagen con el botón para verlo,
         y si en unos segundos nadie lo pulsa, se entra al portfolio.
         La web nunca se queda bloqueada. */
      silent.catch(function () {
        noAutoplay = window.setTimeout(function () {
          if (portalVideo.paused && finishNow) finishNow();
        }, 6000);
      });
    });
  }

  var noAutoplay = 0;

  function showSoundBtn() {
    soundBtn.hidden = false;
    requestAnimationFrame(function () { soundBtn.classList.add('is-visible'); });
  }

  soundBtn.addEventListener('click', function () {
    window.clearTimeout(noAutoplay);
    portalVideo.muted = false;
    var withSound = portalVideo.play();
    // Si aun así no deja con sonido, que siga en silencio, sin pararse
    if (withSound && typeof withSound.catch === 'function') {
      withSound.catch(function () {
        portalVideo.muted = true;
        var again = portalVideo.play();
        if (again && typeof again.catch === 'function') again.catch(function () {});
      });
    }
    soundBtn.classList.remove('is-visible');
    window.setTimeout(function () { soundBtn.hidden = true; }, 500);
  });

  skipBtn.addEventListener('click', function () {
    portalVideo.pause();
    // Si el vídeo estaba esperando el clic de sonido, ese botón sobra
    soundBtn.classList.remove('is-visible');
    soundBtn.hidden = true;
    if (finishNow) finishNow();
  });

  /* -------------------------------------------------------
     Entrada del portfolio: primero el menú, después el contenido
     ------------------------------------------------------- */
  function openPortfolio() {
    if (header) {
      gsap.delayedCall(CONFIG.menuDelay, function () {
        header.classList.add('is-open');

        // El menú ya trae su propio "Ver intro"; el flotante solo
        // hacía falta antes de que existiera ese menú
        replayBtn.classList.remove('is-visible');
        window.setTimeout(function () { replayBtn.hidden = true; }, 500);
      });
    }

    gsap.delayedCall(CONFIG.contentDelay, function () {
      if (main) main.classList.add('is-open');
      if (footer) footer.classList.add('is-open');

      // El resto de la página recalcula posiciones ahora que el pin
      // ha soltado y el layout es el definitivo
      ScrollTrigger.refresh();
      window.dispatchEvent(new Event('resize'));
    });
  }

  /* -------------------------------------------------------
     Repetir la intro, sin recargar la página

     Compartida entre el botón flotante (visible mientras dura el
     vídeo, antes de que exista el menú) y el enlace del menú (visible
     una vez abierto el portfolio, para volver a verla cuando sea).
     ------------------------------------------------------- */
  function replayIntro() {
    // Por si se pulsa a mitad del vídeo, con el scroll aún bloqueado
    unlockScroll();
    // Invalida cualquier "ended" o red de seguridad de la reproducción
    // que se abandona, para que no dispare un finishPhaseTwo() fantasma
    introRun++;

    replayBtn.classList.remove('is-visible');
    soundBtn.classList.remove('is-visible');
    soundBtn.hidden = true;
    skipBtn.classList.remove('is-visible');
    skipBtn.hidden = true;
    finishNow = null;

    gated.forEach(function (el) { el.classList.remove('is-open'); });

    // Por si se llama después de que la intro ya hubiera terminado
    // (el enlace del menú): estaba oculta del todo y fijada a pantalla
    intro.style.removeProperty('display');
    intro.style.removeProperty('height');
    stage.classList.remove('intro__stage--locked');

    portalVideo.pause();
    portalVideo.currentTime = 0;
    portalVideo.muted = true;

    gsap.killTweensOf([portalImage, portalVideo, mask, hint]);

    /* Vuelta arriba INSTANTÁNEA. La hoja de estilos pone
       `scroll-behavior: smooth`, así que un `scrollTo(0,0)` normal
       anima el recorrido: para cuando se reconstruye el ScrollTrigger
       tres líneas más abajo, la página sigue abajo, el scrub calcula
       progreso 1 y la nave aparece ya con el zoom hecho — quien
       repetía la intro se perdía justo el efecto de la ventana. */
    var previousBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);

    gsap.set(portalImage, { opacity: 1, scale: 1 });
    gsap.set(portalVideo, { opacity: 0 });
    gsap.set(hint, { opacity: 1 });
    gsap.set(mask, { scale: 1 });

    phaseTwoStarted = false;

    // Se reconstruye desde cero: reutilizar un ScrollTrigger matado
    // deja el pin en un estado inconsistente
    ScrollTrigger.getAll().forEach(function (st) {
      if (st.trigger === track) st.kill(true);
    });

    buildPhaseOne();
    ScrollTrigger.refresh();

    /* Y otra vez arriba DESPUÉS de reconstruir. El scrollTo de antes no
       basta: al crear el pin, ScrollTrigger inserta su pin-spacer y
       cambia la altura del documento, y el refresh() reajusta el scroll
       a partir de la posición que tenía guardada. Si queda aunque sea
       unos píxeles por debajo de 0, el scrub calcula progreso > 0 y la
       intro arranca con parte del zoom ya hecho: justo lo que se
       intentaba evitar. Se fuerza por las dos vías porque el
       ScrollTrigger lleva su propia cuenta del scroll. */
    window.scrollTo(0, 0);
    if (scrollTrigger) scrollTrigger.scroll(0);

    // Un frame después vuelve a comprobarlo: el pin-spacer termina de
    // asentarse tras el reflow y puede arrastrar el scroll otra vez.
    // El scroll-behavior se restaura AQUÍ dentro, no antes: si se
    // devolviera a `smooth` de forma síncrona, este último ajuste se
    // animaría y volvería a dejar la intro a medio zoom.
    requestAnimationFrame(function () {
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
        if (scrollTrigger) scrollTrigger.scroll(0);
      }
      // Se restaura para que el resto de la navegación por anclas
      // siga siendo suave
      html.style.scrollBehavior = previousBehavior;
    });
  }

  replayBtn.addEventListener('click', replayIntro);
  if (navReplayBtn) navReplayBtn.addEventListener('click', replayIntro);

  /* -------------------------------------------------------
     Arranque
     ------------------------------------------------------- */

  /* El navegador restaura por su cuenta la posición del scroll al
     refrescar (F5). Si estabas a mitad de la intro, volvías ahí con la
     nave ya ampliada y te perdías el efecto de la ventana. Con
     `manual` la página siempre arranca arriba del todo. */
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  /* Subida instantánea al tope. `scroll-behavior: smooth` está puesto
     en la hoja de estilos, así que un scrollTo normal se animaría y,
     mientras dura esa animación, la intro ya está montada: se veía la
     franja negra hasta que la animación terminaba (o hasta que subías
     a mano). Se desactiva el suave solo durante el salto. */
  function forceTop() {
    var previous = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    // Con el scroll bloqueado (`overflow:hidden` en html y body, durante
    // el vídeo) Chrome ignora window.scrollTo: medido, seguía en 3000.
    // Asignar scrollTop directamente sí funciona.
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    html.style.scrollBehavior = previous;
  }

  /* Llegada con ancla (por ejemplo desde contacto.html con
     index.html#home): la intro no se reproduce. Quien vuelve del
     contacto ya la ha visto, y repetirla en cada ida y vuelta cansa.
     El botón "Ver intro" del menú sigue estando para verla a demanda,
     así que la intro se OCULTA, no se destruye como en skipIntro(). */
  var deepLinked = window.location.hash.length > 1;

  if (deepLinked) {
    intro.style.display = 'none';
    gated.forEach(function (el) { el.classList.add('is-open'); });
    document.body.style.removeProperty('overflow');

    /* El navegador ya saltó al ancla ANTES de ocultar la intro, o sea
       contando sus 100vh: hay que rehacer el salto con el layout ya
       colapsado o la sección queda desplazada esa altura. */
    requestAnimationFrame(function () {
      var target = document.querySelector(window.location.hash);
      var previous = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
      html.style.scrollBehavior = previous;
      ScrollTrigger.refresh();
    });
  } else {
    forceTop();
    buildPhaseOne();

    /* Red de seguridad mientras la página se asienta. El
       scrollRestoration ya va en `manual` desde el <head>, pero al
       montar el pin ScrollTrigger inserta su spacer, recalcula y
       reposiciona el scroll: entre eso, las imágenes cargando y el
       `load`, la página puede acabar a media altura con la intro ya
       puesta (franja negra). Se fuerza el tope en cada refresh, pero
       SOLO durante el arranque: pasado ese momento un refresh viene de
       un resize del usuario y saltar arriba sería un salto absurdo. */
    var settling = true;

    ScrollTrigger.addEventListener('refresh', function () {
      if (settling) forceTop();
    });

    window.addEventListener('load', function () {
      forceTop();
      requestAnimationFrame(function () {
        forceTop();
        settling = false;
      });
    });

    // Volver atrás desde la caché de navegación reinstala la página
    // con su scroll de entonces
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) forceTop();
    });
  }

  // El vídeo empieza silenciado para no pelearse con las políticas de
  // autoplay; el sonido se activa en la fase 2
  portalVideo.muted = true;

  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
