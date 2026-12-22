# SignPath Foundation — solicitud y plan de integración

**Solicitud enviada y recibida el 22/12/2026. Pendiente de decisión.** El titular confirmó la recepción. Todavía no hay admisión ni certificado confirmado. El instalador v0.4.1 sigue sin firma certificada. No corresponde volver a presentar la solicitud ni anunciar patrocinio.

## Datos del proyecto

- Proyecto: TRAZAR STUDIO.
- Repositorio y código fuente: https://github.com/irizoft/trazar-studio
- Sitio web: https://irizoft.github.io/trazar-studio/
- Descargas: https://github.com/irizoft/trazar-studio/releases
- Última versión preliminar publicada al preparar la solicitud: [v0.4.1](https://github.com/irizoft/trazar-studio/releases/tag/v0.4.1).
- Compilación Windows: [GitHub Actions](https://github.com/irizoft/trazar-studio/actions/workflows/windows-release.yml).
- Evidencias al enviar la solicitud: 94 pruebas automatizadas de lógica, diagnóstico serial simulado, idiomas, escritorio, fabricación simulada y configuración NSIS; autoprueba del ejecutable empaquetado y verificación del idioma del asistente en Windows. No se ha validado fabricación ni grabado físicos con hardware.
- Proyecto nuevo, en fase preliminar; SignPath debe evaluar su reputación y control legítimo. No hay garantía de admisión.

## Requisitos y pasos

| Requisito | Situación / acción |
| --- | --- |
| Repositorio y publicaciones públicas | Disponibles. |
| Licencia aprobada por OSI para los componentes propios, sin licenciamiento comercial dual | GPL-3.0-only autorizada por el titular; consultar [LICENSE](../LICENSE) y [NOTICE.txt](../NOTICE.txt). Completar la revisión de dependencias y avisos de terceros antes de la firma. |
| Política de firma y privacidad | [Política pública](firmas.html); no anunciar patrocinio hasta la aceptación. Enlace visible incorporado en el pie de la aplicación web; incorporar la política en las notas de descarga de las versiones firmadas. |
| Responsables | El titular de la cuenta irizoft autoriza las publicaciones de Windows y revisará personalmente cada futura solicitud de firma. |
| MFA | El titular informó que activó la autenticación de dos factores en GitHub. Queda pendiente verificar MFA en SignPath cuando se habilite la cuenta. |
| Origen verificable de binarios | GitHub Actions en runner hospedado, compilación desde el código del repositorio. Antes de habilitar la firma, revisar dependencias, incorporar lockfile al código fuente y usar `npm ci`; configurar la integración de procedencia de SignPath. |
| Reglas de artefactos | Acordar con SignPath el formato NSIS, los binarios propios admisibles y la correspondencia de metadatos; no firmar bibliotecas o ejecutables upstream con este certificado. |
| Política de aprobación | Cada solicitud de firma de una versión debe recibir aprobación humana en SignPath. |
| Admisión | Solicitud recibida. Esperar la decisión de la fundación. |

La [aprobación de Windows en GitHub](distribucion-windows.md#aprobación-manual-de-windows) funciona de forma independiente de la futura firma.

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
