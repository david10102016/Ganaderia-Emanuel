let usuario,fincaId,hembrasList=[],machosList=[];
async function init(){usuario=await initPagina('reproduccion',['admin','encargado']);if(!usuario)return;fincaId=usuario.finca_id;await Promise.all([cargarAnimales(),renderPagina()]);}
async function cargarAnimales(){
  const[{data:h},{data:m}]=await Promise.all([
    db.from('animales').select('id,numero_arete,nombre').eq('finca_id',fincaId).eq('sexo','hembra').eq('estado','activo').order('numero_arete'),
    db.from('animales').select('id,numero_arete,nombre').eq('finca_id',fincaId).eq('sexo','macho').eq('estado','activo').order('numero_arete'),
  ]);hembrasList=h||[];machosList=m||[];
}
async function renderPagina(){
  const{data}=await db.from('reproduccion')
    .select('id,tipo_monta,fecha_monta,fecha_parto_esperada,fecha_parto_real,resultado,observaciones,hembra:hembra_id(numero_arete,nombre),macho:macho_id(numero_arete),cria:cria_id(numero_arete)')
    .eq('finca_id',fincaId).order('fecha_parto_esperada',{ascending:false});
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header"><div class="pagina-titulo"><h1>Reproducción</h1><p>Montas, preñeces y partos</p></div>
    <div class="pagina-acciones"><button class="btn btn-primario" onclick="abrirModal()">+ Registrar monta</button></div></div>
    <div class="tabla-wrapper"><table><thead><tr><th>Hembra</th><th>Macho</th><th>Tipo</th><th>F. Monta</th><th>Parto esperado</th><th>Parto real</th><th>Resultado</th><th>Cría</th><th></th></tr></thead>
    <tbody>${(data||[]).map(r=>`<tr>
      <td><strong>${r.hembra?.numero_arete||'—'}</strong>${r.hembra?.nombre?`<br><small style="color:var(--gris)">${r.hembra.nombre}</small>`:''}</td>
      <td>${r.macho?.numero_arete||'—'}</td>
      <td style="text-transform:capitalize;font-size:13px">${(r.tipo_monta||'—').replace('_',' ')}</td>
      <td>${formatFecha(r.fecha_monta)}</td>
      <td>${formatFecha(r.fecha_parto_esperada)}</td>
      <td>${formatFecha(r.fecha_parto_real)}</td>
      <td>${badgeEstado(r.resultado||'pendiente')}</td>
      <td>${r.cria?.numero_arete||'—'}</td>
      <td><div class="td-acciones"><button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${r.id}')">${iconoEliminar()}</button></div></td>
    </tr>`).join('')||'<tr><td colspan="9"><div class="empty-state"><div class="empty-state-icono">🤰</div><h3>Sin registros</h3></div></td></tr>'}</tbody></table></div>`;
}
function abrirModal(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal"><div class="modal-header"><span class="modal-titulo">Registrar Monta</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body"><div class="form-grid">
    <div class="campo-grupo"><label class="campo-label">Hembra *</label><select class="campo-select" id="f-hembra" required><option value="">Seleccionar...</option>${hembrasList.map(a=>`<option value="${a.id}">${a.numero_arete}${a.nombre?` — ${a.nombre}`:''}</option>`).join('')}</select></div>
    <div class="campo-grupo"><label class="campo-label">Macho</label><select class="campo-select" id="f-macho"><option value="">—</option>${machosList.map(a=>`<option value="${a.id}">${a.numero_arete}</option>`).join('')}</select></div>
    <div class="campo-grupo"><label class="campo-label">Tipo de monta</label><select class="campo-select" id="f-tipo"><option value="natural">Natural</option><option value="inseminacion_artificial">Inseminación artificial</option><option value="transferencia_embrionaria">Transferencia embrionaria</option></select></div>
    <div class="campo-grupo"><label class="campo-label">Fecha monta</label><input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}"/></div>
    <div class="campo-grupo"><label class="campo-label">Parto esperado</label><input class="campo-input" type="date" id="f-parto"/></div>
    <div class="campo-grupo form-grid-full"><label class="campo-label">Observaciones</label><textarea class="campo-textarea" id="f-obs" rows="2"></textarea></div>
  </div></div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Guardar</button></div></div>`;
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const hembra_id=document.getElementById('f-hembra').value;const fecha=document.getElementById('f-fecha').value;
  if(!hembra_id){toast('Selecciona la hembra','aviso');return;}
  const{error}=await db.from('reproduccion').insert([{finca_id:fincaId,hembra_id,macho_id:document.getElementById('f-macho').value||null,tipo_monta:document.getElementById('f-tipo').value,fecha_monta:fecha||null,fecha_parto_esperada:document.getElementById('f-parto').value||null,resultado:'pendiente',observaciones:document.getElementById('f-obs').value||null,registrado_por:usuario.id}]);
  if(error){toast(error.message,'error');return;}
  toast('Monta registrada ✅','exito');cerrarModal();renderPagina();
}
function eliminar(id){confirmar('¿Eliminar este registro?',async()=>{await db.from('reproduccion').delete().eq('id',id);toast('Eliminado','exito');renderPagina();});}
document.addEventListener('DOMContentLoaded',init);
