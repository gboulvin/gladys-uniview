# Uniview

Cámaras y NVR Uniview en local en Gladys: imágenes, estado de conexión y escenas. Todo permanece en su red doméstica.

## Instalación

Busque **Uniview** en la tienda de integraciones externas y haga clic en **Instalar**. Espere a que el contenedor arranque.

## Configuración

En la pestaña **Configuración**, introduzca la **dirección** (IP o nombre de host) de la cámara o del NVR, el **puerto**, **HTTPS** si el dispositivo lo usa, el **usuario** y la **contraseña**, y el **número de canales** (1 para una cámara, el número de cámaras conectadas para un NVR). Haga clic en **Probar la conexión** y lance una búsqueda en Gladys para añadir los dispositivos.

La integración usa la interfaz LAPI del dispositivo con autenticación Digest. Use una cuenta dedicada con permisos de visualización. Se aceptan certificados HTTPS autofirmados. Si las imágenes se rechazan por ser demasiado grandes (150 KB máximo), reduzca la resolución del flujo principal.

## Uso

La búsqueda propone un dispositivo para la cámara/el NVR (un estado _En línea_ comprobado cada minuto) y un dispositivo cámara por canal. Las imágenes se actualizan cada minuto y bajo demanda desde los paneles.

## Escenas y paneles

- **Disparador — Conexión modificada**: se activa cuando el dispositivo se desconecta o vuelve a conectarse. Filtre por dispositivo y nuevo estado; la escena recibe `status` y `name`.
- **Acción — Tomar una imagen**: captura una imagen reciente de una cámara. Salida: `taken` (verdadero/falso).
- **Widget — Estado Uniview**: conexión, modelo y canales, con un botón _Actualizar_.

## Ayuda

¿Una pregunta o un problema? Pregúntelo en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-uniview/issues).
