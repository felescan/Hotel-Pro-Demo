# Mapa de arquitectura para la adaptación posterior a Satia

La aplicación se mantiene aislada en `native-app/`. `index.html` y `app.js` presentan dos modos integrados: portal público (por defecto) y panel administrativo (`?admin=1`). Los estilos compartidos están en `styles.css` y la identidad/portal en `brand.css`. El panel sigue usando las seis áreas listadas abajo. Los datos cargados al navegador proceden de `data/demo-seed.json` y luego se guardan en `localStorage`.

## Seis áreas de Hotel Pro

| Área | Datos actuales de la demo | Interfaz local | Futuro modelo Satia |
|---|---|---|---|
| Configuración del hotel | `hotel` | Formulario de identidad, moneda y horarios | `configuracion_hotel` |
| Habitaciones | `rooms` | Tarjetas de unidades físicas, capacidad, tarifa y disponibilidad | Categorías `habitaciones` + unidades físicas `unidades_habitacion` |
| Huéspedes | `guests` | Directorio y formularios de alta/edición | `huespedes` con acceso limitado a datos personales |
| Servicios del hotel | `services`, `inventory` | Catálogo y precios | `servicios_hotel`, productos y movimientos de inventario |
| Reservas | `reservations` | Lista, filtros, validación y ciclo de recepción | `reservas`, asignación por unidad y bloqueos por noche |
| Solicitudes de huéspedes | `requests` | Bandeja, revisión y conversión a reserva | `solicitudes_huesped` vinculada al huésped y luego a reserva |

## Reglas en el prototipo

- Rango de estadía semiabierto `[check-in, check-out)`: el día de salida puede volver a ocuparse.
- Una unidad no admite otra estadía solapada en estado pendiente, confirmada o en curso.
- Una habitación inactiva no se ofrece para nuevas reservas.
- El número de huéspedes no puede exceder la capacidad de la unidad.
- Transiciones de recepción: pendiente → confirmada/cancelada; confirmada → check-in/cancelada; check-in → check-out.
- Una solicitud solo se convierte si hay unidad activa de la categoría solicitada y capacidad suficiente.

El portal público aprovecha el catálogo y las imágenes locales. La disponibilidad que muestra es una consulta de demostración al estado local; no es una integración con el endpoint PHP ni una confirmación de reserva. No se recopilan datos personales ni se persiste una reserva pública. El enlace de WhatsApp requiere un número internacional configurado por el hotel y la habilitación explícita de datos de contacto.

## Diseño de datos futuro

Para Satia, conservar la diferencia entre **categoría comercial** y **unidad física**. El bloqueo de inventario debe ser por unidad y noche, con clave única. La reserva pública se crea como solicitud pendiente; una automatización de servidor puede asignar todas las noches y la unidad dentro de `db.atomic()`. La respuesta final al huésped debe reflejar si la asignación se confirmó o quedó en conflicto.

La vista pública solo necesita catálogos y disponibilidad sin PII. Para consultar o cambiar una reserva existente, usar autenticación o un enlace contextual firmado y aislamiento por contacto. Recepción y Lucho deben tener permisos distintos: las decisiones administrativas de confirmación/check-in/check-out corresponden a usuarios autorizados.

## Fases sugeridas

1. **Recepción y base de datos:** definir esquemas, estados, unidades físicas y asignación atómica.
2. **Portal público:** catálogo, disponibilidad, solicitud y consulta privada.
3. **Operación ampliada:** servicios consumidos, frigobar, stock, pagos y comprobantes.
4. **Agente y automatizaciones:** conectar Lucho, recordatorios, alertas, idempotencia y onboarding.
5. **Plantilla comercial:** empaquetar recursos, retirar datos reales, revisar permisos, costes y procedimiento de actualización.
