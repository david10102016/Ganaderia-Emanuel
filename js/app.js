// ============================================================
// app.js — Utilidades compartidas de toda la app
// Depende de: supabase.js (cargado antes)
// ============================================================

// ── NAVEGACIÓN ───────────────────────────────────────────────

const NAV_ITEMS = [
  { seccion: 'Principal' },
  { id: 'dashboard',      label: 'Dashboard',       icono: '📊', href: 'dashboard.html',        roles: ['admin','encargado','vaquero'] },
  { seccion: 'Ganadería' },
  { id: 'animales',       label: 'Animales',         icono: '🐄', href: 'animales.html',         roles: ['admin','encargado','vaquero'], permiso: 'animales' },
  { id: 'pesajes',        label: 'Pesajes',           icono: '⚖️', href: 'pesajes.html',          roles: ['admin','encargado','vaquero'], permiso: 'pesajes' },
  { id: 'sanidad',        label: 'Sanidad',           icono: '💉', href: 'sanidad.html',          roles: ['admin','encargado','vaquero'], permiso: 'sanidad', alerta: true },
  { id: 'reproduccion',  label: 'Reproducción',      icono: '🤰', href: 'reproduccion.html',     roles: ['admin','encargado'],           permiso: 'reproduccion' },
  { id: 'potreros',      label: 'Potreros',          icono: '🌿', href: 'potreros.html',          roles: ['admin','encargado','vaquero'], permiso: 'potreros' },
  { seccion: 'Operaciones' },
  { id: 'movimientos',   label: 'Movimientos',       icono: '📦', href: 'movimientos.html',       roles: ['admin','encargado'],           permiso: 'movimientos' },
  { id: 'partidas',      label: 'Partidas',          icono: '🤝', href: 'partidas.html',          roles: ['admin','encargado'],           permiso: 'partidas' },
  { id: 'finanzas',      label: 'Finanzas',          icono: '💰', href: 'finanzas.html',          roles: ['admin','encargado'],           permiso: 'finanzas' },
  { seccion: 'Administración' },
  { id: 'usuarios',      label: 'Usuarios',          icono: '👥', href: 'usuarios.html',          roles: ['admin'],                       permiso: 'usuarios' },
  { id: 'configuraciones',label: 'Configuraciones',  icono: '⚙️', href: 'configuraciones.html',   roles: ['admin'],                       permiso: 'configuraciones' },
];

const NAV_BOTTOM = [
  { id: 'dashboard',  label: 'Inicio',    icono: svgHome(),     href: 'dashboard.html' },
  { id: 'animales',   label: 'Animales',  icono: svgCow(),      href: 'animales.html' },
  { id: 'sanidad',    label: 'Sanidad',   icono: svgMed(),      href: 'sanidad.html' },
  { id: 'movimientos',label: 'Mover',     icono: svgMove(),     href: 'movimientos.html' },
  { id: 'config',     label: 'Config',    icono: svgGear(),     href: 'configuraciones.html' },
];

function svgHome(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>`; }
function svgCow(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 9h8M8 13h4"/></svg>`; }
function svgMed(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`; }
function svgMove(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17,1 21,5 17,9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7,23 3,19 7,15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`; }
function svgGear(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M12 2v2M12 20v2M20.5 12H22M2 12h1.5M19.07 19.07l-1.41-1.41M4.93 19.07l1.41-1.41"/></svg>`; }

async function inyectarNavegacion(paginaActiva) {
  const usuario = usuarioEnMemoria() || await cargarSesionGlobal();
  if (!usuario) return;

  const rol     = usuario.rol;
  const nombre  = usuario.persona?.nombre || 'Usuario';
  const finca   = usuario.finca?.nombre   || 'Mi Finca';
  const inicial = nombre.charAt(0).toUpperCase();

  // Contar alertas sanitarias
  let numAlertas = 0;
  try {
    const { count } = await db.from('alertas_sanitarias')
      .select('*', { count: 'exact', head: true })
      .eq('finca_id', usuario.finca_id);
    numAlertas = count || 0;
  } catch(e) {}

  // ── Sidebar ────────────────────────────────────────────────
  let navHTML = '';
  for (const item of NAV_ITEMS) {
    if (item.seccion) {
      navHTML += `<div class="nav-seccion">${item.seccion}</div>`;
      continue;
    }
    if (!item.roles.includes(rol)) continue;

    const activo = item.id === paginaActiva ? 'activo' : '';
    const badge  = item.alerta && numAlertas > 0
      ? `<span class="nav-badge">${numAlertas}</span>` : '';

    navHTML += `
      <a class="nav-item ${activo}" href="${item.href}">
        <span class="nav-item-icono">${item.icono}</span>
        ${item.label}
        ${badge}
      </a>`;
  }

  const sidebarHTML = `
    <div class="sidebar-logo">
      <div class="sidebar-logo-icono">🐄</div>
      <div>
        <div class="sidebar-logo-texto">Ganadería App</div>
        <div class="sidebar-logo-sub">Sistema de Gestión</div>
      </div>
    </div>
    <div class="sidebar-finca">
      <div class="sidebar-finca-label">Finca activa</div>
      <div class="sidebar-finca-nombre">${finca}</div>
    </div>
    <nav class="sidebar-nav">${navHTML}</nav>
    <div class="sidebar-usuario">
      <div class="sidebar-usuario-avatar">${inicial}</div>
      <div class="sidebar-usuario-info">
        <div class="sidebar-usuario-nombre truncate">${nombre}</div>
        <div class="sidebar-usuario-rol">${rol}</div>
      </div>
      <button class="btn-salir" onclick="cerrarSesion()" title="Cerrar sesión">
        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
        </svg>
      </button>
    </div>`;

  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.innerHTML = sidebarHTML;

  // ── Bottom nav móvil ───────────────────────────────────────
  const bottomNavHTML = NAV_BOTTOM.map(n => `
    <a class="bottom-nav-item ${n.id === paginaActiva ? 'activo' : ''}" href="${n.href}">
      ${n.icono}
      <span>${n.label}</span>
    </a>`).join('');

  const bottomNav = document.getElementById('bottom-nav');
  if (bottomNav) bottomNav.innerHTML = bottomNavHTML;

  // ── Header título ──────────────────────────────────────────
  const headerTitulo = document.getElementById('header-titulo');
  if (headerTitulo) {
    const item = NAV_ITEMS.find(n => n.id === paginaActiva);
    if (item) headerTitulo.textContent = `${item.icono} ${item.label}`;
  }

  // ── Alertas en header ──────────────────────────────────────
  const alertaDot = document.getElementById('alerta-dot');
  if (alertaDot && numAlertas > 0) alertaDot.classList.remove('oculto');

  // ── Toggle sidebar móvil ───────────────────────────────────
  const btnMenu    = document.getElementById('btn-menu-movil');
  const overlay    = document.getElementById('sidebar-overlay');

  btnMenu?.addEventListener('click', () => {
    sidebar?.classList.toggle('abierto');
    overlay?.classList.toggle('visible');
  });

  overlay?.addEventListener('click', () => {
    sidebar?.classList.remove('abierto');
    overlay?.classList.remove('visible');
  });

  return usuario;
}

// ── TOAST ─────────────────────────────────────────────────────

function toast(mensaje, tipo = 'info') {
  let contenedor = document.getElementById('toast-container');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.id = 'toast-container';
    document.body.appendChild(contenedor);
  }

  const iconos = {
    exito: '✅', error: '❌', aviso: '⚠️', info: 'ℹ️'
  };

  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.innerHTML = `<span>${iconos[tipo] || 'ℹ️'}</span> ${mensaje}`;
  contenedor.appendChild(t);

  setTimeout(() => t.remove(), 3200);
}

// ── MODAL CONFIRMACIÓN ────────────────────────────────────────

function confirmar(mensaje, onConfirmar, textoBtn = 'Eliminar') {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal modal-sm">
      <div class="modal-header">
        <span class="modal-titulo">⚠️ Confirmar acción</span>
        <button class="btn-cerrar-modal" id="cerrar-confirm">
          <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="modal-body">
        <p style="font-size:15px;color:var(--carbon);line-height:1.6">${mensaje}</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="btn-cancelar-confirm">Cancelar</button>
        <button class="btn btn-peligro" id="btn-ok-confirm">${textoBtn}</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);

  const cerrar = () => overlay.remove();
  overlay.querySelector('#cerrar-confirm').addEventListener('click', cerrar);
  overlay.querySelector('#btn-cancelar-confirm').addEventListener('click', cerrar);
  overlay.querySelector('#btn-ok-confirm').addEventListener('click', () => {
    cerrar();
    onConfirmar();
  });
}

// ── MODAL PDF ─────────────────────────────────────────────────

function abrirModalPDF(tituloDoc, htmlContenido) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-pdf-overlay';
  overlay.innerHTML = `
    <div class="modal modal-lg">
      <div class="modal-header">
        <span class="modal-titulo">📄 Vista previa — ${tituloDoc}</span>
        <button class="btn-cerrar-modal" onclick="document.getElementById('modal-pdf-overlay').remove()">
          <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="modal-body">
        <div id="contenido-pdf" style="background:#fff; padding:24px; border-radius:8px; border:1px solid var(--crema-dk);">
          ${htmlContenido}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="document.getElementById('modal-pdf-overlay').remove()">Cerrar</button>
        <button class="btn btn-pasto" id="btn-descargar-pdf">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
          </svg>
          Descargar PDF
        </button>
        <button class="btn btn-primario" onclick="window.print()">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/>
          </svg>
          Imprimir
        </button>
      </div>
    </div>`;

  document.body.appendChild(overlay);

  document.getElementById('btn-descargar-pdf')?.addEventListener('click', async () => {
    if (typeof html2pdf === 'undefined') {
      toast('Librería PDF no disponible. Use Imprimir.', 'aviso');
      return;
    }
    const elemento = document.getElementById('contenido-pdf');
    const opt = {
      margin: [10, 10],
      filename: `${tituloDoc.replace(/\s+/g,'_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    await html2pdf().set(opt).from(elemento).save();
  });
}

// ── HELPERS DE FORMATO ────────────────────────────────────────

function formatFecha(fecha) {
  if (!fecha) return '—';
  const d = new Date(fecha + 'T12:00:00');
  return d.toLocaleDateString('es-BO', { day:'2-digit', month:'2-digit', year:'numeric' });
}

function formatPeso(kg) {
  if (kg == null || kg === '') return '—';
  return `${parseFloat(kg).toFixed(1)} kg`;
}

function formatMoneda(monto, moneda = 'Bs') {
  if (monto == null) return '—';
  return `${moneda} ${parseFloat(monto).toLocaleString('es-BO', { minimumFractionDigits: 2 })}`;
}

function badgeSexo(sexo) {
  return sexo === 'macho'
    ? '<span class="badge badge-azul">♂ Macho</span>'
    : '<span class="badge badge-tierra">♀ Hembra</span>';
}

function badgeEstado(estado) {
  const mapa = {
    activo:      '<span class="badge badge-verde">🟢 Activo</span>',
    vendido:     '<span class="badge badge-gris">💰 Vendido</span>',
    muerto:      '<span class="badge badge-rojo">❌ Muerto</span>',
    transferido: '<span class="badge badge-amarillo">↗️ Transferido</span>',
    baja:        '<span class="badge badge-rojo">⬇️ Baja</span>',
    pendiente:   '<span class="badge badge-amarillo">⏳ Pendiente</span>',
    exitoso:     '<span class="badge badge-verde">✅ Exitoso</span>',
    aborto:      '<span class="badge badge-rojo">✖ Aborto</span>',
    activo_contrato: '<span class="badge badge-pasto">📋 Activo</span>',
    liquidado:   '<span class="badge badge-gris">✔ Liquidado</span>',
  };
  return mapa[estado] || `<span class="badge badge-gris">${estado}</span>`;
}

function iconoCerrar() {
  return `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`;
}

function iconoEditar() {
  return `<svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>`;
}

function iconoEliminar() {
  return `<svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>`;
}

function iconoVer() {
  return `<svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>`;
}

function iconoPDF() {
  return `<svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
      d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>`;
}

// ── LOADING ───────────────────────────────────────────────────

function mostrarLoading(texto = 'Cargando...') {
  let el = document.getElementById('loading-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loading-overlay';
    el.className = 'loading-overlay';
    el.innerHTML = `<div class="loading-spinner"></div><div class="loading-texto">${texto}</div>`;
    document.body.appendChild(el);
  }
}

function ocultarLoading() {
  document.getElementById('loading-overlay')?.remove();
}

// ── FECHA ACTUAL ──────────────────────────────────────────────

function fechaHoy() {
  return new Date().toISOString().split('T')[0];
}

// ── CABECERA COMÚN DE PDF ─────────────────────────────────────

function pdfHeaderHTML(titulo, subtitulo, finca) {
  const hoy = formatFecha(fechaHoy());
  return `
    <div class="pdf-header">
      <div>
        <div class="pdf-titulo">${finca?.nombre || 'Ganadería App'}</div>
        <div class="pdf-subtitulo">${subtitulo}</div>
      </div>
      <div style="text-align:right">
        <div style="font-family:'Playfair Display',serif;font-size:18px;font-weight:700;color:var(--tierra-dk)">${titulo}</div>
        <div style="font-size:12px;color:var(--gris-lt)">Generado: ${hoy}</div>
      </div>
    </div>`;
}

// ── INIT COMÚN DE CADA PÁGINA ─────────────────────────────────

async function initPagina(paginaId, rolesPermitidos) {
  const usuario = await protegerPagina(rolesPermitidos || ['admin','encargado','vaquero']);
  if (!usuario) return null;
  await inyectarNavegacion(paginaId);
  return usuario;
}
