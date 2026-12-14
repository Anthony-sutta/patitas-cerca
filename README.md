# Patitas Cerca

Plataforma web para reportes de mascotas perdidas y encontradas, adopciones, veterinarias, productos, promociones y calificaciones.

## Requisitos

- Node.js y npm.
- PostgreSQL con la extensión PostGIS disponible.
- Una base de datos vacía llamada `patitas_cerca`.

## Configuración en Windows

Desde PowerShell, en la carpeta del proyecto:

1. Instala Postgres y PostGIS; crea la base:

   ```sql
   CREATE DATABASE patitas_cerca;
   ```

2. Si aún no existen, copia los archivos de ejemplo:

   ```powershell
   if (!(Test-Path .\backend\.env)) { Copy-Item .\backend\.env.example .\backend\.env }
   if (!(Test-Path .\frontend\.env)) { Copy-Item .\frontend\.env.example .\frontend\.env }
   ```

3. Edita `backend\.env` y configura, al menos:

   ```env
   PORT=3000
   DATABASE_URL=postgresql://postgres:TU_CLAVE@localhost:5432/patitas_cerca?schema=public
   JWT_SECRET=una_clave_aleatoria_larga_y_privada
   JWT_EXPIRES_IN=8h
   GOOGLE_CLIENT_ID=tu_client_id_de_google
   CORS_ORIGIN=http://localhost:5173
   SEED_ADMIN_EMAIL=admin@patitascerca.pe
   SEED_ADMIN_PASSWORD=una_clave_unica_de_12_caracteres_o_mas
   ```

   El seed crea o actualiza una cuenta ADMIN con la contraseña hasheada. No uses las claves de ejemplo en un servidor público. Los precios de planes y promociones son opcionales; deben definirse en `PLAN_OPTIONS_JSON` y `PROMOTION_PRICE_PER_DAY` si quieres probar esos pagos.

   Para habilitar Google Sign-In, crea un OAuth Client ID de tipo aplicación web en Google Cloud Console. Añade `http://localhost:5173` y el dominio de producción como orígenes autorizados. Copia el mismo Client ID público en `GOOGLE_CLIENT_ID` de `backend\.env` y `VITE_GOOGLE_CLIENT_ID` de `frontend\.env`; no se necesita ni se debe publicar un Client Secret. Reinicia ambos servidores después de configurarlo.

   Los reportes requieren de 1 a 3 fotos JPG, PNG o WebP; el navegador las optimiza antes de guardarlas. El creador puede editar o cerrar su reporte desde la tarjeta, y el cierre exige seleccionar un motivo.

   En el primer acceso con Google se crea automáticamente una cuenta de ciudadano. Completa el teléfono en “Mi perfil” antes de publicar o solicitar una adopción; se necesita para compartir el contacto de forma segura.

4. Instala dependencias (puedes omitirlo si ya existen `node_modules`) y prepara la base:

   ```powershell
   npm.cmd --prefix backend install
   npm.cmd --prefix frontend install
   Push-Location .\backend
   npm.cmd run prisma:generate
   npm.cmd run prisma:deploy
   npm.cmd run prisma:seed
   Pop-Location
   ```

   La migración habilita PostGIS. Si aparece un error sobre `postgis`, instala esa extensión para tu versión de PostgreSQL y vuelve a ejecutar `prisma:deploy`.

## Iniciar la aplicación

Abre dos terminales de PowerShell en la carpeta del proyecto.

**Terminal 1 — API:**

```powershell
Set-Location .\backend
npm.cmd run dev
```

**Terminal 2 — web:**

```powershell
Set-Location .\frontend
npm.cmd run dev
```

Prueba la aplicación en:

- Web: http://localhost:5173
- API: http://localhost:3000/
- Salud de API: http://localhost:3000/api/health
- Swagger: http://localhost:3000/api/docs

Registra ciudadanos y veterinarias desde la web. Para probar administración, inicia sesión con el correo y la contraseña definidos en `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`. Las veterinarias nuevas deben ser verificadas desde Moderación antes de publicar productos.

## Pruebas y compilación

```powershell
Push-Location .\backend
npm.cmd test
Pop-Location
Push-Location .\frontend
npm.cmd run build
Pop-Location
```

La aplicación requiere una base PostgreSQL/PostGIS activa para probar los flujos que guardan o consultan información.
