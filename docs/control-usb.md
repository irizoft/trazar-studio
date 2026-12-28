# Control directo por USB · Sprint 11

**Prototipo local sin validación física.** Puede mover motores y activar un láser real. Las pruebas automatizadas usan streams simulados. No existe evidencia todavía sobre la respuesta eléctrica, el origen, las protecciones ni la detención de una máquina específica. No usar para producción ni probar con emisión hasta completar la validación física independiente.

## Alcance

El panel se encuentra en **CNC láser → Enviar a TRAZAR → Control directo por USB**. Requiere seleccionar una cortadora de destino, cerrar el diagnóstico de solo lectura y preparar un diseño propio. Los archivos externos, el historial de G-Code, la mesa virtual, el router y el dibujo no se transmiten. La selección de puerto es manual en cada sesión. No hay envío en segundo plano, consola libre, homing, desbloqueo ni escritura de parámetros.

La aplicación de Windows y la web comparten el flujo Web Serial. El perfil describe una máquina y no demuestra que corresponda al dispositivo elegido. Abrir el puerto puede reiniciar la controladora. La compatibilidad se limita a GRBL 1.1 a 115200 baudios, 8N1, sin bloques de arranque, en reposo, con G54 en milímetros, láser y refrigeración apagados, modo láser configurado, mínimo S cero, máximo S y recorridos coincidentes, límites de avance suficientes y ajustes manuales al 100 %. Se requieren informes de posición, desplazamiento de trabajo, avance y potencia. Una controladora que omite datos puede resultar incompatible. No modifiques protecciones ni parámetros para forzar la aceptación.

## Qué comprueba el programa

1. Vuelve a generar el trabajo y compara el resultado con el validado. Comprueba el estado del controlador antes de cada etapa. No se admiten cambios de diseño, origen, parámetros o sesión entre el ensayo y la ejecución.
2. El ensayo mueve físicamente el cabezal con la salida apagada y potencia cero. Vuelve al primer punto del diseño. La emisión debe permanecer físicamente deshabilitada por el método documentado por el fabricante. No anular interbloqueos ni modificar cableado energizado. Si no hay un método seguro, no realizar el ensayo.
3. La etapa con emisión exige finalizar el ensayo, verificar los aspectos físicos, identificar nuevamente la máquina y confirmar en la sesión actual. La autorización caduca a los dos minutos. El programa no puede verificar por sí mismo la identidad del equipo, el enfoque, las protecciones, el material, la extracción ni la potencia óptica.
4. Cada bloque espera su acuse. El progreso indica aceptación de comandos, no distancia recorrida. La aplicación espera sincronización, reposo, potencia informada cero y posición final antes de declarar finalizado el trabajo.

## Interrupciones

La parada de software solicita un reinicio en tiempo real de GRBL. Puede perderse la referencia. Ante una alarma, error, ocultación de la página o desconexión no hay reanudación automática. El cierre de la aplicación, el cuelgue del sistema o la pérdida del cable pueden impedir la entrega de la parada. La controladora puede conservar movimientos en memoria. La parada física independiente es imprescindible. No confiar en el botón de pantalla como parada de emergencia.

## Validación pendiente

- Sprint 12. [Protocolo y ficha preparados](validacion-usb.md). Ensayos físicos pendientes. Identificar modelo, placa, firmware, manual, método de aislamiento de emisión y parada física. Validar primero en banco sin emisor ni carga peligrosa. Comprobar reinicio al abrir, errores, alarmas, pérdida de enlace, límites, orígenes y tiempos reales. Registrar evidencia con el operador presente. Interrumpir si faltan condiciones seguras.
- Sprint 13 propuesto. Corregir hallazgos, repetir regresión e instalación en Windows y verificar navegadores. Evaluar por separado la aceptación de operación con emisión bajo supervisión competente, sin darla por aprobada por las pruebas de software.

Referencias del firmware para la revisión técnica en [interfaz GRBL](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Interface), [comandos](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Commands) y [modo láser](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Laser-Mode).
