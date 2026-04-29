let usuario,fincaId,todosPotreros=[];
async function init(){usuario=await initPagina('potreros');if(!usuario)return;fincaId=usuario.finca_id;await cargarPotreros();renderPagina();}
async function cargarPotreros(){
  const{data}=await db.from('potreros').select('*').eq('finca_id',fincaId).order('nombre');
  for(const p of(data||[])){const{count}=await db.from('animales').select('*',{count:'exact',head:true}).eq('potrero_id',p.id).eq('estado','activo');p.animales_actuales=count||0;}
  todosPotreros=data||[];
}
function renderPagina(){
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header"><div class="pagina-titulo"><h1>Potreros</h1><p>Gestión de lotes y carga animal</p></div>
    <div class="pagina-acciones"><button class="btn btn-primario" onclick="abrirModal()">+ Nuevo potrero</button></div></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px" id="grid-potreros">
    ${todosPotreros.map(p=>{
      const pct=p.capacidad_animales?Math.round((p.animales_actuales/p.capacidad_animales)*100):0;
      const color=pct>90?'var(--rojo)':pct>70?'var(--amarillo)':'var(--pasto)';
      const estadoBadge={disponible:'badge-verde',ocupado:'badge-tierra',en_descanso:'badge-amarillo',mantenimiento:'badge-rojo'};
      return `<div class="card"><div class="card-header"><span class="card-titulo">🌿 ${p.nombre}</span><span class="badge ${estadoBadge[p.estado]||'badge-gris'}">${p.estado.replace('_',' ')}</span></div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">
          <div><div style="font-size:11px;color:var(--gris);text-transform:uppercase">Hectáreas</div><div style="font-size:18px;font-weight:700">${p.hectareas||'—'}</div></div>
          <div><div style="font-size:11px;color:var(--gris);text-transform:uppercase">Pasto</div><div style="font-size:14px;font-weight:600">${p.tipo_pasto||'—'}</div></div>
        </div>
        <div style="margin-bottom:8px;font-size:13px;color:var(--gris)">Carga animal: <strong style="color:var(--carbon)">${p.animales_actuales}</strong> / ${p.capacidad_animales||'?'}</div>
        <div style="background:var(--crema-dk);border-radius:20px;height:8px;overflow:hidden">
          <div style="height:100%;width:${Math.min(pct,100)}%;background:${color};border-radius:20px;transition:width 0.3s"></div>
        </div>
        <div style="font-size:11px;color:var(--gris);margin-top:4px">${pct}% de capacidad</div>
      </div>
      <div class="card-footer" style="display:flex;gap:8px">
        <button class="btn btn-sm btn-secundario" style="flex:1" onclick="editarPotrero('${p.id}')">Editar</button>
        <button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${p.id}','${p.nombre}')">${iconoEliminar()}</button>
      </div></div>`;
    }).join('')||'<div class="empty-state"><div class="empty-state-icono">🌿</div><h3>Sin potreros</h3><p>Agrega el primer potrero</p></div>'}</div>`;
}
function abrirModal(p=null){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal"><div class="modal-header"><span class="modal-titulo">${p?'Editar':'Nuevo'} Potrero</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body"><div class="form-grid">
    <input type="hidden" id="f-id" value="${p?.id||''}"/>
    <div class="campo-grupo"><label class="campo-label">Nombre *</label><input class="campo-input" id="f-nombre" value="${p?.nombre||''}" required/></div>
    <div class="campo-grupo"><label class="campo-label">Hectáreas</label><input class="campo-input" type="number" step="0.1" id="f-ha" value="${p?.hectareas||''}"/></div>
    <div class="campo-grupo"><label class="campo-label">Tipo de pasto</label><input class="campo-input" id="f-pasto" value="${p?.tipo_pasto||''}" placeholder="Brachiaria, Marandú..."/></div>
    <div class="campo-grupo"><label class="campo-label">Capacidad (animales)</label><input class="campo-input" type="number" id="f-cap" value="${p?.capacidad_animales||''}"/></div>
    <div class="campo-grupo"><label class="campo-label">Estado</label><select class="campo-select" id="f-estado">
      <option value="disponible" ${p?.estado==='disponible'?'selected':''}>Disponible</option>
      <option value="ocupado" ${p?.estado==='ocupado'?'selected':''}>Ocupado</option>
      <option value="en_descanso" ${p?.estado==='en_descanso'?'selected':''}>En descanso</option>
      <option value="mantenimiento" ${p?.estado==='mantenimiento'?'selected':''}>Mantenimiento</option>
    </select></div>
    <div class="campo-grupo form-grid-full"><label class="campo-label">Notas</label><textarea class="campo-textarea" id="f-notas" rows="2">${p?.notas||''}</textarea></div>
  </div></div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Guardar</button></div></div>`;
}
function editarPotrero(id){abrirModal(todosPotreros.find(p=>p.id===id));}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const nombre=document.getElementById('f-nombre').value.trim();if(!nombre){toast('Nombre requerido','aviso');return;}
  const id=document.getElementById('f-id').value;
  const datos={finca_id:fincaId,nombre,hectareas:parseFloat(document.getElementById('f-ha').value)||null,tipo_pasto:document.getElementById('f-pasto').value||null,capacidad_animales:parseInt(document.getElementById('f-cap').value)||null,estado:document.getElementById('f-estado').value,notas:document.getElementById('f-notas').value||null};
  const{error}=id?await db.from('potreros').update(datos).eq('id',id):await db.from('potreros').insert([datos]);
  if(error){toast(error.message,'error');return;}
  toast(id?'Potrero actualizado ✅':'Potrero creado ✅','exito');cerrarModal();await cargarPotreros();renderPagina();
}
function eliminar(id,nombre){confirmar(`¿Eliminar el potrero <strong>${nombre}</strong>?`,async()=>{const{error}=await db.from('potreros').delete().eq('id',id);if(error){toast(error.message,'error');return;}toast('Eliminado','exito');await cargarPotreros();renderPagina();});}
document.addEventListener('DOMContentLoaded',init);
