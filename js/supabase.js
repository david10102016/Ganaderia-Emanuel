// ============================================================
// supabase.js — Configuración del cliente Supabase
// Reemplazar SUPABASE_URL y SUPABASE_ANON_KEY con los tuyos
// Project Settings → API en tu dashboard de Supabase
// ============================================================

const SUPABASE_URL  = 'https://wfykrzalzfvqejmjgodu.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmeWtyemFsemZ2cWVqbWpnb2R1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzczMzQ1MzIsImV4cCI6MjA5MjkxMDUzMn0.5TCLPT0OIBFNm1CaGutz2o2E1f8bRbAwtefy8A6Mw5s';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================================
// SESIÓN ACTUAL — helpers globales
// ============================================================

async function getSession() {
  const { data: { session } } = await db.auth.getSession();
  return session;
}

async function getUsuarioApp() {
  const session = await getSession();
  if (!session) return null;

  const { data, error } = await db
    .from('usuarios_app')
    .select(`
      id, rol, activo, finca_id,
      persona:persona_id (id, nombre, telefono, email),
      finca:finca_id (id, nombre, logo_url, moneda)
    `)
    .eq('id', session.user.id)
    .eq('activo', true)
    .single();

  if (error || !data) return null;
  return data;
}

async function getPermisos() {
  const session = await getSession();
  if (!session) return {};

  const { data } = await db
    .from('permisos')
    .select('modulo, puede_ver, puede_crear, puede_editar, puede_eliminar, puede_exportar')
    .eq('usuario_id', session.user.id);

  // Convertir array a objeto indexado por módulo
  const permisos = {};
  (data || []).forEach(p => { permisos[p.modulo] = p; });
  return permisos;
}

// Verificar permiso puntual desde el frontend
async function puedoHacer(modulo, accion) {
  const usuario = await getUsuarioApp();
  if (!usuario) return false;
  if (usuario.rol === 'admin') return true;

  const permisos = await getPermisos();
  const p = permisos[modulo];
  if (!p) return false;

  const mapa = {
    ver:      p.puede_ver,
    crear:    p.puede_crear,
    editar:   p.puede_editar,
    eliminar: p.puede_eliminar,
    exportar: p.puede_exportar,
  };
  return mapa[accion] === true;
}

// ============================================================
// GUARDAR USUARIO EN sessionStorage para evitar re-consultas
// ============================================================

async function cargarSesionGlobal() {
  const usuario = await getUsuarioApp();
  if (usuario) {
    sessionStorage.setItem('usuario', JSON.stringify(usuario));
  }
  return usuario;
}

function usuarioEnMemoria() {
  const raw = sessionStorage.getItem('usuario');
  return raw ? JSON.parse(raw) : null;
}

function limpiarSesionLocal() {
  sessionStorage.removeItem('usuario');
  sessionStorage.removeItem('permisos');
}

// ============================================================
// PROTECCIÓN DE PÁGINAS — llamar al inicio de cada página
// ============================================================

async function protegerPagina(rolesPermitidos = ['admin','encargado','vaquero','partidario']) {
  const session = await getSession();

  if (!session) {
    window.location.href = 'login.html';
    return null;
  }

  const usuario = usuarioEnMemoria() || await cargarSesionGlobal();

  if (!usuario || !usuario.activo) {
    await db.auth.signOut();
    window.location.href = 'login.html';
    return null;
  }

  if (!rolesPermitidos.includes(usuario.rol)) {
    window.location.href = 'sin-acceso.html';
    return null;
  }

  return usuario;
}

// ============================================================
// CERRAR SESIÓN
// ============================================================

async function cerrarSesion() {
  limpiarSesionLocal();
  await db.auth.signOut();
  window.location.href = 'login.html';
}
