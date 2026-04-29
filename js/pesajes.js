// ============================================================
// pesajes.js
// ============================================================
let usuario, fincaId;
let todosPesajes = [], animalesLista = [];

async function init() {
  usuario = await initPagina('pesajes');
  if (!usuario) return;
  fincaId = usuario.finca_id;
  await Promise.all([cargarAnimalesSelect(), cargarPesajes()]);
  renderPagina();
}

function renderPagina() {
  document.getElementById('pagina').innerHTML = `
    <div class="pagina-header">
      <div class="pagina-titulo"><h1>Pesajes</h1><p>Registro y seguimiento de pesos</p></div>
      <div class="pagina-acciones">
        <button class="btn btn-secundario" onclick="exportarPDF()">📄 Exportar PDF</button>
        <button class="btn btn-primario" onclick="abrirModal()">+ Registrar pesaje</button>
      </div>
    </div>
    <div class="filtros-bar">
      <div class="input-busqueda">
        <span class="input-busqueda-icono"><svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></span>
        <input type="text" id="buscar" placeholder="Buscar por arete o nombre..." oninput="filtrar()"/>
      </div>
      <input type="date" class="filtro-select" id="filtro-desde" onchange="filtrar()" placeholder="Desde"/>
      <input type="date" class="filtro-select" id="filtro-hasta" onchange="filtrar()"/>
    </div>
    <div class="tabla-wrapper">
      <table>
        <thead><tr><th>Animal</th><th>Raza</th><th>Fecha</th><th>Peso</th><th>Peso anterior</th><th>Ganancia</th><th>Observaciones</th><th></th></tr></thead>
        <tbody id="tbody"></tbody>
      </table>
    </div>`;
  renderTabla(todosPesajes);
}

async function cargarAnimalesSelect() {
  const { data } = await db.from('animales').select('id,numero_arete,nombre,raza').eq('finca_id', fincaId).eq('estado','activo').order('numero_arete');
  animalesLista = data || [];
}

async function cargarPesajes() {
  const { data } = await db.from('pesajes')
    .select('id,fecha,peso_kg,observaciones,animal:animal_id(id,numero_arete,nombre,raza)')
    .eq('finca_id', fincaId).order('fecha',{ascending:false}).limit(200);
  todosPesajes = data || [];
}

function filtrar() {
  const txt   = document.getElementById('buscar')?.value.toLowerCase() || '';
  const desde = document.getElementById('filtro-desde')?.value || '';
  const hasta = document.getElementById('filtro-hasta')?.value || '';
  const f = todosPesajes.filter(p => {
    const a = p.animal;
    const matchTxt  = !txt || (a?.numero_arete||'').toLowerCase().includes(txt) || (a?.nombre||'').toLowerCase().includes(txt);
    const matchDes  = !desde || p.fecha >= desde;
    const matchHas  = !hasta || p.fecha <= hasta;
    return matchTxt && matchDes && matchHas;
  });
  renderTabla(f);
}

function renderTabla(lista) {
  const tbody = document.getElementById('tbody');
  if (!tbody) return;
  if (!lista.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icono">⚖️</div><h3>Sin pesajes</h3><p>Registra el primer pesaje</p></div></td></tr>`;
    return;
  }
  // Calcular peso anterior por animal
  const pesoPrev = {};
  [...todosPesajes].reverse().forEach(p => { if(p.animal?.id) pesoPrev[p.animal.id] = p.peso_kg; });

  tbody.innerHTML = lista.map((p,i,arr) => {
    const prev = arr[i+1]?.animal?.id === p.animal?.id ? arr[i+1].peso_kg : null;
    const gan  = prev !== null && prev !== undefined ? parseFloat(p.peso_kg) - parseFloat(prev) : null;
    return `<tr>
      <td><strong>${p.animal?.numero_arete||'—'}</strong> ${p.animal?.nombre?`<br><span style="font-size:12px;color:var(--gris)">${p.animal.nombre}</span>`:''}</td>
      <td>${p.animal?.raza||'—'}</td>
      <td>${formatFecha(p.fecha)}</td>
      <td><strong>${formatPeso(p.peso_kg)}</strong></td>
      <td>${prev!==null&&prev!==undefined?formatPeso(prev):'—'}</td>
      <td>${gan!==null?`<span style="color:${gan>=0?'var(--verde)':'var(--rojo)'};font-weight:600">${gan>=0?'+':''}${formatPeso(Math.abs(gan))}</span>`:'—'}</td>
      <td style="font-size:13px;color:var(--gris)">${p.observaciones||'—'}</td>
      <td><div class="td-acciones">
        <button class="btn btn-sm btn-peligro btn-icon" onclick="eliminar('${p.id}')">${iconoEliminar()}</button>
      </div></td>
    </tr>`;
  }).join('');
}

function abrirModal() {
  document.getElementById('modal-overlay').className = 'modal-overlay';
  document.getElementById('modal-overlay').innerHTML = `
    <div class="modal modal-sm">
      <div class="modal-header">
        <span class="modal-titulo">Registrar Pesaje</span>
        <button class="btn-cerrar-modal" onclick="cerrarModal()"><svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
      </div>
      <div class="modal-body">
        <div class="form-grid" style="grid-template-columns:1fr">
          <div class="campo-grupo">
            <label class="campo-label">Animal *</label>
            <select class="campo-select" id="f-animal" required>
              <option value="">Seleccionar animal...</option>
              ${animalesLista.map(a=>`<option value="${a.id}">${a.numero_arete}${a.nombre?` — ${a.nombre}`:''} ${a.raza?`(${a.raza})`:''}</option>`).join('')}
            </select>
          </div>
          <div class="campo-grupo">
            <label class="campo-label">Fecha *</label>
            <input class="campo-input" type="date" id="f-fecha" value="${fechaHoy()}" required/>
          </div>
          <div class="campo-grupo">
            <label class="campo-label">Peso (kg) *</label>
            <input class="campo-input" type="number" step="0.1" id="f-peso" placeholder="Ej: 280.5" required/>
          </div>
          <div class="campo-grupo">
            <label class="campo-label">Observaciones</label>
            <textarea class="campo-textarea" id="f-obs" rows="2" placeholder="Opcional..."></textarea>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="cerrarModal()">Cancelar</button>
        <button class="btn btn-primario" onclick="guardar()">Guardar pesaje</button>
      </div>
    </div>`;
}

function cerrarModal() { document.getElementById('modal-overlay').className = 'modal-overlay oculto'; document.getElementById('modal-overlay').innerHTML = ''; }

async function guardar() {
  const animal_id  = document.getElementById('f-animal').value;
  const fecha      = document.getElementById('f-fecha').value;
  const peso_kg    = parseFloat(document.getElementById('f-peso').value);
  const obs        = document.getElementById('f-obs').value;
  if (!animal_id || !fecha || isNaN(peso_kg)) { toast('Completa los campos requeridos','aviso'); return; }
  const { error } = await db.from('pesajes').insert([{ animal_id, finca_id: fincaId, fecha, peso_kg, observaciones: obs||null }]);
  if (error) { toast(error.message,'error'); return; }
  toast('Pesaje registrado ✅','exito');
  cerrarModal();
  await cargarPesajes();
  renderTabla(todosPesajes);
}

function eliminar(id) {
  confirmar('¿Eliminar este registro de pesaje?', async () => {
    const { error } = await db.from('pesajes').delete().eq('id', id);
    if (error) { toast(error.message,'error'); return; }
    toast('Pesaje eliminado','exito');
    await cargarPesajes(); renderTabla(todosPesajes);
  });
}

function exportarPDF() {
  const filas = todosPesajes.slice(0,100).map(p=>`
    <tr style="border-bottom:1px solid #f0ede8">
      <td style="padding:6px 10px;font-weight:600">${p.animal?.numero_arete||'—'}</td>
      <td style="padding:6px 10px">${p.animal?.nombre||'—'}</td>
      <td style="padding:6px 10px">${p.animal?.raza||'—'}</td>
      <td style="padding:6px 10px">${formatFecha(p.fecha)}</td>
      <td style="padding:6px 10px;font-weight:700">${formatPeso(p.peso_kg)}</td>
    </tr>`).join('');
  const html = `${pdfHeaderHTML('REGISTRO DE PESAJES','Historial de pesos',usuario.finca)}
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:16px">
      <thead><tr style="background:#f5efe0">${['Arete','Nombre','Raza','Fecha','Peso'].map(h=>`<th style="padding:8px 10px;text-align:left;font-size:11px;color:#6b6355;border-bottom:2px solid #4e2d0e">${h}</th>`).join('')}</tr></thead>
      <tbody>${filas}</tbody>
    </table>
    <div class="pdf-footer"><span>Ganadería App</span><span>${formatFecha(fechaHoy())}</span></div>`;
  abrirModalPDF('Registro de Pesajes', html);
}

document.addEventListener('DOMContentLoaded', init);
