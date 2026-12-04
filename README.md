# Hotel Sol del Caribe · Hotel Pro

Aplicación web independiente con un portal público de presentación y consulta de habitaciones y un panel administrativo para las seis áreas de Hotel Pro. La identidad gráfica se basa en el logotipo y recursos del Hotel Sol del Caribe del proyecto original. Esta carpeta no depende del proyecto PHP/MariaDB.

## Abrir la aplicación

Sirve la carpeta `native-app` con cualquier servidor web estático local y abre su `index.html`. Por ejemplo, desde esta carpeta:

```sh
python3 -m http.server 4173
```

Luego visita `http://localhost:4173`. La aplicación no necesita PHP, Composer, MariaDB ni una conexión a Satia. No debe abrirse mediante `file://`, porque el navegador bloquea la carga del archivo JSON inicial.

- `http://localhost:4173/` abre el portal público.
- `http://localhost:4173/?admin=1#recepcion` abre el panel administrativo.
- El enlace “Ver portal público” conecta ambas vistas.

## Alcance funcional de esta primera fase

Las seis áreas administrativas del producto siguen representadas en la navegación:

1. **Configuración del hotel:** identidad, contacto, moneda y horarios de llegada/salida.
2. **Habitaciones:** unidades físicas, categorías, capacidad, tarifa, descripción y estado.
3. **Huéspedes:** directorio, datos de contacto y número de estadías.
4. **Servicios del hotel:** catálogo y precios iniciales derivados del inventario de demostración.
5. **Reservas:** alta, búsqueda, filtros, disponibilidad por rango de fechas, validación de capacidad, confirmación, cancelación, check-in y check-out.
6. **Solicitudes de huéspedes:** registro, revisión y conversión a reserva cuando existe una unidad compatible.

La primera fase prioriza el flujo de recepción. La consulta de disponibilidad aplica la regla de intervalo de hotel: la fecha de salida no ocupa una noche. Las reservas pendientes y confirmadas, además de las estadías en curso, bloquean la unidad para fechas solapadas; las canceladas, finalizadas y no disponibles no la bloquean. La capacidad se valida antes de guardar y se vuelve a revisar al confirmar.

El portal usa las ocho fotos del catálogo y permite ampliarlas. La búsqueda pública consulta únicamente el conjunto local de demostración y muestra el resultado como vista previa; no verifica disponibilidad en vivo ni confirma reservas. El enlace de WhatsApp solo aparece cuando se configura un número internacional y se habilita la publicación de contacto en Configuración del hotel.

## Datos y persistencia

- `data/demo-seed.json` contiene un conjunto inicial transformado a partir de los datos de muestra del volcado SQL de Hotel Pro. Incluye habitaciones, huéspedes, artículos, existencias y una reserva de referencia; los registros futuros de operación son datos de demostración.
- El archivo original `BancoDeDados.sql` permanece sin cambios en el nivel superior de la copia del proyecto.
- Los cambios de la aplicación web se guardan en el `localStorage` del navegador con la clave `hotel-pro-native-demo-v1`.
- “Restaurar datos demo” reinicia solo esa clave local; no toca archivos ni bases de datos.

## Límites conocidos

Esta es una aplicación local de demostración, no una instalación apta para producción. No tiene autenticación ni sincronización multiusuario. La búsqueda pública y administrativa usa el mismo `localStorage` del navegador y **no protege contra reservas simultáneas de usuarios distintos**. El portal no recibe solicitudes reales, no envía información a un servidor y no reemplaza la API de disponibilidad del original. Para producción, la asignación de unidad debe ejecutarse en servidor con bloqueos únicos por unidad/noche y una transacción atómica, siguiendo el diseño previsto para Satia.

El catálogo de servicios se conserva, pero el registro de consumos, el cierre contable detallado, la generación PDF, las automatizaciones y los canales externos pertenecen a fases posteriores. No se ha conectado ni publicado nada en Satia.
