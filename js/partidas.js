let usuario,fincaId,personasList=[];
async function init(){usuario=await initPagina('partidas',['admin','encargado']);if(!usuario)return;fincaId=usuario.finca_id;const{data}=await db.from('personas').select('id,nombre,tipo').order('nombre');personasList=data||[];renderPagina();}
async function renderPagina(){
  const{data}=await db.from('contratos_partida')
    .select('id,fecha_inicio,fecha_fin,porcentaje_propietario,porcentaje_partidario,que_se_reparte,estado,condiciones,propietario_ganado:propietario_ganado_id(nombre),partidario:partidario_id(nombre)')
    .eq('finca_id',fincaId).order('fecha_inicio',{ascending:false});
  document.getElementById('pagina').innerHTML=`
    <div class="pagina-header"><div class="pagina-titulo"><h1>Partidas</h1><p>Contratos de cría a la partida</p></div>
    <div class="pagina-acciones"><button class="btn btn-primario" onclick="abrirModal()">+ Nuevo contrato</button></div></div>
    <div style="display:grid;gap:16px">${(data||[]).map(c=>`
      <div class="card"><div class="card-header">
        <div><span class="card-titulo">🤝 ${c.propietario_ganado?.nombre||'?'} → ${c.partidario?.nombre||'?'}</span>
        <div style="font-size:12px;color:var(--gris);margin-top:2px">Inicio: ${formatFecha(c.fecha_inicio)}${c.fecha_fin?` · Fin: ${formatFecha(c.fecha_fin)}`:''}</div></div>
        ${badgeEstado(c.estado==='activo'?'activo':c.estado)}
      </div>
      <div class="card-body" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px">
        <div><div style="font-size:11px;color:var(--gris);text-transform:uppercase">Propietario recibe</div><div style="font-size:22px;font-weight:700;color:var(--tierra-dk)">${c.porcentaje_propietario}%</div></div>
        <div><div style="font-size:11px;color:var(--gris);text-transform:uppercase">Partidario recibe</div><div style="font-size:22px;font-weight:700;color:var(--pasto)">${c.porcentaje_partidario}%</div></div>
        <div><div style="font-size:11px;color:var(--gris);text-transform:uppercase">Se reparte</div><div style="font-size:16px;font-weight:600;text-transform:capitalize">${c.que_se_reparte}</div></div>
      </div>
      <div class="card-footer" style="display:flex;gap:8px">
        <button class="btn btn-sm btn-secundario" onclick="verAnimales('${c.id}','${(c.partidario?.nombre||'').replace(/'/g,"\\'")}')">Ver animales</button>
        <button class="btn btn-sm btn-secundario" onclick="verContratoPDF('${c.id}')">📄 Contrato PDF</button>
        ${c.estado==='activo'?`<button class="btn btn-sm btn-pasto" onclick="liquidar('${c.id}')">💰 Liquidar</button>`:''}
      </div></div>`).join('')||'<div class="empty-state"><div class="empty-state-icono">🤝</div><h3>Sin contratos</h3><p>Crea el primer contrato de partida</p></div>'}</div>`;
}
async function verAnimales(contratoId,nombre){
  const{data}=await db.from('animales_con_peso').select('*').eq('contrato_partida_id',contratoId).order('numero_arete');
  const html=`${pdfHeaderHTML('ANIMALES EN PARTIDA',`Partidario: ${nombre}`,usuario.finca)}
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:16px">
      <thead><tr style="background:#f5efe0">${['Arete','Raza','Sexo','Peso Entrada','Peso Actual','Peso Venta','Ganancia Kg','Estado'].map(h=>`<th style="padding:8px 10px;text-align:left;font-size:10px;color:#6b6355;border-bottom:2px solid #4e2d0e">${h}</th>`).join('')}</tr></thead>
      <tbody>${(data||[]).map(a=>{const gan=a.peso_actual_kg&&a.peso_entrada_kg?parseFloat(a.peso_actual_kg)-parseFloat(a.peso_entrada_kg):null;
        return `<tr style="border-bottom:1px solid #f0ede8">
          <td style="padding:6px 10px;font-weight:700">${a.numero_arete||'—'}</td>
          <td style="padding:6px 10px">${a.raza||'—'}</td>
          <td style="padding:6px 10px">${a.sexo==='macho'?'♂':'♀'}</td>
          <td style="padding:6px 10px">${formatPeso(a.peso_entrada_kg)}</td>
          <td style="padding:6px 10px;font-weight:600">${a.estado==='vendido'?'—':formatPeso(a.peso_actual_kg)}</td>
          <td style="padding:6px 10px;font-weight:600">${a.estado==='vendido'?formatPeso(a.peso_venta_kg):'—'}</td>
          <td style="padding:6px 10px;color:${gan>=0?'#2e7d4f':'#c0392b'}">${gan!==null?(gan>=0?'+':'')+formatPeso(gan):'—'}</td>
          <td style="padding:6px 10px;text-transform:capitalize">${a.estado}</td>
        </tr>`}).join('')}</tbody>
    </table><div class="pdf-footer"><span>Ganadería App</span><span>${formatFecha(fechaHoy())}</span></div>`;
  abrirModalPDF(`Animales — ${nombre}`,html);
}
async function verContratoPDF(id){
  const{data:c}=await db.from('contratos_partida').select('*,propietario_ganado:propietario_ganado_id(nombre,ci_nit,telefono),partidario:partidario_id(nombre,ci_nit,telefono)').eq('id',id).single();
  const{data:anim}=await db.from('animales').select('numero_arete,raza,sexo,peso_entrada_kg').eq('contrato_partida_id',id);
  const html=`${pdfHeaderHTML('CONTRATO DE PARTIDA',`Ref: ${id.slice(0,8).toUpperCase()}`,usuario.finca)}
    <div style="margin-top:16px;font-size:14px;line-height:2;color:var(--carbon)">
      <p>Entre el propietario del ganado <strong>${c.propietario_ganado?.nombre||'_______________'}</strong> (CI: ${c.propietario_ganado?.ci_nit||'___________'}) y el partidario <strong>${c.partidario?.nombre||'_______________'}</strong> (CI: ${c.partidario?.ci_nit||'___________'}), se acuerda la cría de ganado a la partida bajo las siguientes condiciones:</p>
      <br>
      <p>• <strong>Porcentaje del propietario:</strong> ${c.porcentaje_propietario}%</p>
      <p>• <strong>Porcentaje del partidario:</strong> ${c.porcentaje_partidario}%</p>
      <p>• <strong>Se reparte:</strong> ${c.que_se_reparte}</p>
      <p>• <strong>Fecha de inicio:</strong> ${formatFecha(c.fecha_inicio)}</p>
      ${c.condiciones?`<p>• <strong>Condiciones:</strong> ${c.condiciones}</p>`:''}
    </div>
    <div class="pdf-seccion-titulo" style="margin-top:20px">Animales entregados</div>
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      <thead><tr style="background:#f5efe0"><th style="padding:8px 10px;text-align:left;font-size:11px;border-bottom:1px solid #e8dcc8">Arete</th><th style="padding:8px 10px;text-align:left;font-size:11px;border-bottom:1px solid #e8dcc8">Raza</th><th style="padding:8px 10px;text-align:left;font-size:11px;border-bottom:1px solid #e8dcc8">Sexo</th><th style="padding:8px 10px;text-align:left;font-size:11px;border-bottom:1px solid #e8dcc8">Peso entrada</th></tr></thead>
      <tbody>${(anim||[]).map(a=>`<tr style="border-bottom:1px solid #f0ede8"><td style="padding:6px 10px;font-weight:700">${a.numero_arete||'—'}</td><td style="padding:6px 10px">${a.raza||'—'}</td><td style="padding:6px 10px">${a.sexo==='macho'?'♂ Macho':'♀ Hembra'}</td><td style="padding:6px 10px">${formatPeso(a.peso_entrada_kg)}</td></tr>`).join('')}</tbody>
    </table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:50px">
      <div style="border-top:1px solid #4e2d0e;padding-top:8px;text-align:center;font-size:13px"><strong>${c.propietario_ganado?.nombre}</strong><br>Propietario del ganado</div>
      <div style="border-top:1px solid #4e2d0e;padding-top:8px;text-align:center;font-size:13px"><strong>${c.partidario?.nombre}</strong><br>Partidario</div>
    </div>`;
  abrirModalPDF('Contrato de Partida',html);
}
function liquidar(id){confirmar('¿Liquidar y cerrar este contrato? Se marcará como liquidado.',async()=>{await db.from('contratos_partida').update({estado:'liquidado'}).eq('id',id);toast('Contrato liquidado ✅','exito');renderPagina();});}
function abrirModal(){
  document.getElementById('modal-overlay').className='modal-overlay';
  document.getElementById('modal-overlay').innerHTML=`<div class="modal modal-lg"><div class="modal-header"><span class="modal-titulo">Nuevo Contrato de Partida</span><button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button></div>
  <div class="modal-body"><div class="form-grid">
    <div class="campo-grupo"><label class="campo-label">Propietario del ganado *</label><select class="campo-select" id="f-prop" required><option value="">Seleccionar...</option>${personasList.map(p=>`<option value="${p.id}">${p.nombre} (${p.tipo})</option>`).join('')}</select></div>
    <div class="campo-grupo"><label class="campo-label">Partidario *</label><select class="campo-select" id="f-part" required><option value="">Seleccionar...</option>${personasList.filter(p=>p.tipo==='partidario'||p.tipo==='otro').map(p=>`<option value="${p.id}">${p.nombre}</option>`).join('')}</select></div>
    <div class="campo-grupo"><label class="campo-label">Fecha inicio *</label><input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}" required/></div>
    <div class="campo-grupo"><label class="campo-label">Fecha fin (opcional)</label><input class="campo-input" type="date" id="f-fin"/></div>
    <div class="campo-grupo"><label class="campo-label">% Propietario *</label><input class="campo-input" type="number" id="f-pct-prop" value="50" min="0" max="100" required oninput="document.getElementById('f-pct-part').value=100-this.value"/></div>
    <div class="campo-grupo"><label class="campo-label">% Partidario *</label><input class="campo-input" type="number" id="f-pct-part" value="50" min="0" max="100" required oninput="document.getElementById('f-pct-prop').value=100-this.value"/></div>
    <div class="campo-grupo"><label class="campo-label">Se reparte</label><select class="campo-select" id="f-reparte"><option value="ambos">Crías y ventas</option><option value="crias">Solo crías</option><option value="venta">Solo ventas</option></select></div>
    <div class="campo-grupo form-grid-full"><label class="campo-label">Condiciones adicionales</label><textarea class="campo-textarea" id="f-cond" rows="3" placeholder="Ej: El partidario corre con gastos de pasto..."></textarea></div>
  </div></div>
  <div class="modal-footer"><button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button><button class="btn btn-primario" onclick="guardar()">Crear contrato</button></div></div>`;
}
function cerrarModal(){document.getElementById('modal-overlay').className='modal-overlay oculto';document.getElementById('modal-overlay').innerHTML='';}
async function guardar(){
  const prop=document.getElementById('f-prop').value;const part=document.getElementById('f-part').value;const fecha=document.getElementById('f-fecha').value;const pp=parseFloat(document.getElementById('f-pct-prop').value);const pa=parseFloat(document.getElementById('f-pct-part').value);
  if(!prop||!part||!fecha){toast('Completa los campos requeridos','aviso');return;}
  if(pp+pa!==100){toast('Los porcentajes deben sumar 100%','aviso');return;}
  const{error}=await db.from('contratos_partida').insert([{finca_id:fincaId,propietario_ganado_id:prop,partidario_id:part,fecha_inicio:fecha,fecha_fin:document.getElementById('f-fin').value||null,porcentaje_propietario:pp,porcentaje_partidario:pa,que_se_reparte:document.getElementById('f-reparte').value,condiciones:document.getElementById('f-cond').value||null,estado:'activo'}]);
  if(error){toast(error.message,'error');return;}
  toast('Contrato creado ✅','exito');cerrarModal();renderPagina();
}
document.addEventListener('DOMContentLoaded',init);
