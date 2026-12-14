# Análisis del Sistema SFE Facturación

## 1. Arquitectura General

```
sfe-node/
├── apps/api/          NestJS + Prisma + PostgreSQL
│   ├── src/
│   │   ├── common/    Constantes SIAT, timezone
│   │   ├── modules/   Módulos NestJS
│   │   └── prisma/    Schema, seed, migraciones
│   ├── keys/          Certificados SIAT (privados, NO versionar)
│   └── public/        XMLs generados (NO versionar)
├── apps/web/          React + Vite + TypeScript
│   └── src/
│       ├── api/       Cliente HTTP
│       ├── components/
│       ├── context/   AuthContext (JWT)
│       ├── hooks/
│       └── types.ts
└── node_modules/      Monorepo npm workspaces
```

## 2. Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Backend | NestJS 10, Prisma ORM 6, PostgreSQL 15 |
| Frontend | React 18, Vite, TypeScript 5 |
| Auth | JWT Bearer + CASL (autorización) |
| SIAT | SOAP client propio, XML digital signature (xml-crypto) |
| Tests | Vitest (82/83 pasan, 1 pre-existing failure) |
| DB | PostgreSQL en Laragon, timezone `America/La_Paz` |
| Paquetes | `tar` CLI para empaquetado de facturas |

## 3. Base de Datos

- **51 tablas** de negocio en `public` (52 con `_prisma_migrations`)
- **DateTime**: `timestamp(3) with time zone` (Prisma `@db.Timestamptz(3)`, 103 columnas)
- **Migraciones**: 1 baseline SQL para PostgreSQL (`SERIAL`, `TIMESTAMPTZ(3)`, `NUMERIC(65,30)`)
- **Conexión**: `.env` con `timezone=America/La_Paz`
- **Reset**: `npx prisma db push --accept-data-loss` + `npx prisma db seed`

## 4. Módulos API (NestJS)

```
src/modules/
├── auth/                  Login, JWT, strategies
├── authorization/         CASL, CheckAbility decorator
├── catalog-siat/          Catálogos SIAT (sector, tipo doc, etc.)
├── contingency/           CRUD contingencias (CAFC)
├── inventory/             Inventario, kardex, almacenes
├── invoice-package-reception/  Recepción de paquetes SIAT
├── sale/                  Ventas, facturas, notas
│   ├── sale.service.ts    Lógica principal de facturación
│   ├── sale.controller.ts REST endpoints
│   ├── sale.module.ts     Importa SignificantEventModule
│   ├── factura-xml.ts     Generación XML factura
│   └── dto/               Data transfer objects
├── significant-event/     CRUD eventos significativos + SIAT sync
├── siat/                  Integración SIAT completa
│   ├── siat.service.ts    Solicitud CUFD
│   ├── siat-emision.client.ts  Emisión, recepción paquetes
│   ├── siat-soap.client.ts     SOAP client (todas las ops)
│   ├── siat-config.service.ts  Config, resolución de claves
│   ├── siat-expiration.service.ts  Expiración TOKEN/CUIS/CUFD/CAFC
│   └── firma-xml.ts       XML Digital Signature
├── system-config/         Config sistema (SUPER_ADMIN)
└── users/                 CRUD usuarios, roles, permisos
```

## 5. Flujo de Facturación (SaleService.store())

```
1. runAll() → Expirar TOKEN/CUIS/CUFD/CAFC vencidos (y cerrar eventos por CUFD)
2. Validar total > 0 (excepto factura de ventas menores, donde el total sale de las ventas agrupadas)
   - `minor_sale_ids` presente → factura 99003: se leen las ventas de `sale` (total < 5, misma sucursal, sin `invoice_sale`), se validan y se usan sus importes/detalles; excepción forzada y sector compra-venta
3. Resolver actor: `userId`, `branchOfficeId` y `pointSaleId` de la sesión (JWT); si no hay sesión (CLI/E2E) usa el DTO y luego el primer registro activo
4. Resolver CUIS vigente (state=1 y effective_date >= now); si no hay → solicitarCuis() automático
5. resolveEmissionEvent() → reasonEventCode, significantEvent, emissionType
   - Si significant_event_id → evento existente
   - Si reason_event_id → busca por motivo
   - Si no → ONLINE
6. resolveCufdForEvent() → CUFD según motivo:
   - Motivo 1-2: state2=1 (72hs)
   - Motivo 3-7: state3=1 (15 días)
   - Default: state=1 que cubra start_date <= fecha <= effective_date
   - Si no hay: solicitarCufd() automático (dentro de la transacción)
7. Resolver cliente, sector doc, tipo doc, actividad
8. Generar CUF (procesoCuf de @sfe/core)
9. Generar XML (buildFacturaXml)
10. Firmar XML (prepararArchivo con xml-crypto)
11. Si ONLINE → verificarComunicacion() + recepcionFactura()
    Si OFFLINE → solo guardar, sin llamada SIAT
12. Crear: sale, saleDetail, invoice, invoiceDetail, invoiceSale
    - Factura 99003: no crea una venta nueva; vincula cada venta menor en `invoice_sale` y las marca `synchronized=1`
13. Si OFFLINE → vincular invoice a significantEvent (significantEventInvoice)
```

### Ventas menores del día (factura 99003)

- Fuente: tabla `sale` (`total < 5`, `state=1`, sucursal de la sesión, sin `invoice_sale`), no la antigua `minor_sale_day`.
- `GET /api/sale/minor_sales?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` devuelve todas las ventas pendientes (sin fechas) o filtradas por fecha, con `saleDetails`, unidad de medida y un resumen.
- `POST /api/sale/store` con `exception_code=2` y `minor_sale_ids: number[]` arma la factura con los datos de la BD (no confía en el detalle del cliente).
- El detalle se envía al SIAT con la excepción 99003 (NIT `99003`) y sector compra-venta.
- `codigoExcepcion` del XML es binario (XSD `maxInclusive=1`): 0 sin excepción, 1 con cualquier excepción. El id interno (1 extranjero, 2 ventas menores, 3 control tributario) solo se guarda en BD; Laravel usaba `EXCEPTION_CODE = 1`.
- No descuenta inventario: las notas de venta ya lo hicieron al registrarse.
- En el frontend, al elegir la excepción “VENTAS MENORES DEL DIA” se cargan las ventas pendientes y sus detalles en la tabla (filas bloqueadas, sin edición ni eliminación).

## 6. Eventos Significativos

### Tablas

- **`significant_event`**: número, código SIAT, fechas, CUFD evento, motivo, sucursal, punto venta
- **`significant_event_invoice`**: vínculo factura-evento (cuando offline)
- **`reason_event`**: classifier codes 1-7
  - 1-2: corte internet/web → CUFD state2 (72hs)
  - 3-4: zonas sin internet → CUFD state3 (15 días)
  - 5-7: energía/software/hardware → CUFD state3 (15 días)

### Flujo

- Formulario venta → auto-detecta evento activo (`get_active_event`)
- Si evento activo → muestra label, bloquea dropdown
- Si no evento → dropdown de motivo
- Al guardar offline → `findOrCreateActiveEvent()` → vincula factura
- Envío manual → `sendInvoiceSignificantEvent()` → registra evento + envía paquetes
- Verificación → `verifySignificantEventInvoice()` → consulta `verificacionEstadoFactura` por factura, actualiza `synchronized_siat` y cierra `transaction_receipt` si no quedan pendientes
  - SIAT exige `codigoEmision = 1` (ONLINE) aunque la factura sea offline (error 916)
  - `690 VALIDA` → `synchronized_siat = 1`; `902` (p. ej. 924 "no existe en el SIN") → `2`

## 7. Integración SIAT

### Configuración

- **Ambiente**: Pilot (`SIAT_AMBIENTE=2`)
- **URL**: `https://pilotosiatservicios.impuestos.gob.bo/v2`
- **Namespace**: `https://siat.impuestos.gob.bo/`

### Routing por Sector

- Sector 1 → `ServicioFacturacionCompraVenta`
- Sector 16 → `ServicioFacturacionComputarizada`
- Sectores 2, 5, 11, 14 → por modalidad
- Default → `ServicioFacturacionComputarizada`

### Operaciones Implementadas

- `verificarComunicacion`, `solicitudCuis`, `solicitudCufd`
- `recepcionPaqueteFactura`, `validacionPaqueteFactura`
- `verificacionEstadoFactura` (estado individual de factura)
- `registroEventoSignificativo`, `consultaEventoSignificativo`
- `solicitudAnulacionFactura`

### XML Digital Signature

- RSA-SHA256, enveloped-signature, X509Data
- Certificados en `keys/` (NO versionar)
- Dependencia: `xml-crypto` v6.1.2

## 8. Sistema de Permisos

- **CASL**: `subjectMap` con underscore keys
- **Decorator**: `@CheckAbility({ action, subject })`
- **Sidebar**: filtra por permisos, muestra padre si algún hijo es visible
- **Frontend**: `CheckPermission` componente + `AuthContext`
- **Seed**: 55 permisos, 5 roles, 2 usuarios

## 9. Frontend (React)

### UI (TailAdmin + Tailwind)

- Primitivas reutilizables en `components/ui/`: `Alert`, `Badge`, `Button`, `ComponentCard`, `Modal`
- Tema claro/oscuro con clases `dark:`; estilos en `index.css` + `tailwind.config`
- Migración de vistas legacy (`.card`, `.btn`, `.table`, `.badge`) a TailAdmin completada (Fase 6)

### Componentes Clave

- `SaleForm.tsx` — formulario de venta (incluye ventas menores 99003)
- `SignificantEventList.tsx` — CRUD eventos + vincular/enviar/verificar facturas
- `ContingencyList.tsx` — CRUD contingencias (CAFC)
- `SiatModule.tsx` — panel SIAT (CUIS/CUFD/Token/Certificados/Catálogos/Eventos/Contingencia)
- `Sidebar.tsx` — navegación con permisos

### Hooks

- `useSaleCatalogs.ts` — catálogos + evento activo
- `AuthContext` — JWT + permisos

### Tipos

`SignificantEvent`, `ReasonEvent`, `Contingency`, `InvoiceResult`, etc.

### Paginación en servidor

**Contrato (query params)**

- `page`: entero ≥ 1 (por defecto `1`).
- `pageSize`: entero; cada endpoint define su valor por defecto y su tope.
- Respuesta estándar:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 20,
  "summary": {}
}
```

- `total` es el conteo con los filtros aplicados (no el tamaño de la página).
- `summary` es opcional y se calcula sobre **todo el resultado filtrado**, nunca sobre la página actual (evita totales parciales al paginar).
- Compatibilidad `/sale`: acepta `take` como alias de `pageSize` y, si no llega `page`, la deriva de `skip` (`page = floor(skip / pageSize) + 1`).

**Endpoints paginados**

| Endpoint | `pageSize` por defecto | Tope | `summary` |
|---|---|---|---|
| `GET /sale` | 100 | 1000 | `count`, `subtotal`, `discount`, `total` |
| `GET /sale/notes` | 20 | 500 | — |
| `GET /significant-event/get_list_enabled_paginated` | 20 | 500 | — |
| `GET /contingency/get_list_enabled_paginated` | 20 | 500 | — |
| `GET /users/paginated` | 20 | 500 | — |
| `GET /roles/paginated` | 20 | 500 | — |
| `GET /customer` | 20 | 500 | — |
| `GET /product` | 20 | 500 | — |
| `GET /inventory` | 20 | 500 | `totalValue` |
| `GET /inventory/balance` | 20 | 500 | `initialQty`, `initialValue`, `entriesQty`, `entriesValue`, `exitsQty`, `exitsValue`, `finalQty`, `finalValue` |
| `GET /inventory/kardex` | 50 | 500 | — |
| `GET /inventory/entries` | 20 | 500 | — |
| `GET /inventory/exits` | 20 | 500 | — |

Notas:
- `balance` agrupa los movimientos en memoria; la paginación solo recorta la respuesta y el `summary` cubre todas las líneas filtradas.
- `stock` calcula `summary.totalValue` sobre todas las filas del filtro (cantidad × costo), no solo la página.
- `get_list_enabled` de eventos significativos y contingencias sigue devolviendo un array (lo usan los catálogos de venta); la variante paginada es `get_list_enabled_paginated`.
- `GET /users` y `GET /roles` siguen devolviendo un array (los usa la edición de usuario); las variantes paginadas son `/users/paginated` y `/roles/paginated`.
- `Reports` y `ExportReports` reutilizan `GET /sale` con `page`/`pageSize`; los KPIs/totales usan `summary`, que cubre todo el filtro y no cambia al cambiar de página.

**Frontend**

- `hooks/useServerTable.ts` — hook genérico `useServerTable<T, F, M>`:
  - Devuelve `rows`, `total`, `page`, `pageSize`, `filters`, `summary`, `loading`, `error`.
  - Acciones: `setPage`, `setPageSize`, `setFilter`, `setFilters`, `reload`, `setError`.
  - Cambiar filtros o `pageSize` reinicia a página 1; `reload` refresca manteniendo filtros/página.
  - Mantiene las filas anteriores mientras carga (sin parpadeo) y descarta respuestas obsoletas.
- `components/ui/Pagination.tsx` — rango “Mostrando X–Y de Z”, selector de filas (10/20/50/100), prev/next y números con elipsis; props `page`, `pageSize`, `total`, `onPageChange`, `onPageSizeChange`, `disabled`.
- Pantallas migradas: `SalesList`, `NotesList`, `CustomersList`, `ProductsList`, `SignificantEventList`, `ContingencyList`, `UsersList`, `RolesList`, `Reports`, `ExportReports`, `Kardex`, `InventoryEntriesList`, `InventoryExitsList`, `InventoryList`, `BalanceList`.
- Las tablas anchas hacen scroll horizontal dentro de su contenedor (no estiran la página).

## 10. Zona Horaria

- **DB**: `timestamp(3) with time zone` + `timezone=America/La_Paz`
- **Schema**: `@db.Timestamptz(3)` en todos los DateTime
- **Migraciones**: `TIMESTAMPTZ(3)`
- **Luxon**: `src/common/date/bolivia-date.ts` con helpers (`nowBolivia`, `formatSiatEmision`, etc.)
- **Prisma**: envía UTC, recibe UTC, convierte a local en frontend

## 11. Variables de Entorno (.env)

```bash
DATABASE_URL=postgresql://postgres:root@localhost:5432/sfe_node
PORT=3000
JWT_SECRET=...
SIAT_ENABLED=true
SIAT_RAZON_SOCIAL="MORENO PEREZ HUMBERTO"
SIAT_BASE_URL="https://pilotosiatservicios.impuestos.gob.bo/v2"
SIAT_TOKEN=...
SIAT_SISTEMA="7755FB9029E483B79F80E2F"
SIAT_NIT="2947679018"
SIAT_AMBIENTE=2
SIAT_MODALIDAD=1
```

## 12. Comandos Útiles

```bash
# API
cd apps/api && npm run start:dev

# Web
cd apps/web && npm run dev

# Build
cd apps/api && npx nest build
cd apps/web && npx tsc --noEmit

# Tests
cd apps/api && npm test

# DB
cd apps/api && npx prisma migrate deploy      # aplicar migraciones
cd apps/api && npx prisma db seed             # datos iniciales
cd apps/api && npx prisma migrate reset       # reset completo (drop + migrate + seed)
```

## 13. Estado Actual

| Área | Estado |
|------|--------|
| Build API | ✅ 0 errores |
| Build Web | ✅ 0 errores |
| Tests | ✅ 182/182 |
| DB | ✅ PostgreSQL, 103 tablas |
| Eventos Significativos | ✅ CRUD + SIAT sync |
| Contingencias | ✅ CRUD + UI |
| Facturación offline | ✅ Firma XML + vincula evento |
| CUFD/CUIS auto-generación | ✅ SiatExpirationService + solicitarCuis()/solicitarCufd() |
| Ventas menores (99003) | ✅ `GET /sale/minor_sales`, agrupación desde `sale`, UI con detalle bloqueado; factura 13 validada 908 |
| Permisos | ✅ CASL + Sidebar |
| XML Digital Signature | ✅ xml-crypto + certificados |
| UI TailAdmin | ✅ Fase 6 completa (`tsc --noEmit` + `vite build` OK) |

## 14. Archivos de Contexto para Otros Agentes

### Archivos Clave del Backend

| Archivo | Descripción |
|---------|-------------|
| `apps/api/src/modules/sale/sale.service.ts` | Lógica principal de facturación |
| `apps/api/src/modules/sale/factura-xml.ts` | Generación XML de factura |
| `apps/api/src/modules/siat/siat-soap.client.ts` | SOAP client SIAT |
| `apps/api/src/modules/siat/siat-emision.client.ts` | Emisión y recepción |
| `apps/api/src/modules/siat/siat.service.ts` | Solicitud CUIS/CUFD |
| `apps/api/src/modules/siat/firma-xml.ts` | XML Digital Signature |
| `apps/api/src/modules/significant-event/significant-event.service.ts` | Eventos significativos |
| `apps/api/src/common/siat.constants.ts` | Constantes SIAT |
| `apps/api/src/common/date/bolivia-date.ts` | Utilidades de timezone |
| `apps/api/prisma/schema.prisma` | Schema de base de datos |

### Archivos Clave del Frontend

| Archivo | Descripción |
|---------|-------------|
| `apps/web/src/components/SaleForm.tsx` | Formulario de venta |
| `apps/web/src/components/Sidebar.tsx` | Navegación con permisos |
| `apps/web/src/components/SiatModule.tsx` | Panel SIAT |
| `apps/web/src/components/ui/index.ts` | Primitivas UI TailAdmin (Alert, Badge, Button, ComponentCard, Modal) |
| `apps/web/src/hooks/useSaleCatalogs.ts` | Catálogos + evento activo |
| `apps/web/src/types.ts` | Tipos TypeScript |
| `apps/web/src/utils/constants.ts` | Constantes frontend |
| `apps/web/src/utils/format.ts` | Formateo de fechas/números |

### Scripts de Base de Datos

| Archivo | Descripción |
|---------|-------------|
| `apps/api/prisma/seed.ts` | Datos iniciales (permisos, roles, catálogos) |
| `apps/api/prisma/migrations/20261114185623_init_schema/migration.sql` | Baseline PostgreSQL (51 tablas) |

## 15. Notas Importantes

### Seguridad
- `keys/` contiene certificados privados — NUNCA versionar
- `.env` contiene secretos — NUNCA versionar
- `public/` contiene XMLs generados — NO versionar

### Zona Horaria
- La API usa `America/La_Paz` (UTC-4)
- Prisma envía/recibe UTC, frontend convierte a local
- Usar `bolivia-date.ts` para formato SIAT

### SIAT
- Event code `9890318` registrado en Pilot
- Solo 1 evento activo por punto de venta
- `.461` es literal fijo, no milisegundos
- Formato fecha SIAT: `yyyy-MM-ddTHH:mm:ss.SSS`
