# Importaciones Bubelo S.A.C.

Prototipo local de atención automotriz. Esta primera entrega contiene **la propuesta gráfica, el modelo de datos y las reglas de negocio**. La interfaz está pendiente de aprobación. La compilación actual genera una biblioteca de TypeScript para el navegador.

## Propuesta interactiva

Tras instalar las dependencias, ejecuta `npm run propuesta` y abre `docs/propuestas/v2/Bubelo.html` en Chrome. La primera compilación obtiene Switzer con curl desde Fontshare. El resultado incluye el vehículo 3D, los recursos locales y una muestra navegable del panel. Prueba la maqueta con `npm run test:propuesta`.

[Portada](docs/propuestas/v2/home1440.jpg) · [Panel](docs/propuestas/v2/dashboard1440.jpg) · [Portada móvil](docs/propuestas/v2/home390.jpg) · [Panel móvil](docs/propuestas/v2/dashboard390.jpg) · [Diseño y créditos](docs/diseno.md)

La interfaz definitiva sigue pendiente de aprobación. La propuesta muestra las cifras ficticias calculadas por los servicios de la demo y permite consultarlas sin modificar datos.

## Ejecutar las pruebas

Usa Node.js 22.12 o posterior de la rama 22 y npm. Desde la carpeta del repositorio ejecuta lo siguiente.

```sh
npm ci
npm run check
npm run test:browser
```

- `npm test` ejecuta las pruebas de reglas con Vitest una vez. `npm start` y `npm run dev` las mantienen activas durante la edición.
- `npm run build` verifica TypeScript y genera `dist/bubelo.js` con Vite.
- `npm run check` combina las pruebas y la compilación.
- `npm run test:browser` verifica IndexedDB con Playwright y Google Chrome instalado. Para usar Chromium de Playwright, ejecuta `npx playwright install chromium` y luego `CHROMIUM_CHANNEL=chromium npm run test:browser`.
- `npm run format` aplica Prettier.

No se necesitan credenciales. El navegador de prueba usa un contexto temporal y un origen interceptado, sin servidor externo.

## Organización

- `src/services` contiene los tipos, operaciones, permisos, almacenamiento, seguimiento y reportes.
- `src/data` contiene datos ficticios y las zonas del croquis.
- `src/utils` contiene cálculos en céntimos, formatos de moneda PEN y fechas en hora de Lima.
- `src/assets` conserva los recursos gráficos. El croquis y sus zonas proceden de la plantilla de cotización proporcionada. La imagen del automóvil es ilustrativa y fue generada con IA.
- `tests` contiene pruebas unitarias, del recorrido comercial y del almacenamiento del navegador.
- `docs` contiene las propuestas de diseño y los [criterios de revisión](docs/verificacion.md).
- `.github/workflows` ejecuta pruebas y compilación en GitHub Actions.

La propuesta visual se mantiene separada de la futura interfaz en React. La lógica de negocio funciona sin React.

## Uso y restricciones

Administración configura la identidad y las excepciones, corrige cobros y revisa márgenes. Recepción coordina la atención y documenta las entregas. Técnico trabaja en órdenes asignadas. Caja registra movimientos. Son perfiles simulados para evaluar el recorrido en un navegador con datos ficticios.

`localRepository.read()` carga los datos iniciales una sola vez. Las operaciones se ejecutan con `commit` sobre una copia. IndexedDB guarda los registros y evidencias en una misma transacción y rechaza revisiones desactualizadas. `restore(localRepository, tx, true)` exige perfil de Administración y confirmación explícita. Reemplaza la base local y elimina sus archivos. La prueba de navegador comprueba el reinicio.

La política inicial exige el pago total. Para permitir una excepción, Administración debe habilitarla y autorizar la orden individual. La autorización registra motivo, saldo calculado, fecha de compromiso, responsable y hora. Si cambia el saldo antes de entregar, debe autorizarse nuevamente. La orden de ejemplo OS-0008 tiene una excepción histórica pendiente, incluso con la política actual desactivada.

La demo no valida identidades reales ni procesa pagos ni envía mensajes. Quedan pendientes las pantallas, navegación, impresión A4 y las pruebas de interacción. Para producción se necesitan permisos en servidor, almacenamiento privado, enlaces verificables, copias y validación de concurrencia entre dispositivos.
