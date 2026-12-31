/*! Leyendo JS a mano. Respeto. Igual aquí no hay nada. */
/* ============================================================
   Qontrol · Landing — interacciones
   Mejora progresiva: sin JS el contenido se ve completo.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- Colores de canvas según el tema ---------- */
  var palette = {};
  function readPalette() {
    var cs = getComputedStyle(root);
    ['p-base', 'p-accent', 'p-ink', 'p-node', 'p-bg'].forEach(function (k) { palette[k] = cs.getPropertyValue('--' + k).trim(); });
    palette.dark = root.dataset.theme === 'dark';
  }
  readPalette();

  /* ---------- Tema claro / oscuro (blanco y negro) ----------
     Por defecto sigue el tema del navegador y cambia en vivo si la persona
     lo cambia en su sistema. Si elige otro con el botón, se respeta; si
     vuelve a elegir el mismo del sistema, la página vuelve a seguirlo. */
  function initTheme() {
    var btn = $('#themeToggle');
    var meta = $('meta[name="theme-color"]');
    var KEY = 'qontrol-theme';
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var forced = /[?&]tema=(oscuro|claro)/.test(location.search);
    function system() { return mq && mq.matches ? 'dark' : 'light'; }
    function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
    function set(theme) {
      root.classList.add('theme-switching');
      root.dataset.theme = theme;
      var dark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      if (meta) meta.setAttribute('content', dark ? '#0E0F11' : '#FFFFFF');
      readPalette();
      document.dispatchEvent(new CustomEvent('qontrol:theme'));
      requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('theme-switching'); }); });
    }
    // Fundido suave de toda la página donde el navegador lo permite; si no, cambio limpio al instante.
    function apply(theme, animate) {
      if (animate && !reduceMotion && document.startViewTransition) document.startViewTransition(function () { set(theme); });
      else set(theme);
    }
    apply(root.dataset.theme === 'dark' ? 'dark' : 'light', false);
    btn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        if (next === system()) localStorage.removeItem(KEY); else localStorage.setItem(KEY, next);
      } catch (e) {}
      apply(next, true);
    });
    if (mq) {
      var follow = function () { if (!forced && !saved()) apply(system(), true); };
      if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
    }
  }

  /* ---------- Navegación ---------- */
  function initNav() {
    var nav = $('#nav'), toggle = $('#navToggle'), menu = $('#mobileMenu');
    // Páginas sin menú (como /tarjeta/): nada que hacer.
    if (!nav || !toggle || !menu) return;
    function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 24); }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    function setMenu(open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      menu.hidden = !open;
    }
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); }
    });

    var links = $$('.nav__links a');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['momentos', 'dia', 'beneficios', 'modulos', 'implementacion', 'preguntas'].forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- Utilidades de canvas ---------- */
  function fitCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height, dpr: dpr };
  }
  function whenVisible(el, onChange) {
    var io = new IntersectionObserver(function (entries) { onChange(entries[0].isIntersecting); }, { threshold: 0 });
    io.observe(el);
  }

  /* ---------- PC: la pantalla escala para caber en cualquier ancho ---------- */
  function initMonitor() {
    var screen = $('#monitorScreen'), ui = $('#monitorUi');
    if (!screen || !ui) return;
    var DESIGN_W = 1120;
    function fit() {
      var cs = getComputedStyle(screen);
      var inner = screen.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      screen.style.setProperty('--ui-s', (inner / DESIGN_W).toFixed(4));
      screen.style.setProperty('--ui-h', ui.offsetHeight + 'px');
    }
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(screen);
    else window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  }

  /* ---------- Pestañas por área ---------- */
  function initTabs() {
    var list = $('.tabs');
    if (!list) return;
    var tabs = $$('[role="tab"]', list);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    var current = 0, visible = false, hovering = false;

    function select(i, focus) {
      current = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === current;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
        panels[k].classList.toggle('is-active', on);
      });
      var bar = $('.tabs__bar', tabs[current]);
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
      if (focus) tabs[current].focus();
      if (tabs[current].scrollIntoView && list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: tabs[current].offsetLeft - 20, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
    function syncPause() { list.classList.toggle('is-paused', !visible || hovering); }
    var auto = false;
    function stopAuto() { auto = false; list.classList.add('is-static'); }

    list.classList.add('is-static');
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { stopAuto(); select(i); });
      $('.tabs__bar', t).addEventListener('animationend', function () { if (auto) select(current + 1); });
    });
    list.addEventListener('keydown', function (e) {
      var map = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 };
      if (e.key in map) { e.preventDefault(); stopAuto(); select(map[e.key], true); }
    });
    [list, $('.areas__panels')].forEach(function (el) {
      el.addEventListener('pointerenter', function () { hovering = true; syncPause(); });
      el.addEventListener('pointerleave', function () { hovering = false; syncPause(); });
      el.addEventListener('focusin', function () { hovering = true; syncPause(); });
      el.addEventListener('focusout', function () { hovering = false; syncPause(); });
    });
    whenVisible($('#areas'), function (vis) { visible = vis; syncPause(); });
    syncPause();
    // Tarjetas de producto y enlaces del pie abren su pestaña
    $$('[data-open-tab]').forEach(function (a) {
      a.addEventListener('click', function () { stopAuto(); select(+a.dataset.openTab); });
    });
  }

  /* ---------- Red conectada: la información viaja sin fin entre módulos ---------- */
  // [lat, lon] en grados. Separados al menos ~30° para que no se encimen.
  var NODES = {
    'Recepción': [5, 0], 'Citas': [40, -30], 'Consultas': [-35, -35], 'Historia Clínica': [10, -62],
    'Internamiento': [42, -95], 'Enfermería': [-12, -100], 'Quirófano': [-55, -75], 'Rayos X': [18, -138],
    'Ultrasonidos': [-38, -145], 'Cocina': [66, -130], 'Laboratorio': [35, 35], 'Synapse': [58, 82],
    'Resultados': [0, 72], 'Portal del Paciente': [-42, 42], 'Farmacia': [-8, 140], 'Inventario': [-50, 112],
    'Caja': [25, 112], 'Facturación FEL': [52, 155], 'Reportes': [-28, 178]
  };
  // [desde, hacia, qué pasa, peso]. Solo conexiones que el sistema hace de verdad.
  var HOPS = [
    ['Recepción', 'Internamiento', 'El paciente se admite a internamiento desde recepción.', 3],
    ['Recepción', 'Laboratorio', 'La orden llega al laboratorio sin volver a digitarse.', 2],
    ['Recepción', 'Citas', 'Se agenda la cita del paciente.', 1],
    ['Citas', 'Consultas', 'La cita se convierte en consulta cuando el paciente llega.', 1],
    ['Consultas', 'Internamiento', 'La consulta del paciente internado se carga a la cuenta del internamiento.', 2],
    ['Consultas', 'Historia Clínica', 'La consulta queda en la historia clínica.', 1],
    ['Consultas', 'Farmacia', 'La receta llega a la cola de farmacia.', 1],
    ['Consultas', 'Laboratorio', 'El médico solicita exámenes de laboratorio.', 1],
    ['Historia Clínica', 'Consultas', 'El médico revisa los antecedentes antes de atender.', 1],
    ['Internamiento', 'Enfermería', 'Enfermería recibe al paciente en su cama.', 3],
    ['Internamiento', 'Rayos X', 'Se solicita una placa de Rayos X para el paciente internado.', 1],
    ['Internamiento', 'Ultrasonidos', 'Se solicita un ultrasonido para el paciente internado.', 1],
    ['Internamiento', 'Quirófano', 'Se programa la cirugía del paciente.', 1],
    ['Internamiento', 'Cocina', 'La dieta se asigna desde el internamiento y cocina la ve por habitación.', 1],
    ['Internamiento', 'Caja', 'Al dar de alta, la cuenta ya trae los cargos del internamiento.', 1],
    ['Enfermería', 'Laboratorio', 'Enfermería pide exámenes para el paciente internado.', 2],
    ['Enfermería', 'Inventario', 'El medicamento administrado se descuenta de la bodega.', 2],
    ['Quirófano', 'Internamiento', 'Después de la cirugía, el paciente vuelve a su cama.', 1],
    ['Rayos X', 'Internamiento', 'El estudio queda cargado a la cuenta del internamiento.', 1],
    ['Ultrasonidos', 'Internamiento', 'El estudio queda cargado a la cuenta del internamiento.', 1],
    ['Cocina', 'Internamiento', 'Cada habitación recibe la dieta indicada.', 1],
    ['Laboratorio', 'Synapse', 'La muestra entra al analizador conectado.', 3],
    ['Laboratorio', 'Caja', 'La orden se cobra en caja.', 1],
    ['Synapse', 'Resultados', 'El equipo envía el resultado por ASTM o HL7.', 1],
    ['Resultados', 'Internamiento', 'El médico tratante ve el resultado del paciente internado.', 2],
    ['Resultados', 'Portal del Paciente', 'El paciente consulta su resultado validado en su portal.', 1],
    ['Resultados', 'Historia Clínica', 'El resultado queda en la historia clínica.', 1],
    ['Portal del Paciente', 'Recepción', 'Menos llamadas a recepción para preguntar por resultados.', 1],
    ['Farmacia', 'Inventario', 'La venta descuenta las existencias del inventario de farmacia.', 1],
    ['Farmacia', 'Caja', 'La venta se cobra en caja.', 1],
    ['Inventario', 'Reportes', 'Existencias y vencimientos a la vista de gerencia.', 1],
    ['Caja', 'Facturación FEL', 'Los cobros de órdenes, consultas e imagen se facturan con FEL desde la misma caja.', 2],
    ['Caja', 'Reportes', 'El corte de caja queda en los reportes.', 1],
    ['Facturación FEL', 'Recepción', 'La factura queda en Facturación y recepción sigue con el siguiente paciente.', 1],
    ['Reportes', 'Recepción', 'Y la operación sigue: llega el siguiente paciente.', 1]
  ];

  function initNetwork() {
    var canvas = $('#networkCanvas');
    if (!canvas) return;
    var box = $('#hop'), routeEl = $('#hopRoute'), textEl = $('#hopText');
    var ctx, w, h, dots = [], running = false, raf = 0, last = 0, clock = 0;
    var rotY = 0, tilt = 0.26, tiltTarget = 0.26;
    // Arrastre: drag = puntero activo, spin = inercia al soltar (rad/ms),
    // follow = cuánto vuelve el globo a seguir solo la información (0 a 1).
    var drag = null, spin = 0, follow = 1, idleUntil = 0, userTilt = false;
    var TRAVEL = 1600, DWELL = 650, FADE = 6500, SEGS = 36;
    var nodes = {}, out = {}, trails = [], walkers = [], visible = false;

    Object.keys(NODES).forEach(function (name) {
      var lat = NODES[name][0] * Math.PI / 180, lon = NODES[name][1] * Math.PI / 180;
      nodes[name] = { name: name, lon: lon, lit: 0, v: [Math.cos(lat) * Math.sin(lon), -Math.sin(lat), -Math.cos(lat) * Math.cos(lon)] };
    });
    HOPS.forEach(function (hp) { (out[hp[0]] = out[hp[0]] || []).push(hp); });

    function slerp(a, b, t) {
      var d = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(d), so = Math.sin(om) || 1;
      var ka = Math.sin((1 - t) * om) / so, kb = Math.sin(t * om) / so;
      return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
    }
    function angleTo(from, to) { var d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
    var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

    // Proyección: se calcula seno/coseno una vez por cuadro
    var P = { cy: 1, sy: 0, cx: 1, sx: 0, R: 100, ox: 0, oy: 0 };
    function project(v, lift, o) {
      var x = v[0] * lift, y = v[1] * lift, z = v[2] * lift;
      var x1 = x * P.cy - z * P.sy, z1 = x * P.sy + z * P.cy;
      var y2 = y * P.cx - z1 * P.sx, z2 = y * P.sx + z1 * P.cx;
      var s = 3.2 / (3.2 + z2);
      o.x = P.ox + x1 * P.R * s; o.y = P.oy + y2 * P.R * s; o.z = z2; o.s = s;
      return o;
    }
    // Puntos de arco reutilizables (sin crear objetos en cada cuadro)
    var arcBuf = [];
    for (var ab = 0; ab <= SEGS; ab++) arcBuf.push({ x: 0, y: 0, z: 0, s: 1 });
    function arc(a, b, upto) {
      var n = Math.max(1, Math.round(upto * SEGS));
      for (var i = 0; i <= n; i++) { var t = i / SEGS; project(slerp(a, b, Math.min(t, upto)), 1 + Math.sin(Math.PI * Math.min(t, upto)) * 0.1, arcBuf[i]); }
      return n;
    }
    function strokeArc(a, b, upto, alpha, width) {
      var n = arc(a, b, upto);
      var front = new Path2D(), back = new Path2D(), inF = false, inB = false;
      for (var i = 1; i <= n; i++) {
        var p0 = arcBuf[i - 1], p1 = arcBuf[i], isFront = (p0.z + p1.z) / 2 < 0.25;
        var path = isFront ? front : back;
        if (isFront ? !inF : !inB) { path.moveTo(p0.x, p0.y); }
        path.lineTo(p1.x, p1.y);
        inF = isFront; inB = !isFront;
      }
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha; ctx.stroke(front);
      ctx.globalAlpha = alpha * 0.22; ctx.stroke(back);
      return arcBuf[n];
    }

    function pickHop(wk) {
      var options = out[wk.at] || HOPS;
      var pool = options.filter(function (hp) { return hp[1] !== wk.prev; });
      if (!pool.length) pool = options;
      var total = 0; pool.forEach(function (hp) { total += hp[3] || 1; });
      var r = Math.random() * total;
      for (var i = 0; i < pool.length; i++) { r -= pool[i][3] || 1; if (r <= 0) return pool[i]; }
      return pool[pool.length - 1];
    }
    function announce(hp) {
      if (!box) return;
      box.classList.add('is-swapping');
      setTimeout(function () {
        routeEl.innerHTML = '<span>' + hp[0] + '</span><i aria-hidden="true">→</i><span>' + hp[1] + '</span>';
        textEl.textContent = hp[2];
        box.classList.remove('is-swapping');
      }, 260);
    }
    function launch(wk) {
      wk.hop = pickHop(wk); wk.phase = 'travel'; wk.t0 = clock;
      if (wk.featured) announce(wk.hop);
    }

    walkers = [
      { at: 'Recepción', prev: null, featured: true, delay: 0 },
      { at: 'Internamiento', prev: null, featured: false, delay: 900 },
      { at: 'Farmacia', prev: null, featured: false, delay: 1800 }
    ];

    function build() {
      var f = fitCanvas(canvas); ctx = f.ctx; w = f.w; h = f.h;
      var n = w < 600 ? 650 : 1100;
      dots = [];
      var golden = Math.PI * (3 - Math.sqrt(5));
      for (var i = 0; i < n; i++) {
        var y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
        dots.push([Math.cos(th) * r, y, Math.sin(th) * r]);
      }
      draw();
    }

    function step(dt) {
      clock += dt;
      walkers.forEach(function (wk) {
        if (!wk.hop) { if (clock >= wk.delay) launch(wk); return; }
        var el = clock - wk.t0;
        if (wk.phase === 'travel' && el >= TRAVEL) {
          trails.push({ a: wk.hop[0], b: wk.hop[1], born: clock, featured: wk.featured });
          nodes[wk.hop[1]].lit = 1;
          wk.prev = wk.at; wk.at = wk.hop[1]; wk.phase = 'dwell'; wk.t0 = clock;
        } else if (wk.phase === 'dwell' && el >= DWELL) {
          launch(wk);
        }
      });
      for (var i = trails.length - 1; i >= 0; i--) if (clock - trails[i].born > FADE) trails.splice(i, 1);
      var decay = Math.exp(-dt / 900);
      Object.keys(nodes).forEach(function (k) { nodes[k].lit *= decay; });

      // Si alguien lo gira, el globo obedece; al soltar sigue un poco por inercia,
      // espera y vuelve con suavidad a seguir la información, sin saltos.
      if (drag) {
        follow = 0;
      } else if (spin) {
        rotY += spin * dt; spin *= Math.exp(-dt / 650);
        if (Math.abs(spin) < 0.00003) { spin = 0; idleUntil = clock + 1800; }
      } else if (clock > idleUntil) {
        if (userTilt) { userTilt = false; tiltTarget = 0.26; }
        follow = Math.min(1, follow + dt / 2600);
      }
      if (!drag && !spin && follow > 0) {
        var lead = walkers[0], target = lead.hop ? nodes[lead.phase === 'travel' ? lead.hop[1] : lead.at] : nodes['Recepción'];
        rotY += (angleTo(rotY, -target.lon) * (1 - Math.exp(-dt / 1700)) + dt * 0.00002) * follow * follow;
      }
      if (!drag) tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt / (follow < 1 ? 900 : 400)));
    }

    var tmp = { x: 0, y: 0, z: 0, s: 1 };
    function draw() {
      ctx.clearRect(0, 0, w, h);
      // Tamaño que garantiza que esfera, arcos (hasta 1.18 R con la perspectiva),
      // el brillo del pulso y los nombres quepan siempre dentro del lienzo.
      P.R = Math.max(60, Math.min((w / 2 - 24) / 1.18, (h / 2 - 26) / 1.18)); P.ox = w / 2; P.oy = h * 0.5;
      P.cy = Math.cos(rotY); P.sy = Math.sin(rotY); P.cx = Math.cos(tilt); P.sx = Math.sin(tilt);
      var ink = 'rgb(' + palette['p-ink'] + ')', accent = 'rgb(' + palette['p-node'] + ')';

      // Esfera de puntos
      ctx.fillStyle = ink;
      for (var i = 0; i < dots.length; i++) {
        var p = project(dots[i], 1, tmp), depth = (1 - p.z) / 2;
        ctx.globalAlpha = 0.05 + depth * 0.3;
        var sz = (0.8 + depth * 1.1) * p.s;
        ctx.fillRect(p.x, p.y, sz, sz);
      }

      // Rastros que se desvanecen poco a poco (nunca desaparecen de golpe)
      ctx.strokeStyle = accent; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      trails.forEach(function (tr) {
        var age = (clock - tr.born) / FADE, a = Math.pow(1 - age, 1.6) * (tr.featured ? 0.75 : 0.4);
        if (a > 0.01) strokeArc(nodes[tr.a].v, nodes[tr.b].v, 1, a, tr.featured ? 2 : 1.5);
      });

      // Pulsos en viaje
      walkers.forEach(function (wk) {
        if (!wk.hop || wk.phase !== 'travel') return;
        var t = ease(clamp((clock - wk.t0) / TRAVEL, 0, 1));
        var head = strokeArc(nodes[wk.hop[0]].v, nodes[wk.hop[1]].v, Math.max(t, 0.001), wk.featured ? 0.95 : 0.55, wk.featured ? 2.2 : 1.6);
        var front = clamp((0.35 - head.z) / 0.7, 0.2, 1);
        var g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, wk.featured ? 14 : 9);
        g.addColorStop(0, accent); g.addColorStop(1, 'rgba(' + palette['p-node'] + ',0)');
        ctx.globalAlpha = front * (wk.featured ? 0.95 : 0.6);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(head.x, head.y, wk.featured ? 14 : 9, 0, Math.PI * 2); ctx.fill();
      });

      // Nodos con su nombre
      var lead = walkers[0], dest = lead.hop ? (lead.phase === 'travel' ? lead.hop[1] : lead.at) : 'Recepción';
      var from = lead.hop ? lead.hop[0] : null;
      ctx.font = '500 13px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      var halo = 'rgb(' + palette['p-bg'] + ')';
      var pulse = Math.sin(clock * 0.004);
      // Puntos de cada nodo; los nombres se dibujan después sin encimarse
      var labels = [];
      Object.keys(nodes).forEach(function (name) {
        var n = nodes[name], p2 = project(n.v, 1, tmp);
        var vis = clamp((0.3 - p2.z) / 0.6, 0, 1);
        if (vis <= 0.02) return;
        var key = name === dest || name === from;
        var r = (3.2 + n.lit * 2.5 + (name === dest ? 1.5 + pulse * 0.8 : 0)) * p2.s;
        ctx.globalAlpha = vis * (key || n.lit > 0.1 ? 1 : 0.5);
        ctx.fillStyle = key || n.lit > 0.05 ? accent : ink;
        ctx.beginPath(); ctx.arc(p2.x, p2.y, r, 0, Math.PI * 2); ctx.fill();
        if (name === dest) {
          ctx.globalAlpha = vis * 0.35; ctx.strokeStyle = accent; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(p2.x, p2.y, r + 7 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
        }
        if (key || vis > 0.3) labels.push({ name: name, x: p2.x, y: p2.y, vis: vis, key: key, rank: (key ? 2 : 0) + vis + n.lit });
      });
      labels.sort(function (a, b) { return b.rank - a.rank; });
      var placed = [];
      ctx.lineWidth = 5;
      labels.forEach(function (lb) {
        var tw = ctx.measureText(lb.name).width, right = lb.x >= P.ox - 10;
        if (right && lb.x + 12 + tw > w - 12) right = false;
        if (!right && lb.x - 12 - tw < 12) right = true;
        var lx = lb.x + (right ? 12 : -12), x0 = right ? lx : lx - tw;
        var box = { l: x0 - 4, r: x0 + tw + 4, t: lb.y - 10, b: lb.y + 10 };
        for (var i = 0; i < placed.length; i++) {
          var q = placed[i];
          if (box.l < q.r && box.r > q.l && box.t < q.b && box.b > q.t) { if (!lb.key) return; }
        }
        placed.push(box);
        ctx.textAlign = right ? 'left' : 'right';
        ctx.globalAlpha = lb.vis * 0.9; ctx.strokeStyle = halo; ctx.strokeText(lb.name, lx, lb.y);
        ctx.globalAlpha = lb.vis * (lb.key ? 1 : 0.6); ctx.fillStyle = ink; ctx.fillText(lb.name, lx, lb.y);
      });
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      var dt = last ? Math.min(now - last, 34) : 16; last = now;
      step(dt); draw();
      raf = requestAnimationFrame(tick);
    }
    function start() { if (running || reduceMotion) return; running = true; last = 0; raf = requestAnimationFrame(tick); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    rotY = -nodes['Recepción'].lon;
    build();
    if (reduceMotion) {
      // Imagen fija: un recorrido completo, sin animación
      [['Recepción', 'Internamiento'], ['Internamiento', 'Enfermería'], ['Enfermería', 'Laboratorio'], ['Laboratorio', 'Synapse']].forEach(function (pr) {
        trails.push({ a: pr[0], b: pr[1], born: clock, featured: true });
      });
      walkers[0].at = 'Synapse';
      draw();
    }
    whenVisible(canvas, function (vis) { visible = vis; vis ? start() : stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
    document.addEventListener('qontrol:theme', function () { if (!running) draw(); });
    var rt = 0, lastW = canvas.clientWidth, lastH = canvas.clientHeight;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (canvas.clientWidth === lastW && canvas.clientHeight === lastH) return;
        lastW = canvas.clientWidth; lastH = canvas.clientHeight; build();
      }, 180);
    });
    // Mantener presionado y arrastrar gira el globo. En pantallas táctiles solo
    // se gira de lado, para que deslizar hacia arriba o abajo siga moviendo la página.
    var host = canvas.parentElement, hint = $('.hero__hint', host), vel = 0;
    host.classList.add('is-draggable');
    if (hint) hint.textContent = finePointer ? 'Mantén presionado y arrastra para girarlo' : 'Desliza de lado para girarlo';
    host.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
      spin = 0; vel = 0;
      try { host.setPointerCapture(e.pointerId); } catch (err) { /* sin captura también funciona */ }
      host.classList.add('is-grabbing');
      if (e.pointerType === 'mouse') e.preventDefault();
    });
    host.addEventListener('pointermove', function (e) {
      if (!drag) {
        if (finePointer && follow === 1) {
          var r = canvas.getBoundingClientRect();
          tiltTarget = 0.26 + ((e.clientY - r.top) / r.height - 0.5) * 0.4;
        }
        return;
      }
      if (e.pointerId !== drag.id) return;
      var now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 1 / P.R;
      vel = vel * 0.5 + (dx * k / Math.max(8, now - drag.t)) * 0.5;
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      rotY += dx * k;
      if (e.pointerType !== 'touch') { tilt = clamp(tilt + dy * k * 0.7, -0.35, 0.85); tiltTarget = tilt; userTilt = true; }
      if (dx || dy) host.classList.add('was-dragged');
      if (!running) draw();
    });
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var still = performance.now() - drag.t > 90;
      drag = null; follow = 0;
      host.classList.remove('is-grabbing');
      spin = reduceMotion || still || e.type === 'pointercancel' ? 0 : clamp(vel, -0.012, 0.012);
      if (!spin) idleUntil = clock + 1800;
    }
    host.addEventListener('pointerup', release);
    host.addEventListener('pointercancel', release);
    host.addEventListener('pointerleave', function () { if (!drag && follow === 1) tiltTarget = 0.26; });
  }

  /* ---------- Módulos (los 36 del sistema, hospital primero, por solución) ---------- */
  // Último campo: soluciones que incluyen el módulo, según la matriz de modos de
  // operación de la app (src/lib/operationMode.ts). Los módulos hospitalarios
  // (internamiento, enfermería, quirófano, imagen, cocina) se venden en QontrolHosp.
  var MODULES = [
    ['hos', 'Internamiento', 'Encamamiento y censo.', 'Gestiona ingresos, camas, censo y la cuenta de cada paciente internado, con médico tratante asignado. Laboratorio, Rayos X y ultrasonidos se cargan directo a su cuenta.', ['hosp']],
    ['hos', 'Enfermería y Emergencia', 'Pantallas propias para enfermería.', 'Enfermería trabaja con sus propias pantallas: emergencia, encamamiento, órdenes de laboratorio, insumos de su área y medicamentos administrados, que se descuentan de la bodega.', ['hosp']],
    ['hos', 'Quirófano', 'Cirugías organizadas.', 'Organiza las cirugías y sus paquetes quirúrgicos dentro de la misma plataforma, con el personal de quirófano y sus permisos.', ['hosp']],
    ['hos', 'Rayos X', 'Solicitudes de imagen.', 'Solicitudes de Rayos X con su catálogo y su cobro, o cargadas directamente a la cuenta de un paciente internado.', ['hosp']],
    ['hos', 'Ultrasonidos', 'Estudios de ultrasonido.', 'Solicitudes de ultrasonido con su catálogo y su cobro, o cargadas directamente a la cuenta de un paciente internado.', ['hosp']],
    ['hos', 'Cocina', 'Dietas de pacientes internados.', 'Muestra las dietas activas de los pacientes internados, ordenadas por habitación. Las dietas se asignan desde el internamiento.', ['hosp']],
    ['lab', 'Órdenes de Trabajo', 'Proceso controlado de principio a fin.', 'Controla todo el proceso desde que entra el paciente: exámenes solicitados, pagos, muestra, estado de proceso y entrega final. Todo queda trazable.', ['hosp', 'lab']],
    ['lab', 'Resultados', 'Captura, validación y PDF.', 'Captura, valida y entrega resultados con formato profesional, dentro de la misma orden de trabajo. Maneja valores de referencia y genera PDF listos para el paciente o el médico.', ['hosp', 'lab']],
    ['lab', 'Catálogo de Exámenes', 'Exámenes y precios claros.', 'Mantén ordenados tus exámenes, perfiles, precios y áreas. Facilita cotizar, crear órdenes y estandarizar la forma en que trabaja el laboratorio.', ['hosp', 'lab']],
    ['lab', 'Synapse', 'Equipos conectados.', 'Conecta equipos de laboratorio para reducir la digitación. Recibe resultados de analizadores mediante ASTM, HL7 o archivos planos, según el equipo.', ['hosp', 'lab']],
    ['lab', 'Control de Calidad', 'Controles internos y trazabilidad.', 'Gestión de calidad del laboratorio: controles internos de equipos, temperatura y ambiente, lotes de material de control, estadística acumulada, revisión y trazabilidad.', ['hosp', 'lab']],
    ['lab', 'Bitácora Diaria', 'Evidencia diaria del laboratorio.', 'Registra controles de inicio de turno, temperaturas, control de calidad y observaciones. Ayuda a mantener evidencia interna y orden en la operación.', ['hosp', 'lab']],
    ['lab', 'Laboratorios Referentes', 'Referencias y comisiones.', 'Registra los laboratorios y hospitales que te refieren exámenes, con su comisión. Cada laboratorio referente puede consultar sus comisiones desde su propio portal.', ['hosp', 'lab', 'clinic']],
    ['lab', 'Logística', 'Envíos y recolecciones controlados.', 'Registra envíos y recolecciones, con los insumos del inventario que viajan y sus devoluciones.', ['hosp', 'lab', 'clinic']],
    ['cli', 'Consultas', 'Atención médica documentada.', 'Gestiona consultas clínicas, signos vitales, diagnósticos, recetas, constancias y seguimiento del paciente. Ideal para clínicas, médicos independientes y sanatorios.', ['hosp', 'clinic']],
    ['cli', 'Historia Clínica', 'El expediente clínico completo.', 'Reúne la historia clínica del paciente para que el médico tenga antecedentes, consultas y seguimiento en un solo lugar.', ['hosp', 'clinic']],
    ['cli', 'Catálogo de Servicios', 'Servicios clínicos y precios.', 'Mantén ordenados los servicios clínicos y sus precios para cotizar, cobrar y cargarlos a la cuenta del paciente.', ['hosp', 'clinic']],
    ['lab', 'Portal del Paciente', 'Resultados de laboratorio en línea.', 'El paciente consulta sus órdenes y resultados de laboratorio validados y descarga su PDF desde un portal propio. Reduce llamadas repetitivas y mejora la entrega.', ['hosp', 'lab']],
    ['far', 'Farmacia y Punto de Venta', 'Ventas rápidas y caja.', 'Opera una farmacia completa con punto de venta, ventas, caja propia, clientes y reportes. Funciona como sistema de farmacia independiente o conectado con la clínica.', ['hosp', 'farm']],
    ['far', 'Recetas', 'De la consulta a la farmacia.', 'Cuando clínica y farmacia operan juntas en Qontrol, las recetas del médico llegan a la cola de farmacia para despacharlas sin volver a escribirlas.', ['hosp', 'farm']],
    ['far', 'Compras y Proveedores', 'Abastecimiento ordenado.', 'Catálogo de productos, proveedores, compras, entradas y precios de la farmacia en un mismo flujo.', ['hosp', 'farm']],
    ['far', 'Traslados', 'Existencias donde se necesitan.', 'Mueve existencias entre tus farmacias con registro de cada traslado. El inventario se lleva por producto, lote y vencimiento.', ['hosp', 'farm']],
    ['op', 'Dashboard', 'Vista general de la operación.', 'Ten a la vista lo más importante: órdenes del día, pendientes, ingresos, farmacia, clínica y actividad general. Ideal para tomar decisiones rápidas sin revisar hojas o reportes separados.', ['hosp', 'lab', 'clinic', 'farm']],
    ['op', 'Pacientes', 'Expedientes ordenados.', 'Centraliza la información de cada paciente en un expediente ordenado. Evita duplicar datos y permite consultar historial, órdenes anteriores y seguimiento en segundos.', ['hosp', 'lab', 'clinic', 'farm']],
    ['op', 'Citas y Agenda', 'Atención mejor organizada.', 'Organiza la atención diaria con horarios, estados y seguimiento. Ayuda a evitar confusiones en recepción y convierte la cita en orden de trabajo o en consulta, según tu solución.', ['hosp', 'lab', 'clinic']],
    ['op', 'Cotizaciones', 'Propuestas más profesionales.', 'Crea cotizaciones profesionales para tus pacientes. Cuando las aceptan, las conviertes en orden o en consulta.', ['hosp', 'lab', 'clinic']],
    ['op', 'Caja y Cobros', 'Control real de ingresos.', 'Lleva control de cobros, saldos, pagos parciales y cortes de caja. Ayuda a saber qué está pagado, qué está pendiente y cuánto ingresó realmente. Puede operar como caja separada de la recepción.', ['hosp', 'lab', 'clinic']],
    ['op', 'Inventario y Bodegas', 'Evita faltantes y pérdidas.', 'Controla insumos, reactivos, lotes, bodegas por sucursal y vencimientos. Evita quedarte sin materiales clave y ayuda a reducir pérdidas por productos vencidos o mal registrados.', ['hosp', 'lab', 'clinic']],
    ['op', 'Reportes', 'Decisiones con datos.', 'Consulta información clave sobre ingresos, órdenes, pacientes, médicos, exámenes, farmacia, inventario y actividad clínica. Ideal para administración y gerencia.', ['hosp', 'lab', 'clinic']],
    ['adm', 'Facturación FEL', 'Facturas desde el cobro.', 'Emite facturas electrónicas FEL desde los cobros de órdenes, consultas e imagen. Administración gestiona la facturación y caja puede facturar los cobros que quedaron pendientes. Requiere habilitar FEL con tu certificador.', ['hosp', 'lab', 'clinic']],
    ['adm', 'Contabilidad', 'Cuentas bancarias y movimientos.', 'Cuentas bancarias, saldos y movimientos. Las transferencias cobradas llegan a la cuenta que elijas como predeterminada.', ['hosp', 'lab', 'clinic']],
    ['adm', 'Médicos y Comisiones', 'Referencias bajo control.', 'Gestiona médicos referentes, órdenes enviadas y comisiones. Cada médico puede consultar sus pacientes, órdenes y comisiones desde el Portal Médico.', ['hosp', 'lab', 'clinic']],
    ['adm', 'Portal Médico', 'Comunicación más ágil.', 'Permite que médicos referentes consulten sus pacientes, órdenes y comisiones sin llamar ni saturar al equipo.', ['hosp', 'lab', 'clinic']],
    ['adm', 'Multisucursal', 'Varias sedes en orden.', 'Asigna usuarios y bodegas por sucursal, o maneja cada sede como una cuenta separada y cambia entre ellas con el mismo usuario.', ['hosp', 'lab', 'clinic', 'farm']],
    ['adm', 'Configuración y Permisos', 'Sistema adaptado a tu operación.', 'Adapta el sistema a tu institución: datos generales, usuarios, permisos por rol o por persona, formatos de PDF, menú y módulos activos.', ['hosp', 'lab', 'clinic', 'farm']],
    ['adm', 'Modos de Operación', 'Activa solo lo que necesitas.', 'Qontrol se adapta por módulos: solo laboratorio, solo clínica, laboratorio y clínica, solo farmacia, clínica con farmacia u operación completa.', ['hosp', 'lab', 'clinic', 'farm']]
  ];
  var AREAS = { hos: 'Hospital y sanatorio', lab: 'Laboratorio', cli: 'Clínica', far: 'Farmacia', op: 'Operación', adm: 'Administración' };
  var PRODUCTS = { hosp: ['Qontrol', 'Hosp'], lab: ['Qontro', 'Lab'], clinic: ['Qontrol', 'Clinic'], farm: ['Qontrol', 'Farm'] };
  var SHORT = { hosp: 'Hosp', lab: 'Lab', clinic: 'Clinic', farm: 'Farm' };

  var SYSTEMS = [
    { key: 'hosp', area: 'hos', for: 'Hospitales y sanatorios', lead: 'Lo propio del hospital y el sanatorio' },
    { key: 'lab', area: 'lab', for: 'Laboratorios', lead: 'Lo propio del laboratorio' },
    { key: 'clinic', area: 'cli', for: 'Clínicas', lead: 'Lo propio de la clínica' },
    { key: 'farm', area: 'far', for: 'Farmacias', lead: 'Lo propio de la farmacia' }
  ];

  function initModules() {
    var box = $('#systems'), sheet = $('#moduleSheet');
    if (!box) return;
    var countEl = $('#moduleCount');
    if (countEl) countEl.textContent = MODULES.length;
    $$('.stat [data-count]').forEach(function (el) { if (el.dataset.count === '36') { el.dataset.count = MODULES.length; el.textContent = MODULES.length; } });
    var pw = function (k) { return PRODUCTS[k][0] + '<b>' + PRODUCTS[k][1] + '</b>'; };
    var name = function (k) { return PRODUCTS[k].join(''); };

    box.innerHTML = SYSTEMS.map(function (sys, si) {
      var inSys = MODULES.map(function (m, i) { return { m: m, i: i }; }).filter(function (x) { return x.m[4].indexOf(sys.key) > -1; });
      var own = inSys.filter(function (x) { return x.m[0] === sys.area; });
      var also = inSys.filter(function (x) { return x.m[0] !== sys.area; });
      var tiles = own.map(function (x) {
        return '<button type="button" class="tile" data-index="' + x.i + '"><strong>' + x.m[1] + '</strong>' +
          '<span class="tile__desc">' + x.m[2] + '</span></button>';
      }).join('');
      var alsoHtml = sys.key === 'hosp'
        ? '<div class="system__also"><span>En su operación completa, además incluye todo lo de</span><div class="system__chips">' +
            ['lab', 'clinic', 'farm'].map(function (k) { return '<a class="chip-link" href="#sys-' + k + '" data-open-system="' + k + '">' + name(k) + '</a>'; }).join('') + '</div></div>'
        : '<div class="system__also"><span>También incluye</span><div class="system__chips">' +
            also.map(function (x) { return '<button type="button" class="chip-mod" data-index="' + x.i + '">' + x.m[1] + '</button>'; }).join('') + '</div></div>';
      return '<details class="system" id="sys-' + sys.key + '" data-system="' + sys.key + '">' +
        '<summary><span class="system__name"><strong class="pw">' + pw(sys.key) + '</strong><small>' + sys.for + '</small></span>' +
        '<span class="system__count">' + inSys.length + ' módulos</span><span class="system__chev" aria-hidden="true"></span></summary>' +
        '<div class="system__body"><p class="system__lead">' + sys.lead + '</p><div class="system__grid">' + tiles + '</div>' + alsoHtml + '</div></details>';
    }).join('');

    var all = $$('.system', box);
    var EASE = 'cubic-bezier(.22,1,.36,1)';

    // Apertura: el panel crece; el contenido no entra en cascada.
    function animateOpen(d, done) {
      if (d.open) { if (done) done(); return; }
      d.open = true;
      var body = $('.system__body', d);
      if (reduceMotion || !body.animate) { if (done) done(); return; }
      var h = body.scrollHeight;
      body.style.overflow = 'hidden';
      var a = body.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 720, easing: EASE });
      a.onfinish = a.oncancel = function () { body.style.overflow = ''; if (done) done(); };
    }
    function animateClose(d) {
      if (!d.open) return;
      var body = $('.system__body', d);
      if (reduceMotion || !body.animate) { d.open = false; return; }
      body.style.overflow = 'hidden';
      var a = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: EASE });
      a.onfinish = function () { d.open = false; body.style.overflow = ''; };
    }
    all.forEach(function (d) {
      $('summary', d).addEventListener('click', function (e) {
        e.preventDefault();
        d.dataset.touched = '1'; // la persona decidió: el scroll ya no lo toca
        d.open ? animateClose(d) : animateOpen(d);
      });
    });

    function openSystem(k, scroll) {
      var t = $('#sys-' + k);
      if (!t) return;
      t.dataset.touched = '1';
      animateOpen(t);
      if (scroll) t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
    box.addEventListener('click', function (e) {
      var link = e.target.closest('[data-open-system]');
      if (link) { e.preventDefault(); openSystem(link.dataset.openSystem, true); return; }
      var item = e.target.closest('[data-index]');
      if (!item || !sheet || typeof sheet.showModal !== 'function') return;
      var m = MODULES[+item.dataset.index];
      $('#sheetArea').textContent = AREAS[m[0]] + ', en ' + m[4].map(name).join(', ');
      $('#sheetTitle').textContent = m[1];
      $('#sheetText').textContent = m[3];
      sheet.showModal();
    });
    if (sheet) sheet.addEventListener('click', function (e) {
      if (e.target !== sheet) return;
      var r = sheet.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
    });
    // Botones "Ver módulos de…" de las pestañas abren su sistema
    $$('[data-filter-link]').forEach(function (a) {
      a.addEventListener('click', function () { var k = a.dataset.filterLink; if (PRODUCTS[k]) openSystem(k, false); });
    });
  }

  /* ---------- Calculadora: horas de digitación que se evitan ---------- */
  function initCalc() {
    var form = $('#calc');
    if (!form) return;
    var DAYS = 26;
    var el = {
      orders: $('#cOrders'), exams: $('#cExams'), minutes: $('#cMinutes'), share: $('#cShare'),
      oOrders: $('#oOrders'), oExams: $('#oExams'), oMinutes: $('#oMinutes'), oShare: $('#oShare'),
      hours: $('#rHours'), days: $('#rDays'), examsMonth: $('#rExams'), formula: $('#rFormula')
    };
    var shown = { hours: 0, days: 0, exams: 0 }, raf = 0;
    var announce = $('#calcAnnounce'), announceT = 0;
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    var fmt = function (v, dec) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
    var num = function (v) { return String(+v).replace(/\.0$/, ''); };

    function paintFill(input) {
      var pct = (input.value - input.min) / (input.max - input.min) * 100;
      input.style.setProperty('--fill', pct + '%');
    }
    function render(target) {
      var smart = function (v) { return v < 0.05 ? '0' : fmt(v, v < 10 ? 1 : 0); };
      el.hours.textContent = smart(target.hours);
      el.days.textContent = smart(target.days);
      el.examsMonth.textContent = fmt(target.exams, 0);
    }
    function update() {
      var orders = +el.orders.value, exams = +el.exams.value, minutes = +el.minutes.value, share = +el.share.value;
      el.oOrders.textContent = orders;
      el.oExams.textContent = num(exams);
      el.oMinutes.textContent = num(minutes) + ' min';
      el.oShare.textContent = share + '%';
      el.orders.setAttribute('aria-valuetext', orders + ' órdenes al día');
      el.exams.setAttribute('aria-valuetext', num(exams) + ' exámenes por orden');
      el.minutes.setAttribute('aria-valuetext', num(minutes) + ' minutos por examen');
      el.share.setAttribute('aria-valuetext', share + ' por ciento de exámenes conectables');
      [el.orders, el.exams, el.minutes, el.share].forEach(paintFill);

      var examsDay = orders * exams * share / 100;
      var target = { hours: examsDay * minutes * DAYS / 60, exams: examsDay * DAYS };
      target.days = target.hours / 8;
      clearTimeout(announceT);
      announceT = setTimeout(function () {
        if (announce) announce.textContent = 'Podrías evitar unas ' + Math.round(target.hours) + ' horas de digitación al mes.';
      }, 450);
      el.formula.textContent = orders + ' órdenes × ' + num(exams) + ' exámenes × ' + share + '% × ' + num(minutes) + ' min × ' + DAYS + ' días';

      cancelAnimationFrame(raf);
      if (reduceMotion) { shown = target; render(target); return; }
      var from = { hours: shown.hours, days: shown.days, exams: shown.exams }, start = performance.now();
      (function tick(now) {
        var t = clamp((now - start) / 420, 0, 1), e = 1 - Math.pow(1 - t, 3);
        shown = { hours: from.hours + (target.hours - from.hours) * e, days: from.days + (target.days - from.days) * e, exams: from.exams + (target.exams - from.exams) * e };
        render(shown);
        if (t < 1) raf = requestAnimationFrame(tick);
      })(start);
    }
    form.addEventListener('input', update);
    update();
  }

  /* ---------- Pulso de ECG bajo el titular ----------
     Un solo trazo (línea + latido + línea) a la medida real del ancho,
     así la luz lo recorre entero a velocidad constante, sin cortes. */
  function initPulse() {
    var host = $('.pulse'); if (!host || reduceMotion || !host.animate) return;
    var svg = $('.pulse__svg', host), paths = $$('path', svg), anims = [];
    // tramos (dx, dy) del latido
    var BEAT = [[8,0],[6,-9],[6,9],[6,0],[6,-19],[8,36],[6,-17],[10,0],[8,-5],[8,5]];
    function build() {
      var w = Math.round(host.getBoundingClientRect().width); if (w < 120) return;
      var x = Math.round(w * (w < 600 ? 0.3 : 0.24)), y = 20, d = 'M0 20 H' + x;
      BEAT.forEach(function (s) { x += s[0]; y += s[1]; d += ' L' + x + ' ' + y; });
      d += ' H' + w;
      svg.setAttribute('viewBox', '0 0 ' + w + ' 40');
      paths.forEach(function (p) { p.setAttribute('d', d); });
      var len = paths[2].getTotalLength(), dash = Math.min(140, w * 0.22);
      anims.forEach(function (a) { a.cancel(); }); anims = [];
      paths.slice(1).forEach(function (p) {
        p.style.strokeDasharray = dash + ' ' + (len + dash);
        anims.push(p.animate([{ strokeDashoffset: dash }, { strokeDashoffset: -len }],
          { duration: Math.max(2600, len / 0.26), iterations: 1, easing: 'ease-in-out', fill: 'forwards' }));
      });
      host.classList.add('is-live');
    }
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(build, 150); });
    build();
  }

  /* ---------- Un momento del día bajo el titular ----------
     El único movimiento de la página: cada pocos segundos cambia la hora y lo
     que pasa en ella, con un fundido corto. Con «reducir movimiento» se queda fijo. */
  function initMoment() {
    var timeEl = $('#momentTime'), textEl = $('#momentText');
    if (!timeEl || !textEl || reduceMotion) return;
    var box = timeEl.parentNode, i = 0, timer = 0;
    var M = [
      ['07:35', 'Recepción registra a la paciente una sola vez.'],
      ['09:15', 'El analizador entrega el resultado; nadie lo copia.'],
      ['09:31', 'La química valida el resultado.'],
      ['09:32', 'La paciente ya lo ve en su portal.'],
      ['14:10', 'Rayos X se carga solo a la cuenta de la habitación 204.'],
      ['18:00', 'El corte de caja cuadra con las facturas FEL del día.']
    ];
    function next() {
      i = (i + 1) % M.length;
      box.classList.add('is-out');
      setTimeout(function () {
        timeEl.textContent = M[i][0]; textEl.textContent = M[i][1];
        box.classList.remove('is-out');
      }, 450);
    }
    function start() { stop(); timer = setInterval(next, 4200); }
    function stop() { clearInterval(timer); }
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    i = 2; start();
  }

  /* ---------- Animaciones de cada sección ----------
     Cada una cuenta lo mismo que su texto, con datos que se mueven solos:
     name: el nombre se escribe una vez y llega a cada documento.
     account: cada estudio del internamiento cae solo en la cuenta.
     lab: cada valor viaja del analizador al informe.
     Solo corren en pantalla; con «reducir movimiento» queda el cuadro final. */
  function initArt() {
    var cvs = document.querySelectorAll('canvas[data-art]');
    if (!cvs.length) return;
    var C = {};
    function readColors() {
      var s = getComputedStyle(document.documentElement);
      ['paper', 'ink', 'muted', 'rule', 'blue'].forEach(function (k) { C[k] = s.getPropertyValue('--' + k).trim(); });
    }
    function rgba(hex, a) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
      var n = parseInt(h, 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function mono(c, size, weight) { c.font = (weight || 400) + ' ' + size + 'px "IBM Plex Mono", ui-monospace, monospace'; }
    function sans(c, size) { c.font = '400 ' + size + 'px "IBM Plex Sans", system-ui, sans-serif'; }
    function typed(str, n) { return str.slice(0, Math.max(0, Math.min(str.length, Math.floor(n)))); }
    function fadeOut(s, lt, T) {
      if (lt > T - 1) { s.c.fillStyle = rgba(C.paper, Math.min(1, lt - (T - 1))); s.c.fillRect(0, 0, s.w, s.h); }
    }
    readColors();

    var NAME = 'María López Ramírez';
    var DOCS = [['07:35', 'Orden de laboratorio'], ['09:15', 'Estudio de Rayos X'], ['11:20', 'Receta'], ['11:40', 'Factura FEL']];
    var STAYS = [[0.35, 'Laboratorio', 'Hemograma completo'], [0.62, 'Rayos X', 'Tórax PA'], [1.4, 'Ultrasonido', 'Abdominal'], [1.75, 'Laboratorio', 'Química sanguínea'], [2.3, 'Laboratorio', 'Cultivo de orina']];
    var VALUES = [['HGB', '14.2', 'g/dL'], ['GLU', '92', 'mg/dL'], ['COL', '188', 'mg/dL'], ['TRIG', '212', 'mg/dL'], ['HDL', '48', 'mg/dL'], ['CREA', '0.9', 'mg/dL']];

    var SCENES = {
      name: { T: 17, still: 15.5, draw: function (s, t, still) {
        var c = s.c, w = s.w, h = s.h, T = this.T, lt = still ? this.still : t % T;
        c.clearRect(0, 0, w, h);
        var wide = w >= 620, lx = 1, fw = wide ? Math.min(420, w * 0.44) : w - 2, top = 22, fh = 56;
        mono(c, 12); c.fillStyle = C.muted; c.textAlign = 'left'; c.fillText('RECEPCIÓN', lx, top - 8);
        c.strokeStyle = C.ink; c.lineWidth = 1; c.strokeRect(lx + 0.5, top + 0.5, fw - 1, fh);
        mono(c, 11); c.fillText('Nombre del paciente', lx + 14, top + 19);
        var speed = 10, typedAt = NAME.length / speed, n = typed(NAME, lt * speed);
        sans(c, 18); c.fillStyle = C.ink; c.fillText(n, lx + 14, top + 43);
        if (n.length < NAME.length && Math.floor(t * 2.5) % 2 === 0) c.fillRect(lx + 15 + c.measureText(n).width, top + 29, 1.5, 18);

        var bx = lx + 14, row = wide ? 46 : 52, y0 = top + fh + (wide ? 38 : 34), nameX = wide ? bx + 250 : bx + 26;
        DOCS.forEach(function (d, i) {
          var st = typedAt + 0.5 + i * 1.3, y = y0 + row * i, from = i === 0 ? top + fh : y0 + row * (i - 1);
          var down = ease((lt - st) / 0.45), slide = ease((lt - st - 0.45) / 0.7);
          var ly = wide ? y : y - 9, ny = wide ? y : y + 12;
          mono(c, 12); c.fillStyle = slide > 0 ? C.muted : rgba(C.muted, 0.45);
          c.fillText(d[0], bx + 26, ly + 4);
          sans(c, 15); c.fillText(d[1], bx + (wide ? 86 : 76), ly + 5);
          if (down <= 0) return;
          c.strokeStyle = C.blue; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(bx, from); c.lineTo(bx, from + (y - from) * down); c.stroke();
          if (down < 1) { c.fillStyle = C.blue; c.beginPath(); c.arc(bx, from + (y - from) * down, 3, 0, 7); c.fill(); return; }
          c.fillStyle = C.blue; c.beginPath(); c.arc(bx, y, 3, 0, 7); c.fill();
          c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + 16, y); c.stroke();
          if (slide <= 0) return;
          var x = bx + 20 + (nameX - bx - 20) * slide;
          if (slide < 1) { c.strokeStyle = C.blue; c.beginPath(); c.moveTo(bx + 16, ny - 4); c.lineTo(x - 6, ny - 4); c.stroke(); }
          c.globalAlpha = slide; sans(c, 15); c.fillStyle = C.ink; c.fillText(NAME, x, ny + 5); c.globalAlpha = 1;
        });

        /* la cuenta: sin un sistema conectado vs con Qontrol */
        var ct = typedAt + 0.5 + DOCS.length * 1.3 + 0.6, k = ease((lt - ct) / 0.8), cy = y0 + row * DOCS.length + 10;
        if (k > 0) {
          c.globalAlpha = k;
          c.fillStyle = C.rule; c.fillRect(lx, cy - 18, w - 2, 1);
          mono(c, 12); c.fillStyle = C.muted;
          var a = 'Sin un sistema conectado: 4 veces';
          c.fillText(a, lx, cy + 4);
          var strike = ease((lt - ct - 0.7) / 0.5);
          if (strike > 0) { c.fillStyle = C.muted; c.fillRect(lx, cy, c.measureText(a).width * strike, 1.2); }
          var b = ease((lt - ct - 1.1) / 0.6);
          if (b > 0) {
            c.globalAlpha = k * b;
            var by = wide ? cy + 4 : cy + 26, bxx = wide ? Math.max(lx + c.measureText(a).width + 40, w * 0.55) : lx;
            mono(c, 12); c.fillStyle = C.ink; c.fillText('Con Qontrol:', bxx, by);
            var tw = c.measureText('Con Qontrol: ').width;
            mono(c, 15, 500); c.fillStyle = C.blue; c.fillText('1 vez', bxx + tw, by + 1);
          }
          c.globalAlpha = 1;
        }
        if (!still) fadeOut(s, lt, T);
      } },

      account: { T: 16, still: 15, draw: function (s, t, still) {
        var c = s.c, w = s.w, h = s.h, T = this.T, lt = still ? this.still : t % T;
        c.clearRect(0, 0, w, h);
        var nar = w < 600, lx = 1, rw = w - 2, dur = 10, day = Math.min(3, Math.max(0, (lt - 0.5) / dur * 3));
        var ty = 34;
        c.strokeStyle = C.rule; c.lineWidth = 1; c.beginPath(); c.moveTo(lx, ty); c.lineTo(lx + rw, ty); c.stroke();
        mono(c, 12); c.textAlign = 'left';
        for (var d = 0; d < 3; d++) { var x = lx + rw * d / 3; c.fillStyle = C.muted; c.fillText('Día ' + (d + 1), x + 4, ty - 8); c.fillStyle = C.rule; c.fillRect(x, ty - 4, 1, 8); }
        c.fillStyle = C.muted; c.textAlign = 'right'; c.fillText('Alta', lx + rw, ty - 8); c.textAlign = 'left';
        c.strokeStyle = C.blue; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, ty); c.lineTo(lx + rw * day / 3, ty); c.stroke();
        STAYS.forEach(function (e) { c.fillStyle = day >= e[0] ? C.blue : C.rule; c.beginPath(); c.arc(lx + rw * e[0] / 3, ty, 3, 0, 7); c.fill(); });
        c.fillStyle = C.blue; c.beginPath(); c.arc(lx + rw * day / 3, ty, 4.5, 0, 7); c.fill();
        var by = ty + 42, row = nar ? 30 : 36;
        mono(c, 12); c.fillStyle = C.muted; c.fillText('CUENTA, HABITACIÓN 204', lx, by);
        STAYS.forEach(function (e, i) {
          var k = ease((day - e[0]) * dur / 3 / 0.6); if (k <= 0) return;
          var y = by + row * (i + 1) + 4, yy = y - (1 - k) * 14;
          c.globalAlpha = k;
          mono(c, 12); c.fillStyle = C.muted; c.fillText('Día ' + (Math.floor(e[0]) + 1), lx, yy);
          sans(c, nar ? 14 : 16); c.fillStyle = C.ink; c.fillText(e[1] + (nar ? '' : ', ' + e[2]), lx + (nar ? 52 : 72), yy);
          mono(c, 12); c.fillStyle = C.blue; c.textAlign = 'right'; c.fillText(nar ? '✓' : '✓ cargado solo', lx + rw, yy); c.textAlign = 'left';
          c.globalAlpha = 1; c.fillStyle = C.rule; c.fillRect(lx, y + row * 0.38, rw, 1);
        });
        if (day >= 3) {
          var k2 = ease((lt - 0.5 - dur) / 0.8), y = by + row * (STAYS.length + 1) + 22;
          c.globalAlpha = k2; c.fillStyle = C.ink; c.fillRect(lx, y - row * 0.62, rw, 1.5);
          sans(c, nar ? 15 : 17); c.fillText('Alta: cuenta cerrada', lx, y + 8);
          mono(c, 12); c.fillStyle = C.blue; c.textAlign = 'right'; c.fillText(nar ? '✓ FEL' : '✓ factura FEL emitida', lx + rw, y + 8); c.textAlign = 'left';
          c.globalAlpha = 1;
        }
        if (!still) fadeOut(s, lt, T);
      } },

      lab: { T: 16, still: 14.5, draw: function (s, t, still) {
        var c = s.c, w = s.w, h = s.h, T = this.T, lt = still ? this.still : t % T;
        c.clearRect(0, 0, w, h);
        var nar = w < 600, lx = 1, srcW = nar ? w * 0.38 : w * 0.24, rx = nar ? w * 0.5 : w * 0.6, cw = nar ? w * 0.5 - 14 : w * 0.38, top = 40, row = nar ? 32 : 38;
        mono(c, 12); c.fillStyle = C.muted; c.textAlign = 'left';
        c.fillText('ANALIZADOR', lx, top - 18); c.fillText(nar ? 'INFORME' : 'INFORME DEL PACIENTE', rx, top - 18);
        if (!nar) { c.textAlign = 'center'; c.fillText('sin teclear', (lx + srcW + rx) / 2, top - 18); c.textAlign = 'left'; }
        c.strokeStyle = C.rule; c.lineWidth = 1; c.strokeRect(rx - 12.5, top - 6.5, cw + 24, row * VALUES.length + row * 1.6);
        VALUES.forEach(function (v, i) {
          var y = top + row * i + row * 0.65, st = 0.8 + i * 1.5, e = still ? 1 : ease((lt - st) / 1.1);
          mono(c, nar ? 12 : 14); c.fillStyle = e > 0 ? rgba(C.ink, 0.25) : C.ink;
          c.fillText(v[0], lx, y); c.textAlign = 'right'; c.fillText(v[1] + ' ' + v[2], lx + srcW, y); c.textAlign = 'left';
          if (e > 0 && e < 1) {
            var x0 = lx + srcW + 10, xm = x0 + (rx - x0) * e;
            c.strokeStyle = C.blue; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0, y - 4); c.lineTo(xm, y - 4); c.stroke();
            c.fillStyle = C.blue; c.beginPath(); c.arc(xm, y - 4, 3, 0, 7); c.fill();
          }
          if (e >= 1) { c.fillStyle = C.ink; c.fillText(v[0], rx, y); c.textAlign = 'right'; c.fillText(v[1] + ' ' + v[2], rx + cw, y); c.textAlign = 'left'; }
        });
        var ve = still ? 1 : ease((lt - (0.8 + VALUES.length * 1.5 + 0.8)) / 0.6);
        if (ve > 0) { c.globalAlpha = ve; mono(c, 12); c.fillStyle = C.blue; c.fillText('✓ Validado 09:31', rx, top + row * VALUES.length + row * 0.95); c.globalAlpha = 1; }
        if (!still) fadeOut(s, lt, T);
      } }
    };

    var scenes = [];
    Array.prototype.forEach.call(cvs, function (cv) {
      var kind = SCENES[cv.getAttribute('data-art')], ctx = cv.getContext && cv.getContext('2d');
      if (!kind || !ctx) return;
      var s = { cv: cv, c: ctx, kind: kind, vis: false };
      s.size = function () {
        var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
        ctx.setTransform(d, 0, 0, d, 0, 0); s.w = r.width; s.h = r.height;
        if (reduceMotion) kind.draw(s, 0, true);
      };
      s.size();
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { s.vis = en[0].isIntersecting; }).observe(cv);
      else s.vis = true;
      scenes.push(s);
    });
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { scenes.forEach(function (s) { s.size(); }); }, 150); });
    new MutationObserver(function () { readColors(); scenes.forEach(function (s) { s.size(); }); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scenes.forEach(function (s) { s.size(); }); });
    if (reduceMotion) return;
    (function loop(now) {
      if (!document.hidden) {
        scenes.forEach(function (s) {
          if (!s.vis) return;
          if (s.start == null) s.start = now;
          s.kind.draw(s, (now - s.start) / 1000, false);
        });
      }
      requestAnimationFrame(loop);
    })(performance.now());
  }

  function boot() {
    // Primero lo que hace visible el contenido; cada parte aislada para que un fallo no apague las demás.
    [initTheme, initNav, initMoment, initArt, initNetwork, initModules, initCalc].forEach(function (init) {
      try { init(); } catch (e) { if (window.console) console.error(e); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
