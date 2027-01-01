/* ============================================================
   Qontrol · Medición de visitas (Google Analytics y Microsoft Clarity)
   - Nada se carga ni se guarda en cookies hasta que la persona acepta.
   - Sin IDs, este archivo no hace nada (ni muestra el aviso).
   - Solo corre en qontrolab.site. El sistema (qontrolab.com) no lo lleva.
   ============================================================ */
(function () {
  'use strict';

  var GA_ID = 'G-BQQ81FQ500';       // ID de medición de Google Analytics: G-XXXXXXXXXX
  var CLARITY_ID = '102aaze72ay';  // ID de proyecto de Microsoft Clarity

  var KEY = 'qontrol-medicion'; // 'si' | 'no'
  if (!/^(www\.)?qontrolab\.site$/.test(location.hostname)) return;
  if (!GA_ID && !CLARITY_ID) return;

  var choice = null; // si el navegador no deja guardar, vale solo para esta visita
  function read() { try { return localStorage.getItem(KEY) || choice; } catch (e) { return choice; } }
  function save(v) { choice = v; try { localStorage.setItem(KEY, v); } catch (e) {} }

  function addScript(src) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }

  /* ---------- Carga de los dos medidores ---------- */
  var started = false;
  function start() {
    if (started) return;
    started = true;
    if (GA_ID) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
      window.gtag('js', new Date());
      window.gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
      addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID));
      watch();
    }
    if (CLARITY_ID) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      addScript('https://www.clarity.ms/tag/' + encodeURIComponent(CLARITY_ID));
    }
  }

  /* ---------- Qué partes se usan: eventos con nombre propio en Analytics ---------- */
  function slug(t) {
    return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  }
  function watch() {
    if ('IntersectionObserver' in window) {
      // Una vez por visita a la página, cuando la sección cruza el centro de la pantalla.
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          window.gtag('event', 'seccion_' + slug(en.target.id));
        });
      }, { rootMargin: '-50% 0px -50% 0px' });
      document.querySelectorAll('main > section[id]:not(#top):not(#momentos), .mo[id]').forEach(function (el) { io.observe(el); });
    }
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('a[href*="wa.me/"], .tile, .chip-mod') : null;
      if (!el) return;
      if (el.tagName === 'A') window.gtag('event', 'clic_whatsapp');
      else window.gtag('event', 'modulo_' + slug((el.querySelector('strong') || el).textContent));
    });
  }

  /* ---------- Retirar el permiso: borra las cookies y recarga sin medidores ---------- */
  function clearCookies() {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (!/^(_ga|_clck$|_clsk$)/.test(name)) return;
      ['', '; domain=' + location.hostname, '; domain=.' + host].forEach(function (d) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      });
    });
  }
  function accept() { save('si'); close(); start(); }
  function reject() {
    save('no'); close();
    if (GA_ID) window['ga-disable-' + GA_ID] = true;
    if (started && window.clarity) window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    clearCookies();
    if (started) location.reload();
  }

  /* ---------- Aviso ---------- */
  var box = null;
  function close() { if (box) { box.remove(); box = null; } }
  function open() {
    if (box) return;
    box = document.createElement('section');
    box.className = 'aviso';
    box.setAttribute('aria-label', 'Aviso de cookies');
    box.innerHTML = '<p>¿Nos dejas usar cookies para ver qué partes de esta página se usan más? Usamos Google Analytics y Microsoft Clarity. <a href="/privacidad/">Más información</a></p>' +
      '<div class="aviso__do"><button type="button" class="aviso__btn" data-no>No, gracias</button><button type="button" class="aviso__btn" data-si>Aceptar</button></div>';
    box.querySelector('[data-si]').addEventListener('click', accept);
    box.querySelector('[data-no]').addEventListener('click', reject);
    document.body.appendChild(box);
  }

  document.querySelectorAll('[data-medicion-cambiar]').forEach(function (b) { b.hidden = false; b.addEventListener('click', open); });
  var v = read();
  if (v === 'si') start();
  else if (v !== 'no') open();
})();
