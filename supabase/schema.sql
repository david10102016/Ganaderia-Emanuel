-- ============================================================
-- GANADERÍA APP — SCHEMA COMPLETO
-- Versión: 1.0
-- Cargar en: Supabase → SQL Editor → Ejecutar
-- ============================================================

-- Habilitar extensión para UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. PERSONAS
-- Dueños, partidarios, veterinarios, compradores, trabajadores
-- ============================================================
CREATE TABLE personas (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre        TEXT NOT NULL,
  telefono      TEXT,
  ci_nit        TEXT,
  email         TEXT UNIQUE,
  tipo          TEXT NOT NULL CHECK (tipo IN (
                  'propietario','partidario','veterinario',
                  'comprador','encargado','vaquero','otro'
                )),
  direccion     TEXT,
  notas         TEXT,
  activo        BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 2. USUARIOS DE LA APP
-- Vincula auth.users de Supabase con personas + roles + permisos
-- ============================================================
CREATE TABLE usuarios_app (
  id               UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  persona_id       UUID REFERENCES personas(id),
  finca_id         UUID, -- se llena después de crear fincas
  rol              TEXT NOT NULL CHECK (rol IN (
                     'admin','encargado','vaquero','partidario'
                   )),
  activo           BOOLEAN DEFAULT TRUE,
  creado_por       UUID REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 3. PERMISOS (checklist por módulo y acción)
-- ============================================================
CREATE TABLE permisos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  modulo        TEXT NOT NULL CHECK (modulo IN (
                  'animales','pesajes','sanidad','reproduccion',
                  'movimientos','potreros','finanzas','partidas',
                  'reportes','configuraciones','usuarios'
                )),
  puede_ver     BOOLEAN DEFAULT FALSE,
  puede_crear   BOOLEAN DEFAULT FALSE,
  puede_editar  BOOLEAN DEFAULT FALSE,
  puede_eliminar BOOLEAN DEFAULT FALSE,
  puede_exportar BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (usuario_id, modulo)
);

-- ============================================================
-- 4. FINCAS
-- ============================================================
CREATE TABLE fincas (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre         TEXT NOT NULL,
  ubicacion      TEXT,
  departamento   TEXT,
  municipio      TEXT,
  hectareas      NUMERIC(10,2),
  propietario_id UUID REFERENCES personas(id),
  logo_url       TEXT,
  moneda         TEXT DEFAULT 'Bs' CHECK (moneda IN ('Bs','USD')),
  formato_fecha  TEXT DEFAULT 'DD/MM/YYYY',
  created_at     TIMESTAMPTZ DEFAULT now(),
  updated_at     TIMESTAMPTZ DEFAULT now()
);

-- Ahora agregamos la FK de usuarios_app a fincas
ALTER TABLE usuarios_app
  ADD CONSTRAINT fk_usuarios_finca
  FOREIGN KEY (finca_id) REFERENCES fincas(id);

-- ============================================================
-- 5. CONFIGURACIÓN DE ALERTAS POR FINCA
-- ============================================================
CREATE TABLE configuracion_alertas (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id                  UUID UNIQUE REFERENCES fincas(id),
  dias_alerta_vacuna        INT DEFAULT 15,
  dias_alerta_parto         INT DEFAULT 10,
  dias_alerta_desparasitacion INT DEFAULT 15,
  email_notificaciones      TEXT,
  alertas_activas           BOOLEAN DEFAULT TRUE,
  created_at                TIMESTAMPTZ DEFAULT now(),
  updated_at                TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 6. CATÁLOGOS (configurables por el admin)
-- ============================================================
CREATE TABLE catalogos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id    UUID REFERENCES fincas(id),
  tipo        TEXT NOT NULL CHECK (tipo IN (
                'raza','tipo_pasto','producto_veterinario',
                'categoria_gasto','motivo_baja','otro'
              )),
  valor       TEXT NOT NULL,
  descripcion TEXT,
  activo      BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 7. POTREROS / LOTES
-- ============================================================
CREATE TABLE potreros (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id           UUID NOT NULL REFERENCES fincas(id),
  nombre             TEXT NOT NULL,
  hectareas          NUMERIC(10,2),
  tipo_pasto         TEXT,
  capacidad_animales INT,
  estado             TEXT DEFAULT 'disponible' CHECK (estado IN (
                       'disponible','ocupado','en_descanso','mantenimiento'
                     )),
  notas              TEXT,
  created_at         TIMESTAMPTZ DEFAULT now(),
  updated_at         TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 8. CONTRATOS A LA PARTIDA
-- ============================================================
CREATE TABLE contratos_partida (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id                 UUID NOT NULL REFERENCES fincas(id),
  propietario_ganado_id    UUID NOT NULL REFERENCES personas(id),
  partidario_id            UUID NOT NULL REFERENCES personas(id),
  fecha_inicio             DATE NOT NULL,
  fecha_fin                DATE,
  porcentaje_propietario   NUMERIC(5,2) NOT NULL CHECK (porcentaje_propietario BETWEEN 0 AND 100),
  porcentaje_partidario    NUMERIC(5,2) NOT NULL CHECK (porcentaje_partidario BETWEEN 0 AND 100),
  que_se_reparte           TEXT NOT NULL CHECK (que_se_reparte IN ('crias','venta','ambos')),
  condiciones              TEXT,
  estado                   TEXT DEFAULT 'activo' CHECK (estado IN (
                             'activo','cerrado','liquidado','cancelado'
                           )),
  usuario_partidario_id    UUID REFERENCES auth.users(id), -- si tiene acceso al sistema
  created_at               TIMESTAMPTZ DEFAULT now(),
  updated_at               TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT check_porcentajes CHECK (
    porcentaje_propietario + porcentaje_partidario = 100
  )
);

-- ============================================================
-- 9. ANIMALES (núcleo del sistema)
-- ============================================================
CREATE TABLE animales (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id             UUID NOT NULL REFERENCES fincas(id),
  potrero_id           UUID REFERENCES potreros(id),
  propietario_id       UUID REFERENCES personas(id),
  contrato_partida_id  UUID REFERENCES contratos_partida(id),
  numero_arete         TEXT,
  nombre               TEXT,
  especie              TEXT DEFAULT 'bovino',
  raza                 TEXT,
  sexo                 TEXT NOT NULL CHECK (sexo IN ('macho','hembra')),
  color                TEXT,
  fecha_nacimiento     DATE,
  madre_id             UUID REFERENCES animales(id),
  padre_id             UUID REFERENCES animales(id),
  origen               TEXT CHECK (origen IN ('nacido','comprado','partida')),
  peso_entrada_kg      NUMERIC(8,2),  -- peso cuando ingresó al sistema/contrato
  fecha_entrada        DATE,          -- fecha cuando ingresó
  estado               TEXT DEFAULT 'activo' CHECK (estado IN (
                         'activo','vendido','muerto','transferido','baja'
                       )),
  notas                TEXT,
  foto_url             TEXT,
  created_at           TIMESTAMPTZ DEFAULT now(),
  updated_at           TIMESTAMPTZ DEFAULT now(),
  UNIQUE (finca_id, numero_arete)
);

-- ============================================================
-- 10. PESAJES
-- ============================================================
CREATE TABLE pesajes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_id     UUID NOT NULL REFERENCES animales(id) ON DELETE CASCADE,
  finca_id      UUID NOT NULL REFERENCES fincas(id),
  fecha         DATE NOT NULL,
  peso_kg       NUMERIC(8,2) NOT NULL,
  registrado_por UUID REFERENCES auth.users(id),
  observaciones TEXT,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 11. EVENTOS SANITARIOS (vacunas, desparasitaciones, tratamientos)
-- ============================================================
CREATE TABLE eventos_sanitarios (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_id       UUID NOT NULL REFERENCES animales(id) ON DELETE CASCADE,
  finca_id        UUID NOT NULL REFERENCES fincas(id),
  tipo            TEXT NOT NULL CHECK (tipo IN (
                    'vacuna','desparasitacion','tratamiento',
                    'cirugia','suplemento','otro'
                  )),
  producto        TEXT,
  dosis           TEXT,
  via_aplicacion  TEXT CHECK (via_aplicacion IN (
                    'oral','inyectable','topico','otro'
                  )),
  fecha           DATE NOT NULL,
  proximo_evento  DATE,
  veterinario_id  UUID REFERENCES personas(id),
  costo           NUMERIC(10,2),
  registrado_por  UUID REFERENCES auth.users(id),
  observaciones   TEXT,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 12. REPRODUCCIÓN
-- ============================================================
CREATE TABLE reproduccion (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id             UUID NOT NULL REFERENCES fincas(id),
  hembra_id            UUID NOT NULL REFERENCES animales(id),
  macho_id             UUID REFERENCES animales(id),
  tipo_monta           TEXT CHECK (tipo_monta IN (
                         'natural','inseminacion_artificial',
                         'transferencia_embrionaria'
                       )),
  fecha_monta          DATE,
  fecha_parto_esperada DATE,
  fecha_parto_real     DATE,
  cria_id              UUID REFERENCES animales(id),
  resultado            TEXT DEFAULT 'pendiente' CHECK (resultado IN (
                         'exitoso','aborto','pendiente','fallido','gemelar'
                       )),
  registrado_por       UUID REFERENCES auth.users(id),
  observaciones        TEXT,
  created_at           TIMESTAMPTZ DEFAULT now(),
  updated_at           TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 13. MOVIMIENTOS (compra, venta, traslado, muerte, partida)
-- ============================================================
CREATE TABLE movimientos (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_id            UUID NOT NULL REFERENCES animales(id),
  finca_id             UUID NOT NULL REFERENCES fincas(id),
  tipo                 TEXT NOT NULL CHECK (tipo IN (
                         'compra','venta','traslado_entrada',
                         'traslado_salida','muerte','nacimiento',
                         'partida_entrada','partida_salida'
                       )),
  fecha                DATE NOT NULL,
  origen               TEXT,
  destino              TEXT,
  peso_kg              NUMERIC(8,2),
  precio               NUMERIC(10,2),
  persona_id           UUID REFERENCES personas(id),  -- comprador/vendedor
  contrato_partida_id  UUID REFERENCES contratos_partida(id),
  registrado_por       UUID REFERENCES auth.users(id),
  observaciones        TEXT,
  created_at           TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 14. FINANZAS
-- ============================================================
CREATE TABLE finanzas (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finca_id             UUID NOT NULL REFERENCES fincas(id),
  tipo                 TEXT NOT NULL CHECK (tipo IN ('gasto','ingreso')),
  categoria            TEXT NOT NULL,
  monto                NUMERIC(12,2) NOT NULL,
  fecha                DATE NOT NULL,
  descripcion          TEXT,
  contrato_partida_id  UUID REFERENCES contratos_partida(id),
  animal_id            UUID REFERENCES animales(id),
  registrado_por       UUID REFERENCES auth.users(id),
  comprobante_url      TEXT,
  created_at           TIMESTAMPTZ DEFAULT now(),
  updated_at           TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 15. LIQUIDACIONES DE PARTIDA
-- ============================================================
CREATE TABLE liquidaciones_partida (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id          UUID NOT NULL REFERENCES contratos_partida(id),
  finca_id             UUID NOT NULL REFERENCES fincas(id),
  fecha                DATE NOT NULL,
  total_animales       INT,
  total_crias          INT,
  peso_total_kg        NUMERIC(10,2),
  monto_total          NUMERIC(12,2),
  monto_propietario    NUMERIC(12,2),
  monto_partidario     NUMERIC(12,2),
  detalle              JSONB, -- [{animal_id, arete, peso_entrada, peso_salida, precio}]
  observaciones        TEXT,
  registrado_por       UUID REFERENCES auth.users(id),
  created_at           TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ÍNDICES para mejor rendimiento
-- ============================================================
CREATE INDEX idx_animales_finca       ON animales(finca_id);
CREATE INDEX idx_animales_estado      ON animales(estado);
CREATE INDEX idx_animales_potrero     ON animales(potrero_id);
CREATE INDEX idx_animales_contrato    ON animales(contrato_partida_id);
CREATE INDEX idx_pesajes_animal       ON pesajes(animal_id);
CREATE INDEX idx_pesajes_fecha        ON pesajes(fecha);
CREATE INDEX idx_sanitarios_animal    ON eventos_sanitarios(animal_id);
CREATE INDEX idx_sanitarios_proximo   ON eventos_sanitarios(proximo_evento);
CREATE INDEX idx_movimientos_animal   ON movimientos(animal_id);
CREATE INDEX idx_movimientos_finca    ON movimientos(finca_id);
CREATE INDEX idx_finanzas_finca       ON finanzas(finca_id);
CREATE INDEX idx_finanzas_fecha       ON finanzas(fecha);
CREATE INDEX idx_reproduccion_hembra  ON reproduccion(hembra_id);
CREATE INDEX idx_permisos_usuario     ON permisos(usuario_id);

-- ============================================================
-- FUNCIONES UTILITARIAS
-- ============================================================

-- Actualiza updated_at automáticamente
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicar trigger a todas las tablas con updated_at
CREATE TRIGGER set_updated_at_personas
  BEFORE UPDATE ON personas
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_fincas
  BEFORE UPDATE ON fincas
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_potreros
  BEFORE UPDATE ON potreros
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_animales
  BEFORE UPDATE ON animales
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_contratos
  BEFORE UPDATE ON contratos_partida
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_reproduccion
  BEFORE UPDATE ON reproduccion
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_finanzas
  BEFORE UPDATE ON finanzas
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- Función para obtener el último peso de un animal
CREATE OR REPLACE FUNCTION ultimo_peso(p_animal_id UUID)
RETURNS NUMERIC AS $$
  SELECT peso_kg FROM pesajes
  WHERE animal_id = p_animal_id
  ORDER BY fecha DESC
  LIMIT 1;
$$ LANGUAGE sql STABLE;

-- Función para obtener el peso de venta de un animal
CREATE OR REPLACE FUNCTION peso_venta(p_animal_id UUID)
RETURNS NUMERIC AS $$
  SELECT peso_kg FROM movimientos
  WHERE animal_id = p_animal_id AND tipo = 'venta'
  ORDER BY fecha DESC
  LIMIT 1;
$$ LANGUAGE sql STABLE;

-- Vista: animales con su último peso
CREATE OR REPLACE VIEW animales_con_peso AS
SELECT
  a.*,
  ultimo_peso(a.id) AS peso_actual_kg,
  peso_venta(a.id)  AS peso_venta_kg,
  p.nombre          AS potrero_nombre,
  pe.nombre         AS propietario_nombre,
  cp.porcentaje_propietario,
  cp.porcentaje_partidario,
  pp.nombre         AS partidario_nombre
FROM animales a
LEFT JOIN potreros p ON a.potrero_id = p.id
LEFT JOIN personas pe ON a.propietario_id = pe.id
LEFT JOIN contratos_partida cp ON a.contrato_partida_id = cp.id
LEFT JOIN personas pp ON cp.partidario_id = pp.id;

-- Vista: alertas sanitarias próximas (15 días)
CREATE OR REPLACE VIEW alertas_sanitarias AS
SELECT
  es.*,
  a.numero_arete,
  a.nombre AS animal_nombre,
  a.finca_id,
  (es.proximo_evento - CURRENT_DATE) AS dias_restantes
FROM eventos_sanitarios es
JOIN animales a ON es.animal_id = a.id
WHERE es.proximo_evento IS NOT NULL
  AND es.proximo_evento >= CURRENT_DATE
  AND es.proximo_evento <= CURRENT_DATE + INTERVAL '30 days'
  AND a.estado = 'activo'
ORDER BY es.proximo_evento ASC;

-- Vista: resumen del panel del partidario
CREATE OR REPLACE VIEW panel_partidario AS
SELECT
  cp.id AS contrato_id,
  cp.usuario_partidario_id,
  cp.propietario_ganado_id,
  cp.partidario_id,
  cp.porcentaje_propietario,
  cp.porcentaje_partidario,
  cp.fecha_inicio,
  cp.estado AS contrato_estado,
  a.id AS animal_id,
  a.numero_arete,
  a.nombre AS animal_nombre,
  a.raza,
  a.sexo,
  a.estado AS animal_estado,
  a.peso_entrada_kg,
  a.fecha_entrada,
  ultimo_peso(a.id) AS peso_actual_kg,
  peso_venta(a.id) AS peso_venta_kg,
  (ultimo_peso(a.id) - a.peso_entrada_kg) AS ganancia_kg
FROM contratos_partida cp
JOIN animales a ON a.contrato_partida_id = cp.id;
