# Importaciones Bubelo S.A.C.

Demo navegable de atención automotriz en español, con React, TypeScript y Vite. Usa exclusivamente datos de prueba. El acceso al panel abre Administración para facilitar el recorrido. El menú de perfil permite cambiar el rol.

[Inicio](docs/demo/inicio.jpg) · [Inicio móvil](docs/demo/inicio-movil.jpg) · [Panel](docs/demo/panel.jpg) · [Panel móvil](docs/demo/panel-movil.jpg) · [Cotización](docs/demo/cotizacion.jpg) · [Checklist](docs/demo/checklist.jpg)

## Abrir la aplicación

Con Node.js 22.12 o posterior de la rama 22 y npm, ejecuta desde la raíz del repositorio lo siguiente.

```sh
npm ci
npm run build
```

Abre **Bubelo.html** en Chrome para ver la web o **Panel.html** para acceder directamente al taller. Mantén ambos archivos juntos. La compilación genera este archivo portátil en la raíz, el sitio en `dist/` y un módulo de prueba en `dist/bubelo.js`. El HTML funciona sin servidor. Durante la primera compilación se intenta descargar Switzer desde Fontshare. Si esa descarga falla, se utiliza la fuente local IBM Plex Sans.

Para desarrollo usa `npm run dev` o `npm start`. Para revisar la compilación utiliza `npm run preview`. Los datos de un archivo local, el servidor de desarrollo y el de previsualización pueden pertenecer a orígenes distintos. Repite el recorrido en el mismo navegador y origen. Usa una sola pestaña para escribir.

## Cómo usar el panel

En **Inicio** busca por placa, cliente o número de orden. También puedes registrar una solicitud, preparar una cotización, abrir el checklist o registrar un cobro. **Por atender** reúne los avisos. Despliega **Resumen del taller** para ver los importes, las cotizaciones por aprobar y las órdenes recientes.

Abre un grupo del menú para ver sus opciones. En celular toca **Menú**. Dentro de una orden, usa el botón que propone la próxima tarea o elige otra opción en **Sección de la orden**. Las opciones dependen del perfil.

## Dónde encontrar cada función

| Pantalla | Ruta o acceso |
| --- | --- |
| Web pública | `#/`, `#/servicios`, `#/como-trabajamos`, `#/evaluacion` |
| Panel y perfil | `#/panel`, `#/panel/acceso` |
| Atención → Solicitudes y Pendientes | `#/panel/solicitudes`, `#/panel/pendientes` |
| Clientes → Lista de clientes y Vehículos | `#/panel/clientes`, `#/panel/vehiculos` |
| Plantilla de cotización | Inicio → Preparar una cotización o `#/panel/cotizaciones/nueva` |
| PDF y decisión del cliente | Atención → Cotizaciones → abrir versión → Imprimir o guardar PDF / Vista del cliente |
| Recepción y pruebas | Taller → Órdenes → OS-0002 → Recibir el vehículo. Taller → Checklist → Evaluación de 9 puntos → OS-0003 |
| Tareas y revisión final | Inicio → Abrir el checklist → OS-0006. OS-0007 está en control de calidad |
| Pagos y costos | Caja → Cobros y costos → abrir orden. OS-0008 conserva una deuda histórica vencida de S/ 400 |
| Reportes y posventa | Caja → Reportes, Clientes → Recordatorios y ficha de orden entregada |
| Identidad, entrega, servicios y tareas | Configuración |
| Reiniciar | Configuración → Restaurar datos de demostración. La confirmación borra cambios y evidencia local |

Consulta el [guion de prueba](docs/verificacion.md) y las [decisiones de diseño y créditos](docs/diseno.md). Las propuestas anteriores se conservan en `docs/propuestas`. El comando `npm run propuesta` reconstruye la antigua maqueta de solo lectura como `Bubelo-v2.html`.

## Perfiles y reglas

Administración puede recorrer toda la demo, editar las plantillas, autorizar excepciones y corregir cobros con motivo. Recepción atiende solicitudes, coordina el recojo, emite cotizaciones y registra entregas. Técnico consulta las órdenes asignadas y documenta las pruebas y el trabajo. Caja registra pagos externos y costos.

El importe inicial aceptado permite abrir la orden. El diagnóstico cierra con ratificación o revisión. Una selección parcial requiere revisar las dependencias y aprobar una versión nueva. Solo una versión final autorizada genera saldo. La entrega exige pago completo por defecto. Cada excepción requiere habilitación, autorización de Administración, motivo, saldo vigente y fecha de compromiso. Si el importe cambia antes de entregar, hay que autorizarlo otra vez.

## Verificación

```sh
npm run check
node tests/storage.browser.mjs
npm run test:demo
```

`check` ejecuta Vitest, el análisis de tipos y la compilación. Las pruebas de navegador utilizan Playwright y Chrome en contextos temporales. Como alternativa, instala Chromium con `npx playwright install chromium` y define `CHROMIUM_CHANNEL=chromium`. GitHub Actions ejecuta ambos grupos de pruebas. `npm run format` aplica Prettier.

## Organización y límites

- `src/pages` reúne las vistas públicas, el panel y los flujos por orden. `src/components` contiene componentes compartidos y la escena 3D.
- `src/context` coordina sesión, navegación y confirmación de escrituras. `src/services` contiene reglas, permisos, reportes y persistencia. `src/data` incluye ejemplos y zonas del croquis. `src/utils` calcula importes en céntimos y fechas de Lima.
- `src/assets` contiene recursos gráficos y estilos. `scripts` genera la versión portátil. `tests` y `.github/workflows` comprueban el proyecto.

IndexedDB guarda los datos y archivos juntos. El control de revisiones rechaza escrituras desactualizadas. Los perfiles, los enlaces de cliente y WhatsApp son simulaciones locales. No hay autenticación real, acceso entre dispositivos, envío de mensajes, respaldo remoto ni procesamiento de dinero. Para producción hacen falta un servidor que aplique permisos y vigencias, almacenamiento privado y copias verificadas.
