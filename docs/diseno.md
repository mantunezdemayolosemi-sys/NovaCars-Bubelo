# Propuesta interactiva de Bubelo

Versión 2, pendiente de aprobación. Esta maqueta conserva la lógica de la aplicación en su módulo original. Usa una copia de los ejemplos en memoria para explorar el panel y los saldos. No persiste operaciones, procesa pagos ni envía solicitudes.

## Abrir la propuesta

Ejecuta `npm ci` y `npm run propuesta` en la raíz del repositorio. Abre el archivo generado `docs/propuestas/v2/Bubelo.html` en Chrome. Para la primera compilación se necesita conexión y curl para obtener Switzer de Fontshare. El HTML generado incluye los recursos para verlo sin servidor ni conexión. Los archivos generados y el binario de Switzer son locales.

[Portada de escritorio](propuestas/v2/home1440.jpg) · [Portada móvil](propuestas/v2/home390.jpg) · [Panel de escritorio](propuestas/v2/dashboard1440.jpg) · [Panel móvil](propuestas/v2/dashboard390.jpg)

- Arrastra el vehículo para cambiar el punto de vista o usa los controles de giro. Con el foco en el automóvil, las flechas izquierda y derecha cambian el ángulo.
- La vuelta dura 52 segundos. El giro automático se detiene al salir de pantalla, ocultar la pestaña o activar la preferencia de movimiento reducido. Una imagen del mismo modelo cubre la carga o ausencia de WebGL.
- Abre **Acceso al panel** desde la cabecera o el menú móvil. Los indicadores, alertas y órdenes muestran detalles de prueba. El monograma vuelve a la portada.
- Ejecuta `npm run test:propuesta` para comprobar el HTML con Chrome, la navegación, las fuentes, los controles y el ancho de pantalla a 360, 390, 768 y 1440 px.

## Identidad

La marca provisional usa una B geométrica. La paleta combina grafito y blanco con acentos champán. Los títulos usan Barlow Semi Condensed. Switzer se utiliza en la navegación pública, textos y acciones. El panel usa IBM Plex Sans y reserva IBM Plex Mono para placas, códigos y referencias. El nombre, logotipo y colores siguen siendo configurables en el modelo de datos. Los controles de edición se integrarán en la interfaz definitiva tras su aprobación.

## Recursos y créditos

- [Ferrari 458 Italia de vicent091036](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modelo GLB y mapa de oclusión del [ejemplo de Three.js](https://threejs.org/examples/webgl_materials_car.html). Materiales, encuadre e iluminación adaptados. La vista estática procede de la misma escena.
- [Switzer de Indian Type Foundry](https://www.fontshare.com/fonts/switzer). El script obtiene la fuente directamente de Fontshare al compilar. Barlow Semi Condensed e IBM Plex se incluyen mediante Fontsource.
- Three.js, Draco y Lucide se empaquetan junto con sus avisos de licencia en el HTML. La imagen de diagnóstico es ilustrativa y fue generada con IA.

La propuesta anterior de portada y panel se conserva para comparar las dos direcciones.
