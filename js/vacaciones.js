/* ============================================================
   js/vacaciones.js
   Cálculo, guardado, recibos e historial de vacaciones.
   ============================================================ */

function onCambioEmpleadoVacaciones() {
    const id = gId('vac-emp-select').value;
    const e = appState.empleados.find(x => String(x.id) === String(id));
    if (!e) return;

    const ini = gId('vac-fecha-inicio').value || new Date().toISOString().split('T')[0];
    const a = e.fecha_ingreso ? calcularAntiguedadAnios(e.fecha_ingreso, ini) : 1;
    const h = new Date();

    gId('vac-periodo').value = `${h.getFullYear() - 1} a ${h.getFullYear()}`;
    gId('vac-dias-otorgados').value = 0;
    const dL = Math.min(30, 15 + Math.max(0, a - 1));
    gId('vac-dias-pendientes').value = dL;
}

function actualizarDiasPendientesVacaciones() {
    const id = gId('vac-emp-select').value;
    const e = appState.empleados.find(x => String(x.id) === String(id));
    const ini = gId('vac-fecha-inicio').value || new Date().toISOString().split('T')[0];
    const a = (e && e.fecha_ingreso) ? calcularAntiguedadAnios(e.fecha_ingreso, ini) : 1;
    const dL = Math.min(30, 15 + Math.max(0, a - 1));
    const o = parseFloat(gId('vac-dias-otorgados').value) || 0;
    gId('vac-dias-pendientes').value = Math.max(0, dL - o);
}

/* ---- Bono vacacional según LOTTT art. 192 (fuente: TSJ sentencia 0589) ----
   Mínimo 15 días de salario normal + 1 día adicional por cada año de servicio
   subsiguiente, hasta 30. Con menos de un año se prorratea el mínimo. */
function calcularBonoVacacionalLOTTT(fechaIngresoStr, fechaRefStr) {
    const base = 15;
    const anios = fechaIngresoStr ? (calcularAntiguedadAnios(fechaIngresoStr, fechaRefStr) || 1) : 1;
    const adicionales = Math.max(0, anios - 1);
    const tope = Math.min(30, base + adicionales);
    let dias = tope, prorrateado = false, meses = 0;
    if (fechaIngresoStr) {
        const fi = new Date(fechaIngresoStr + 'T00:00:00');
        const ref = fechaRefStr ? new Date(fechaRefStr + 'T00:00:00') : new Date();
        const totalMeses = (ref.getFullYear() - fi.getFullYear()) * 12 + (ref.getMonth() - fi.getMonth());
        if (totalMeses < 12) {
            meses = Math.max(0, totalMeses);
            dias = Math.min(tope, Number(((base * meses) / 12).toFixed(4)));
            prorrateado = true;
        }
    }
    return {
        diasLegales: dias,
        baseLegal: base,
        diasAdicionalesPorAnio: adicionales,
        topeLegal: 30,
        aniosServicio: anios,
        prorrateado,
        mesesServicio: meses,
        referencia: 'LOTTT art. 192; TSJ Sala de Casación Social sentencia 0589 (03-07-2017)'
    };
}

/* Bono proporcional a los días hábiles EFECTIVAMENTE otorgados en la operación.
   El "+1" por año de servicio subsiguiente se paga UNA SOLA VEZ por período:
   la colectiva va sin él (sinAdicional=true) y se deja para la vacación
   individual del resto de días del período. */
function diasBonoPorOtorgamiento(bao, diasOtorgados, otorgadosPrevios, sinAdicional, adicionalYaPagado) {
    const dias = Math.max(0, Number(diasOtorgados) || 0);
    const previos = Math.max(0, Number(otorgadosPrevios) || 0);
    // El día adicional solo nace en el 2º año de servicio en adelante y se paga
    // UNA VEZ por período. La colectiva lo deja pendiente; la individual lo cobra
    // si aún no fue pagado en otro otorgamiento del mismo período.
    const adicional = (!sinAdicional && bao && bao.diasAdicionalesPorAnio > 0 && !adicionalYaPagado) ? 1 : 0;
    return {
        diasBono: Number((dias + adicional).toFixed(4)),
        diasOtorgados: dias,
        diaAdicionalAplicado: adicional,
        otorgadosPrevios: previos,
        sinAdicional: !!sinAdicional,
        detalle: `${dias} días otorgados${adicional ? ' + 1 día adicional por año de servicio' : ''}${sinAdicional ? ' (colectiva: sin día adicional)' : ''}`
    };
}

/* ¿Ya se pagó el día adicional en este período? Se revisan los registros
   guardados del mismo empleado/período. Las colectivas nunca lo pagan. */
function bonoAdicionalYaPagado(empleadoId, periodo, registroActualId) {
    return (appState.vacaciones || []).some(v => {
        if (String(v.empleado_id) !== String(empleadoId)) return false;
        const d = v.detalle_calculo;
        const per = (v.periodo || d?.periodo || '').trim();
        if (per !== String(periodo || '').trim()) return false;
        if (registroActualId != null && String(v.id) === String(registroActualId)) return false;
        return d && d.bonoProporcional && d.bonoProporcional.diaAdicionalAplicado === 1;
    });
}

/* Fecha visual DD/MM/AAAA, igual para inicio y reincorporación. */
function formatearFechaVacacion(valor) {
    if (!valor) return '-';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(valor))) return String(valor);
    const p = String(valor).split('-');
    if (p.length === 3 && p[0].length === 4) return `${p[2]}/${p[1]}/${p[0]}`;
    const d = new Date(valor);
    return isNaN(d.getTime()) ? String(valor) : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function calcularVacaciones() {
    const id = gId('vac-emp-select').value;
    const per = gId('vac-periodo').value;
    const ini = gId('vac-fecha-inicio').value;
    const otor = parseFloat(gId('vac-dias-otorgados').value) || 0;
    const pend = parseFloat(gId('vac-dias-pendientes').value);

    if (!id) return showToast('Seleccione un empleado', 'error');
    if (!ini) return showToast('Indique la fecha de inicio', 'error');
    if (!per) return showToast('Indique el período vacacional', 'error');
    if (isNaN(pend) || pend < 0) return showToast('Días pendientes inválidos', 'error');

    const e = appState.empleados.find(x => String(x.id) === String(id));
    if (!e) return showToast('Empleado no encontrado', 'error');

    const t = parseFloat(gId('nom-tasa-bcv').value) || 36.5;
    const sD = (Number(e.sueldo) || 0) / 30;
    const bD = (Number(e.bono_alimentacion) || 0) / 30;
    const subD = (Number(e.otros_ingresos) || 0) / 30;

    const a = e.fecha_ingreso ? calcularAntiguedadAnios(e.fecha_ingreso, ini) : 1;
    const dHabL = Math.min(30, 15 + Math.max(0, a - 1));
    // LOTTT art. 192: mínimo 15 días de salario normal + 1 día por año de servicio
    // subsiguiente (el día adicional nace en el 2º año), tope 30. Si hay menos de
    // un año de servicio, se prorratea el mínimo legal.
    const bao = calcularBonoVacacionalLOTTT(e.fecha_ingreso, ini);
    const dBonoL = bao.diasLegales;
    const adicionalYaPagado = bonoAdicionalYaPagado(id, per);
    const propBono = diasBonoPorOtorgamiento(bao, pend, otor, false, adicionalYaPagado);
    const diasBonoAPagar = propBono.diasBono;

    let curr = new Date(ini + 'T00:00:00');
    let hab = 0, finSem = 0, fer = 0;
    while (hab < pend) {
        const dw = curr.getDay();
        if (dw === 0 || dw === 6) finSem++;
        else if (esFeriadoNacional(curr)) fer++;
        else hab++;
        if (hab < pend) curr.setDate(curr.getDate() + 1);
    }
    const fs = finSem + fer;

    let re = new Date(curr);
    re.setDate(re.getDate() + 1);
    while (re.getDay() === 0 || re.getDay() === 6 || esFeriadoNacional(re)) {
        re.setDate(re.getDate() + 1);
    }

    const fReinc = formatearFechaVacacion(re);
    const tCont = pend + fs;

    const mDLey = sD * pend;
    const mFsLey = sD * fs;
    const mBLey = sD * diasBonoAPagar;
    const mAlim = bD * tCont;
    const tLey = Math.max(0, mDLey + mFsLey + mBLey + mAlim);

    const mDSub = subD * pend;
    const mFsSub = subD * fs;
    const mBSub = subD * diasBonoAPagar;
    const tSub = Math.max(0, mDSub + mFsSub + mBSub);

    appState.calculoVacacionesActual = {
        empleado: e, periodo: per, fechaInicio: formatearFechaVacacion(ini), fechaReincorporacion: fReinc,
        diasOtorgadosPrevios: otor, diasAOtorgar: pend, diasHabilesLegales: dHabL, diasHabilesDisfrute: pend,
        finesDeSemanaYFeriados: fs, finesDeSemana: finSem, feriados: fer, totalDiasContinuos: tCont, diasBonoLegales: dBonoL,
        bonoVacacionalLOTTT: bao,
        bonoProporcional: propBono,
        diasBonoAPagar: diasBonoAPagar, aniosAntiguedad: a, salarioDiarioBase: sD,
        bonoAlimDiario: bD, subsidioDiario: subD, montoDisfruteBrutoUSD: mDLey,
        montoDescansosUSD: mFsLey, montoBonoVacBrutoUSD: mBLey, montoBonoAlimUSD: mAlim,
        totalNetoLeyUSD: tLey, totalNetoLeyBs: tLey * t, totalNetoSubsidioUSD: tSub,
        totalNetoSubsidioBs: tSub * t, granTotalUSD: tLey + tSub, granTotalBs: (tLey + tSub) * t,
        tasaBCV: t
    };

    renderResultadoVacaciones(appState.calculoVacacionesActual);
}

function renderResultadoVacaciones(v) {
    v = _normalizarDesgloseVacaciones(v || {});
    const [iy, im, id] = (v.empleado.fecha_ingreso || '').split('-');
    const fechaIngresoFmt = (iy && im && id) ? `${id}/${im}/${iy}` : (v.empleado.fecha_ingreso || '-');

    const fechaInicioFmt = formatearFechaVacacion(v.fechaInicio);

    gId('res-vac-emp-nombre').innerText = v.empleado.nombre;
    gId('res-vac-cedula').innerText = v.empleado.cedula;
    gId('res-vac-cargo').innerText = v.empleado.cargos?.nombre || '-';
    gId('res-vac-ingreso').innerText = fechaIngresoFmt;
    gId('res-vac-antiguedad').innerText = `${v.aniosAntiguedad} año(s)`;
    gId('res-vac-periodo').innerText = v.periodo;
    gId('res-vac-reincorporacion').innerText = formatearFechaVacacion(v.fechaReincorporacion);

    gId('lbl-salario-diario-base').innerText = `$${v.salarioDiarioBase.toFixed(2)}/día (Bs. ${fNum(v.salarioDiarioBase * v.tasaBCV)}/día)`;
    gId('lbl-tasa-bcv-vac').innerText = `${v.tasaBCV.toFixed(2)} Bs/$`;

    gId('tabla-vacaciones-body').innerHTML = `
        <tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Días de Vacaciones / Disfrute Hábiles</div><span class="text-[10px] text-slate-400">Días a disfrutar en este período</span></td><td class="p-3 text-center font-bold text-teal-400">${v.diasHabilesDisfrute} d</td><td class="p-3 text-slate-300 font-mono">$${v.salarioDiarioBase.toFixed(2)}</td><td class="p-3 font-bold text-sky-400 font-mono">$${v.montoDisfruteBrutoUSD.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(v.montoDisfruteBrutoUSD * v.tasaBCV)}</td></tr>
        ${(() => { const _fin = (v.finesDeSemana != null ? Number(v.finesDeSemana) : null); const _fer = (v.feriados != null ? Number(v.feriados) : null); if (_fin == null || _fer == null) { return `<tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Fines de Semana y Feriados comprendidos</div><span class="text-[10px] text-slate-400">Descansos remunerados durante el per?odo de disfrute</span></td><td class="p-3 text-center font-bold text-teal-400">${v.finesDeSemanaYFeriados} d</td><td class="p-3 text-slate-300 font-mono">$${v.salarioDiarioBase.toFixed(2)}</td><td class="p-3 font-bold text-sky-400 font-mono">$${v.montoDescansosUSD.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(v.montoDescansosUSD * v.tasaBCV)}</td></tr>`; } const _mFin = v.salarioDiarioBase * _fin; const _mFer = v.salarioDiarioBase * _fer; return `<tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Fines de Semana comprendidos</div><span class="text-[10px] text-slate-400">S?bados y domingos dentro del per?odo</span></td><td class="p-3 text-center font-bold text-teal-400">${_fin} d</td><td class="p-3 text-slate-300 font-mono">$${v.salarioDiarioBase.toFixed(2)}</td><td class="p-3 font-bold text-sky-400 font-mono">$${_mFin.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(_mFin * v.tasaBCV)}</td></tr>
        <tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Feriados comprendidos</div><span class="text-[10px] text-slate-400">Feriados nacionales (lun-vie) dentro del per?odo</span></td><td class="p-3 text-center font-bold text-teal-400">${_fer} d</td><td class="p-3 text-slate-300 font-mono">$${v.salarioDiarioBase.toFixed(2)}</td><td class="p-3 font-bold text-sky-400 font-mono">$${_mFer.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(_mFer * v.tasaBCV)}</td></tr>`; })()}
        <tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Bono Vacacional Proporcional</div><span class="text-[10px] text-slate-400">${v.bonoProporcional?.detalle || `Días legales (${v.diasBonoLegales}d) menos otorgados previos (${v.diasOtorgadosPrevios}d)`}</span></td><td class="p-3 text-center font-bold text-teal-400">${v.diasBonoAPagar} d</td><td class="p-3 text-slate-300 font-mono">$${v.salarioDiarioBase.toFixed(2)}</td><td class="p-3 font-bold text-sky-400 font-mono">$${v.montoBonoVacBrutoUSD.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(v.montoBonoVacBrutoUSD * v.tasaBCV)}</td></tr>
        <tr class="hover:bg-slate-900/50"><td class="p-3 font-semibold text-white"><div>Bono de Alimentación (Cestaticket período completo)</div><span class="text-[10px] text-slate-400">Días continuos de ausencia (${v.totalDiasContinuos} días)</span></td><td class="p-3 text-center font-bold text-teal-400">${v.totalDiasContinuos} d</td><td class="p-3 text-slate-300 font-mono">$${v.bonoAlimDiario.toFixed(2)}</td><td class="p-3 font-bold text-emerald-400 font-mono">$${v.montoBonoAlimUSD.toFixed(2)}</td><td class="p-3 font-bold text-slate-200 font-mono">Bs. ${fNum(v.montoBonoAlimUSD * v.tasaBCV)}</td></tr>
    `;

    gId('tabla-vacaciones-foot').innerHTML = `<tr><td colspan="3" class="p-3 text-right uppercase tracking-wider font-extrabold text-xs">Total Neto Legal LOTTT:</td><td class="p-3 font-extrabold text-emerald-400 text-sm font-mono">$${v.totalNetoLeyUSD.toFixed(2)}</td><td class="p-3 font-extrabold text-emerald-400 text-sm font-mono">Bs. ${fNum(v.totalNetoLeyBs)}</td></tr>`;
    gId('res-subsidio-total-usd').innerText = `$${v.totalNetoSubsidioUSD.toFixed(2)}`;
    gId('res-subsidio-total-bs').innerText = `Bs. ${fNum(v.totalNetoSubsidioBs)}`;
    gId('res-gran-total-usd').innerText = `$${v.granTotalUSD.toFixed(2)}`;
    gId('res-gran-total-bs').innerText = `Bs. ${fNum(v.granTotalBs)}`;

    gId('vac-resultado-container').classList.remove('hidden');
    showToast('Vacaciones calculadas exitosamente');
}

/* ---- Control de días otorgados por período (fraccionadas y colectivas) ---- */
function _periodoKey(per) { return String(per || '').trim(); }

async function cargarOtorgadosPeriodo() {
    const id = gId('vac-emp-select').value;
    const per = gId('vac-periodo').value;
    if (!id || !per) return 0;
    let otorgados = 0;
    try {
        const r = await fetch('/api/db/vacaciones_periodo_otorgado?empleado_id=' + encodeURIComponent(id) + '&periodo=' + encodeURIComponent(per), { credentials: 'include' });
        const d = await r.json().catch(() => null);
        if (r.ok && Array.isArray(d) && d[0]) otorgados = Number(d[0].dias_otorgados) || 0;
    } catch (e) {}
    gId('vac-dias-otorgados').value = otorgados;
    actualizarDiasPendientesVacaciones();
    return otorgados;
}

async function sumarOtorgadosPeriodo(empleadoId, per, dias) {
    const key = _periodoKey(per);
    if (!empleadoId || !key || !dias) return;
    const prev = await cargarOtorgadosPeriodoPorId(empleadoId, key);
    const total = prev + dias;
    const row = { empleado_id: Number(empleadoId), periodo: key, dias_otorgados: total, updated_at: new Date().toISOString() };
    await safeQuery(apiClient.from('vacaciones_periodo_otorgado').insert([row]).select(), 'upsert_vac_periodo');
}

async function cargarOtorgadosPeriodoPorId(empleadoId, per) {
    try {
        const r = await fetch('/api/db/vacaciones_periodo_otorgado?empleado_id=' + encodeURIComponent(empleadoId) + '&periodo=' + encodeURIComponent(per), { credentials: 'include' });
        const d = await r.json().catch(() => null);
        if (r.ok && Array.isArray(d) && d[0]) return Number(d[0].dias_otorgados) || 0;
    } catch (e) {}
    return 0;
}

async function abrirVacacionesColectivas() {
    if (!appState.empleados || !appState.empleados.length) return showToast('No hay empleados', 'error');
    const modal = gId('modal-vac-colectivas');
    if (modal && typeof _mostrarModalSobreModulos === 'function') {
        _mostrarModalSobreModulos('modal-vac-colectivas');
        const f = gId('vac-col-fecha');
        if (f) { f.value = gId('vac-fecha-inicio')?.value || ''; f.type = 'date'; }
        const d = gId('vac-col-dias');
        if (d) { d.value = gId('vac-dias-a-otorgar')?.value || '1'; d.type = 'number'; d.min = '1'; }
        return;
    }
    _modalRolPregunta('Vacaciones Colectivas', 'Inicio (YYYY-MM-DD) y días a otorgar, separados por coma:', '', async (valor) => {
        if (!valor) return;
        const parts = valor.split(',').map(x => x.trim());
        await procesarVacacionesColectivas(parts[0], parseFloat(parts[1]));
    });
}

async function confirmarVacacionesColectivasForm() {
    const ini = gId('vac-col-fecha')?.value;
    const dias = parseFloat(gId('vac-col-dias')?.value);
    closeModal('modal-vac-colectivas');
    await procesarVacacionesColectivas(ini, dias);
}

async function procesarVacacionesColectivas(ini, dias) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ini||'')) || !dias || dias <= 0) {
        return showToast('Indique fecha y días válidos', 'error');
    }
    const per = gId('vac-periodo').value || (new Date().getFullYear() - 1) + ' a ' + new Date().getFullYear();
    let curr = new Date(ini + 'T00:00:00');
    let hab = 0, finSem = 0, fer = 0;
    const detalle = [];
    while (hab < dias) {
        const dw = curr.getDay();
        const esFer = esFeriadoNacional(curr);
        if (dw === 0 || dw === 6) finSem++;
        else if (esFer) fer++;
        else hab++;
        detalle.push(fechaLocalISO(curr));
        curr.setDate(curr.getDate() + 1);
    }
    let re = new Date(curr);
    re.setDate(re.getDate() + 1);
    while (re.getDay() === 0 || re.getDay() === 6 || esFeriadoNacional(re)) re.setDate(re.getDate() + 1);
    appState.calculoVacacionesColectivas = {
        fechaInicio: ini, dias, regreso: fechaLocalISO(re),
        habiles: hab, finSem, fer, detalle, periodo: per, aplicados: []
    };
    renderVacacionesColectivas(appState.calculoVacacionesColectivas);
}

function renderVacacionesColectivas(c) {
    const box = gId('vac-colectivas-resultado');
    if (!box) return;
    box.classList.remove('hidden');
    box.innerHTML = `<div class="border border-slate-700 rounded-lg p-4 bg-slate-950 text-xs text-white space-y-2">
      <div class="font-bold text-teal-300">Vacaciones Colectivas - ${esc(c.periodo)}</div>
      <div>Inicio: ${esc(c.fechaInicio)} | Hábiles: ${c.habiles} | Fin de semana: ${c.finSem} | Feriados: ${c.fer}</div>
      <div>Regreso estimado: ${esc(c.regreso)}</div>
      <div class="text-[10px] text-slate-400">Días: ${esc(c.detalle.join(', '))}</div>
      <div class="flex items-center gap-2 flex-wrap pt-2">
        <label class="flex items-center gap-2"><input type="checkbox" id="vac-colectivas-todos" checked> Todos los empleados</label>
        <button onclick="confirmarVacacionesColectivas()" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded font-bold">Registrar en períodos</button>
      </div>
    </div>`;
}

async function confirmarVacacionesColectivas() {
    const c = appState.calculoVacacionesColectivas;
    if (!c) return;
    const todos = gId('vac-colectivas-todos')?.checked !== false;
    let afectados = todos ? appState.empleados : [];
    if (!todos) {
        const id = gId('vac-emp-select').value;
        afectados = appState.empleados.filter(x => String(x.id) === String(id));
    }
    const errores = [];
    for (const e of afectados) {
        try {
            await guardarVacacionColectiva(e, c);
            c.aplicados.push(e.nombre);
        } catch (err) {
            errores.push(e.nombre + ': ' + (err?.message || err));
        }
    }
    if (errores.length) showToast('Errores: ' + errores.join(' | '), 'error');
    else showToast('Vacaciones generadas para ' + c.aplicados.length + ' empleados');
    renderHistoricoVacaciones();
    if (gId('vac-emp-select').value) await cargarOtorgadosPeriodo();
}

async function guardarVacacionColectiva(e, c) {
    const ini = c.fechaInicio;
    const a = e.fecha_ingreso ? calcularAntiguedadAnios(e.fecha_ingreso, ini) : 1;
    const dHabL = Math.min(30, 15 + Math.max(0, a - 1));
    const bao = calcularBonoVacacionalLOTTT(e.fecha_ingreso, ini);
    const dBonoL = bao.diasLegales;
    const pend = c.dias;
    const otor = await cargarOtorgadosPeriodoPorId(e.id, c.periodo);
    const sD = (Number(e.sueldo) || 0) / 30;
    const bD = (Number(e.bono_alimentacion) || 0) / 30;
    const subD = (Number(e.otros_ingresos) || 0) / 30;
    const propBono = diasBonoPorOtorgamiento(bao, pend, otor, true);
    const diasBonoAPagar = propBono.diasBono;
    const t = parseFloat(gId('nom-tasa-bcv')?.value) || 36.5;
    const mDLey = sD * pend, mFsLey = sD * (c.finSem + c.fer);
    const mBLey = sD * diasBonoAPagar, mAlim = bD * (pend + c.finSem + c.fer);
    const tLey = Math.max(0, mDLey + mFsLey + mBLey + mAlim);
    const tSub = Math.max(0, subD * (pend + c.finSem + c.fer + diasBonoAPagar));
    const detalle = {
        empleado: { id:e.id, nombre:e.nombre, cedula:e.cedula, telefono:e.telefono, fecha_ingreso:e.fecha_ingreso,
            cargo: e.cargos?.nombre || e.cargo || '-', departamento: e.departamentos?.nombre || e.departamento || '-' },
        periodo: c.periodo, fechaInicio: formatearFechaVacacion(ini), fechaReincorporacion: formatearFechaVacacion(c.regreso),
        diasOtorgadosPrevios: otor, diasAOtorgar: pend, diasHabilesLegales: dHabL,
        diasHabilesDisfrute: pend, finesDeSemanaYFeriados: c.finSem + c.fer, finesDeSemana: c.finSem, feriados: c.fer,
        totalDiasContinuos: pend + c.finSem + c.fer, diasBonoLegales: dBonoL,
        bonoVacacionalLOTTT: bao,
        bonoProporcional: propBono,
        diasBonoAPagar, aniosAntiguedad: a, salarioDiarioBase: sD, bonoAlimDiario: bD,
        subsidioDiario: subD, montoDisfruteBrutoUSD: mDLey, montoDescansosUSD: mFsLey,
        montoBonoVacBrutoUSD: mBLey, montoBonoAlimUSD: mAlim, totalNetoLeyUSD: tLey,
        totalNetoLeyBs: tLey * t, totalNetoSubsidioUSD: tSub, totalNetoSubsidioBs: tSub * t,
        granTotalUSD: tLey + tSub, granTotalBs: (tLey + tSub) * t, tasaBCV: t,
        colectiva: true
    };
    const p = {
        empleado_id: e.id, empleado: e.nombre, periodo: c.periodo, fecha_inicio: ini,
        gran_total_usd: Number(detalle.granTotalUSD) || 0, gran_total_bs: Number(detalle.granTotalBs) || 0,
        total_usd: Number(detalle.granTotalUSD) || 0, total_bs: Number(detalle.granTotalBs) || 0,
        detalle_calculo: detalle
    };
    const insertado = await safeQuery(apiClient.from('vacaciones').insert([p]).select(), 'insert_vacaciones_colectiva');
    if (!insertado || !insertado[0]) throw new Error('No se pudo guardar la vacación de ' + e.nombre);
    if (pend > 0) await sumarOtorgadosPeriodo(e.id, c.periodo, pend);
    appState.vacaciones.unshift(insertado[0]);
    lsSet('nomina_vacaciones_cache', JSON.stringify(appState.vacaciones));
    return insertado[0];
}

async function guardarVacaciones() {
    const v = appState.calculoVacacionesActual;
    if (!v) return;

    const empleadoLimpio = {
        id: v.empleado.id, nombre: v.empleado.nombre, cedula: v.empleado.cedula,
        telefono: v.empleado.telefono, fecha_ingreso: v.empleado.fecha_ingreso,
        cargo: v.empleado.cargos?.nombre || '-', departamento: v.empleado.departamentos?.nombre || '-'
    };

    const calculoLimpio = { ...v, empleado: empleadoLimpio };
    const p = {
        empleado_id: v.empleado.id, empleado: v.empleado.nombre, periodo: v.periodo,
        fecha_inicio: v.fechaInicio, gran_total_usd: Number(v.granTotalUSD) || 0,
        gran_total_bs: Number(v.granTotalBs) || 0, total_usd: Number(v.granTotalUSD) || 0,
        total_bs: Number(v.granTotalBs) || 0, detalle_calculo: calculoLimpio
    };

    const insertado = await safeQuery(apiClient.from('vacaciones').insert([p]).select(), 'insert_vacaciones');
    let registroLocal = { ...p, id: Date.now(), created_at: new Date().toISOString() };

    if (insertado && insertado[0]) {
        registroLocal = { ...insertado[0], id: insertado[0].id, created_at: insertado[0].created_at || registroLocal.created_at };
        showToast('Liquidación de vacaciones guardada en la nube');
    } else {
        showToast('Guardado localmente (Supabase no respondió)', 'error');
    }

    appState.vacaciones.unshift(registroLocal);
    lsSet('nomina_vacaciones_cache', JSON.stringify(appState.vacaciones));
    renderHistoricoVacaciones();
}

function renderHistoricoVacaciones() {
    const isMaster = appState.usuarioActual?.rol === 'master';
    const tbody = gId('tabla-historico-vacaciones-body');
    if (!tbody) return;

    if (!appState.vacaciones || appState.vacaciones.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="p-4 text-center text-slate-500">No hay registros de vacaciones procesadas.</td></tr>`;
        return;
    }

    tbody.innerHTML = appState.vacaciones.map(v => {
        const fIni = formatearFechaVacacion(v.fecha_inicio || v.detalle_calculo?.fechaInicio);
        let fechaRegistro = '-';
        if (v.created_at) {
            try {
                const d = new Date(v.created_at);
                fechaRegistro = !isNaN(d.getTime()) ? d.toLocaleDateString('es-VE') : String(v.created_at).substring(0, 10);
            } catch (e) { fechaRegistro = String(v.created_at).substring(0, 10); }
        }
        const fReinc = formatearFechaVacacion(v.detalle_calculo?.fechaReincorporacion);
        const totUSD = Number(v.gran_total_usd !== undefined ? v.gran_total_usd : (v.total_usd || 0));
        const totBs = Number(v.gran_total_bs !== undefined ? v.gran_total_bs : (v.total_bs || 0));

        return `<tr class="hover:bg-slate-900/50">
            <td class="p-3.5 text-slate-400 font-mono text-xs">${fechaRegistro}</td>
            <td class="p-3.5 font-bold text-white">${v.empleado || '-'}${v.detalle_calculo?.colectiva ? ' <span class="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">Colectiva</span>' : ''}</td>
            <td class="p-3.5 text-center text-sky-400 font-semibold">${v.periodo || '-'}</td>
            <td class="p-3.5 text-center text-teal-400 font-mono">${fIni}</td>
            <td class="p-3.5 text-center text-slate-300 font-mono">${fReinc}</td>
            <td class="p-3.5 font-bold text-emerald-400">$${totUSD.toFixed(2)}</td>
            <td class="p-3.5 font-bold text-emerald-400">Bs. ${fNum(totBs)}</td>
            <td class="p-3.5 text-right space-x-1 sm:space-x-2">
                <button onclick="verReciboVacacionHistorico('${v.id}')" class="bg-teal-600/20 hover:bg-teal-600/40 text-teal-400 border border-teal-500/30 text-xs px-2.5 py-1 rounded-lg font-medium inline-flex items-center space-x-1 transition"><i class="fa-solid fa-receipt text-[11px]"></i><span>Ver Recibo</span></button>
               <button onclick="abrirFirmaVacacion('${v.id}')" class="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-400 border border-indigo-500/30 text-xs px-2.5 py-1 rounded-lg font-medium inline-flex items-center space-x-1 transition" title="Firmar"><i class="fa-solid fa-signature"></i></button>
                ${isMaster ? `<button onclick="eliminarVacacionProcesada('${v.id}')" class="bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-500/30 text-xs px-2.5 py-1 rounded-lg font-medium inline-flex items-center space-x-1 transition"><i class="fa-solid fa-trash text-[11px]"></i></button>` : ''}
            </td>
        </tr>`;
    }).join('');
}

async function eliminarVacacionProcesada(id) {
    if (appState.usuarioActual?.rol !== 'master') return showToast('No tiene permisos para eliminar registros', 'error');
    if (confirm('¿Desea eliminar este registro de vacaciones?')) {
        await safeQuery(apiClient.from('vacaciones').delete().eq('id', id), 'delete_vacaciones');
        appState.vacaciones = appState.vacaciones.filter(x => String(x.id) !== String(id));
        lsSet('nomina_vacaciones_cache', JSON.stringify(appState.vacaciones));
        renderHistoricoVacaciones();
        showToast('Registro de vacaciones eliminado');
    }
}

function verReciboVacacionHistorico(id) {
    const v = appState.vacaciones.find(x => String(x.id) === String(id));
    if (!v) return showToast('Registro no encontrado', 'error');

    let detalle = normalizarRegistroJson(v).detalle_calculo;
    if (!detalle) {
        try {
            const localVacs = JSON.parse(lsGet('nomina_vacaciones_cache') || '[]');
            const localMatch = localVacs.find(lv => String(lv.id) === String(id));
            if (localMatch && localMatch.detalle_calculo) {
                detalle = normalizarRegistroJson(localMatch).detalle_calculo;
            }
        } catch (e) {}
    }
    if (!detalle) { return showToast('No hay información detallada guardada', 'error'); }

    appState.calculoVacacionesActual = _normalizarDesgloseVacaciones(detalle);
    gId('recibos-fecha-pago').innerText = `Vacaciones - ${v.empleado}`;
    gId('area-impresion-recibos').innerHTML = `<div class="print-page relative group"><button onclick="enviarWhatsAppVacaciones()" class="absolute top-4 right-4 bg-emerald-500 text-white rounded-full w-9 h-9 opacity-40 group-hover:opacity-100 print-hidden" title="WhatsApp"><i class="fa-brands fa-whatsapp text-xl"></i></button>${generarHTMLReciboVacacionImpresion(detalle)}</div>`;
    openModal('modal-recibos-nomina');
}


function _normalizarDesgloseVacaciones(v) {
  if (!v || typeof v !== 'object') return v;
  if (v.finesDeSemana != null && v.feriados != null) return v;
  const iniRaw = v.fechaInicio;
  const pend = Number(v.diasHabilesDisfrute);
  if (!iniRaw || !pend) return v;
  let d;
  const sIni = String(iniRaw);
  if (/^d{4}-d{2}-d{2}$/.test(sIni)) d = new Date(sIni+'T00:00:00');
  else { const p=sIni.split('/'); if(p.length===3) d = new Date(p[2]+'-'+p[1]+'-'+p[0]+'T00:00:00'); }
  if (!d || isNaN(d.getTime())) return v;
  let hab=0, finSem=0, fer=0; let curr = new Date(d);
  while (hab < pend) { const dw=curr.getDay(); if(dw===0||dw===6) finSem++; else if(typeof esFeriadoNacional==='function' && esFeriadoNacional(curr)) fer++; else hab++; if(hab<pend) curr.setDate(curr.getDate()+1); }
  v.finesDeSemana = finSem; v.feriados = fer; v.finesDeSemanaYFeriados = finSem + fer;
  return v;
}
function generarHTMLReciboVacacionImpresion(v) {
    const emp = v.empleado || {};
    const [iy, im, id] = (emp.fecha_ingreso || '').split('-');
    const fechaIngresoFmt = (iy && im && id) ? `${id}/${im}/${iy}` : (emp.fecha_ingreso || '-');

    const fechaInicioFmt = formatearFechaVacacion(v.fechaInicio);
    const fechaReincFmt = formatearFechaVacacion(v.fechaReincorporacion);
    // Preferir catálogo (fuente de verdad) para evitar texto dañado en snapshots viejos.
    const empCat = (appState.empleados || []).find(x => String(x.id) === String(emp.id));
    let nombreCargo = empCat?.cargos?.nombre || (typeof emp.cargo === 'string' ? emp.cargo : (emp.cargos?.nombre || empCat?.cargo || '-'));
    let nombreDepto = empCat?.departamentos?.nombre || (typeof emp.departamento === 'string' ? emp.departamento : (emp.departamentos?.nombre || empCat?.departamento || '-'));
    if (!nombreCargo) nombreCargo = '-';
    if (!nombreDepto) nombreDepto = '-';

    return `<div class="recibo-vacaciones-print bg-white text-black p-4 font-sans max-w-4xl mx-auto border-2 border-black my-2 text-[10px]">
        <div class="flex justify-between items-start mb-2 pb-1 border-b-2 border-black"><div><h2 class="text-xl font-black tracking-widest text-black uppercase">${appState.parametros.nombre_empresa.split('/')[0].trim()}</h2></div><div class="text-right"><h3 class="text-xs font-extrabold text-black uppercase">${appState.parametros.nombre_empresa}</h3><p class="text-[9px] text-slate-800 font-semibold">${appState.parametros.rif_empresa}</p></div></div>
        <div class="bg-[#dbece0] text-center font-bold text-[10px] py-1 border border-black mb-2 uppercase tracking-wider text-black">LIQUIDACIÓN DE VACACIONES (${v.periodo})</div>
        <table class="w-full text-[9.5px] border border-black mb-2 font-semibold">
            <tr><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black w-32 font-bold text-black">TRABAJADOR</td><td class="px-1.5 py-0.5 border-r border-b border-black font-bold uppercase text-black">${emp.nombre || '-'}</td><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black w-24 font-bold text-black">CÉDULA</td><td class="px-1.5 py-0.5 border-b border-black text-black">${emp.cedula || '-'}</td></tr>
            <tr><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">CARGO</td><td class="px-1.5 py-0.5 border-r border-b border-black uppercase text-black">${nombreCargo}</td><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">DEPARTAMENTO</td><td class="px-1.5 py-0.5 border-b border-black uppercase text-black">${nombreDepto}</td></tr>
            <tr><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">FECHA INGRESO</td><td class="px-1.5 py-0.5 border-r border-b border-black text-black">${fechaIngresoFmt}</td><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">ANTIGÜEDAD</td><td class="px-1.5 py-0.5 border-b border-black font-bold text-black">${v.aniosAntiguedad} año(s)</td></tr>
            <tr><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">FECHA INICIO</td><td class="px-1.5 py-0.5 border-r border-b border-black text-black">${fechaInicioFmt}</td><td class="bg-slate-100 px-1.5 py-0.5 border-r border-b border-black font-bold text-black">REINCORPORACIÓN</td><td class="px-1.5 py-0.5 font-bold text-black">${fechaReincFmt}</td></tr>
        </table>
        ${v.diasOtorgadosPrevios > 0 ? `<div class="bg-slate-50 border border-black p-1.5 mb-2 text-[9px] text-black"><strong>NOTA INFORMATIVA DE CONTROL:</strong> Consta en el expediente del trabajador que se le han otorgado <strong>${v.diasOtorgadosPrevios} días</strong> previamente dentro de este mismo período vacacional. (Dichos días no alteran ni descuentan el cálculo económico del presente disfrute).</div>` : ''}
        <div class="font-bold text-[9px] uppercase text-black mb-0.5">1. Liquidación Legal LOTTT (Salario Base + Cestaticket) | Tasa BCV: ${v.tasaBCV.toFixed(2)} Bs/$</div>
        <table class="w-full text-[9px] border border-black mb-2">
            <thead><tr class="bg-[#dbece0] font-bold border-b border-black text-black"><th class="px-1.5 py-0.5 text-left border-r border-black text-black">CONCEPTO LEGAL</th><th class="px-1.5 py-0.5 text-center border-r border-black w-14 text-black">DÍAS</th><th class="px-1.5 py-0.5 text-right border-r border-black w-24 text-black">MONTO ($)</th><th class="px-1.5 py-0.5 text-right w-32 text-black">MONTO (BS)</th></tr></thead>
            <tbody class="divide-y divide-slate-300">
                <tr><td class="px-1.5 py-0.5 text-black">Vacaciones Hábiles (Disfrute)</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${v.diasHabilesDisfrute} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${v.montoDisfruteBrutoUSD.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(v.montoDisfruteBrutoUSD * v.tasaBCV)}</td></tr>
                ${(() => { const _fin = (v.finesDeSemana != null ? Number(v.finesDeSemana) : null); const _fer = (v.feriados != null ? Number(v.feriados) : null); if (_fin == null || _fer == null) { return `<tr><td class="px-1.5 py-0.5 text-black">Fines Semana y Feriados</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${v.finesDeSemanaYFeriados} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${v.montoDescansosUSD.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(v.montoDescansosUSD * v.tasaBCV)}</td></tr>`; } const _mFin = v.salarioDiarioBase * _fin; const _mFer = v.salarioDiarioBase * _fer; return `<tr><td class="px-1.5 py-0.5 text-black">Fines de Semana</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${_fin} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${_mFin.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(_mFin * v.tasaBCV)}</td></tr>
                <tr><td class="px-1.5 py-0.5 text-black">Feriados</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${_fer} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${_mFer.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(_mFer * v.tasaBCV)}</td></tr>`; })()}
                <tr><td class="px-1.5 py-0.5 text-black">Bono Vacacional${v.bonoProporcional ? `<span class="block text-[8px] text-slate-700">${v.bonoProporcional.detalle}</span>` : ''}</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${v.diasBonoAPagar} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${v.montoBonoVacBrutoUSD.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(v.montoBonoVacBrutoUSD * v.tasaBCV)}</td></tr>
                <tr><td class="px-1.5 py-0.5 text-black">Bono de Alimentación</td><td class="px-1.5 py-0.5 text-center font-mono text-black">${v.totalDiasContinuos} d</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${v.montoBonoAlimUSD.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(v.montoBonoAlimUSD * v.tasaBCV)}</td></tr>
            </tbody>
            <tfoot><tr class="font-bold border-t border-black bg-slate-50 text-black"><td class="px-1.5 py-0.5" colspan="2">TOTAL NETO LEGAL LOTTT</td><td class="px-1.5 py-0.5 text-right font-mono text-black">$${v.totalNetoLeyUSD.toFixed(2)}</td><td class="px-1.5 py-0.5 text-right font-mono text-black">${fNum(v.totalNetoLeyBs)} Bs</td></tr></tfoot>
        </table>
        <div class="bg-slate-50 border border-black p-2 mb-2 flex justify-between items-center text-[9px] text-black">
            <div><span class="font-bold uppercase text-black">2. Subsidio Especial No Obligatorio</span><span class="text-[8px] text-slate-700 block">Asignación voluntaria complementaria otorgada por la empresa</span></div>
            <div class="text-right"><span class="text-[8px] uppercase font-bold text-slate-700 block">Total Subsidio Especial a Pagar:</span><span class="font-mono font-bold text-black text-[9.5px]">$${v.totalNetoSubsidioUSD.toFixed(2)} / ${fNum(v.totalNetoSubsidioBs)} Bs</span></div>
        </div>
        <div class="flex justify-between items-center bg-[#dbece0] border-2 border-black p-1.5 font-bold text-[10px] mb-2 text-black">
            <span class="uppercase font-black">GRAN TOTAL A COBRAR (LEY + SUBSIDIO):</span>
            <span class="font-mono text-xs font-black text-black">$${v.granTotalUSD.toFixed(2)} / ${fNum(v.granTotalBs)} Bs</span>
        </div>
        <div class="border border-black p-1.5 mb-2 text-[8.5px] text-black leading-tight bg-slate-50"><strong>OBSERVACIONES:</strong> El subsidio no posee naturaleza salarial, ya que no desprende de la intención retributiva del trabajo prestado sino un beneficio eminentemente social para cubrir parte de sus gastos por bienes y/o servicios básicos en que incurre el trabajador. Por tal motivo se otorga como una ayuda al trabajador sin que sea de carácter obligatorio en futuras ocasiones.</div>
        <div class="border-t border-black pt-2 mt-2"><h4 class="text-center font-extrabold text-[9px] tracking-wider mb-4 text-black">RECIBO CONFORME DE VACACIONES</h4>
            <div class="grid grid-cols-2 gap-8 text-[9.5px] font-semibold text-black">
                <div class="flex items-end"><span class="mr-2">FIRMA PATRONO:</span><span class="border-b border-black flex-1"></span></div>
                <div class="flex items-end"><span class="mr-2">FIRMA TRABAJADOR:</span><span class="border-b border-black flex-1"></span></div>
            </div>
        </div>
    </div>`;
}

function imprimirReciboVacaciones() {
    const v = appState.calculoVacacionesActual;
    if (!v) return;
    gId('print-container').innerHTML = `<div class="print-page">${generarHTMLReciboVacacionImpresion(v)}</div>`;
    window.print();
}

function enviarWhatsAppVacaciones() {
    const v = appState.calculoVacacionesActual;
    if (!v) return;
    let t = v.empleado.telefono ? v.empleado.telefono.replace(/\D/g, '') : '';
    if (!t) return showToast('Sin teléfono registrado', 'error');
    if (t.startsWith('0')) t = '58' + t.substring(1); else if (t.length === 10) t = '58' + t;

    const msg = `LIQUIDACIÓN DE VACACIONES\n${appState.parametros.nombre_empresa}\n\nHola ${v.empleado.nombre}, aquí tienes el detalle de tu liquidación de vacaciones para el período ${v.periodo}:\n\nFecha de Inicio: ${v.fechaInicio}\nFecha de Reincorporación: ${formatearFechaVacacion(v.fechaReincorporacion)}\nTasa BCV: ${v.tasaBCV.toFixed(2)} Bs/$\n\nGRAN TOTAL NETO A COBRAR:\nBs. ${fNum(v.granTotalBs)} ($${v.granTotalUSD.toFixed(2)})\n\nPor favor, confirma la recepción de esta liquidación.`;
    window.open(`https://wa.me/${t}?text=${encodeURIComponent(msg)}`, '_blank');
}

window.abrirVacacionesColectivas=abrirVacacionesColectivas; window.confirmarVacacionesColectivas=confirmarVacacionesColectivas; window.cargarOtorgadosPeriodo=cargarOtorgadosPeriodo; window.actualizarDiasPendientesVacaciones=actualizarDiasPendientesVacaciones; window.onCambioEmpleadoVacaciones=onCambioEmpleadoVacaciones; window.calcularVacaciones=calcularVacaciones;

window.confirmarVacacionesColectivasForm=confirmarVacacionesColectivasForm;
