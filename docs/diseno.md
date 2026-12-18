# Diseño de la demo

La revisión actual aplica Saira de ancho variable a títulos, Switzer a la navegación y al texto público, IBM Plex Sans al panel e IBM Plex Mono a referencias técnicas. Los colores iniciales son grafito, marfil y champán. La identidad se puede cambiar en Configuración. Cada cotización conserva la identidad de su emisión.

En [Reparación](demo/inicio.jpg), la vista gira desde el primer instante. La rueda, la llave de impacto y el técnico comparten una única rotación para mantener el contacto durante los tres ajustes. Al terminar, el técnico apoya la mano en la rodilla, se incorpora, gira la cabeza antes que los hombros y camina hacia la derecha. Los pies alternan el apoyo del talón y la punta. La cámara se abre para acompañar la salida. En [Listo para entrega](demo/entrega.jpg) un reflejo recorre la carrocería y el auto vuelve al centro.

La secuencia de 10,3 segundos se reproduce una vez. La velocidad aumenta progresivamente hasta una vuelta cada 52 segundos y se mantiene durante la entrega. Se puede pausar, volver a reproducir o adelantar la secuencia. Los controles manuales de giro se habilitan tras la salida del técnico. La animación se detiene fuera de pantalla. Con movimiento reducido se muestra el auto terminado y cada etapa se elige manualmente. Sin WebGL se utiliza una imagen del mismo vehículo.

[Sobre nosotros](demo/nosotros.jpg) tiene una página independiente en `#/sobre-nosotros`. Usa el nombre configurado en el panel y enlaza a la solicitud de cotización y al proceso de atención.

La navegación pública y cada área operativa usan rutas independientes. El menú muestra Inicio y agrupa el trabajo diario en Atención, Taller, Clientes y Caja. Se despliega un grupo a la vez. Cada orden propone la siguiente acción y permite consultar las demás secciones en un selector. Inicio reúne búsquedas, tareas frecuentes, avisos y un resumen desplegable. Los estados incluyen texto y las listas se reorganizan para pantallas pequeñas.

## Recursos

- El rostro y la malla continua del uniforme del técnico se adaptaron a partir de la [malla base de MPFB2](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/3dobjs) y sus [variaciones anatómicas](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/targets/macrodetails), publicadas bajo [CC0](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md). El archivo `src/assets/uniforme.glb` contiene la malla, los pliegues y los pesos de 15 huesos. Los huesos intermedios de los codos y rodillas conservan el volumen al flexionar las extremidades. La herramienta, las botas y la animación están en `src/components/studio/`.

- [Ferrari 458 Italia de vicent091036](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modelo y mapa de oclusión del [ejemplo de Three.js](https://threejs.org/examples/webgl_materials_car.html). Se adaptaron materiales, encuadre e iluminación. La imagen estática procede de la escena.
- [Switzer de Indian Type Foundry](https://www.fontshare.com/fonts/switzer). El binario se obtiene de Fontshare al compilar y se excluye del repositorio. Saira e IBM Plex se instalan mediante Fontsource.
- Los avisos de licencia de las bibliotecas están disponibles en `/licenses.txt`. Las imágenes de diagnóstico y del taller son ilustraciones generadas con IA. La segunda también se utiliza como textura facial del técnico 3D. El croquis y sus zonas proceden de la plantilla HTML de cotización proporcionada.
- Las imágenes y el código de las propuestas iniciales se guardan en `docs/propuestas` para referencia. La versión actual se revisa con el servidor local en `/` y `/admin`.
