# Tienda mayorista

Comercio B2B/B2C con 5 niveles de precio. Next.js (App Router), TypeScript,
Tailwind CSS y Firebase (Firestore y Authentication).

## Comandos

```bash
npm run dev        # http://localhost:3000 (funciona sin Firebase, con datos semilla)
npm test           # motor de precios, PIN y datos semilla
npm run typecheck
npm run lint
npm run build
```

## Modo demostración

Sin las variables de Firebase la tienda usa los datos semilla y guarda sesión,
carrito y pedidos solo en el navegador. **No publicar así**: las credenciales demo
están a la vista.

- Mayorista: teléfono `555 010 0021` (nivel 2) a `555 010 0024` (nivel 5), PIN `1234`
- Minorista: `cliente-ana@demo.example`, contraseña `demo-1234`

La cámara solo funciona en `localhost` o con HTTPS.

## Conectar Firebase

1. Crea un proyecto y activa Firestore y Authentication (Email/Password y Teléfono).
2. Copia `.env.example` a `.env.local` y complétalo.
3. Publica reglas e índices: `firebase deploy --only firestore --project <id>`
4. Carga el catálogo: `npm run seed -- --project=<id>`
5. Regístrate y hazte administrador: `npx tsx scripts/set-admin.ts <correo>`

Con emuladores (requieren Java):
`firebase emulators:start --project demo-tienda` y ver `scripts/seed.ts`.

## Arquitectura

`✓` = implementado.

```
src/
  app/
    layout.tsx, globals.css        ✓ fuentes y tokens de diseño
    (store)/                       ✓ portada, categorías, producto, cuenta, acceso
    admin/login, admin/(panel)/    ✓ pedidos, productos, clientes, analítica, ajustes
    api/                           ✓ acceso con PIN y creación de pedidos
    api/admin/, api/ean-image/     ✓ administración y fotos externas
  components/
    Icons.tsx                      ✓
    BarcodeEAN13.tsx               ✓ SVG y etiqueta imprimible
    BarcodeScanner.tsx             ✓ cámara con entrada manual de respaldo
    store/                         ✓ header, buscador, ficha, carrito, tab bar
    admin/                         ✓ panel
    home/                          ✓ módulos de la portada
  lib/
    firebase.ts                    ✓ SDK de cliente
    firebase-server/               ✓ Admin SDK y hash de PIN
    pricing.ts                     ✓ niveles de precio y cotización
    search.ts, cart.ts, session.ts ✓ buscador, carrito y acceso
    ean13.ts                       ✓ validación, generación y codificación
    eanLookup.ts                   ✓ Open Food Facts con caché
    images.ts, csv.ts, home.ts     ✓ fotos 1:1, importador y selecciones de portada
    analytics.ts                   4  métricas y alertas
  types/index.ts                   ✓ modelos y esquema
  data/                            ✓ datos semilla
scripts/                           ✓ seed y alta de administrador
firestore.rules, *.indexes.json    ✓
```

## Esquema de Firestore

| Colección | Contenido | Quién lee | Quién escribe (navegador) |
|---|---|---|---|
| `users/{uid}` | perfil, rol, nivel, crédito | propio, admin | registro propio y datos de contacto; admin |
| `pinCredentials/{telefono}` | hash del PIN | nadie | nadie |
| `categories`, `settings` | catálogo y configuración | público | admin |
| `products` | producto, precios, stock | público si está activo | admin |
| `productCosts` | costo (margen) | admin | admin |
| `orders` | pedido con precios congelados | dueño, admin | nadie (solo backend) |
| `orderCosts` | costo por pedido | admin | nadie (solo backend) |
| `eanIndex/{ean13}` | producto dueño del código | admin | admin |
| `ean_catalog/{ean13}` | caché de consultas externas | admin | admin |
| `counters` | secuencia de códigos internos | admin | admin |

## Pendiente por fase

- **4:** completada (analítica, alertas y ajustes).

## Panel de administración

Secciones: Pedidos (`/admin`), Productos, Categorías, Clientes Mayoristas,
Niveles de Precios, Usuarios del Tablero, Inteligencia y Configuración. Roles
internos: administrador (todo), preparador (pedidos y lista de productos) y
catálogo (productos y categorías). Tras cambiar `firestore.rules` hay que
desplegarlas: `npx firebase-tools deploy --only firestore:rules,firestore:indexes`.

Entra por `/admin/login` (enlace «Administración» del pie); el acceso de
clientes rechaza las cuentas de administración. Demo: `admin@demo.example` /
`demo-1234`. Con Firebase, el primer administrador se crea registrando la
cuenta en la tienda y ejecutando `npx tsx scripts/set-admin.ts correo`.

Con Firebase real las
operaciones de pedidos y clientes necesitan las credenciales de servidor y
`PIN_PEPPER`; las fotos, las claves de ImageKit. Safari no genera WebP: allí se
sube JPEG.

## Reglas de negocio

- Importes en centavos (enteros).
- Precio por nivel: ajuste del producto (porcentaje o precio fijo) > categoría > global.
- El nivel solo aplica a cuentas activas; visitantes y suspendidas pagan Nivel 1.
- El backend recalcula cada pedido con `quoteOrder`; ignora los importes del cliente.
- El mínimo de compra aplica a mayoristas, sobre el subtotal ya descontado.
- El descuento de cada categoría y producto es visible en el navegador, porque los
  precios se calculan allí.
