# Sprint 12 · Protocolo de validación USB sin emisión

**Estado físico pendiente.** Esta preparación no certifica ningún modelo. Registrar una [planilla de banco](banco-usb.html) por cada combinación de máquina, placa, firmware, adaptador, sistema operativo, aplicación y revisión. Se puede completar e imprimir sin abrir TRAZAR. Los campos no se guardan al cerrar la página.

## Qué se puede comprobar en esta etapa

| Etapa | Entorno | Criterio de aceptación |
|---|---|---|
| A1 y A2 | Revisión documental, sin abrir puertos | Modelo exacto, manual, controlador, referencia del procedimiento de aislamiento y parada independiente verificados por un responsable competente. |
| B1 a B5 | Diagnóstico de solo lectura, con operador y aislamiento físico documentado | Selección explícita de puerto, ausencia de movimientos y emisión, datos estables, cierre sin reanudación. Conservar la ficha y las diferencias. |
| Fallos de comunicación | Controladora ficticia o banco instrumentado sin emisor ni carga peligrosa | Ante alarma, puerta, respuestas inválidas, pérdida de enlace o autorización vencida, no debe continuar la cola ni haber reconexión automática. |
| Movimientos, parada real y emisión | Fuera de este protocolo | Requieren evaluación y autorización independientes. La ficha no desbloquea el [control directo](control-usb.md). |

**No iniciar** si falta documentación del modelo, método seguro de aislamiento o parada física independiente. No sustituir el aislamiento por potencia cero ni por una casilla de la interfaz. Si se observa movimiento, emisión, reinicio inesperado, alarma o pérdida de control, aplicar el procedimiento de seguridad del fabricante e interrumpir la prueba. No provocar fallos en una cortadora activa, anular protecciones ni modificar parámetros para lograr una coincidencia.

## Matriz de compatibilidad pendiente

| Entorno | Selección y cancelación | Lectura | Cierre y nueva sesión |
|---|---|---|---|
| Windows x64, aplicación local del Sprint 12 | Pendiente | Pendiente | Pendiente |
| Chrome de escritorio, entorno local seguro del Sprint 12 | Pendiente | Pendiente | Pendiente |
| Edge de escritorio, entorno local seguro del Sprint 12 | Pendiente | Pendiente | Pendiente |

Anotar la revisión exacta. La web pública y el instalador de una publicación anterior no prueban el código de este sprint. Cada resultado se limita al equipo y entorno documentados.

## Evidencia automatizada

La suite contiene 64 pruebas de comunicación simulada, incluidas las del diagnóstico y el control directo. Usan puertos ficticios y respuestas fragmentadas. Cubren también perfiles incompatibles, datos repetidos, G54, posiciones de trabajo, caducidad y privacidad de la ficha. Las pruebas de parada comprueban la respuesta del software, no la detención de los motores ni la ausencia de luz.

## Prueba física pendiente (con operador presente)
1. Identificar fabricante, modelo, módulo y versión de la controladora; consultar su manual específico y confirmar el uso de GRBL 1.1.
2. Con el equipo sin trabajo en curso, confirmar con el manual que la emisión láser quede físicamente deshabilitada, manteniendo el controlador apto para diagnóstico. No alterar el cableado, anular protecciones ni abrir conexiones energizadas. Si no existe un método seguro confirmado, no realizar la prueba.
3. Usar la revisión local identificada y el entorno anotado en la planilla. Cerrar otras aplicaciones que estén utilizando el puerto.
4. Abrir Máquina y elegir el perfil comprobado, o un perfil personalizado si no existe coincidencia.
5. En diagnóstico USB, confirmar GRBL y emisión físicamente deshabilitada, elegir la velocidad serial que indica el manual, seleccionar Conectar USB y elegir el puerto que corresponde al equipo. La identificación USB no confirma la marca ni la configuración.
6. Verificar que no se emitan consultas automáticas al abrir. Esperar el inicio normal de la controladora y pulsar Consultar GRBL solo con el equipo en reposo. Se utilizan únicamente las consultas cerradas `?`, `$I`, `$$`, `$G` y `?`; no se envían instrucciones de fabricación.
7. Verificar firmware, estado, posiciones informadas y parámetros contra el manual, sin interpretar las coordenadas como mediciones físicas ni modificar la configuración. Si hay error, estado no Idle o inconsistencia, detener la prueba.
8. Desconectar desde la interfaz. Abrir **Ficha de compatibilidad USB** y descargar el TXT. Guardarlo de forma local junto con la planilla. El diagnóstico JSON completo puede contener identificadores y respuestas en bruto.

## Interpretación de la ficha

La ficha toma una instantánea de la consulta y del área seleccionada en ese momento. No emite comandos adicionales. Cerrar el puerto conserva el último resultado fechado. Al abrir otra conexión o comenzar otra consulta se descarta la ficha previa. Las diferencias y los campos ausentes requieren revisión. Un perfil virtual no representa hardware.

Se comparan firmware, reposo, velocidad de conexión, estado modal, unidades, modo láser, límites de potencia y avance y dimensiones. Para el máximo de potencia y los avances se comprueba únicamente que haya un valor positivo. El operador debe contrastar los valores reales con el manual. La posición, el enfoque, el cableado, el aislamiento óptico, los interbloqueos y la eficacia de la parada no se deducen de esos números.

## Referencias del protocolo

- [Interfaz y posición informada por GRBL 1.1](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Interface)
- [Consultas de GRBL 1.1](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Commands)
- [Configuración y unidades](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Configuration)
- [Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)
