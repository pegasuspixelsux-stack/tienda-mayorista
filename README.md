# Tienda mayorista

Catálogo de ventas y pedidos minoristas y mayoristas. Next.js (App Router),
TypeScript, Tailwind CSS y Firebase (Firestore y Authentication).

No lleva inventario: el stock se controla en el POS del comercio y todo producto
activo se puede pedir.

## Comandos

```bash
npm run dev        # http://localhost:3000
npm test
npm run typecheck
npm run lint
npm run build
```

## Cómo se compra

- **Invitado:** sin cuenta, a precio público (Nivel 1). Nombre, teléfono,
  dirección o retiro, y forma de pago.
- **Mayorista:** teléfono + PIN de 4 dígitos que asigna el comercio, con el
  descuento de su nivel (1 a 5). No hay registro público: se envía una
  solicitud o el administrador crea la cuenta.

Formas de pago: Mercado Pago, efectivo, cheque y transferencia. El cobro se
coordina por WhatsApp; no hay pasarela integrada.

## Estados de un pedido

`Pendiente de Pago` → `Pago Confirmado / Listo para Salir` →
`En Reparto / Entregado`, o `Cancelado`. No se puede pasar a reparto sin haber
confirmado el pago.

## Ofertas de la portada

Un slide a todo el ancho que rota entre cinco ofertas animadas con Remotion (`src/remotion/`). Se eligen en
Configuración → Ofertas Front Page y se guardan en `settings/offers`. El precio
promocional es el que se cobra; un mayorista paga el menor entre la oferta y su
precio de nivel. Si existe la categoría «Ofertas», los productos salen de ella; si no, y no hay
ofertas guardadas, se destacan cuatro productos a su precio.

"Recortar fondo a PNG" usa `@imgly/background-removal` en el navegador del
administrador; la primera vez descarga el modelo desde el CDN de IMG.LY.

**Licencias:** `@imgly/background-removal` es AGPL-3.0. Remotion es gratis para
personas y empresas de hasta 3 empleados; por encima requiere licencia.

## Panel (`/admin/login`)

Pedidos, Catálogo de Productos, Categorías, Clientes Mayoristas, Niveles de
Descuento, Usuarios del Tablero y Configuración. Roles: administrador (todo),
preparador (pedidos) y catálogo (productos y categorías).

El importador CSV usa las columnas
`nombre,categoria,presentacion,descripcion,precio,foto,activo`.

## Modo demostración

Sin las variables de Firebase la tienda usa datos de ejemplo y guarda todo en el
navegador. **No publicar así**: las credenciales demo están a la vista.

- Mayorista: `555 010 0021` (nivel 2) a `555 010 0024` (nivel 5), PIN `1234`
- Administrador: `admin@demo.example` / `demo-1234`

## Conectar Firebase

1. Crea un proyecto y activa Firestore y Authentication (Email/Password y Teléfono).
2. Copia `.env.example` a `.env.local` y complétalo.
3. Publica reglas e índices: `npx firebase-tools deploy --only firestore --project <id>`
4. Carga el catálogo: `npm run seed -- --project=<id>`
5. Crea tu cuenta en Authentication y ejecuta `npx tsx scripts/set-admin.ts <correo>`

Los pedidos y los clientes necesitan las credenciales de servidor y
`PIN_PEPPER`; las fotos, las claves de ImageKit.

## Firestore

| Colección | Contenido | Lee | Escribe desde el navegador |
|---|---|---|---|
| `users/{uid}` | perfil, rol y nivel | propio, admin | datos de contacto propios; admin |
| `pinCredentials/{telefono}` | hash del PIN | nadie | nadie |
| `wholesale_requests/{telefono}` | solicitudes mayoristas | admin | nadie (backend) |
| `categories` | categorías | público | admin, catálogo |
| `products` | nombre, presentación, precio, foto | público si está activo | admin, catálogo |
| `settings/store` | datos del comercio y de cobro | público | admin |
| `orders` | pedido con precios congelados | dueño, admin, preparador | nadie (backend) |

`settings/store` es público: los datos bancarios que se carguen ahí los puede
leer cualquiera.

## Reglas de negocio

- Importes en centavos (enteros).
- El nivel solo aplica a cuentas activas; el resto paga precio público.
- El backend recalcula cada pedido e ignora los importes del cliente.
- El mínimo de compra aplica a mayoristas, sobre el subtotal ya descontado.
- Un teléfono sin cuenta admite hasta 5 pedidos sin pagar a la vez.
