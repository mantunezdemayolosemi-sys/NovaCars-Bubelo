# Diseño de la demo

La revisión actual aplica Saira de ancho variable a títulos, Switzer a la navegación y al texto público, IBM Plex Sans al panel e IBM Plex Mono a referencias técnicas. Los colores iniciales son grafito, marfil y champán. La identidad se puede cambiar en Configuración. Cada cotización conserva la identidad de su emisión.

En [Reparación](demo/inicio.jpg), el técnico trabaja sobre tres pernos de la rueda trasera. Se retira la llave, el técnico se incorpora y camina fuera del plano. Las articulaciones siguen objetivos en el espacio 3D. El auto permanece fijo hasta que termina la salida, a los 8,05 segundos. En [Listo para entrega](demo/entrega.jpg) un reflejo recorre la carrocería mientras se ajusta el encuadre.

La secuencia de 10,3 segundos se reproduce una vez. Después comienza un giro de 52 segundos por vuelta. Se puede pausar, volver a reproducir o adelantar la secuencia. Los controles manuales de giro se habilitan tras la salida del técnico. La animación se detiene fuera de pantalla. Con movimiento reducido se muestra el auto terminado y cada etapa se elige manualmente. Sin WebGL se utiliza una imagen del mismo vehículo.

La navegación pública y cada área operativa usan rutas independientes. El menú muestra Inicio y agrupa el trabajo diario en Atención, Taller, Clientes y Caja. Se despliega un grupo a la vez. Cada orden propone la siguiente acción y permite consultar las demás secciones en un selector. Inicio reúne búsquedas, tareas frecuentes, avisos y un resumen desplegable. Los estados incluyen texto y las listas se reorganizan para pantallas pequeñas.

## Recursos

- La cabeza del técnico se adaptó a partir de la [malla base de MPFB2](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/3dobjs) y sus [variaciones anatómicas](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/targets/macrodetails), publicadas bajo [CC0](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md). La geometría del uniforme y la herramienta, las posturas y el recorrido están en `src/components/studio/`.

- [Ferrari 458 Italia de vicent091036](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modelo y mapa de oclusión del [ejemplo de Three.js](https://threejs.org/examples/webgl_materials_car.html). Se adaptaron materiales, encuadre e iluminación. La imagen estática procede de la escena.
- [Switzer de Indian Type Foundry](https://www.fontshare.com/fonts/switzer). El binario se obtiene de Fontshare al compilar y se excluye del repositorio. Saira e IBM Plex se instalan mediante Fontsource.
- Los avisos de licencia de las bibliotecas están disponibles en `/licenses.txt`. La foto de diagnóstico es una ilustración generada con IA. El croquis y sus zonas proceden de la plantilla HTML de cotización proporcionada.
- Las imágenes y el código de las propuestas iniciales se guardan en `docs/propuestas` para referencia. La versión actual se revisa con el servidor local en `/` y `/admin`.
