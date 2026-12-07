/*! Si llegaste hasta aquí, escribe ayuda() en la consola. */
/* ============================================================
   Qontrol · Easter eggs de consola
   Solo bromas para curiosos: no lee, no guarda ni envía nada,
   salvo una llave de broma en localStorage.
   Este archivo usa console.log a propósito; el build lo conserva
   (scripts/build.mjs solo quita console.log/info/debug de site.js
   y de los scripts dentro del HTML).
   ============================================================ */
(function () {
  'use strict';
  if (!window.console) return;
  var log = console.log.bind(console);
  var big = 'font:700 44px/1.1 system-ui,sans-serif;color:#B4441E';
  var mid = 'font:500 15px/1.5 system-ui,sans-serif';
  var dim = 'font:400 13px/1.5 ui-monospace,monospace;color:#6B7480';

  // Mensaje grande al abrir la consola: primero la advertencia anti-estafa.
  log('%cALTO.', big);
  log('%cEsta consola es para gente que programa. Si alguien te pidió pegar algo aquí para "verificar tu cuenta", "ganar un premio" o "ver quién te visita", es una estafa. Cierra esto y sigue con tu día.', mid);
  log('%c¿Solo curioseando? Va. Escribe ayuda() y no toques nada más.', dim);

  // Llave de broma: no es credencial de nada.
  try {
    if (!localStorage.getItem('llave-maestra')) localStorage.setItem('llave-maestra', 'No abre nada. Ni el baño.');
  } catch (e) {}

  function define(name, get) {
    try { Object.defineProperty(window, name, { get: get, configurable: true }); } catch (e) {}
  }
  function quiet(msg) { log('%c' + msg, dim); }

  window.ayuda = function () {
    log('%cComandos disponibles', mid);
    quiet('hackear()     hackea todo. Dice.');
    quiet('contraseña    la contraseña. Dice.');
    quiet('sudo()        poder absoluto. Dice.');
    return 'Eso es todo. No hay más. Bueno, tal vez.';
  };

  window.hackear = function () {
    var pasos = [
      'Conectando al mainframe...',
      'Saltando el firewall...',
      'Descifrando la base de datos...',
      'Descargando internet...',
      'Listo. Hackeaste tu propio navegador. Felicidades.'
    ];
    pasos.forEach(function (p, i) { setTimeout(function () { quiet(p); }, 600 * i); });
    return 'Iniciando ataque. Ponte la capucha.';
  };

  window.sudo = function () {
    return 'No estás en el archivo sudoers. Este incidente será reportado. A nadie, pero reportado.';
  };

  define('contraseña', function () { return '******** (sí, eran asteriscos)'; });
  define('password', function () { return 'Aquí se habla español. Prueba con contraseña.'; });
})();
