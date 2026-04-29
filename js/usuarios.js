let usuario,fincaId;
const MODULOS=['animales','pesajes','sanidad','reproduccion','movimientos','potreros','finanzas','partidas','reportes','configuraciones','usuarios'];
async function init(){usuario=await initPagina('usuarios',['admin']);if(!usuario)return;fincaId=usuario.finca_id;renderPagina();}
async function renderPagina(){
  // DEBUG: Mostrar usuario y rol actual
  document.getElementById('pagina').innerHTML = `
    <div style="background:#ffe9b3;padding:8px 16px;margin-bottom:10px;font-size:13px;border-radius:6px;color:#7a5a00">
      <b>DEBUG:</b> Usuario logueado: <b>${usuario?.persona?.nombre||'?'}</b> | Rol: <b>${usuario?.rol||'?'}</b> | UUID: <b>${usuario?.id||'?'}</b>
    </div>
  `;
  const{data}=await db.from('usuarios_app').select('id,rol,activo,persona:persona_id(nombre,email,telefono),created_at').eq('finca_id',fincaId).order('created_at');
  document.getElementById('pagina').innerHTML+=
    `<div class="pagina-header"><div class="pagina-titulo"><h1>Usuarios</h1><p>Gestión de accesos y permisos</p></div>
    <div class="pagina-acciones"><button class="btn btn-primario" onclick="abrirModalNuevo()">+ Nuevo usuario</button></div></div>
    <div class="tabla-wrapper"><table><thead><tr><th>Usuario</th><th>Email</th><th>Rol</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
    <tbody>${(data||[]).map(u=>`<tr>
      <td><strong>${u.persona?.nombre||'—'}</strong></td>
      <td style="font-size:13px">${u.persona?.email||'—'}</td>
      <td><span class="badge ${u.rol==='admin'?'badge-tierra':u.rol==='encargado'?'badge-pasto':u.rol==='vaquero'?'badge-azul':'badge-gris'}">${u.rol}</span></td>
      <td>${u.activo?'<span class="badge badge-verde">Activo</span>':'<span class="badge badge-rojo">Inactivo</span>'}</td>
      <td style="font-size:13px">${formatFecha(u.created_at?.split('T')[0])}</td>
      <td><div class="td-acciones">
        <button class="btn btn-sm btn-secundario" onclick="editarPermisos('${u.id}','${(u.persona?.nombre||'').replace(/'/g,"\\'")}','${u.rol}')">⚙️ Permisos</button>
        <button class="btn btn-sm ${u.activo?'btn-peligro':'btn-pasto'}" onclick="toggleActivo('${u.id}',${u.activo})">${u.activo?'Desactivar':'Activar'}</button>
      </div></td>
    </tr>`).join('')||'<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icono">👥</div><h3>Sin usuarios</h3></div></td></tr>'}</tbody></table></div>`;
}
async function editarPermisos(uid,nombre,rol){
  const{data:perms}=await db.from('permisos').select('*').eq('usuario_id',uid);
  const mapa={};(perms||[]).forEach(p=>mapa[p.modulo]=p);
  const cols=['Ver','Crear','Editar','Eliminar','Exportar'];
  const acciones=['puede_ver','puede_crear','puede_editar','puede_eliminar','puede_exportar'];
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal modal-lg"><div class="modal-header"><span class="modal-titulo">Permisos: ${nombre}</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body">
  ${rol==='admin'?`<div class="alerta alerta-info">El administrador tiene todos los permisos automáticamente.</div>`:`
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      <thead><tr style="background:var(--hueso)"><th style="padding:10px 12px;text-align:left">Módulo</th>${cols.map(c=>`<th style="padding:10px 12px;text-align:center">${c}</th>`).join('')}</tr></thead>
      <tbody>${MODULOS.map(m=>{const p=mapa[m]||{};return `<tr style="border-bottom:1px solid var(--crema-dk)">
        <td style="padding:10px 12px;font-weight:600;text-transform:capitalize">${m}</td>
        ${acciones.map(a=>`<td style="padding:10px 12px;text-align:center"><input type="checkbox" data-mod="${m}" data-acc="${a}" ${p[a]?'checked':''} style="width:16px;height:16px;cursor:pointer;accent-color:var(--tierra)"/></td>`).join('')}
      </tr>`;}).join('')}</tbody>
    </table>`}
  </div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cerrar</button>${rol!=='admin'?`<button class="btn btn-primario" onclick="guardarPermisos('${uid}')">Guardar permisos</button>`:''}</div></div>`;
}
async function guardarPermisos(uid){
  const checks=document.querySelectorAll('[data-mod]');
  const data={};
  checks.forEach(c=>{if(!data[c.dataset.mod])data[c.dataset.mod]={};data[c.dataset.mod][c.dataset.acc]=c.checked;});
  for(const[modulo,perms]of Object.entries(data)){
    await db.from('permisos').upsert([{usuario_id:uid,modulo,...perms}],{onConflict:'usuario_id,modulo'});
  }
  toast('Permisos guardados ✅','exito');cerrarModal();
}
async function toggleActivo(uid,activo){
  await db.from('usuarios_app').update({activo:!activo}).eq('id',uid);
  toast(activo?'Usuario desactivado':'Usuario activado','exito');renderPagina();
}
function abrirModalNuevo(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal modal-sm"><div class="modal-header"><span class="modal-titulo">Nuevo Usuario</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body">
    <div class="alerta alerta-info mb-2">El usuario recibirá un email para establecer su contraseña.</div>
    <div class="form-grid" style="grid-template-columns:1fr">
      <div class="campo-grupo"><label class="campo-label">Nombre completo *</label><input class="campo-input" id="f-nombre" required/></div>
      <div class="campo-grupo"><label class="campo-label">Email *</label><input class="campo-input" type="email" id="f-email" required/></div>
      <div class="campo-grupo"><label class="campo-label">Teléfono</label><input class="campo-input" id="f-tel" placeholder="Opcional"/></div>
      <div class="campo-grupo"><label class="campo-label">Rol *</label><select class="campo-select" id="f-rol">
        <option value="admin">Administrador</option>
        <option value="encargado">Encargado</option>
        <option value="vaquero">Vaquero</option>
        <option value="partidario">Partidario (solo lectura)</option>
      </select></div>
    </div>
  </div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="crearUsuario()">Crear usuario</button></div></div>`;
}
async function crearUsuario(){
  const nombre=document.getElementById('f-nombre').value.trim();const email=document.getElementById('f-email').value.trim();const rol=document.getElementById('f-rol').value;
  if(!nombre||!email){toast('Nombre y email son requeridos','aviso');return;}
  // 1. Crear persona
  const{data:persona,error:ep}=await db.from('personas').insert([{nombre,email,telefono:document.getElementById('f-tel').value||null,tipo:rol==='partidario'?'partidario':rol}]).select().single();
  if(ep){toast(ep.message,'error');return;}
  // 2. Invitar usuario via Admin API no disponible desde cliente — usar Edge Function
  toast('Usuario creado. Configura la Edge Function "crear-usuario" para enviar invitaciones por email. Ver README.','aviso');
  cerrarModal();renderPagina();
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
document.addEventListener('DOMContentLoaded',init);
