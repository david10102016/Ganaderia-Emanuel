let usuario,fincaId,todosFinanzas=[];
async function init(){usuario=await initPagina('finanzas',['admin','encargado']);if(!usuario)return;fincaId=usuario.finca_id;await cargarFinanzas();renderPagina();}
async function cargarFinanzas(){const{data}=await db.from('finanzas').select('*').eq('finca_id',fincaId).order('fecha',{ascending:false}).limit(300);todosFinanzas=data||[];}
function renderPagina(){
  const ing=todosFinanzas.filter(f=>f.tipo==='ingreso').reduce((s,f)=>s+parseFloat(f.monto),0);
  const gas=todosFinanzas.filter(f=>f.tipo==='gasto').reduce((s,f)=>s+parseFloat(f.monto),0);
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header"><div class="pagina-titulo"><h1>Finanzas</h1><p>Gastos e ingresos del rancho</p></div>
    <div class="pagina-acciones"><button class="btn btn-secundario" onclick="exportarPDF()">📄 Exportar PDF</button><button class="btn btn-primario" onclick="abrirModal()">+ Registrar</button></div></div>
    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat-card"><div class="stat-icono stat-icono-pasto">📈</div><div class="stat-info"><div class="stat-valor" style="color:var(--verde)">${formatMoneda(ing)}</div><div class="stat-label">Total ingresos</div></div></div>
      <div class="stat-card"><div class="stat-icono stat-icono-rojo">📉</div><div class="stat-info"><div class="stat-valor" style="color:var(--rojo)">${formatMoneda(gas)}</div><div class="stat-label">Total gastos</div></div></div>
      <div class="stat-card"><div class="stat-icono stat-icono-tierra">💰</div><div class="stat-info"><div class="stat-valor" style="color:${ing-gas>=0?'var(--verde)':'var(--rojo)'}">${formatMoneda(ing-gas)}</div><div class="stat-label">Balance</div></div></div>
    </div>
    <div class="filtros-bar">
      <select class="filtro-select" id="filtro-tipo" onchange="filtrar()"><option value="">Todos</option><option value="ingreso">Ingresos</option><option value="gasto">Gastos</option></select>
      <input type="date" class="filtro-select" id="filtro-desde" onchange="filtrar()"/>
      <input type="date" class="filtro-select" id="filtro-hasta" onchange="filtrar()"/>
    </div>
    <div class="tabla-wrapper"><table><thead><tr><th>Tipo</th><th>Categoría</th><th>Fecha</th><th>Descripción</th><th>Monto</th><th></th></tr></thead><tbody id="tbody"></tbody></table></div>`;
  renderTabla(todosFinanzas);
}
function filtrar(){
  const tipo=document.getElementById('filtro-tipo')?.value||'';
  const desde=document.getElementById('filtro-desde')?.value||'';
  const hasta=document.getElementById('filtro-hasta')?.value||'';
  renderTabla(todosFinanzas.filter(f=>(!tipo||f.tipo===tipo)&&(!desde||f.fecha>=desde)&&(!hasta||f.fecha<=hasta)));
}
function renderTabla(lista){
  const tbody=document.getElementById('tbody');if(!tbody)return;
  if(!lista.length){tbody.innerHTML=`<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icono">💰</div><h3>Sin registros</h3></div></td></tr>`;return;}
  tbody.innerHTML=lista.map(f=>`<tr>
    <td>${f.tipo==='ingreso'?'<span class="badge badge-verde">↑ Ingreso</span>':'<span class="badge badge-rojo">↓ Gasto</span>'}</td>
    <td>${f.categoria||'—'}</td><td>${formatFecha(f.fecha)}</td>
    <td style="font-size:13px">${f.descripcion||'—'}</td>
    <td><strong style="color:${f.tipo==='ingreso'?'var(--verde)':'var(--rojo)'}">${formatMoneda(f.monto)}</strong></td>
    <td><div class="td-acciones"><button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${f.id}')">${iconoEliminar()}</button></div></td>
  </tr>`).join('');
}
function abrirModal(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal"><div class="modal-header"><span class="modal-titulo">Registrar Movimiento Financiero</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body"><div class="form-grid">
    <div class="campo-grupo"><label class="campo-label">Tipo *</label><select class="campo-select" id="f-tipo" required><option value="gasto">Gasto</option><option value="ingreso">Ingreso</option></select></div>
    <div class="campo-grupo"><label class="campo-label">Categoría *</label><input class="campo-input" id="f-cat" list="cats-list" placeholder="Ej: Sanidad, Venta..." required/><datalist id="cats-list"><option>Sanidad/Veterinaria</option><option>Mano de obra</option><option>Alimentación/Pasto</option><option>Combustible/Transporte</option><option>Infraestructura</option><option>Venta de animales</option><option>Compra de animales</option></datalist></div>
    <div class="campo-grupo"><label class="campo-label">Monto (Bs) *</label><input class="campo-input" type="number" step="0.01" id="f-monto" required/></div>
    <div class="campo-grupo"><label class="campo-label">Fecha *</label><input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}" required/></div>
    <div class="campo-grupo form-grid-full"><label class="campo-label">Descripción</label><textarea class="campo-textarea" id="f-desc" rows="2"></textarea></div>
  </div></div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Guardar</button></div></div>`;
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const tipo=document.getElementById('f-tipo').value;const categoria=document.getElementById('f-cat').value.trim();const monto=parseFloat(document.getElementById('f-monto').value);const fecha=document.getElementById('f-fecha').value;
  if(!categoria||isNaN(monto)||!fecha){toast('Completa los campos requeridos','aviso');return;}
  const{error}=await db.from('finanzas').insert([{finca_id:fincaId,tipo,categoria,monto,fecha,descripcion:document.getElementById('f-desc').value||null,registrado_por:usuario.id}]);
  if(error){toast(error.message,'error');return;}
  toast('Registrado ✅','exito');cerrarModal();await cargarFinanzas();renderPagina();
}
function eliminar(id){confirmar('¿Eliminar este registro?',async()=>{await db.from('finanzas').delete().eq('id',id);toast('Eliminado','exito');await cargarFinanzas();renderPagina();});}
function exportarPDF(){
  const html=`${pdfHeaderHTML('REPORTE FINANCIERO','Gastos e ingresos',usuario.finca)}
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:16px">
      <thead><tr style="background:#f5efe0">${['Tipo','Categoría','Fecha','Descripción','Monto'].map(h=>`<th style="padding:8px 10px;text-align:left;font-size:10px;color:#6b6355;border-bottom:2px solid #4e2d0e">${h}</th>`).join('')}</tr></thead>
      <tbody>${todosFinanzas.slice(0,150).map(f=>`<tr style="border-bottom:1px solid #f0ede8">
        <td style="padding:6px 10px;font-weight:600;color:${f.tipo==='ingreso'?'#2e7d4f':'#c0392b'}">${f.tipo==='ingreso'?'↑ Ingreso':'↓ Gasto'}</td>
        <td style="padding:6px 10px">${f.categoria}</td><td style="padding:6px 10px">${formatFecha(f.fecha)}</td>
        <td style="padding:6px 10px">${f.descripcion||'—'}</td>
        <td style="padding:6px 10px;font-weight:700">${formatMoneda(f.monto)}</td>
      </tr>`).join('')}</tbody>
    </table><div class="pdf-footer"><span>Ganadería App</span><span>${formatFecha(fechaHoy())}</span></div>`;
  abrirModalPDF('Reporte Financiero',html);
}
document.addEventListener('DOMContentLoaded',init);
