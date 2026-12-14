# Patitas Cerca – Frontend

React + Vite + Tailwind v4 (TypeScript). Prototipo navegable basado en el diseño de Figma, ajustado a la propuesta
y conectado al backend del proyecto.

## Ejecutar
```bash
npm install
npm run dev      # http://localhost:5173
```
Requiere el backend corriendo en http://localhost:3000 (`VITE_API_URL` en `.env`; ver `.env.example`).

## Estructura
```
src/
├── lib/api.ts              cliente HTTP (URL base, token JWT, errores)
├── services/modules.ts     un servicio por módulo del backend (15 módulos)
├── pages/ApiModules.tsx    pantalla "Estado API": consulta GET /api/<módulo> de cada módulo
├── App.tsx                 pantallas del prototipo (por roles)
└── index.css
```

## Cómo comprobar la conexión
1. Levantar el backend (`npm run dev` en `backend/`) y el frontend.
2. La esquina inferior izquierda debe decir **API conectada**.
3. En el menú, **Estado API** debe mostrar los 15 módulos en **OK**.

## Acceso demo
En "Iniciar sesión" → **Ciudadano**, **Veterinaria** o **Moderador** para ver cada rol. Los datos de las pantallas
siguen siendo de ejemplo; se irán reemplazando por llamadas a los servicios de `src/services/`.
La autorización real por rol se verifica siempre en la API, no en esta interfaz.
