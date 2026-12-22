# TRAZAR STUDIO v0.3
Software argentino de diseño, simulación y preparación de trabajos láser. Aplicación web estática original en desarrollo, anteriormente llamada LASEAR STUDIO.

**Estado:** prototipo v0.3. El piloto USB es exclusivamente de diagnóstico GRBL de solo lectura; no ejecuta trabajos físicos ni verifica la posición real de una pieza. No sustituye las protecciones de la máquina ni las indicaciones del fabricante.

## Cambios
- Catálogo documental de 6 fabricantes y 8 perfiles comerciales, más perfil virtual. Las fuentes oficiales están vinculadas en cada ficha. No hay hardware validado.
- Selección de máquina y ajuste de área nominal, geometría y exportación SVG. El diseño se conserva al cambiar de perfil y puede quedar fuera de límites.
- Perfiles declarados por el usuario y guardado local en localStorage.
- Selección USB vía Web Serial, en HTTPS de navegador compatible, con permiso, confirmación de GRBL y emisión físicamente deshabilitada según manual. La apertura del puerto puede reiniciar algunas controladoras. Solo consultas GRBL 1.1: estado, versión, configuración y estado modal. No envía movimiento, homing, cambios de firmware/configuración, activación del láser ni trabajos.
- El diagnóstico físico es independiente de SmartCheck virtual. No convierte datos declarados o posiciones informadas en validaciones físicas. Envía únicamente consultas fijas y cierra ante estado no Idle, error o timeout. No reanuda automáticamente.
- Datos y proyectos locales, exportaciones JSON, SVG y PNG. Se conserva la compatibilidad con proyectos v1/v2 en el perfil virtual.
## Pruebas
Con Node.js instalado, desde la raíz del repositorio:

```sh
node tests/test.cjs
node tests/serial.test.cjs
```

21 casos de lógica y 17 casos de integración Web Serial simulada. No constituyen QA visual ni test de hardware. Consultar el [plan de validación USB](docs/validacion-usb.md).
## Publicación web
GitHub Pages: configurar publicación desde la rama `main` y carpeta raíz `/(root)` en Settings → Pages. La página de inicio redirige a la aplicación en `dist/index.html`. URL prevista: https://irizoft.github.io/trazar-studio/ (disponible una vez habilitada y publicada por GitHub Pages).

## Lanzamiento
Servir dist en HTTPS. No incluye backend, cuentas ni servicios remotos. Si Web Serial está bloqueado por el navegador, políticas o un marco embebido, abrir la URL directa de la web en Chrome/Edge de escritorio. En equipos donde no se disponga de Web Serial, sigue funcionando el modo virtual.

## Uso local
Para explorar el editor y simulador, abrir `dist/index.html` en el navegador. Los archivos de proyecto conservan el formato histórico `.lasear` y la importación de JSON para mantener compatibilidad.

## Licencia
El repositorio es público. Todavía no se ha definido una licencia de reutilización o distribución del código.
