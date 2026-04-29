let usuario,fincaId;
async function init(){usuario=await initPagina('configuraciones',['admin']);if(!usuario)return;fincaId=usuario.finca_id;await renderPagina();}
async function renderPagina(){
  const[{data:finca},{data:alertas},{data:catalogos}]=await Promise.all([
    db.from('fincas').select('*').eq('id',fincaId).single(),
    db.from('configuracion_alertas').select('*').eq('finca_id',fincaId).single(),
    db.from('catalogos').select('*').eq('finca_id',fincaId).order('tipo').order('valor'),
  ]);
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header"><div class="pagina-titulo"><h1>Configuraciones</h1><p>Ajusta el sistema sin necesitar al programador</p></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">

      <!-- Mi finca -->
      <div class="card"><div class="card-header"><span class="card-titulo">🏠 Mi Finca</span></div>
      <div class="card-body"><div class="form-grid" style="grid-template-columns:1fr">
        <div class="campo-grupo"><label class="campo-label">Nombre</label><input class="campo-input" id="c-nombre" value="${finca?.nombre||''}"/></div>
        <div class="campo-grupo"><label class="campo-label">Ubicación</label><input class="campo-input" id="c-ubic" value="${finca?.ubicacion||''}"/></div>
        <div class="campo-grupo"><label class="campo-label">Departamento</label><input class="campo-input" id="c-depto" value="${finca?.departamento||''}"/></div>
        <div class="campo-grupo"><label class="campo-label">Hectáreas</label><input class="campo-input" type="number" id="c-ha" value="${finca?.hectareas||''}"/></div>
        <div class="campo-grupo"><label class="campo-label">Moneda</label><select class="campo-select" id="c-moneda"><option value="Bs" ${finca?.moneda==='Bs'?'selected':''}>Bolivianos (Bs)</option><option value="USD" ${finca?.moneda==='USD'?'selected':''}>Dólares (USD)</option></select></div>
      </div></div>
      <div class="card-footer"><button class="btn btn-primario" onclick="guardarFinca()">Guardar cambios</button></div></div>

      <!-- Alertas -->
      <div class="card"><div class="card-header"><span class="card-titulo">🔔 Alertas</span></div>
      <div class="card-body"><div class="form-grid" style="grid-template-columns:1fr">
        <div class="campo-grupo"><label class="campo-label">Días antes para alerta de vacuna</label><input class="campo-input" type="number" id="a-vacuna" value="${alertas?.dias_alerta_vacuna||15}"/></div>
        <div class="campo-grupo"><label class="campo-label">Días antes para alerta de parto</label><input class="campo-input" type="number" id="a-parto" value="${alertas?.dias_alerta_parto||10}"/></div>
        <div class="campo-grupo"><label class="campo-label">Email de notificaciones</label><input class="campo-input" type="email" id="a-email" value="${alertas?.email_notificaciones||''}"/></div>
        <div class="campo-grupo"><label class="campo-label">Alertas activas</label>
          <select class="campo-select" id="a-activo"><option value="true" ${alertas?.alertas_activas?'selected':''}>Sí, activadas</option><option value="false" ${!alertas?.alertas_activas?'selected':''}>No</option></select></div>
      </div></div>
      <div class="card-footer"><button class="btn btn-primario" onclick="guardarAlertas()">Guardar alertas</button></div></div>

      <!-- Catálogos -->
      <div class="card" style="grid-column:1/-1"><div class="card-header"><span class="card-titulo">📋 Catálogos (listas desplegables)</span><button class="btn btn-sm btn-primario" onclick="abrirModalCat()">+ Agregar</button></div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px">
          ${['raza','tipo_pasto','producto_veterinario','categoria_gasto','motivo_baja'].map(tipo=>`
            <div><div style="font-size:11px;font-weight:700;color:var(--gris);text-transform:uppercase;margin-bottom:8px">${tipo.replace('_',' ')}</div>
            ${(catalogos||[]).filter(c=>c.tipo===tipo).map(c=>`
              <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:var(--hueso);border-radius:6px;margin-bottom:4px;font-size:13px">
                <span>${c.valor}</span>
                <button class="btn btn-sm btn-peligro btn-icon" style="padding:3px 5px" onclick="eliminarCat('${c.id}')">${iconoEliminar()}</button>
              </div>`).join('')||'<div style="font-size:12px;color:var(--gris-lt);padding:6px">Sin entradas</div>'}
            </div>`).join('')}
        </div>
      </div></div>

    </div>`;
}
async function guardarFinca(){
  const{error}=await db.from('fincas').update({nombre:document.getElementById('c-nombre').value,ubicacion:document.getElementById('c-ubic').value,departamento:document.getElementById('c-depto').value,hectareas:parseFloat(document.getElementById('c-ha').value)||null,moneda:document.getElementById('c-moneda').value}).eq('id',fincaId);
  if(error){toast(error.message,'error');return;}
  toast('Finca actualizada ✅','exito');
}
async function guardarAlertas(){
  const datos={finca_id:fincaId,dias_alerta_vacuna:parseInt(document.getElementById('a-vacuna').value)||15,dias_alerta_parto:parseInt(document.getElementById('a-parto').value)||10,email_notificaciones:document.getElementById('a-email').value||null,alertas_activas:document.getElementById('a-activo').value==='true'};
  const{error}=await db.from('configuracion_alertas').upsert([datos],{onConflict:'finca_id'});
  if(error){toast(error.message,'error');return;}
  toast('Alertas guardadas ✅','exito');
}
function abrirModalCat(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal modal-sm"><div class="modal-header"><span class="modal-titulo">Agregar al catálogo</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body"><div class="form-grid" style="grid-template-columns:1fr">
    <div class="campo-grupo"><label class="campo-label">Tipo</label><select class="campo-select" id="f-tipo">
      <option value="raza">Raza</option><option value="tipo_pasto">Tipo de pasto</option>
      <option value="producto_veterinario">Producto veterinario</option><option value="categoria_gasto">Categoría de gasto</option><option value="motivo_baja">Motivo de baja</option>
    </select></div>
    <div class="campo-grupo"><label class="campo-label">Valor *</label><input class="campo-input" id="f-valor" required/></div>
  </div></div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardarCat()">Agregar</button></div></div>`;
}
async function guardarCat(){
  const tipo=document.getElementById('f-tipo').value;const valor=document.getElementById('f-valor').value.trim();
  if(!valor){toast('Ingresa un valor','aviso');return;}
  const{error}=await db.from('catalogos').insert([{finca_id:fincaId,tipo,valor}]);
  if(error){toast(error.message,'error');return;}
  toast('Agregado ✅','exito');cerrarModal();renderPagina();
}
function eliminarCat(id){confirmar('¿Eliminar esta entrada?',async()=>{await db.from('catalogos').delete().eq('id',id);toast('Eliminado','exito');renderPagina();});}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
document.addEventListener('DOMContentLoaded',init);
