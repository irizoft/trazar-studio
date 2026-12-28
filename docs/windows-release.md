# TRAZAR STUDIO · v0.5.0 · versión preliminar para Windows

Instalador gratuito para Windows de 64 bits (x64). Incluye la aplicación local, el editor, el simulador, SmartCheck virtual, el catálogo de máquinas, preparación/importación de G-Code, prueba de transporte, historial local, modo de bajo consumo y cinco idiomas. No requiere Internet para editar y simular; los enlaces de fichas técnicas sí requieren conexión.

## Novedades de la versión 0.5.0

- Plantillas reutilizables por máquina, con posiciones numeradas, giro, margen y guía SVG imprimible a escala real.
- Producción por lotes con CSV, textos variables, numeración, códigos QR y Code 128. Distribución automática o sobre una base guardada.
- Inicio con historial común y selección independiente de máquinas para CNC láser, Router CNC y Dibujo.
- Mesa con alineación sin cámara, capas, grupos, edición vectorial SVG y DXF, biblioteca de materiales, simulación de trayectorias y SmartCheck 2.0.

Se conservan los cinco idiomas y el uso gratuito. Router CNC y Dibujo funcionan en modo virtual. El diagnóstico USB del láser sigue limitado a consultas de lectura, con ejecución física deshabilitada.

## Descarga e instalación
Descargá el archivo `TRAZAR-STUDIO-Setup-...-x64.exe` y verificá su SHA-256 contra `SHA256SUMS.txt`. La distribución preliminar no posee firma de código de un editor certificado; Windows puede mostrar advertencias de seguridad. No desactives las protecciones del sistema, no ejecutes el archivo si no podés verificar su procedencia y consultá las políticas de tu equipo.

La aplicación conserva localmente tus proyectos, perfiles e idioma. Los datos de la versión web y la de escritorio se guardan por separado; se pueden intercambiar archivos de proyecto por exportación/importación.

## Corrección v0.4.1
- Asistente NSIS en castellano (español internacional, único idioma incluido); se corrige la configuración que activaba el fallback inglés.
- Nuevo icono de TRAZAR STUDIO en el instalador y la aplicación. Se conserva el identificador de instalación para actualizar v0.4.0 sin borrar proyectos ni preferencias.
- Prueba de idioma de la pantalla real de instalación por usuario y registro del estado Authenticode en `resultado-instalador.json`. No se prueba la reputación SmartScreen ni se desactivan las protecciones. Esta descarga preliminar se mantiene sin firma certificada hasta contar con un proveedor de firma e identidad validados. No implica que Windows deba permitir su ejecución.
- [Plan de distribución confiable](https://github.com/irizoft/trazar-studio/blob/main/docs/distribucion-windows.md).

## Novedades v0.4
El botón **Enviar a TRAZAR** permite preparar y validar G-Code, importar un trabajo y exportarlo sin realizar la simulación visual. El motor solo contempla un subconjunto conservador de GRBL 1.1 y requiere límites declarados. La importación SVG es raster para grabado, no conversión de caminos de corte. El transporte de prueba mide bloques aceptados por un simulador; pausa, reanudación y cancelación no controlan una máquina real. **El envío físico de trabajos sigue deshabilitado.**
Consultar la [documentación de fabricación v0.4](https://github.com/irizoft/trazar-studio/blob/v0.4.0/docs/fabricacion-v04.md).

## Alcance y pruebas
- Diagnóstico GRBL exclusivamente de solo lectura. El usuario selecciona el puerto explícitamente. No se ejecuta homing, desbloqueo, movimiento, G-Code de fabricación ni emisión láser.
- Si el firmware o estado no permiten una consulta segura, se cancela el diagnóstico. Abrir un puerto puede reiniciar algunas controladoras.
- Antes de una prueba física, comprobá el manual del modelo exacto y mantené la emisión físicamente deshabilitada con todas las protecciones. No modifiques el cableado energizado ni anules interbloqueos.
- El titular debe autorizar manualmente la publicación de Windows. También se exigen las pruebas de lógica, flujos seriales simulados, idiomas y política de permisos, y la autoprueba de arranque de la aplicación empaquetada en un runner Windows. La evidencia se adjunta en `resultado-escritorio.json`.
- Pendientes: instalación y QA visual manual en PC del usuario, UAT, compatibilidad con grabadoras reales y validación física. No representa una versión autorizada para fabricación real.

## Licencia y código fuente

TRAZAR STUDIO es gratuito. El código y los recursos originales actuales se distribuyen bajo [GPL-3.0-only](https://github.com/irizoft/trazar-studio/blob/main/LICENSE). Los componentes de terceros conservan sus [licencias y avisos](https://github.com/irizoft/trazar-studio/blob/main/NOTICE.txt).

El [instalador v0.4.1](https://github.com/irizoft/trazar-studio/releases/tag/v0.4.1) es anterior a la incorporación de la GPL al repositorio. Se conserva intacto. Las nuevas distribuciones bajo GPL incluyen LICENSE.txt y NOTICE.txt y enlazan al código fuente del commit compilado, incluidos los scripts de compilación.

SignPath Foundation recibió la solicitud el 22/12/2026. La admisión sigue pendiente. Consultá la [política de firma y privacidad](https://irizoft.github.io/trazar-studio/docs/firmas.html).
