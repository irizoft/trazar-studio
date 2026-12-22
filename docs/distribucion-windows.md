# Distribución confiable en Windows

## Estado de las versiones
El instalador NSIS se publica como una versión preliminar gratuita. Su hash SHA-256 permite comprobar integridad con respecto al artefacto publicado; **no es una firma ni acredita una identidad**. La autoprueba de arranque y la comprobación del idioma del instalador en una VM Windows no prueban SmartScreen con el archivo descargado de Internet ni la instalación en la PC de un usuario. No se desactiva Microsoft Defender, SmartScreen ni Smart App Control, ni se utiliza un certificado autofirmado para simular confianza pública.

## Aprobación manual de Windows

Los cambios relevantes en main solo compilan, prueban y guardan artefactos durante 14 días. GitHub Pages se despliega por separado desde main. Este control se aplica a la creación de versiones de Windows por el flujo de Actions.

1. Revisá las pruebas del commit de main, los informes de escritorio e instalador, la versión de package.json y las notas de Windows. Comprobá que el número sea nuevo.
2. Desde la cuenta titular irizoft, abrí [Compilar y publicar Windows](https://github.com/irizoft/trazar-studio/actions/workflows/windows-release.yml) y elegí Run workflow en main.
3. Para autorizar la publicación, marcá la casilla, escribí la versión sin v y copiá el SHA completo de 40 caracteres revisado. La casilla está desmarcada por defecto. Al iniciar esa ejecución aprobás esa combinación de versión y código antes de recompilar.
4. El flujo vuelve a compilar y probar. Solo admite la primera ejecución del titular con los datos coincidentes. Una ejecución automática, un reintento o una confirmación incompleta omiten la publicación. Si cambia el commit, revisalo de nuevo e iniciá otra ejecución.
5. Antes de crear la versión preliminar se verifica el SHA-256 del instalador de esa ejecución. Una etiqueta o publicación existente, un error de consulta o una suma incorrecta detienen la publicación. Revisá el resultado del trabajo publicar en Actions.

La aprobación corresponde al código y la versión. La compilación manual genera su propio binario. La firma requerirá una aprobación independiente si SignPath admite el proyecto. El control del flujo no limita otras vías de publicación de usuarios con permisos de escritura.

## Canales propuestos
1. **GitHub Releases**: SignPath Foundation recibió la solicitud el 22/12/2026 y su decisión está pendiente. El objetivo es obtener un certificado de firma de código de confianza pública para la identidad legal del editor, emitido por un proveedor admitido. Firmar ejecutables, instalador y desinstalador con sello de tiempo y verificar Authenticode en CI antes de crear la publicación. Las claves privadas no se exponen en el repositorio ni en el chat. El certificado por sí solo no garantiza que SmartScreen acepte cada nueva versión; la reputación se adquiere con el tiempo. El alcance de la firma queda sujeto a la admisión y la configuración acordada.
2. **Microsoft Store (paquete MSIX/AppX)**: preparar un paquete con identidad asignada por Partner Center; el propietario registra/verifica su cuenta. Tras certificación y publicación, Microsoft firma el paquete distribuido por la tienda. Un instalador Win32 EXE/MSI enviado a la tienda no se vuelve a firmar automáticamente; necesitaría firma propia. Esta opción requiere validar la aplicación empaquetada y el acceso a puertos seriales en el formato MSIX. No se creó una cuenta, reservó identidad ni publicó un paquete en la tienda.
3. **Web HTTPS**: la versión web sigue disponible sin instalación y no depende de la reputación de un instalador. La ejecución física permanece deshabilitada hasta validación con hardware.

## Criterios de aceptación
- Editor legítimo mostrado por Authenticode, firma válida y sello de tiempo para el canal directo; para Store, certificación, publicación y paquete firmado por la tienda.
- No reducir ni anular las protecciones del sistema. Probar descarga/instalación en una PC limpia con políticas de Windows normales; registrar resultados sin prometer aceptación universal del EXE.
- Instalador de escritorio siempre en español; aplicación internacionalizada sin cambiar el idioma predeterminado castellano (Argentina).
- Pruebas de actualización preservando proyectos y preferencias, desinstalación y acceso USB de diagnóstico. QA manual y UAT pendientes.
- La activación del láser no forma parte de este correctivo.

## Fuentes
- https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation
- https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options
- https://learn.microsoft.com/en-us/windows/apps/publish/faq/get-started-with-the-microsoft-store
- https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/open-a-developer-account
- https://www.electron.build/docs/api/electron-builder.interface.nsisoptions/
