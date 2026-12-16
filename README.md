# TEAM MENDEZ

Plataforma de gestión del servicio de entrenamiento personalizado TEAM MENDEZ:
página comercial pública, panel del administrador y portal privado de alumnos.

Estado: **fase 0 (cimientos)**. Entorno de desarrollo con datos ficticios.
No hay alumnos reales en este entorno.

## Stack

- Next.js + TypeScript + Tailwind CSS
- Supabase (PostgreSQL, autenticación y almacenamiento privado)
- Vercel (hosting)
- Pruebas con Vitest; CI en GitHub Actions

La justificación del stack, los costos y los riesgos están en el informe
de arquitectura (Etapas 1 y 2) y el plan de construcción (Etapa 3).

## Requisitos

- Node.js 22 (ver `.nvmrc`)

## Desarrollo local

```bash
npm ci
cp .env.example .env.local   # completar con las claves de DESARROLLO
npm run dev
```

## Comprobaciones (las mismas que ejecuta CI)

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Reglas del proyecto

- Idioma: español. Moneda: bolivianos (Bs).
- Zona horaria: America/La_Paz. Fechas DD/MM/AAAA. Horas en 24 h.
- Los permisos se aplican en el servidor y en la base de datos, nunca solo en la interfaz.
- Nunca subir credenciales ni secretos al repositorio.
- Ningún dato real en el entorno de desarrollo.
