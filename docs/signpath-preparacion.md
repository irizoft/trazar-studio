# SignPath Foundation — preparación de la solicitud

Estado: **en preparación; la fundación todavía no ha aprobado el proyecto y los instaladores publicados no deben considerarse firmados**.

## Datos del proyecto

- Proyecto: TRAZAR STUDIO.
- Repositorio y código fuente: https://github.com/irizoft/trazar-studio
- Sitio web: https://irizoft.github.io/trazar-studio/
- Descargas: https://github.com/irizoft/trazar-studio/releases
- Última versión preliminar publicada al preparar la solicitud: [v0.4.1](https://github.com/irizoft/trazar-studio/releases/tag/v0.4.1).
- Compilación Windows: [GitHub Actions](https://github.com/irizoft/trazar-studio/actions/workflows/windows-release.yml).
- Evidencias: 94 pruebas automatizadas de lógica, diagnóstico serial simulado, idiomas, escritorio, fabricación simulada y configuración NSIS; autoprueba del ejecutable empaquetado y verificación del idioma del asistente en Windows. No se ha validado fabricación ni grabado físicos con hardware.
- Proyecto nuevo, en fase preliminar; SignPath debe evaluar su reputación y control legítimo. No hay garantía de admisión.

## Requisitos y pasos

| Requisito | Situación / acción |
| --- | --- |
| Repositorio y publicaciones públicas | Disponibles. |
| Licencia aprobada por OSI para los componentes propios, sin licenciamiento comercial dual | GPL-3.0-only autorizada por el titular; consultar [LICENSE](../LICENSE) y [NOTICE.txt](../NOTICE.txt). Completar la revisión de dependencias y avisos de terceros antes de la firma. |
| Política de firma y privacidad | [Borrador público de política](firmas.html); no anunciar patrocinio hasta la aceptación. Enlace visible incorporado en el pie de la aplicación web; incorporar la política en las notas de descarga de las versiones firmadas. |
| Responsables | El titular del repositorio `irizoft` debe confirmar autores, revisores y aprobadores; documentar miembros y responsabilidades. |
| MFA | El titular y los demás miembros deberán verificar MFA en GitHub y SignPath. Titular indicó que aún no conoce su estado en GitHub; debe verificarlo y, si corresponde, activarlo, así como habilitar MFA en SignPath. |
| Origen verificable de binarios | GitHub Actions en runner hospedado, compilación desde el código del repositorio. Antes de habilitar la firma, revisar dependencias, incorporar lockfile al código fuente y usar `npm ci`; configurar la integración de procedencia de SignPath. |
| Reglas de artefactos | Acordar con SignPath el formato NSIS, los binarios propios admisibles y la correspondencia de metadatos; no firmar bibliotecas o ejecutables upstream con este certificado. |
| Política de aprobación | Cada solicitud de firma de una versión debe recibir aprobación humana en SignPath. |
| Admisión | El propietario deberá presentar el formulario y aceptar los términos aplicables. |

## Texto de presentación en inglés (borrador)

> TRAZAR STUDIO is an Argentine, free-to-use, GPL-3.0-only open-source desktop and web application for laser design, virtual simulation, and G-code job preparation. Its current GRBL USB integration is read-only diagnostic access; it does not send laser jobs or motion commands to real hardware. The public project is in an early prerelease stage. The Windows x64 NSIS installer is built from repository source by GitHub-hosted Actions, with automated tests and Windows startup and installer checks. We are applying for free code signing of our own eligible Windows artifacts to improve distribution through GitHub Releases. We intend to enforce source provenance, metadata restrictions, and manual approval for every signing request, and to preserve upstream open-source license notices. We will confirm the supported signing approach for Electron/NSIS with SignPath.

Completar el formulario oficial con GPL-3.0-only, el contacto del titular y la información de MFA y roles confirmada. No presentar este borrador como prueba de requisitos todavía pendientes.

## Integración técnica tras la admisión

1. Crear organización y proyecto en SignPath y vincular el GitHub App para verificar la procedencia del artefacto de Actions. Revisar permisos mínimos y limitar el acceso al repositorio.
2. Configurar la definición de artefactos, política de firma y metadatos de producto TRAZAR STUDIO y versión real. Acordar cómo manejar la aplicación Electron empaquetada y el desinstalador NSIS; no asumir que firmar el instalador firma cada archivo interno.
3. Crear un token de solicitud de firma de políticas limitadas y guardarlo directamente como secreto de Actions (`SIGNPATH_API_TOKEN`). No incluirlo en el código, archivos, salidas de CI ni conversaciones.
4. Adaptar el pipeline para compilar y probar desde una revisión identificada, subir el artefacto de la misma ejecución, invocar la acción oficial SignPath (fijada a una revisión verificada) y esperar la aprobación manual y recuperación del resultado firmado.
5. Antes de publicar cualquier nueva versión firmada, verificar en Windows que la firma Authenticode sea válida, pertenezca al editor esperado, contenga sello de tiempo y que los metadatos correspondan con la versión. Volver a ejecutar las pruebas de arranque y del instalador firmado; calcular SHA-256 sobre los archivos finales (no los sin firmar).
6. Exigir que falle el proceso de publicación firmado si la solicitud se rechaza, expira, falta el artefacto o no cumple las verificaciones; conservar intactas las publicaciones antiguas.
7. Incluir en el sitio y las notas de descarga la política de firma requerida y el crédito oficial de SignPath **solo después de la admisión**; describir precisamente qué archivos están firmados.
8. Probar descarga, instalación y desinstalación en Windows con sus protecciones normales. Una firma válida no garantiza que SmartScreen deje de mostrar advertencias de inmediato. El programa seguirá sin ejecutar corte real hasta completar validaciones independientes de hardware.

El proveedor debe aprobar los requisitos de admisión y proporcionar los identificadores de organización, proyecto, configuración de artefactos y política. No se habilita todavía un workflow que pueda publicar una versión con firma falsa, fallida o incompleta.

## Referencias oficiales

- Solicitud: https://signpath.org/apply.html
- Condiciones: https://signpath.org/terms.html
- Integración GitHub Actions: https://github.com/signpath/github-action-submit-signing-request
- Documentación: https://docs.signpath.io/
- SmartScreen: https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation
