# TRAZAR STUDIO · v0.4.0 · versión preliminar para Windows

Instalador gratuito para Windows de 64 bits (x64). Incluye la aplicación local, el editor, el simulador, SmartCheck virtual, el catálogo de máquinas, preparación/importación de G-Code, prueba de transporte, historial local, modo de bajo consumo y cinco idiomas. No requiere Internet para editar y simular; los enlaces de fichas técnicas sí requieren conexión.

## Descarga e instalación
Descargá el archivo `TRAZAR-STUDIO-Setup-...-x64.exe` y verificá su SHA-256 contra `SHA256SUMS.txt`. La distribución preliminar no posee firma de código de un editor certificado; Windows puede mostrar advertencias de seguridad. No desactives las protecciones del sistema, no ejecutes el archivo si no podés verificar su procedencia y consultá las políticas de tu equipo.

La aplicación conserva localmente tus proyectos, perfiles e idioma. Los datos de la versión web y la de escritorio se guardan por separado; se pueden intercambiar archivos de proyecto por exportación/importación.

## Novedades v0.4
El botón **Enviar a TRAZAR** permite preparar y validar G-Code, importar un trabajo y exportarlo sin realizar la simulación visual. El motor solo contempla un subconjunto conservador de GRBL 1.1 y requiere límites declarados. La importación SVG es raster para grabado, no conversión de caminos de corte. El transporte de prueba mide bloques aceptados por un simulador; pausa, reanudación y cancelación no controlan una máquina real. **El envío físico de trabajos sigue deshabilitado.**
Consultar la [documentación de fabricación v0.4](https://github.com/irizoft/trazar-studio/blob/v0.4.0/docs/fabricacion-v04.md).

## Alcance y pruebas
- Diagnóstico GRBL exclusivamente de solo lectura. El usuario selecciona el puerto explícitamente. No se ejecuta homing, desbloqueo, movimiento, G-Code de fabricación ni emisión láser.
- Si el firmware o estado no permiten una consulta segura, se cancela el diagnóstico. Abrir un puerto puede reiniciar algunas controladoras.
- Antes de una prueba física, comprobá el manual del modelo exacto y mantené la emisión físicamente deshabilitada con todas las protecciones. No modifiques el cableado energizado ni anules interbloqueos.
- La publicación se genera tras las pruebas de lógica, flujos seriales simulados, idiomas y política de permisos, y la autoprueba de arranque de la aplicación empaquetada en un runner Windows. La evidencia se adjunta en `resultado-escritorio.json`.
- Pendientes: instalación y QA visual manual en PC del usuario, UAT, compatibilidad con grabadoras reales y validación física. No representa una versión autorizada para fabricación real.

Descarga gratuita. El proyecto todavía no ha definido una licencia general de reutilización o redistribución del código.
