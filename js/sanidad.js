// sanidad.js
let usuario, fincaId, animalesLista=[], todosEventos=[];
async function init(){
  usuario = await initPagina('sanidad'); if(!usuario)return;
  fincaId = usuario.finca_id;
  await Promise.all([cargarAnimales(), cargarEventos()]);
  renderPagina();
}
async function cargarAnimales(){
  const {data}=await db.from('animales').select('id,numero_arete,nombre,raza').eq('finca_id',fincaId).eq('estado','activo').order('numero_arete');
  animalesLista=data||[];
}
async function cargarEventos(){
  const {data}=await db.from('eventos_sanitarios')
    .select('id,tipo,producto,dosis,via_aplicacion,fecha,proximo_evento,costo,observaciones,animal:animal_id(id,numero_arete,nombre),veterinario:veterinario_id(nombre)')
    .eq('finca_id',fincaId).order('fecha',{ascending:false}).limit(300);
  todosEventos=data||[];
}
function renderPagina(){
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header">
      <div class="pagina-titulo"><h1>Sanidad</h1><p>Vacunas, tratamientos y alertas sanitarias</p></div>
      <div class="pagina-acciones">
        <button class="btn btn-secundario" onclick="exportarPDF()">📄 Exportar PDF</button>
        <button class="btn btn-primario" onclick="abrirModal()">+ Registrar evento</button>
      </div>
    </div>
    <div id="alertas-bloque"></div>
    <div class="filtros-bar">
      <div class="input-busqueda">
        <span class="input-busqueda-icono"><svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></span>
        <input type="text" id="buscar" placeholder="Buscar por arete, producto..." oninput="filtrar()"/>
      </div>
      <select class="filtro-select" id="filtro-tipo" onchange="filtrar()">
        <option value="">Todos los tipos</option>
        <option value="vacuna">Vacuna</option>
        <option value="desparasitacion">Desparasitación</option>
        <option value="tratamiento">Tratamiento</option>
        <option value="otro">Otro</option>
      </select>
    </div>
    <div class="tabla-wrapper">
      <table><thead><tr><th>Animal</th><th>Tipo</th><th>Producto</th><th>Dosis</th><th>Fecha</th><th>Próximo</th><th>Costo</th><th></th></tr></thead>
      <tbody id="tbody"></tbody></table>
    </div>`;
  cargarAlertas(); renderTabla(todosEventos);
}
async function cargarAlertas(){
  const {data}=await db.from('alertas_sanitarias').select('*').eq('finca_id',fincaId).order('dias_restantes').limit(5);
  const bloque=document.getElementById('alertas-bloque');
  if(!data||!data.length){bloque.innerHTML='';return;}
  bloque.innerHTML=`<div class="alerta alerta-aviso mb-2"><strong>⚠️ ${data.length} alerta(s) próxima(s):</strong> ${data.map(a=>`${a.animal_nombre||a.numero_arete} — ${a.producto||a.tipo} en <strong>${a.dias_restantes} día(s)</strong>`).join(' | ')}</div>`;
}
function filtrar(){
  const txt=document.getElementById('buscar')?.value.toLowerCase()||'';
  const tipo=document.getElementById('filtro-tipo')?.value||'';
  renderTabla(todosEventos.filter(e=>{
    const matchTxt=!txt||(e.animal?.numero_arete||'').toLowerCase().includes(txt)||(e.producto||'').toLowerCase().includes(txt);
    const matchTipo=!tipo||e.tipo===tipo;
    return matchTxt&&matchTipo;
  }));
}
function renderTabla(lista){
  const tbody=document.getElementById('tbody');if(!tbody)return;
  if(!lista.length){tbody.innerHTML=`<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icono">💉</div><h3>Sin eventos registrados</h3></div></td></tr>`;return;}
  const tipoIcono={vacuna:'💉',desparasitacion:'🔬',tratamiento:'🩺',cirugia:'⚕️',otro:'📋'};
  tbody.innerHTML=lista.map(e=>{
    const dias=e.proximo_evento?Math.ceil((new Date(e.proximo_evento)-new Date())/(1000*86400)):null;
    const venceBadge=dias!==null?(dias<0?'<span class="badge badge-rojo">Vencido</span>':dias<=15?`<span class="badge badge-amarillo">${dias}d</span>`:`<span style="font-size:13px">${formatFecha(e.proximo_evento)}</span>`):'—';
    return `<tr>
      <td><strong>${e.animal?.numero_arete||'—'}</strong>${e.animal?.nombre?`<br><span style="font-size:12px;color:var(--gris)">${e.animal.nombre}</span>`:''}</td>
      <td>${tipoIcono[e.tipo]||'📋'} <span style="text-transform:capitalize">${e.tipo}</span></td>
      <td><strong>${e.producto||'—'}</strong></td>
      <td style="font-size:13px">${e.dosis||'—'}</td>
      <td>${formatFecha(e.fecha)}</td>
      <td>${venceBadge}</td>
      <td>${e.costo?formatMoneda(e.costo):'—'}</td>
      <td><div class="td-acciones">
        <button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${e.id}')">${iconoEliminar()}</button>
      </div></td>
    </tr>`;
  }).join('');
}
function abrirModal(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`
    <div class="modal modal-lg">
      <div class="modal-header"><span class="modal-titulo">Registrar Evento Sanitario</span>
        <button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
      <div class="modal-body"><div class="form-grid">
        <div class="campo-grupo"><label class="campo-label">Animal *</label>
          <select class="campo-select" id="f-animal" required><option value="">Seleccionar...</option>
            ${animalesLista.map(a=>`<option value="${a.id}">${a.numero_arete}${a.nombre?` — ${a.nombre}`:''}</option>`).join('')}
          </select></div>
        <div class="campo-grupo"><label class="campo-label">Tipo *</label>
          <select class="campo-select" id="f-tipo" required>
            <option value="vacuna">Vacuna</option><option value="desparasitacion">Desparasitación</option>
            <option value="tratamiento">Tratamiento</option><option value="cirugia">Cirugía</option><option value="otro">Otro</option>
          </select></div>
        <div class="campo-grupo"><label class="campo-label">Producto</label><input class="campo-input" id="f-producto" placeholder="Ej: Aftosa, Ivermectina..."/></div>
        <div class="campo-grupo"><label class="campo-label">Dosis</label><input class="campo-input" id="f-dosis" placeholder="Ej: 2ml"/></div>
        <div class="campo-grupo"><label class="campo-label">Vía de aplicación</label>
          <select class="campo-select" id="f-via">
            <option value="">—</option><option value="inyectable">Inyectable</option><option value="oral">Oral</option><option value="topico">Tópico</option><option value="otro">Otro</option>
          </select></div>
        <div class="campo-grupo"><label class="campo-label">Fecha *</label><input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}" required/></div>
        <div class="campo-grupo"><label class="campo-label">Próximo evento</label><input class="campo-input" type="date" id="f-proximo"/></div>
        <div class="campo-grupo"><label class="campo-label">Costo (Bs)</label><input class="campo-input" type="number" step="0.01" id="f-costo" placeholder="0.00"/></div>
        <div class="campo-grupo form-grid-full"><label class="campo-label">Observaciones</label><textarea class="campo-textarea" id="f-obs" rows="2"></textarea></div>
      </div></div>
      <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Guardar evento</button></div>
    </div>`;
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const animal_id=document.getElementById('f-animal').value;
  const tipo=document.getElementById('f-tipo').value;
  const fecha=document.getElementById('f-fecha').value;
  if(!animal_id||!fecha){toast('Completa los campos requeridos','aviso');return;}
  const {error}=await db.from('eventos_sanitarios').insert([{
    animal_id,finca_id:fincaId,tipo,fecha,
    producto:document.getElementById('f-producto').value||null,
    dosis:document.getElementById('f-dosis').value||null,
    via_aplicacion:document.getElementById('f-via').value||null,
    proximo_evento:document.getElementById('f-proximo').value||null,
    costo:parseFloat(document.getElementById('f-costo').value)||null,
    observaciones:document.getElementById('f-obs').value||null,
    registrado_por:usuario.id,
  }]);
  if(error){toast(error.message,'error');return;}
  toast('Evento registrado ✅','exito');cerrarModal();
  await cargarEventos();renderTabla(todosEventos);
}
function eliminar(id){
  confirmar('¿Eliminar este evento sanitario?',async()=>{
    const {error}=await db.from('eventos_sanitarios').delete().eq('id',id);
    if(error){toast(error.message,'error');return;}
    toast('Eliminado','exito');await cargarEventos();renderTabla(todosEventos);
  });
}
function exportarPDF(){
  const html=`${pdfHeaderHTML('REGISTRO SANITARIO','Historial de vacunas y tratamientos',usuario.finca)}
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:16px">
      <thead><tr style="background:#f5efe0">${['Animal','Tipo','Producto','Dosis','Fecha','Próximo','Costo'].map(h=>`<th style="padding:8px 10px;text-align:left;font-size:10px;color:#6b6355;border-bottom:2px solid #4e2d0e">${h}</th>`).join('')}</tr></thead>
      <tbody>${todosEventos.slice(0,100).map(e=>`<tr style="border-bottom:1px solid #f0ede8">
        <td style="padding:6px 10px;font-weight:600">${e.animal?.numero_arete||'—'}</td>
        <td style="padding:6px 10px;text-transform:capitalize">${e.tipo}</td>
        <td style="padding:6px 10px">${e.producto||'—'}</td>
        <td style="padding:6px 10px">${e.dosis||'—'}</td>
        <td style="padding:6px 10px">${formatFecha(e.fecha)}</td>
        <td style="padding:6px 10px">${formatFecha(e.proximo_evento)}</td>
        <td style="padding:6px 10px">${e.costo?formatMoneda(e.costo):'—'}</td>
      </tr>`).join('')}</tbody>
    </table>
    <div class="pdf-footer"><span>Ganadería App</span><span>${formatFecha(fechaHoy())}</span></div>`;
  abrirModalPDF('Registro Sanitario',html);
}
document.addEventListener('DOMContentLoaded',init);
