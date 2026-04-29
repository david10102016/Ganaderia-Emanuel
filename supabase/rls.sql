-- ============================================================
-- GANADERÍA APP — ROW LEVEL SECURITY (RLS)
-- Ejecutar DESPUÉS de schema.sql
-- ============================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE personas              ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios_app          ENABLE ROW LEVEL SECURITY;
ALTER TABLE permisos              ENABLE ROW LEVEL SECURITY;
ALTER TABLE fincas                ENABLE ROW LEVEL SECURITY;
ALTER TABLE configuracion_alertas ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalogos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE potreros              ENABLE ROW LEVEL SECURITY;
ALTER TABLE contratos_partida     ENABLE ROW LEVEL SECURITY;
ALTER TABLE animales              ENABLE ROW LEVEL SECURITY;
ALTER TABLE pesajes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos_sanitarios    ENABLE ROW LEVEL SECURITY;
ALTER TABLE reproduccion          ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimientos           ENABLE ROW LEVEL SECURITY;
ALTER TABLE finanzas              ENABLE ROW LEVEL SECURITY;
ALTER TABLE liquidaciones_partida ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- FUNCIÓN HELPER: obtener finca_id del usuario autenticado
-- ============================================================
CREATE OR REPLACE FUNCTION get_finca_id_usuario()
RETURNS UUID AS $$
  SELECT finca_id FROM usuarios_app
  WHERE id = auth.uid() AND activo = TRUE
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- FUNCIÓN HELPER: obtener rol del usuario autenticado
CREATE OR REPLACE FUNCTION get_rol_usuario()
RETURNS TEXT AS $$
  SELECT rol FROM usuarios_app
  WHERE id = auth.uid() AND activo = TRUE
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- FUNCIÓN HELPER: verificar si usuario es admin
CREATE OR REPLACE FUNCTION es_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM usuarios_app
    WHERE id = auth.uid() AND rol = 'admin' AND activo = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- FUNCIÓN HELPER: verificar permiso específico
CREATE OR REPLACE FUNCTION tiene_permiso(p_modulo TEXT, p_accion TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_resultado BOOLEAN := FALSE;
  v_rol TEXT;
BEGIN
  v_rol := get_rol_usuario();

  -- Admin siempre tiene todos los permisos
  IF v_rol = 'admin' THEN
    RETURN TRUE;
  END IF;

  -- Para otros roles, verificar tabla permisos
  SELECT CASE p_accion
    WHEN 'ver'      THEN puede_ver
    WHEN 'crear'    THEN puede_crear
    WHEN 'editar'   THEN puede_editar
    WHEN 'eliminar' THEN puede_eliminar
    WHEN 'exportar' THEN puede_exportar
    ELSE FALSE
  END
  INTO v_resultado
  FROM permisos
  WHERE usuario_id = auth.uid() AND modulo = p_modulo;

  RETURN COALESCE(v_resultado, FALSE);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- FUNCIÓN HELPER: verificar si es partidario con acceso a contrato
CREATE OR REPLACE FUNCTION es_partidario_de_contrato(p_contrato_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM contratos_partida
    WHERE id = p_contrato_id
      AND usuario_partidario_id = auth.uid()
      AND estado = 'activo'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- POLÍTICAS: usuarios_app
-- ============================================================
CREATE POLICY "usuarios_app: ver propio" ON usuarios_app
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "usuarios_app: admin ve su finca" ON usuarios_app
  FOR SELECT USING (
    es_admin() AND finca_id = get_finca_id_usuario()
  );

CREATE POLICY "usuarios_app: admin crea usuarios" ON usuarios_app
  FOR INSERT WITH CHECK (es_admin());

CREATE POLICY "usuarios_app: admin actualiza usuarios" ON usuarios_app
  FOR UPDATE USING (
    es_admin() AND finca_id = get_finca_id_usuario()
  );

-- ============================================================
-- POLÍTICAS: permisos
-- ============================================================
CREATE POLICY "permisos: admin gestiona permisos de su finca" ON permisos
  FOR ALL USING (
    es_admin() AND EXISTS (
      SELECT 1 FROM usuarios_app u
      WHERE u.id = permisos.usuario_id
        AND u.finca_id = get_finca_id_usuario()
    )
  );

CREATE POLICY "permisos: usuario ve los suyos" ON permisos
  FOR SELECT USING (usuario_id = auth.uid());

-- ============================================================
-- POLÍTICAS: fincas
-- ============================================================
CREATE POLICY "fincas: ver la propia" ON fincas
  FOR SELECT USING (id = get_finca_id_usuario());

CREATE POLICY "fincas: admin edita la propia" ON fincas
  FOR UPDATE USING (es_admin() AND id = get_finca_id_usuario());

-- ============================================================
-- POLÍTICAS: personas
-- ============================================================
CREATE POLICY "personas: usuarios de la finca ven" ON personas
  FOR SELECT USING (
    get_finca_id_usuario() IS NOT NULL
  );

CREATE POLICY "personas: encargados+ crean" ON personas
  FOR INSERT WITH CHECK (
    tiene_permiso('animales','crear') OR es_admin()
  );

CREATE POLICY "personas: admin y encargado editan" ON personas
  FOR UPDATE USING (
    tiene_permiso('animales','editar') OR es_admin()
  );

-- ============================================================
-- POLÍTICAS: catalogos
-- ============================================================
CREATE POLICY "catalogos: ver de la finca" ON catalogos
  FOR SELECT USING (finca_id = get_finca_id_usuario());

CREATE POLICY "catalogos: admin gestiona" ON catalogos
  FOR ALL USING (es_admin() AND finca_id = get_finca_id_usuario());

-- ============================================================
-- POLÍTICAS: potreros
-- ============================================================
CREATE POLICY "potreros: ver de la finca" ON potreros
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('potreros','ver')
  );

CREATE POLICY "potreros: crear" ON potreros
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('potreros','crear')
  );

CREATE POLICY "potreros: editar" ON potreros
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('potreros','editar')
  );

CREATE POLICY "potreros: eliminar" ON potreros
  FOR DELETE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('potreros','eliminar')
  );

-- ============================================================
-- POLÍTICAS: animales
-- ============================================================
CREATE POLICY "animales: staff ve de la finca" ON animales
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('animales','ver')
  );

CREATE POLICY "animales: partidario ve los suyos" ON animales
  FOR SELECT USING (
    contrato_partida_id IS NOT NULL
    AND es_partidario_de_contrato(contrato_partida_id)
  );

CREATE POLICY "animales: crear" ON animales
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('animales','crear')
  );

CREATE POLICY "animales: editar" ON animales
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('animales','editar')
  );

CREATE POLICY "animales: eliminar" ON animales
  FOR DELETE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('animales','eliminar')
  );

-- ============================================================
-- POLÍTICAS: pesajes
-- ============================================================
CREATE POLICY "pesajes: staff ve de la finca" ON pesajes
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('pesajes','ver')
  );

CREATE POLICY "pesajes: partidario ve los suyos" ON pesajes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM animales a
      WHERE a.id = pesajes.animal_id
        AND a.contrato_partida_id IS NOT NULL
        AND es_partidario_de_contrato(a.contrato_partida_id)
    )
  );

CREATE POLICY "pesajes: crear" ON pesajes
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('pesajes','crear')
  );

CREATE POLICY "pesajes: editar" ON pesajes
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('pesajes','editar')
  );

CREATE POLICY "pesajes: eliminar" ON pesajes
  FOR DELETE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('pesajes','eliminar')
  );

-- ============================================================
-- POLÍTICAS: eventos_sanitarios
-- ============================================================
CREATE POLICY "sanidad: staff ve" ON eventos_sanitarios
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('sanidad','ver')
  );

CREATE POLICY "sanidad: partidario ve los suyos" ON eventos_sanitarios
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM animales a
      WHERE a.id = eventos_sanitarios.animal_id
        AND a.contrato_partida_id IS NOT NULL
        AND es_partidario_de_contrato(a.contrato_partida_id)
    )
  );

CREATE POLICY "sanidad: crear" ON eventos_sanitarios
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('sanidad','crear')
  );

CREATE POLICY "sanidad: editar" ON eventos_sanitarios
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('sanidad','editar')
  );

CREATE POLICY "sanidad: eliminar" ON eventos_sanitarios
  FOR DELETE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('sanidad','eliminar')
  );

-- ============================================================
-- POLÍTICAS: reproduccion
-- ============================================================
CREATE POLICY "reproduccion: ver" ON reproduccion
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('reproduccion','ver')
  );

CREATE POLICY "reproduccion: crear" ON reproduccion
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('reproduccion','crear')
  );

CREATE POLICY "reproduccion: editar" ON reproduccion
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('reproduccion','editar')
  );

-- ============================================================
-- POLÍTICAS: movimientos
-- ============================================================
CREATE POLICY "movimientos: staff ve" ON movimientos
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('movimientos','ver')
  );

CREATE POLICY "movimientos: partidario ve los suyos" ON movimientos
  FOR SELECT USING (
    contrato_partida_id IS NOT NULL
    AND es_partidario_de_contrato(contrato_partida_id)
  );

CREATE POLICY "movimientos: crear" ON movimientos
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('movimientos','crear')
  );

CREATE POLICY "movimientos: editar" ON movimientos
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('movimientos','editar')
  );

-- ============================================================
-- POLÍTICAS: contratos_partida
-- ============================================================
CREATE POLICY "partidas: staff ve" ON contratos_partida
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('partidas','ver')
  );

CREATE POLICY "partidas: partidario ve los suyos" ON contratos_partida
  FOR SELECT USING (
    usuario_partidario_id = auth.uid()
  );

CREATE POLICY "partidas: admin crea" ON contratos_partida
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('partidas','crear')
  );

CREATE POLICY "partidas: admin edita" ON contratos_partida
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('partidas','editar')
  );

-- ============================================================
-- POLÍTICAS: finanzas
-- ============================================================
CREATE POLICY "finanzas: ver" ON finanzas
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('finanzas','ver')
  );

CREATE POLICY "finanzas: crear" ON finanzas
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('finanzas','crear')
  );

CREATE POLICY "finanzas: editar" ON finanzas
  FOR UPDATE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('finanzas','editar')
  );

CREATE POLICY "finanzas: eliminar" ON finanzas
  FOR DELETE USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('finanzas','eliminar')
  );

-- ============================================================
-- POLÍTICAS: liquidaciones_partida
-- ============================================================
CREATE POLICY "liquidaciones: staff ve" ON liquidaciones_partida
  FOR SELECT USING (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('partidas','ver')
  );

CREATE POLICY "liquidaciones: partidario ve las suyas" ON liquidaciones_partida
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM contratos_partida cp
      WHERE cp.id = liquidaciones_partida.contrato_id
        AND cp.usuario_partidario_id = auth.uid()
    )
  );

CREATE POLICY "liquidaciones: crear" ON liquidaciones_partida
  FOR INSERT WITH CHECK (
    finca_id = get_finca_id_usuario()
    AND tiene_permiso('partidas','crear')
  );

-- ============================================================
-- POLÍTICAS: configuracion_alertas
-- ============================================================
CREATE POLICY "config_alertas: admin de la finca" ON configuracion_alertas
  FOR ALL USING (
    es_admin() AND finca_id = get_finca_id_usuario()
  );
