# TRAZAR STUDIO v0.4 — preparación de trabajos

## Criterios funcionales

El diseño admite hasta 64 capas y 500 objetos. El generador y la simulación recorren las capas incluidas en el orden indicado. Primero van los grabados y marcados, luego los cortes en orden de capa. Dentro de cada capa se priorizan los cortes de menor área de caja. Esta regla no comprueba si un contorno contiene a otro. Los grupos solo afectan la edición.

Cada capa puede reemplazar F, S y pasadas. El generador comprueba los valores efectivos contra los máximos del trabajo y vuelve a validar el archivo completo. Si no queda ninguna trayectoria incluida, la preparación se bloquea. Las operaciones de las capas no se aplican a archivos de G-Code importados ni a trabajos recuperados del historial.

1. **Enviar a TRAZAR** abre la preparación desde cualquier etapa de diseño o simulación. No requiere ejecutar SmartCheck virtual.
2. El usuario puede preparar el diseño, cargar un archivo `.gcode`, `.gc`, `.nc`, `.tap` o `.txt` o recuperar uno del historial. Los archivos deben aprobar el validador y no se envían al puerto.
3. Las coordenadas del editor (Y hacia abajo) se convierten en coordenadas cartesianas (origen inferior izquierdo del área nominal) solo para el G-Code generado. No se mide ni cambia el origen real de la controladora.
4. Los ajustes de trabajo se ingresan explícitamente y no se deducen de porcentajes, material, potencia óptica, nombre del modelo o simulación. El diagnóstico independiente puede mostrar $30, $32 y límites de recorrido informados si están disponibles.
5. El generador contempla rectángulos, elipses discretizadas, líneas, trazados y raster binario para texto, imágenes y rellenos. Se ordena el grabado antes del corte, se mantiene el número de pasadas y se excluye el corte de texto y raster. **SVG como imagen** genera un PNG de grabado. Si un objeto rasterizado queda sin píxeles para grabar, se bloquea la preparación de todo el trabajo. PNG/JPG/WEBP/BMP se importan con la herramienta Imagen.
6. El validador acepta solamente un subconjunto conservador de GRBL 1.1 (G0/G1, G17, G21, G90, G94, M4/M5, X/Y/F/S). Requiere inicialización explícita, límites nominales de la máquina y pieza, y apagado final. Archivos habituales de terceros con arcos, relativos, offsets, otros modos, ciclos, M3, M2 u otros comandos pueden quedar rechazados. No existe interpretación completa de GRBL ni análisis de colisiones, foco, material, extracción o seguridad. El avance F requiere G21 y G94 declarados previamente o en el mismo bloque. Límites: 500.000 caracteres tanto en la entrada como en la salida normalizada, 20.000 bloques y raster de 350.000 muestras por trabajo. No se deben usar valores de ejemplo para fabricar.
7. Guardar G-Code descarga un archivo normalizado para revisión independiente; no autoriza su ejecución. Verificar origen, calibración, condiciones, manual y compatibilidad con un controlador establecido antes de considerar su uso.
8. El historial local conserva hasta ocho trabajos dentro de un límite de almacenamiento, no guarda aprobaciones ni permisos USB y siempre exige volver a validar. El modo de bajo consumo limita la resolución del lienzo y evita texturas complejas.
9. Enviar a TRAZAR (prueba) usa un transportador en memoria. Cada bloque recibe un acuse simulado, y la cola permite pausar, reanudar, cancelar y detenerse ante error/timeout. El avance no representa la posición física ni tiempo de fabricación. El botón de envío físico permanece deshabilitado en web y Windows.

## Plan de QA
- Pruebas unitarias: generación vectorial y raster, orden, coordenadas, datos y flujos inválidos, límites, modo explícito, apagado, transporte con acuse, concurrencia y error.
- Pruebas de integración: regresión del editor, localización, permisos Electron y Web Serial de solo lectura.
- Autoprueba Windows: carga real de la aplicación, apertura del panel Enviar a TRAZAR, generación desde el diseño con valores sintéticos únicamente, botón físico deshabilitado, filtrado SVG y desconexión USB.
- QA manual pendiente: prueba visual en PC de usuario, revisión de archivos generados por una herramienta independiente, compatibilidad del modelo exacto y ensayo de hardware con emisión físicamente deshabilitada según manual. No anular protecciones.
- UAT pendiente: aceptación de los flujos y prueba en hardware con asistencia y medidas de seguridad del fabricante. La emisión física no se habilita con una opción de usuario o por completar la simulación.
- La publicación web y el instalador son preliminares; no certifican ejecución física.

## Trazados editables

La importación es local. El editor toma los contornos geométricos y los asigna a la capa activa. No conserva los colores, grosores, rellenos, capas CAD ni los parámetros de máquina del archivo. Revisá la vista previa incluso si el original contiene geometría invisible o superpuesta.

- **SVG** admite grupos, transformaciones afines, rectángulos, círculos, elipses, líneas, polígonos, polilíneas y rutas con M, L, H, V, C, S, Q, T, A y Z en coordenadas absolutas y relativas. Cada subtrazado se conserva separado. Con `viewBox` se usan las medidas de la raíz para la escala. Sin escala física se interpretan las coordenadas a 96 píxeles por pulgada. Las coordenadas internas deben ser numéricas. No se admiten textos, imágenes incrustadas, CSS, scripts ni referencias externas en el modo vectorial. El filtro admite hasta 200 000 caracteres y 500 elementos.
- **DXF ASCII 2D** admite LINE, ARC, CIRCLE, LWPOLYLINE y POLYLINE con vértices rectos. Se invierte Y para pasar a la mesa. Se reconoce `$INSUNITS` para pulgadas, pies, milésimas de pulgada, milímetros, centímetros, decímetros y metros. Sin unidad se propone milímetros. No se admiten bloques insertados, splines, arcos definidos por curvatura de polilínea, entidades 3D ni DXF binario. Límite de 500 000 bytes y 100 000 líneas.
- Las curvas importadas se aproximan mediante segmentos con tolerancia de 0,05 mm a la escala de importación. Un cambio de tamaño posterior también escala el error. Se conservan los segmentos al guardar y exportar. Los trazados abiertos se mantienen abiertos. La caja de edición reserva al menos 0,01 mm por eje para líneas horizontales o verticales.
- El proyecto admite hasta 16 000 nodos vectoriales. Siguen vigentes los límites independientes del generador. La advertencia de duplicados compara secuencias de nodos a tres decimales en ambos sentidos dentro de la importación. No detecta todas las superposiciones parciales ni todos los cambios del punto de inicio.
- El editor muestra las medidas del conjunto antes de confirmar. Un archivo incompatible se rechaza en conjunto. Tras aplicar, hay que volver a verificar la posición y preparar el trabajo. El canal USB sigue limitado al diagnóstico de solo lectura.

## Revisión de trayectorias

El reproductor del diseño parte del origen virtual superior izquierdo. Para un archivo preparado se usan exclusivamente los bloques normalizados por el validador. La primera posición absoluta se toma como referencia y se omite la aproximación inicial desconocida. La vista invierte Y para representar el recorrido en la mesa. El bloque visible conserva las coordenadas del G-Code.

El avance por bloques incluye la configuración y el apagado aunque no sumen tiempo. La barra temporal recorre los desplazamientos con duración positiva. La estimación suma la distancia de cada tramo en milímetros multiplicada por 60 y dividida por el avance en mm/min. Para G1 se utiliza F, incluido el avance modal. Para G0 se usa la velocidad virtual como aproximación. No se modelan aceleraciones, pausas, latencia, enfoque ni comportamiento de una controladora física.

Los metadatos de objeto, operación y pasada permanecen en memoria al generar desde el diseño. El archivo descargado no cambia. Los archivos importados y del historial carecen de esa asociación. En ellos, un segmento repetido puede corresponder a una pasada intencional. El botón de repeticiones recorre las coincidencias sin eliminar bloques.

SmartCheck analiza los objetos incluidos, sin multiplicarlos por pasadas. Compara segmentos vectoriales por sus dos extremos redondeados a 0,001 mm en ambos sentidos. Puede omitir coincidencias parciales y curvas discretizadas de manera diferente. Las superposiciones cuentan pares de cajas con área común. El análisis raster utiliza el paso de preparación y su presupuesto de píxeles. Si faltan datos o se excede el presupuesto, indica que el raster está sin verificar. La preparación vuelve a validar los límites, el raster y el archivo completo de manera independiente.

## Referencias técnicas
- [GRBL 1.1 – interfaz](https://github.com/gnea/grbl/blob/master/doc/markdown/interface.md)
- [GRBL 1.1 – modo láser](https://github.com/gnea/grbl/blob/master/doc/markdown/laser_mode.md)
- [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)
