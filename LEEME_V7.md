# Semáforo de Palas V7.0 — instalación estática
Versión de demostración educativa, con datos 100 % sintéticos. Adaptación de los archivos que servía el dominio original. No se ha publicado ni modificado la configuración del dominio.

## Actualización en GitHub Pages
1. Respalda el repositorio y conserva los originales exclusivamente en un lugar privado autorizado. No publiques informes reales ni anexos.
2. Descomprime este ZIP. Copia a la raíz de publicación los nueve archivos existentes que debes reemplazar: `index.html`, `styles.css`, `app.js`, `viewer.js`, `sim.js`, `data.js`, `dashboard.html`, `pala-495hr.glb`, `pala-preview.png`.
3. Agrega estos tres archivos nuevos en la misma carpeta: `cases.js`, `vibration.js`, `dashboard-data.js`.
4. No subas `QA_NO_SUBIR/` ni este LEEME si no quieres alojar documentación. No borres el CNAME existente ni alteres DNS, rama o directorio de publicación. No se requiere compilación, API, clave ni cuenta adicional.
5. Antes de confirmar la publicación, prueba una copia local con un servidor HTTP (p. ej., `python3 -m http.server 8080` en la carpeta descomprimida y abre http://localhost:8080). Comprueba WebGL2 en un dispositivo real, los filtros y la exportación.
6. Cuando autorices publicación, sube los doce archivos juntos para evitar que HTML y JavaScript de versiones diferentes permanezcan en caché.

## Privacidad
Los datos se generan independientemente de los informes reales. El modelo existente se conservó con autorización del titular solicitante: no se conservan texturas, logotipos ni metadatos de origen. Las fechas del Dashboard son ficticias (año 2000); la simulación usa días relativos. Los colores y puntajes son orientativos: no representan autorización ni recomendación para operar equipos reales.
IMPORTANTE: reemplazar los archivos no elimina datos del historial Git, despliegues anteriores, cachés o rutas del repositorio no accesibles en la revisión. Antes de publicar, revisa todos esos lugares con el propietario del repositorio; no realices purgas irreversibles sin autorización.

## Mantenibilidad
- cases.js: catálogo, geometría ficticia, perfiles y razonamiento pedagógico.
- vibration.js: motor de señal, FFT RMS, aceleración y envolvente.
- data.js: puntos de medición, asignación a Pala 01–05 y semáforo didáctico.
- dashboard-data.js: historial sintético independiente que conserva esquema compatible con los cálculos previos.
- sim.js: interfaz del laboratorio; app.js: navegación y Explorador; viewer.js: renderizado e interacción; styles.css: layout.
- dashboard.html: indicadores, filtros y exportación, adaptados al repositorio de datos externo.
- QA_NO_SUBIR: evidencias, prueba reproducible e informe. Ejecuta `node QA_NO_SUBIR/test-v7.cjs` desde la carpeta descomprimida.

No incorpora importación .sfp: se debe disponer de un archivo y documentación verificable del instrumento, validar su formato y unidades, mantener originales privados, y crear después adaptadores específicos.
