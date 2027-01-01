# WebQontrolab

Landing page oficial de **Qontrol**.

Qontrol es una plataforma web modular para operaciones de salud, con una solución para cada tipo de institución:

- **QontrolHosp** — hospitales y sanatorios
- **QontroLab** — laboratorios (y **QontroLab Edge**, solo para laboratorios que trabajan sin internet)
- **QontrolClinic** — clínicas
- **QontrolFarm** — farmacias

## Estructura

Página estática. El código fuente (con comentarios) vive en la raíz del repo;
lo que se publica sale de `npm run build` en `dist/`.

- `index.html` — la página
- `assets/css/site.css` — estilos (tema claro y oscuro)
- `assets/js/site.js` — interacciones y animaciones
- `assets/img/` — íconos, marca e imagen para compartir
- `assets/js/consola.js` — easter eggs de consola (`ayuda()`, `hackear()`, `contraseña`)
- `assets/js/medicion.js` — Google Analytics y Microsoft Clarity con su aviso de cookies; los IDs van arriba del archivo y nada carga hasta que la persona acepta
- `privacidad/` — privacidad y cookies, con el botón para cambiar la decisión
- `beta/` — redirige a la página principal (enlace usado durante la versión de prueba)
- `404.html` — página 404 real, seria
- `.htaccess` — cabeceras de seguridad, UTF-8, bloqueo de archivos internos y rutas señuelo
- `trampas/` — respuestas de las rutas señuelo (`/wp-admin/`, `/phpmyadmin/`, `/api/`...)
- `robots.txt`, `humans.txt`, `passwords.txt`, `.well-known/security.txt`, `sitemap.xml`
- `scripts/build.mjs` — arma `dist/`: quita comentarios (salvo los marcados con `!`), no genera sourcemaps y quita `console.log/info/debug`
- `scripts/check-dist.mjs` — revisa `dist/` y falla si algo de eso se coló

Comentarios de broma que sí deben publicarse: escríbelos como `<!--! ... -->` o `/*! ... */`.

```
npm ci
npm run build   # genera dist/
npm run check   # revisa dist/
```

## Publicación en Hostinger

Cada cambio en `main` dispara la Action `Publicar`, que construye `dist/` y lo sube a la rama `deploy`.
Hostinger (hPanel > Avanzado > Git) despliega la rama `deploy` en `public_html`.

- Rama en Hostinger: `deploy`
- Entry point: `index.html`
- Build command: ninguno en Hostinger (lo hace la Action)

## Repositorio

https://github.com/LudinEsquivel/WebQontrolab
