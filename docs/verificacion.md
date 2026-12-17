# Guion de verificación

Las pruebas automáticas cubren reglas, persistencia y el recorrido en Chrome. Esta lista permite repetir la revisión antes de cada presentación.

## Recorrido de presentación

1. En `/`, confirmar que el menú comercial solo ofrece opciones para visitantes. Consultar sin registrarse. Solicitar mantenimiento con recojo. Copiar el código y cerrar el mensaje sin enviar.
2. Ingresar con una cuenta autorizada en `/admin`. Buscar la solicitud en Atención, confirmar contacto y revisar coincidencias por teléfono y placa. Cotizar S/ 950 y abrir el enlace privado en una ventana de incógnito. Aceptar antes de abrir la orden. Comprobar que el mismo enlace ya no permite una segunda decisión.
3. Coordinar recojo, guardar kilometraje, croquis, llave y foto. Completar la evaluación en ruta y taller.
4. Proponer dos adicionales de S/ 50 y S/ 100. Seleccionar solo el primero junto al trabajo base. Validar y aprobar S/ 1 000. Verificar caja en cero y saldo de S/ 1 000 para esa orden.
5. Registrar una demora, avisar y reanudar. Completar tareas y corregir una observación. Registrar S/ 600 de costos completos sin impuesto. Cobrar S/ 1 000, entregar y comprobar margen de S/ 400.
6. Repetir con entrega excepcional. Verificar bloqueo con saldo, habilitación por Administración, autorización con motivo y vencimiento, alerta después de la fecha de pago, reducción tras un abono y retiro de la alerta al cancelar la deuda.

## Comprobaciones por área

- En OS-0006, abrir Fotos y anotaciones y añadir una imagen con una nota. Recargar. Comprobar el límite de 24 horas, las notas y la permanencia del PDF con `npm run test:server` en una base temporal.
- Abrir Atención → Cotizaciones → Carpetas por cliente → Ana Bravo. Revisar fechas, vehículo, estado y versiones. Comparar la impresión de una versión anterior y la actual.
- En Caja → Reportes elegir año e indicador, seleccionar un mes y contrastar los importes con los movimientos. Volver al año y verificar que la deuda corresponde al cierre.
- En Configuración → Personal y permisos crear una cuenta de Técnico. Asignar una orden y abrir la cuenta en otro navegador. Verificar que solo aparece esa orden. Desactivar la cuenta y volver a consultar.

## Lista de revisión manual

- [ ] Revisar la portada, los servicios, el formulario y los enlaces hash en escritorio y celular.
- [ ] Probar cada perfil y el bloqueo de rutas al cambiar de usuario.
- [ ] Recuperar formularios ante error de guardado y comprobar mensajes de validación.
- [ ] Probar croquis por teclado, fotos, vistas previas e historial después de recargar.
- [ ] Imprimir A4, cambiar nombre, logo y colores y comparar la versión histórica.
- [ ] Revisar reportes con fechas de pago distintas de las de aprobación y entrega.
- [ ] Comprobar alertas de mantenimiento, pendientes comerciales y restricciones de contacto.
- [ ] Restaurar desde Configuración y repetir el guion sin datos reales.
