# Patitas Cerca – Backend

API REST con Node.js y Express para gestionar reportes de mascotas perdidas/encontradas,
adopciones, veterinarias, productos, promociones y calificaciones.

Proyecto integrador – Plataformas para el Desarrollo de Aplicaciones (Unidad III), Universidad Andina del Cusco.

## Requisitos
- Node.js 20.19 o superior y npm
- PostgreSQL con PostGIS

## Instalación
```bash
cd backend
npm install
copy .env.example .env
```

Edita `DATABASE_URL` y reemplaza `JWT_SECRET` por un secreto aleatorio antes de iniciar.
Configura `CORS_ORIGIN`, `PLAN_OPTIONS_JSON` y `PROMOTION_PRICE_PER_DAY` antes del despliegue.
La base debe tener disponible la extensión PostGIS. El esquema se valida con
`npm run prisma:generate`; durante el desarrollo usa `npm run prisma:migrate` y en producción
`npm run prisma:deploy`.

## Ejecución
```bash
npm run dev     # desarrollo con Nodemon
npm start       # producción
```
Servidor en http://localhost:3000
Documentación Swagger: http://localhost:3000/api/docs
OpenAPI JSON: http://localhost:3000/api/openapi.json

## Despliegue gratuito de demostración

1. Publica el repositorio en GitHub y crea un Blueprint en Render usando `render.yaml`.
   El servicio aplica las migraciones al iniciar; `CREATE EXTENSION postgis` está incluido.
2. En Render, configura `CORS_ORIGIN` con el dominio HTTPS de Vercel y `GOOGLE_CLIENT_ID`
   si habilitarás Google Sign-In. Completa `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` con
   credenciales seguras; la contraseña debe tener al menos 12 caracteres. El arranque del servicio
   crea el ADMIN si todavía no existe y no restablece su contraseña en arranques posteriores. Si
   esas credenciales son inválidas, el seed lo advierte y omite el ADMIN sin detener la API; corrige
   las variables y vuelve a desplegar para habilitar el panel. En producción no se añaden reportes ficticios.
3. Importa el mismo repositorio en Vercel con el directorio raíz `frontend` y define
   `VITE_API_URL` como la URL de Render terminada en `/api`. Para Google Sign-In, configura también
   `VITE_GOOGLE_CLIENT_ID` con el mismo ID que en Render y autoriza el dominio HTTPS de Vercel en
   Google Cloud Console. `frontend/vercel.json` configura el build Vite y el fallback del cliente.
4. Los precios se dejan desactivados hasta definirlos: configura `PLAN_OPTIONS_JSON` y
   `PROMOTION_PRICE_PER_DAY` en Render para habilitar compras.

Render ofrece PostGIS en PostgreSQL, pero sus instancias gratuitas son solo para pruebas:
la base gratuita expira a los 30 días y el web service duerme tras 15 minutos sin tráfico.
No usar esa base para datos reales ni como único respaldo. Consulta [límites gratuitos de Render](https://render.com/docs/free)
y [precios de Vercel](https://vercel.com/pricing).

## Rutas de prueba
Todas responden en JSON. Una ruta inexistente devuelve un 404 en JSON.
- `GET /` y `GET /api/health` (comprobación del servidor)
- `GET /api/<módulo>` para: `auth`, `users`, `pets`, `reports`, `matches`, `adoptions`,
  `veterinarians`, `products`, `plans`, `promotions`, `ratings`, `notifications`,
  `moderation`, `payments`, `locations`

## Retención de contenido moderado
Los reportes desactivados por ADMIN y las publicaciones de adopción bloqueadas por una denuncia
pueden reactivarse por ADMIN durante las 48 horas siguientes, con motivo obligatorio. El job de
limpieza se ejecuta cada 15 minutos; vencido el plazo, los reportes se eliminan y las publicaciones
se retiran de adopciones. Las solicitudes y el historial de denuncias se conservan cuando existen
registros relacionados. Aplicar las migraciones con `npm run prisma:deploy`.

## Estructura
```
src/
├── config/        database.js
├── middlewares/   error.middleware.js
├── modules/       <módulo>/{routes,controller,service}.js
├── routes/        index.js (registra los módulos)
├── app.js
└── server.js
```

## Módulos de la propuesta y su equivalencia en el backend
| Módulo de la propuesta | Carpetas en `src/modules/` |
|---|---|
| 5.1 Usuarios, autenticación y roles | `auth`, `users` |
| 5.2 Mascotas y reportes con cruce automático | `pets`, `reports`, `matches`, `notifications` |
| 5.3 Adopciones | `adoptions` |
| 5.4 Veterinarias, catálogo y planes de pago | `veterinarians`, `products`, `plans` |
| 5.5 Promociones pagadas y calificaciones | `promotions`, `ratings` |
| 5.6 Ubicación y búsqueda geoespacial | `locations` |
| 5.7 Moderación y administración | `moderation` |
| Pagos (aislado según sección 8.3) | `payments` |

## Pruebas
```bash
npm test
```

## Equipo
Carlos André Cárdenas del Castillo · Sebastian Leonardo Gaona Arizabal · Anthony Sutta Atayupanqui
