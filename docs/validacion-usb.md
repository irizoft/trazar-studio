# Plan de validación USB de TRAZAR STUDIO v0.3
Este documento describe el diagnóstico de solo lectura. Para la sesión física experimental separada, consultá [Control directo](control-usb.md).

## Alcance
El diagnóstico es de solo lectura. No ejecuta G-Code, homing, desbloqueo, movimientos, grabado o corte; tampoco modifica parámetros ni valida físicamente un origen o una pieza. Abrir el puerto puede reiniciar algunas controladoras.
## Evidencia automatizada (sin máquina)
- `node tests/test.cjs`: 21 pruebas de lógica.
- `node tests/serial.test.cjs`: 17 pruebas de integración simulada del flujo Web Serial, con selector, puerto y respuestas ficticios; streams y fragmentación de datos.
- Cobertura: contexto seguro, consentimiento, apertura/cierre, cancelación, puerto ocupado, filtros de comandos, identificación GRBL, estados no Idle, respuestas de error e inválidas, timeout, desconexiones y retiro de consentimiento.
- Se corrigió el caso de un estado no Idle que llega durante una consulta ampliada: el diagnóstico ahora se interrumpe y no continúa con otras consultas.
Estos resultados no certifican compatibilidad con una máquina real y no constituyen QA visual, UAT ni autorización de operación física.
## Prueba física pendiente (con operador presente)
1. Identificar fabricante, modelo, módulo y versión de la controladora; consultar su manual específico y confirmar el uso de GRBL 1.1.
2. Con el equipo sin trabajo en curso, confirmar con el manual que la emisión láser quede físicamente deshabilitada, manteniendo el controlador apto para diagnóstico. No alterar el cableado, anular protecciones ni abrir conexiones energizadas. Si no existe un método seguro confirmado, no realizar la prueba.
3. En Chrome o Edge de escritorio, entrar en la URL HTTPS de TRAZAR STUDIO. Cerrar otras aplicaciones que estén utilizando el puerto.
4. Abrir Máquina y elegir el perfil comprobado, o un perfil personalizado si no existe coincidencia.
5. En diagnóstico USB, confirmar GRBL y emisión físicamente deshabilitada, elegir la velocidad serial que indica el manual, seleccionar Conectar USB y elegir el puerto que corresponde al equipo. La identificación USB no confirma la marca ni la configuración.
6. Verificar que no se emitan consultas automáticas al abrir. Esperar el inicio normal de la controladora y pulsar Consultar GRBL solo con el equipo en reposo. Se utilizan únicamente las consultas cerradas `?`, `$I`, `$$`, `$G` y `?`; no se envían instrucciones de fabricación.
7. Verificar firmware, estado, posiciones informadas y parámetros contra el manual, sin interpretar las coordenadas como mediciones físicas ni modificar la configuración. Si hay error, estado no Idle o inconsistencia, detener la prueba.
8. Desconectar desde la interfaz. Opcionalmente exportar un diagnóstico local y compartir solo los datos necesarios, sin publicar identificadores del equipo.
## Registro de prueba
| Caso | Resultado esperado | Resultado físico |
|---|---|---|
| Detección del puerto | Aparece el puerto correcto y se solicita permiso | Pendiente |
| Apertura | Sin consultas automáticas ni movimiento/emisión | Pendiente |
| Diagnóstico | Firmware GRBL 1.1 y estado Idle, solo consultas permitidas | Pendiente |
| Desconexión | Puerto cerrado; no reanudación automática | Pendiente |
## Referencias
- Web Serial: https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API
- Configuración de GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
