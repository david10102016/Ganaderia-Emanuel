# 🐄 Ganadería App — Bloque 1: Base de Datos Supabase

## Archivos incluidos

| Archivo | Descripción | Orden |
|---|---|---|
| `schema.sql` | Tablas, índices, funciones y vistas | 1° |
| `rls.sql` | Seguridad por filas (Row Level Security) | 2° |
| `seed.sql` | Datos de prueba para desarrollo | 3° (opcional) |

---

## ✅ Paso a paso para cargar en Supabase

### 1. Crear el proyecto en Supabase
- Ir a https://supabase.com
- New Project → Ingresar con Gmail
- Nombre: `ganaderia-app`
- Contraseña de base de datos: guardarla bien
- Región: `South America (São Paulo)` — la más cercana a Bolivia

### 2. Ejecutar schema.sql
- Ir al menú: **SQL Editor** (ícono de terminal)
- Copiar y pegar el contenido de `schema.sql`
- Clic en **Run** (o Ctrl+Enter)
- Verificar que no haya errores en rojo

### 3. Ejecutar rls.sql
- Nueva pestaña en SQL Editor
- Copiar y pegar el contenido de `rls.sql`
- Clic en **Run**

### 4. (Opcional) Ejecutar seed.sql
- Solo para pruebas y desarrollo
- Crea datos de ejemplo: una finca, animales, contratos, etc.
- NO ejecutar en producción real

### 5. Obtener credenciales para la app
- Ir a: **Project Settings → API**
- Copiar:
  - `Project URL` → tu SUPABASE_URL
  - `anon public key` → tu SUPABASE_ANON_KEY
- Estos van en el archivo `js/supabase.js` de la app (Bloque 2)

---

## 🔐 Configurar Auth de Supabase

### Habilitar Email Auth
- Ir a: **Authentication → Providers**
- Email: habilitado ✅
- Confirm email: puedes desactivarlo para desarrollo

### Crear el primer usuario ADMIN (el dueño)
Desde **SQL Editor**, luego de registrarse en la app:

```sql
-- Reemplazar el UUID con el del usuario real (Authentication → Users)
INSERT INTO usuarios_app (id, finca_id, rol, activo) VALUES
  ('AQUI-EL-UUID-DEL-USUARIO', 
   'b1000000-0000-0000-0000-000000000001',  -- finca del seed
   'admin', TRUE);
```

---

## 📊 Tablas creadas

```
✅ personas              — dueños, vaqueros, veterinarios, partidarios
✅ usuarios_app          — usuarios del sistema con rol
✅ permisos              — checklist de permisos por módulo
✅ fincas                — la finca/rancho
✅ configuracion_alertas — alertas personalizables
✅ catalogos             — razas, pastos, productos (configurables)
✅ potreros              — lotes de la finca
✅ contratos_partida     — contratos de cría a la partida
✅ animales              — núcleo del sistema
✅ pesajes               — historial de pesos
✅ eventos_sanitarios    — vacunas, tratamientos
✅ reproduccion          — montas y partos
✅ movimientos           — compras, ventas, traslados
✅ finanzas              — gastos e ingresos
✅ liquidaciones_partida — cierre de contratos
```

## 🔍 Vistas útiles

```
✅ animales_con_peso    — animales con peso actual y de venta
✅ alertas_sanitarias   — eventos próximos a vencer (30 días)
✅ panel_partidario     — vista del partidario con todos los pesos
```

---

## ⚠️ Notas importantes

1. **Los UUIDs del seed** son fijos para facilitar las pruebas. En producción los genera automáticamente la base de datos.
2. **El primer usuario admin** debe crearse manualmente en SQL Editor la primera vez.
3. **Los Edge Functions** (crear-usuario, liquidar-partida, alertas) se crean en el Bloque 8.
4. **Las contraseñas** de los usuarios siempre se manejan a través de Supabase Auth, nunca se guardan en tus tablas.

---

## Próximos bloques
- **Bloque 2:** `login.html` + `auth.js` + `supabase.js`
- **Bloque 3:** `dashboard.html` con resumen general
- **Bloque 4:** Módulos (animales, pesajes, sanidad...)
