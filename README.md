# Importaciones Bubelo S.A.C.

Demo local de un taller automotriz en Lima. Los visitantes solicitan una cotización sin registrarse y reciben un enlace privado para revisarla. El personal opera desde un panel independiente. Ambas aplicaciones comparten una API de Node.js y una base SQLite.

[Portada](docs/demo/inicio.jpg) · [Web móvil](docs/demo/inicio-movil.jpg) · [Escritorio y celular](docs/demo/comparacion.jpg) · [Cotización](docs/demo/cotizacion.jpg) · [Checklist](docs/demo/checklist.jpg) · [Fotos](docs/demo/fotos.jpg) · [Carpeta](docs/demo/carpeta.jpg) · [Reportes](docs/demo/reportes.jpg)

## Arranque local

Usa Node.js 22.13 o posterior de la rama 22 y npm. Ejecuta en la raíz del repositorio.

```sh
npm ci
npm start
```

- [Web comercial](http://localhost:4173/) para clientes y visitantes.
- [Panel del taller](http://localhost:4173/admin) para personal autorizado. En la primera ejecución, abre `~/.local/share/bubelo-demo/Acceso.txt` en tu equipo. Usa el usuario `admin` y la contraseña generada. Cámbiala en **Mi cuenta**. Al hacerlo, se elimina el archivo y se cierran las sesiones de esa cuenta.
- Deja el servidor encendido durante la prueba. Si ya compilaste y el código sigue igual, puedes volver a arrancar con `npm run preview`. Los archivos generados `Bubelo.html` y `Panel.html` son accesos directos al servidor local. En macOS también puedes abrir `Iniciar.command`.

El servidor crea la base `taller.sqlite` en el mismo directorio privado del acceso inicial. Usa datos ficticios. Las fichas de la versión anterior permanecen en el navegador y se inicia una base independiente. Restaurar los ejemplos desde Configuración reemplaza los registros y las evidencias de la demo compartida. Las cuentas de personal se conservan.

## Recorrido del panel

Desde **Inicio** puedes buscar por placa, cliente, teléfono, marca, modelo o número de servicio o cotización. El menú aparece a la izquierda en escritorio y abajo en celular. Cada perfil ve las secciones que le corresponden.

### Comparar escritorio y celular

En una computadora, abre el perfil de administración y elige **Comparar escritorio y celular** o entra directamente en [la comparación](http://localhost:4173/admin?comparar=1). La vista de celular simula un ancho de 390 píxeles. Ambas vistas comparten la sesión, la navegación, los filtros principales y los datos de la demo. Puedes desplazarte por cada una por separado. Para imprimir, usa **Volver al panel**.

Los cambios que guardes afectan a la base compartida. Completa cada formulario en una sola vista y guarda una sola vez. Algunos campos en edición son independientes. Para presentar la demo sin cambiar registros, busca DEM006, abre su ficha, cambia entre Lista y Tablero en Servicios y explora la gráfica de Finanzas.

| Necesidad | Dónde encontrarla |
| --- | --- |
| Registrar un servicio | Inicio → Nuevo servicio. Busca un cliente o crea uno, selecciona el vehículo y registra el motivo. **Guardar y salir** permite retomar el borrador desde Inicio con la misma cuenta. |
| Atender una consulta web | Servicios → Solicitudes. Verifica los datos antes de vincular el cliente y el vehículo. |
| Cotizar e imprimir | Ficha del servicio → Cotización. Tras emitirla, usa el enlace privado o la opción de impresión y PDF. |
| Consultar cotizaciones anteriores | Clientes → Ficha del cliente → Cotizaciones. Incluye fechas, vehículo, importe, estado y versiones. |
| Recibir un vehículo | Servicios → OS-0002 → Recepción. Registra estado, pertenencias, fotos y anotaciones. |
| Ver o añadir fotos | Servicios → OS-0006 → Fotos y anotaciones. Las imágenes de recepción y diagnóstico caducan 24 horas después de la entrega registrada, en hora de Lima. Las notas y los PDF permanecen. |
| Revisar el checklist | Servicios → OS-0006 → Trabajos. OS-0007 está en control de calidad. |
| Cobrar y revisar deudas | Finanzas → Saldos pendientes. OS-0008 tiene una deuda vencida de S/ 400 en los ejemplos iniciales. |
| Ver la evolución | Finanzas → Resumen o Reportes. Elige un período y selecciona una barra para consultar un mes. |
| Administrar accesos | Perfil → Personal y permisos. Solo el administrador principal puede crear o desactivar cuentas, cambiar perfiles o restablecer contraseñas. |
| Personalizar | Perfil → Personalización de la empresa para identidad y colores. Perfil → Configuración para servicios, tareas y política de entrega. |

**Trabajos aprobados** suma los importes finales autorizados en el período. **Pagos recibidos** suma el dinero cobrado en esas fechas, incluidas correcciones y pagos de órdenes anteriores. **Deuda pendiente** muestra lo que falta cobrar al cierre, incluidas deudas previas. Los saldos de cada mes no se suman para obtener la deuda anual.

La entrega exige pago completo. Si Administración habilita excepciones, cada salida con deuda requiere su autorización, motivo, importe pendiente, fecha de compromiso y responsable. Cambiar el saldo antes de entregar invalida esa autorización. El saldo queda visible y se genera una alerta cuando vence.

## Acceso y conservación

- Un enlace corresponde a una sola versión y permite decidir una vez. Es válido hasta el final de su fecha de vigencia en Lima o hasta que se sustituya la versión. Compártelo únicamente con su destinatario. La demo local solo funciona en el equipo que ejecuta el servidor.
- El servidor valida sesión y rol. Recepción gestiona clientes, cotizaciones y entregas. Técnico trabaja sobre órdenes asignadas. Caja registra pagos y costos. Las sesiones duran ocho horas. Editar un acceso revoca sus sesiones.
- Se admiten hasta ocho fotos de recepción y ocho archivos de diagnóstico por orden, de hasta 5 MB cada uno. El servidor revisa el vencimiento al iniciar, al atender consultas de evidencia y cada minuto. Si el equipo estuvo apagado, la eliminación pendiente se realiza al arrancar.
- WhatsApp y cobros se simulan. Antes de usar datos reales hacen falta alojamiento, HTTPS, configuración del proxy, respaldo y revisión de permisos y conservación. Consulta [.env.example](.env.example). Para un subdominio administrativo, sirve la entrada de `/admin` en su raíz y limita `/api/staff/` a ese host. La web comercial y sus enlaces deben apuntar al dominio público. Conserva el origen del navegador y dirige el proxy al host local del servidor.

## Código y pruebas

`src/site.tsx` y `src/main.tsx` son las entradas pública e interna. `src/admin`, `src/pages`, `src/components`, `src/context` y `src/assets` contienen vistas, navegación y diseño. `src/services` y `src/utils` reúnen reglas compartidas, fechas de Lima y dinero en céntimos. `server` administra autenticación, permisos, SQLite, archivos y ejemplos. `scripts` genera la aplicación. `tests` y `.github/workflows` contienen las verificaciones.

```sh
npm run check
node tests/storage.browser.mjs
npm run test:server
npm run test:demo
```

El primer comando prueba las reglas, verifica los tipos y compila. Los recorridos de API y navegador crean bases temporales. Playwright usa Chrome o Chromium si se instala con `npx playwright install chromium` y se define `CHROMIUM_CHANNEL=chromium`. La prueba de IndexedDB comprueba el módulo heredado de persistencia.

Consulta el [guion de verificación](docs/verificacion.md) y las [decisiones de diseño y créditos](docs/diseno.md). Las propuestas visuales originales se conservan en `docs/propuestas`.
