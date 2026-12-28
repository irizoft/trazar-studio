# TRAZAR STUDIO v0.5.0
Software argentino de diseño y preparación de trabajos láser, fresado CNC y dibujo. La web y la aplicación de Windows comparten el mismo editor.

## Inicio y últimos trabajos

Elegí la tarjeta de CNC láser, Router CNC o Dibujo para comenzar en blanco. Cada editor tiene su propio botón **Abrir**. Debajo de las tres tarjetas se mantiene el historial común.

- **CNC láser** conserva el editor, los materiales, las capas, SmartCheck y la simulación. Los proyectos usan el formato `.lasear`.
- **Router CNC** calcula el recorrido del centro de la fresa sobre cada trazo. Indicá diámetro, profundidad total y máximo por pasada. La vista de trayectorias muestra las profundidades y los traslados en línea discontinua. Las distancias corresponden al plano XY y excluyen los movimientos verticales.
- **Dibujo** permite usar líneas, rectángulos, elipses y mano alzada con un color y un grosor por trabajo. La vista de trayectorias separa el recorrido con la punta apoyada de los traslados.

Router y dibujo comienzan con una mesa virtual de 300 × 200 mm con cuadrícula de 10 mm. Arrastrá para trazar. **Guardar** descarga un archivo editable `.trazar` que podés recuperar con **Abrir** en el editor correspondiente. **Exportar SVG** descarga la geometría a escala si el ancho completo del trazo entra en la mesa. El SVG no contiene las profundidades ni los traslados. Estos dos modos no generan G-Code ni controlan motores.

El inicio conserva hasta 12 proyectos editables en el almacenamiento de esta instalación o navegador. Se actualizan al guardar o volver a **Inicio**. Al cerrar la página también se intenta guardar, sin garantía si se interrumpe el proceso o se agota el espacio. Descargá los trabajos importantes. El historial incorpora además el proyecto local anterior y los trabajos de G-Code del láser, que deben volver a verificarse. Quitar una copia del inicio no elimina archivos descargados.

**Desarrollo local del Sprint 13.** El [control directo por USB](docs/control-usb.md) puede mover la máquina y activar el láser. Es experimental y solo se ha probado con controladoras simuladas. La publicación v0.5.0 anterior conserva su diagnóstico de solo lectura. No se verificó ninguna cortadora física.

## Sprint 13 · Estabilidad y rendimiento

Al abrir varios proyectos se respeta la última solicitud y se descarta una lectura pendiente si cambiaste de herramienta o editaste el diseño. Cerrar el panel de preparación cancela la importación pendiente. Los proyectos nuevos ya no heredan el G-Code anterior.

La demostración virtual conserva los tramos dibujados y vuelve a calcular el fondo al cambiar de tamaño o idioma. El porcentaje llega a 100 al finalizar. Las imágenes que salen del proyecto dejan de ocupar la caché del editor.

Con las dependencias instaladas, ejecutá `npx --no-install electron tests/estabilidad-electron.cjs` para repetir 50 ciclos virtuales con reloj simulado, lienzo real y cinco idiomas. El resultado queda en `.tmp/estabilidad/resultado.json`. El ensayo usa una sesión aislada y deniega permisos de dispositivos. La validación física sigue pendiente.

## Sprint 12 · Preparación de la validación USB

El [protocolo de banco](docs/validacion-usb.md) y la [planilla imprimible](docs/banco-usb.html) permiten documentar cada combinación de equipo y entorno. Los ensayos reales siguen pendientes. En **Máquinas y diagnóstico → Ficha de compatibilidad USB**, la última consulta se compara con el perfil elegido. La ficha TXT no incluye nombres de perfiles, identificadores de dispositivo ni el registro completo. El diagnóstico JSON original sí puede contenerlos.

## Mis máquinas

Desde el inicio entrá en **Mis máquinas**, elegí CNC láser, Router CNC o Dibujo y seleccioná un perfil con **Usar esta máquina**. Para crear uno elegí **Agregar máquina**, indicá fabricante, modelo y área útil de cada eje (50 a 2000 mm) y pulsá **Guardar y usar**. Cada tarjeta muestra la máquina predeterminada para trabajos nuevos. Los perfiles se guardan localmente por herramienta. El láser comparte sus perfiles con el catálogo del editor.

En Router CNC y Dibujo, el botón de la máquina muestra la mesa y los parámetros de la herramienta. **Cambiar máquina** actualiza el área del proyecto y la preferencia de esa herramienta si los trazos actuales y los que se pueden rehacer caben en la nueva mesa. Los archivos personalizados guardan el modelo y las medidas con el formato trazar-paths-2. Los anteriores conservan la mesa virtual de 300 × 200 mm. Los perfiles no habilitan control físico.

**Nuevo** y **Abrir** conservan el trabajo actual en el historial antes de reemplazarlo. **Enviar a TRAZAR** abre una revisión virtual de trazos, recorridos y pasadas, sin transmitir comandos. Se desactiva si la mesa está vacía o si el trazo excede sus límites.

## Mesa de trabajo sin cámara
En **Diseño**, ingresá las medidas de la pieza, su posición y el margen en milímetros. La esquina superior izquierda de la mesa es el origen del editor. X crece hacia la derecha e Y hacia abajo. Son datos declarados sin medición física. El origen de la máquina permanece intacto.

- Elegí una cuadrícula de 1, 5, 10, 20 o 50 mm, u ocultala. Podés ocultar las reglas por separado. El ajuste magnético usa la cuadrícula visible, los bordes y centros del área útil y las cajas de otros objetos. Mantené Alt al arrastrar para suspenderlo.
- Seleccioná un objeto o hacé clic en una zona vacía para alinear el diseño completo. Los nueve botones de **Alinear en el área útil** respetan el margen y mantienen la escala. Las flechas indican distancias desde la caja hasta los bordes de la pieza. La separación mínima usa cajas rectangulares, por lo que puede ser cero aunque los contornos no se toquen.
- En **Propiedades**, X e Y indican la esquina superior izquierda de la caja que contiene el objeto girado. Ancho y alto son las dimensiones antes del giro. Los ángulos positivos giran en sentido horario. El centro se conserva siempre que el objeto quepa en esa posición. Para redimensionar objetos girados usá los campos numéricos.
- **Bloquear posición** impide mover, girar o redimensionar el objeto y bloquea el centrado colectivo. Se puede editar el texto y la operación. Una copia queda desbloqueada.

## Distribución automática de piezas

En **CNC láser → Diseño → Pieza virtual**, elegí **Distribuir piezas**. Agrupá primero los contornos y detalles que deban permanecer juntos. Cada grupo cuenta como una pieza. También podés limitar la distribución al objeto o grupo seleccionado.

1. Indicá la cantidad total por pieza, incluida la original, la separación y el margen en milímetros. La posición y las dimensiones del material se toman de la pieza virtual.
2. Activá el giro de 90° solo si la veta y la orientación lo permiten. Arrastrá sobre la vista previa para marcar en rojo zonas dañadas o faltantes de un sobrante. Estas exclusiones sirven únicamente para calcular la propuesta actual.
3. Revisá cuántas piezas entran. Los objetos bloqueados y las capas visibles sin trabajo quedan fijos en gris. Las capas ocultas quedan fuera del cálculo. La ocupación estima la superficie de las cajas de las piezas activas respecto del área interior al margen.
4. **Aplicar distribución** requiere una propuesta completa. Actualiza el margen, conserva las capas y operaciones, e invalida las verificaciones previas. **Deshacer** revierte todo en un paso. Cerrar sin aplicar conserva el proyecto.

Se comparan dos distribuciones rectangulares. El resultado puede dejar huecos en formas irregulares y no garantiza el máximo teórico. Se mantienen los límites de 500 objetos y 16 000 nodos vectoriales. Las zonas marcadas no son barreras de seguridad para el movimiento físico.

## Plantillas de posicionamiento sin cámara

En **CNC láser → Diseño → Pieza virtual → Plantillas de posicionamiento**, definí la base que usás para repetir trabajos. La cuadrícula inicial tiene tres filas y cuatro columnas. X e Y se miden en milímetros desde la esquina superior izquierda de la mesa hasta la esquina superior izquierda de cada posición.

1. Ajustá filas, columnas, primera posición, ancho, alto, separación y margen interior. Pulsá **Generar cuadrícula**. El orden avanza de izquierda a derecha y después hacia abajo.
2. Seleccioná un número para ajustar solo esa posición. **Actualizar posición** permite cambiar las medidas y el giro del diseño en pasos de 90°. Las posiciones deben quedar dentro del área útil de la pieza y no superponerse.
3. Escribí un nombre y pulsá **Guardar plantilla**. Se conservan hasta 50 bases por perfil de máquina en este dispositivo, con hasta 100 posiciones por base.
4. Usá **Repetir diseño** para centrar una copia en cada posición sin escalarla. El cambio se puede deshacer en un paso. Para datos variables, elegí la plantilla guardada en **Producción por lotes**. Al completar la base, la siguiente plancha reinicia las posiciones y continúa la numeración.

**Guía SVG a escala 1:1** descarga una referencia independiente del diseño. Imprimila al 100 %, sin ajustar a página, y medí la regla impresa. Para bases grandes necesitás papel suficiente o impresión en mosaico a escala real. Comprobá físicamente el origen y la colocación. La guía no mide la máquina ni autoriza movimientos.

## Producción por lotes

En **CNC láser → Diseño → Pieza virtual → Producción por lotes**, una mesa vacía ofrece una etiqueta de 65 × 30 mm con dos textos y un QR. Si ya hay un diseño, los objetos de las capas visibles incluidas en el trabajo forman una única plantilla. Debe contener texto y estar desbloqueada. Las referencias visibles reservan espacio. Las capas ocultas se conservan.

1. Pegá una tabla desde una hoja de cálculo o importá [el CSV de muestra](tests/ejemplos/lote.csv). Se admiten archivos UTF-8 de hasta 1 MB, con encabezados únicos, hasta 64 columnas y 500 registros. El separador puede ser coma, punto y coma o tabulación. Para numerar sin tabla, dejá los datos vacíos y elegí la cantidad.
2. Escribí, por ejemplo, `{Nombre} · {#}` en un texto, `{SKU}` en un código de barras o `{Enlace}` en un QR. Los botones de columna insertan el campo en el último texto seleccionado. La etiqueta inicial toma la primera columna como nombre. La numeración se mantiene entre planchas. Cada valor resultante admite hasta 100 caracteres. Code 128 admite ASCII imprimible.
3. Ajustá la separación y recorré las planchas en la vista previa. La distribución respeta el margen y la orientación de la plantilla. **Guardar plancha** descarga la plancha visible como proyecto editable `.lasear`. Guardá las planchas necesarias antes de cerrar el diálogo. **Aplicar esta plancha** reemplaza la plantilla en la mesa con una operación reversible y exige nuevas verificaciones.

Los códigos se generan localmente como imágenes PNG integradas en el proyecto. Las fórmulas se tratan como texto y los enlaces no se abren. La tabla se descarta al cerrar el diálogo, pero los valores incorporados a un proyecto pueden quedar en su historial local y en los archivos que guardes. Verificá la lectura de los códigos al tamaño final. La vista previa no valida el grabado físico. Las licencias de QR Code Generator y JsBarcode se incluyen en [NOTICE.txt](NOTICE.txt).

## Capas, grupos y operaciones
En **Diseño**, elegí **Nueva capa** para definir un nombre y una operación. Los objetos nuevos se agregan a la capa activa. Para trasladar los existentes, marcá sus casillas, elegí el destino y pulsá **Mover a capa**. Podés reordenar las capas con las flechas y eliminar las que estén vacías y desbloqueadas, salvo la inicial.

- **Agrupar** reúne dos o más objetos de una misma capa. El número entre corchetes identifica al grupo dentro de esa capa. Podés moverlo, alinearlo, duplicarlo y eliminarlo como unidad. Para girar o redimensionar sus objetos, usá **Desagrupar**. Si una posición está bloqueada, el grupo no se mueve.
- **Por objeto** respeta las operaciones individuales. **Grabado**, **Marcado vectorial** y **Corte (visual)** las sustituyen mientras los objetos pertenezcan a esa capa. El marcado recorre el contorno sin relleno. El texto y las imágenes solo admiten grabado o referencia.
- **Solo referencia**, las capas ocultas y las que tienen desactivado **Incluir en el trabajo** quedan fuera del encuadre virtual, la simulación y el G-Code generado. El SVG gráfico conserva todas las capas visibles. Bloquear edición mantiene la capa en el trabajo si estaba incluida.
- Podés fijar el avance F en mm/min, la potencia S y de 1 a 5 pasadas por capa. Los campos vacíos heredan los valores del trabajo. La simulación usa el orden y las pasadas de cada capa, con velocidad y potencia visuales globales. Los cortes se preparan al final.
- Se leen proyectos v1 a v6. Los trazados editables requieren el formato de archivo v6. Sin vectores se usa v5 para capas o grupos, v4 para giro o bloqueo y v3 para el resto. Los lectores anteriores no pueden abrir formatos posteriores. La versión 0.5.0 conserva estos formatos.

## Importación vectorial y edición de nodos
1. En **Diseño**, elegí una capa visible y desbloqueada. Pulsá **Importar SVG o DXF**. Para conservar un SVG como imagen de grabado, usá **SVG como imagen**.
2. Comprobá las dimensiones en milímetros y la escala antes de incorporar los contornos. En DXF sin unidades, elegí milímetros, centímetros o pulgadas. Los trazados se centran sobre la pieza dentro de los límites de la mesa. Verificá el margen después de importar.
3. Si hay varios trazados, se agrupan para conservar sus posiciones relativas. Usá **Desagrupar** y seleccioná uno para **Editar nodos**. Podés elegir un vértice en la vista previa o por número, cambiar X e Y, insertar un punto medio, quitar un nodo, abrir o cerrar el contorno, reflejarlo o invertir su recorrido.
4. **Aplicar cambios** convierte la figura seleccionada en un trazado sin relleno, con el giro incorporado en los puntos. También funciona con rectángulos, líneas y elipses. Podés deshacer toda la operación en un paso.

Probá [curvas.svg](tests/ejemplos/curvas.svg) y [placa.dxf](tests/ejemplos/placa.dxf). Ambos dibujos miden 50 × 30 mm al 100 %. Consultá los [formatos admitidos y límites](docs/fabricacion-v04.md#trazados-editables).

## Biblioteca de materiales

En **Diseño** o **Simulación**, abrí **Biblioteca de materiales** debajo de las muestras de color. Elegí **Nueva ficha** o empezá con una plantilla visual de madera, MDF, pizarra o anodizado. Las plantillas no traen valores de potencia, avance ni pasadas.

Registrá el nombre del material, el espesor en milímetros, el fabricante, la máquina, el módulo y la operación. Podés agregar notas y una foto. Buscá por nombre, fabricante o módulo y filtrá por máquina, operación y estado.

| Estado | Qué significa |
| --- | --- |
| Sin comprobar | Ficha inicial, sin evidencia requerida. |
| Referencia documental | Requiere identificar la fuente. |
| Configuración declarada | Requiere al menos un valor de avance F, potencia S o pasadas. |
| Resultado registrado por el usuario | Requiere describir el resultado, incluso si la prueba salió mal. |

**Guardar ficha** solo modifica la biblioteca local. **Duplicar** permite registrar otra prueba sin copiar el resultado, la foto ni el estado anterior. **Usar apariencia en simulación** conserva en el proyecto una descripción y el aspecto elegido. Cambiar la apariencia invalida la revisión virtual anterior y se puede deshacer. La máquina, el área, los parámetros de las capas y el G-Code se mantienen. Ningún estado acredita que una combinación de material y máquina sea segura.

La web y Windows tienen almacenamientos separados. Para trasladar fichas, usá **Exportar biblioteca** y luego **Importar biblioteca** en el destino. La copia JSON incluye notas y fotos. La importación agrega las fichas distintas y omite las idénticas. Una ficha modificada se conserva como una variante. La biblioteca no se sincroniza automáticamente y se puede perder al borrar los datos locales.

Se admiten hasta 200 fichas y 2 400 000 caracteres de JSON, sujetos al espacio disponible. Las fotos PNG, JPEG o WebP de hasta 6 MB y 30 megapíxeles se convierten en miniaturas JPEG de hasta 480 píxeles por lado. Los proyectos `.lasear` conservan su formato anterior y no incluyen las fotos, notas, resultados ni parámetros de la biblioteca.

## Elegir la cortadora del trabajo

En **Enviar a TRAZAR → Cortadora de destino**, elegí el modelo del catálogo o un láser personalizado de **Mis máquinas**. La selección actualiza la mesa del proyecto sin cambiar la máquina predeterminada del inicio. Al cambiar de perfil se vacían límites, avance y potencia globales. Revisá también las capas y la pieza antes de volver a validar. El archivo descargado lleva el identificador de la cortadora. Sin selección explícita sigue disponible la descarga genérica para revisión.

La selección del modelo no identifica el dispositivo USB. En el Sprint 11, **Control directo por USB** permite elegir el puerto por separado para un diseño propio preparado y validado. Requiere GRBL 1.1 compatible. El diagnóstico se debe cerrar antes de iniciar esta sesión. La importación de G-Code y el historial quedan fuera del control físico.

## Simulación avanzada

En **Simulación**, **Animar cabezal** inicia el recorrido. La flecha señala el sentido de avance y el trazo de color queda visible hasta la posición actual. La línea discontinua indica traslados sin grabado. Activá **Mostrar ruta pendiente** para ver también el camino futuro atenuado. Al retroceder se borra el tramo posterior. El porcentaje mide distancia recorrida.

Pulsá **Revisar trayectoria** para explorar el diseño sin preparar un archivo. El reproductor muestra el avance sobre la mesa, el objeto activo, la capa, la pasada y las distancias. Podés pausar, moverte por la línea de tiempo, avanzar o retroceder por bloques y cambiar la velocidad de reproducción de 0,25× a 100×.

- **Diseño aproximado** usa los objetos incluidos y aproxima los rellenos, el texto y las imágenes. El avance de cada capa tiene prioridad sobre la velocidad virtual.
- Para revisar el recorrido generado, abrí **Enviar a TRAZAR**, prepará y validá el G-Code y pulsá **Revisar trayectoria**. Usá **Mostrar diseño** para comparar los trazados con los objetos. Los movimientos sin grabado se dibujan con líneas discontinuas.
- Al revisar G-Code importado o del historial, los segmentos activos se indican como **Trabajo**. El archivo no identifica objetos, capas ni operaciones de diseño. El tiempo estimado depende de los avances declarados y omite aceleraciones y pausas. Consultá los [criterios de simulación](docs/fabricacion-v04.md#revisión-de-trayectorias).

## SmartCheck 2.0

En **CNC láser → SmartCheck → Revisión de referencia**, guardá una medición inicial, corregí el diseño y volvé para comparar los recuentos anteriores y actuales. Actualizar la referencia reemplaza la anterior para esa máquina, incluso si cambiaste de proyecto. Se conservan únicamente la fecha y las cantidades en el dispositivo. Los recuentos iguales pueden corresponder a objetos distintos.

**Descargar informe TXT** incluye el nombre del trabajo, perfil, dimensiones, avisos, objetos afectados y verificaciones virtuales en el idioma activo. El informe puede incluir texto del diseño. Revisalo antes de compartirlo. Ninguna referencia recupera aprobaciones ni comprueba el equipo físico.

En **SmartCheck**, abrí una advertencia y pulsá **Localizar en el editor** para seleccionar el objeto. Se revisan el área útil, los segmentos repetidos, los contornos de corte abiertos, las posibles superposiciones de cajas y los objetos sin píxeles grabables. Las cajas pueden solaparse aunque los contornos no se toquen, por ejemplo cuando un texto está dentro de un marco.

La revisión distingue los avisos del diseño de las condiciones que bloquean la demostración virtual. La posición física, el foco y las protecciones siguen sin comprobar. Ni el reproductor ni las confirmaciones virtuales habilitan el envío a la máquina.

## Idiomas
- La primera visita inicia siempre en **castellano (Argentina)**, independientemente del idioma del navegador.
- El selector **Idioma** permite pasar a inglés, portugués de Brasil, francés o hindi, y volver al castellano sin recargar ni modificar el proyecto, los perfiles, el estado de SmartCheck o la conexión USB. La elección se conserva en el navegador.
- Se traducen los paneles, menús, ayudas, mensajes de estado, errores de la aplicación y el diagnóstico. Los nombres que ingresa el usuario, los datos y comandos brutos GRBL, y los cuadros nativos del navegador conservan sus valores o idioma propios.
- El catálogo de traducciones se mantiene en el código con el castellano como texto de referencia. Cada entrada reúne los cuatro idiomas alternativos. Comprende 697 frases y 23 plantillas de mensajes dinámicos. Las traducciones nuevas aún requieren revisión lingüística nativa y QA visual.

## Correctivo v0.4.1
- Asistente de instalación en castellano con nuevo logo; verificación de textos del asistente en Windows y estado de firma Authenticode. La publicación sigue siendo preliminar y sin firma certificada; SmartScreen puede advertir o impedir la ejecución.
- Consultar [plan para firma y distribución confiable](docs/distribucion-windows.md).
## Novedades v0.4
- **Enviar a TRAZAR** desde el encabezado y la simulación. Permite preparar el diseño, importar G-Code y recuperar trabajos sin pasar por SmartCheck virtual.
- Generación GRBL preliminar de contornos y raster binario de grabado. Se puede importar SVG como imagen o como trazados editables según su contenido.
- Validación local de un subconjunto explícito de G-Code absoluto en milímetros: comandos admitidos, límites nominales, pieza, velocidad y potencia declaradas. No supone que los parámetros virtuales sean de fabricación; el usuario debe ingresar sus límites y valores. No certifica seguridad ni compatibilidad física.
- Exportación de G-Code normalizado, historial local limitado, prueba de transporte con progreso, pausa/reanudación y cancelación. La prueba de transporte se mantiene aislada del control directo.
- Modo de bajo consumo (resolución del lienzo limitada a 1× y textura simplificada).
- [Alcance y validación de trabajos v0.4](docs/fabricacion-v04.md).
## Cambios
- Catálogo documental de 6 fabricantes y 8 perfiles comerciales, más perfil virtual. Las fuentes oficiales están vinculadas en cada ficha. No hay hardware validado.
- Selección de máquina y ajuste de área nominal, geometría y exportación SVG. El diseño se conserva al cambiar de perfil y puede quedar fuera de límites.
- Perfiles declarados por el usuario y guardado local en localStorage.
- Diagnóstico de solo lectura vía Web Serial, en HTTPS de navegador compatible, con permiso, confirmación de GRBL y emisión físicamente deshabilitada según manual. La apertura del puerto puede reiniciar algunas controladoras. Solo consultas GRBL 1.1: estado, versión, configuración y estado modal. No envía movimiento, homing, cambios de firmware/configuración, activación del láser ni trabajos.
- El diagnóstico físico es independiente de SmartCheck virtual. No convierte datos declarados o posiciones informadas en validaciones físicas. Envía únicamente consultas fijas y cierra ante estado no Idle, error o timeout. No reanuda automáticamente.
- Datos y proyectos locales, exportaciones JSON, SVG y PNG. Se conserva la compatibilidad con proyectos v1/v2 en el perfil virtual.
## Pruebas
Con Node.js instalado, desde la raíz del repositorio:

```sh
npm test
```

151 casos de lógica, mesa, vectores, simulación, SmartCheck, materiales, inicio, router, dibujo, distribución, lotes, máquinas y plantillas, 64 de integración Web Serial simulada, 36 de localización y revisión con DOM simulado, 10 de política de escritorio, 38 de fabricación y transporte simulado, 4 de configuración NSIS y 4 de publicación (307 en total). Consultar el [plan de validación USB](docs/validacion-usb.md).

Para comprobar las fotos y los respaldos en un navegador, ejecutá `node tests/materiales-navegador.cjs` y abrí la dirección local que imprime. Usa una imagen sintética y requiere una biblioteca vacía en ese origen. Verifica la miniatura, el guardado, la importación repetida y el rechazo de una imagen dañada. Cerrá el servidor con Ctrl+C.

Como comprobación adicional, ejecutá `node tests/vectores-navegador.cjs` y abrí la dirección local que imprime. La página usa los dos ejemplos en memoria y verifica escala, agrupamiento, edición, reapertura y bloqueo físico. No prueba el selector de archivos del sistema ni el hardware. Cerrá el servidor con Ctrl+C.
## Publicación web
GitHub Pages: configurar publicación desde la rama `main` y carpeta raíz `/(root)` en Settings → Pages. La página de inicio redirige a la aplicación en `dist/index.html`. URL pública: https://irizoft.github.io/trazar-studio/.

## Windows (preliminar)
GitHub Actions compila y prueba el instalador x64. Solo el titular puede [autorizar manualmente la publicación de Windows](docs/distribucion-windows.md#aprobación-manual-de-windows) en [GitHub Releases](https://github.com/irizoft/trazar-studio/releases). La versión de escritorio incluye la web localmente con Electron; no requiere Internet para editar, simular ni preparar trabajos. La selección USB es explícita, sin permisos persistidos. Consultar [notas de Windows](docs/windows-release.md).

Para compilar en Windows con Node.js 24: `npm ci`, `npm test`, `npm run dist:win`. La carpeta `release` contiene el instalador. El archivo `package-lock.json` proviene de la publicación v0.5.0 y fija las dependencias; el flujo adjunta el lockfile de la compilación.

## Lanzamiento
Servir dist en HTTPS. No incluye backend, cuentas ni servicios remotos. Si Web Serial está bloqueado por el navegador, políticas o un marco embebido, abrir la URL directa de la web en Chrome/Edge de escritorio. En equipos donde no se disponga de Web Serial, sigue funcionando el modo virtual.

## Uso local
Para explorar el editor y simulador, abrir `dist/index.html` en el navegador. Los archivos de proyecto conservan el formato histórico `.lasear` y la importación de JSON para mantener compatibilidad.

## Política de firma (Code signing policy) y privacidad
SignPath Foundation recibió la solicitud el 22/12/2026. La decisión está pendiente. El instalador v0.5.0 se distribuye sin firma certificada. Consultar la [política de firma y privacidad](https://irizoft.github.io/trazar-studio/docs/firmas.html) y el [plan de integración y requisitos](docs/signpath-preparacion.md).

## Licencia
El código y los recursos originales del proyecto se publican bajo la **GNU General Public License, versión 3 exclusivamente (GPL-3.0-only)**, con autorización del titular del repositorio. Consultar [LICENSE](LICENSE) y [avisos de licencia](NOTICE.txt). Los componentes de terceros conservan sus propias licencias y avisos.

El programa se mantiene disponible gratuitamente. Cualquier distribución de una nueva versión binaria bajo GPL debe acompañar la licencia y ofrecer el código fuente correspondiente, incluidos los scripts de compilación necesarios. Los instaladores de publicaciones previas no se han reemplazado ni firmado retroactivamente.
