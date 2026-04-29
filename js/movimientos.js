// movimientos.js
let usuario, fincaId, animalesLista=[], personasLista=[], contratosLista=[], todosMovs=[];
async function init(){
  usuario=await initPagina('movimientos',['admin','encargado']);if(!usuario)return;
  fincaId=usuario.finca_id;
  await Promise.all([cargarAnimales(),cargarPersonas(),cargarContratos(),cargarMovimientos()]);
  renderPagina();
}
async function cargarAnimales(){const{data}=await db.from('animales').select('id,numero_arete,nombre').eq('finca_id',fincaId).order('numero_arete');animalesLista=data||[];}
async function cargarPersonas(){const{data}=await db.from('personas').select('id,nombre,tipo').order('nombre');personasLista=data||[];}
async function cargarContratos(){const{data}=await db.from('contratos_partida').select('id,partidario:partidario_id(nombre)').eq('finca_id',fincaId).eq('estado','activo');contratosLista=data||[];}
async function cargarMovimientos(){
  const{data}=await db.from('movimientos')
    .select('id,tipo,fecha,origen,destino,peso_kg,precio,observaciones,animal:animal_id(numero_arete,nombre),persona:persona_id(nombre)')
    .eq('finca_id',fincaId).order('fecha',{ascending:false}).limit(200);
  todosMovs=data||[];
}
function renderPagina(){
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header">
      <div class="pagina-titulo"><h1>Movimientos</h1><p>Compras, ventas, traslados y bajas</p></div>
      <div class="pagina-acciones">
        <button class="btn btn-secundario" onclick="exportarPDF()">📄 Exportar PDF</button>
        <button class="btn btn-primario" onclick="abrirModal()">+ Nuevo movimiento</button>
      </div>
    </div>
    <div class="filtros-bar">
      <select class="filtro-select" id="filtro-tipo" onchange="filtrar()">
        <option value="">Todos los tipos</option>
        <option value="compra">Compra</option><option value="venta">Venta</option>
        <option value="traslado_entrada">Traslado entrada</option><option value="traslado_salida">Traslado salida</option>
        <option value="muerte">Muerte</option><option value="partida_entrada">Partida entrada</option><option value="partida_salida">Partida salida</option>
      </select>
      <input type="date" class="filtro-select" id="filtro-desde" onchange="filtrar()"/>
      <input type="date" class="filtro-select" id="filtro-hasta" onchange="filtrar()"/>
    </div>
    <div class="tabla-wrapper">
      <table><thead><tr><th>Tipo</th><th>Animal</th><th>Fecha</th><th>Origen/Destino</th><th>Peso</th><th>Precio</th><th>Persona</th><th></th></tr></thead>
      <tbody id="tbody"></tbody></table>
    </div>`;
  renderTabla(todosMovs);
}
function filtrar(){
  const tipo=document.getElementById('filtro-tipo')?.value||'';
  const desde=document.getElementById('filtro-desde')?.value||'';
  const hasta=document.getElementById('filtro-hasta')?.value||'';
  renderTabla(todosMovs.filter(m=>(!tipo||m.tipo===tipo)&&(!desde||m.fecha>=desde)&&(!hasta||m.fecha<=hasta)));
}
function renderTabla(lista){
  const tbody=document.getElementById('tbody');if(!tbody)return;
  const tipoLabel={compra:'🛒 Compra',venta:'💰 Venta',traslado_entrada:'↘️ Traslado entrada',traslado_salida:'↗️ Traslado salida',muerte:'💀 Muerte',nacimiento:'🍼 Nacimiento',partida_entrada:'📥 Partida entrada',partida_salida:'📤 Partida salida'};
  if(!lista.length){tbody.innerHTML=`<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icono">📦</div><h3>Sin movimientos</h3></div></td></tr>`;return;}
  tbody.innerHTML=lista.map(m=>`<tr>
    <td>${tipoLabel[m.tipo]||m.tipo}</td>
    <td><strong>${m.animal?.numero_arete||'—'}</strong>${m.animal?.nombre?`<br><span style="font-size:12px;color:var(--gris)">${m.animal.nombre}</span>`:''}</td>
    <td>${formatFecha(m.fecha)}</td>
    <td style="font-size:13px">${m.origen||''}${m.origen&&m.destino?' → ':''}${m.destino||''}</td>
    <td>${formatPeso(m.peso_kg)}</td>
    <td>${m.precio?formatMoneda(m.precio):'—'}</td>
    <td style="font-size:13px">${m.persona?.nombre||'—'}</td>
    <td><div class="td-acciones"><button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${m.id}')">${iconoEliminar()}</button></div></td>
  </tr>`).join('');
}
function abrirModal(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`
    <div class="modal modal-lg">
      <div class="modal-header"><span class="modal-titulo">Nuevo Movimiento</span>
        <button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
      <div class="modal-body"><div class="form-grid">
        <div class="campo-grupo"><label class="campo-label">Animal *</label>
          <select class="campo-select" id="f-animal" required><option value="">Seleccionar...</option>
            ${animalesLista.map(a=>`<option value="${a.id}">${a.numero_arete}${a.nombre?` — ${a.nombre}`:''}</option>`).join('')}
          </select></div>
        <div class="campo-grupo"><label class="campo-label">Tipo *</label>
          <select class="campo-select" id="f-tipo" required>
            <option value="compra">Compra</option><option value="venta">Venta</option>
            <option value="traslado_entrada">Traslado entrada</option><option value="traslado_salida">Traslado salida</option>
            <option value="muerte">Muerte</option><option value="partida_entrada">Partida entrada</option><option value="partida_salida">Partida salida</option>
          </select></div>
        <div class="campo-grupo"><label class="campo-label">Fecha *</label><input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}" required/></div>
        <div class="campo-grupo"><label class="campo-label">Origen</label><input class="campo-input" id="f-origen" placeholder="Ej: Finca X"/></div>
        <div class="campo-grupo"><label class="campo-label">Destino</label><input class="campo-input" id="f-destino" placeholder="Ej: Frigorífico Norte"/></div>
        <div class="campo-grupo"><label class="campo-label">Peso (kg)</label><input class="campo-input" type="number" step="0.1" id="f-peso" placeholder="0.0"/></div>
        <div class="campo-grupo"><label class="campo-label">Precio (Bs)</label><input class="campo-input" type="number" step="0.01" id="f-precio" placeholder="0.00"/></div>
        <div class="campo-grupo"><label class="campo-label">Comprador/Vendedor</label>
          <select class="campo-select" id="f-persona"><option value="">— ninguno —</option>
            ${personasLista.map(p=>`<option value="${p.id}">${p.nombre} (${p.tipo})</option>`).join('')}
          </select></div>
        <div class="campo-grupo form-grid-full"><label class="campo-label">Observaciones</label><textarea class="campo-textarea" id="f-obs" rows="2"></textarea></div>
      </div></div>
      <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Guardar</button></div>
    </div>`;
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const animal_id=document.getElementById('f-animal').value;
  const tipo=document.getElementById('f-tipo').value;
  const fecha=document.getElementById('f-fecha').value;
  if(!animal_id||!tipo||!fecha){toast('Completa los campos requeridos','aviso');return;}
  const{error}=await db.from('movimientos').insert([{
    animal_id,finca_id:fincaId,tipo,fecha,
    origen:document.getElementById('f-origen').value||null,
    destino:document.getElementById('f-destino').value||null,
    peso_kg:parseFloat(document.getElementById('f-peso').value)||null,
    precio:parseFloat(document.getElementById('f-precio').value)||null,
    persona_id:document.getElementById('f-persona').value||null,
    observaciones:document.getElementById('f-obs').value||null,
    registrado_por:usuario.id,
  }]);
  if(error){toast(error.message,'error');return;}
  // Si es venta o muerte, actualizar estado del animal
  if(tipo==='venta')await db.from('animales').update({estado:'vendido'}).eq('id',animal_id);
  if(tipo==='muerte')await db.from('animales').update({estado:'muerto'}).eq('id',animal_id);
  toast('Movimiento registrado ✅','exito');cerrarModal();
  await cargarMovimientos();renderTabla(todosMovs);
}
function eliminar(id){
  confirmar('¿Eliminar este movimiento?',async()=>{
    const{error}=await db.from('movimientos').delete().eq('id',id);
    if(error){toast(error.message,'error');return;}
    toast('Eliminado','exito');await cargarMovimientos();renderTabla(todosMovs);
  });
}
function exportarPDF(){
  const html=`${pdfHeaderHTML('MOVIMIENTOS','Registro de compras, ventas y traslados',usuario.finca)}
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:16px">
      <thead><tr style="background:#f5efe0">${['Tipo','Animal','Fecha','Origen','Destino','Peso','Precio'].map(h=>`<th style="padding:8px 10px;text-align:left;font-size:10px;color:#6b6355;border-bottom:2px solid #4e2d0e">${h}</th>`).join('')}</tr></thead>
      <tbody>${todosMovs.slice(0,100).map(m=>`<tr style="border-bottom:1px solid #f0ede8">
        <td style="padding:6px 10px;text-transform:capitalize">${m.tipo.replace('_',' ')}</td>
        <td style="padding:6px 10px;font-weight:600">${m.animal?.numero_arete||'—'}</td>
        <td style="padding:6px 10px">${formatFecha(m.fecha)}</td>
        <td style="padding:6px 10px">${m.origen||'—'}</td>
        <td style="padding:6px 10px">${m.destino||'—'}</td>
        <td style="padding:6px 10px">${formatPeso(m.peso_kg)}</td>
        <td style="padding:6px 10px">${m.precio?formatMoneda(m.precio):'—'}</td>
      </tr>`).join('')}</tbody>
    </table>
    <div class="pdf-footer"><span>Ganadería App</span><span>${formatFecha(fechaHoy())}</span></div>`;
  abrirModalPDF('Movimientos',html);
}
document.addEventListener('DOMContentLoaded',init);
