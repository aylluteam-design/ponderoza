let sb;
const hoyLocal = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) };
const sumaDias = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);
const ok = r => { if (r.error) throw new Error(r.error.message); return r.data };

// Supabase entrega como maximo 1000 filas por consulta: se pide por tramos
async function todo(tabla, orden) {
  const filas = [];
  for (let i = 0; ; i += 1000) {
    let q = sb.from(tabla).select('*');
    for (const c of orden) q = q.order(c);
    const d = ok(await q.range(i, i + 999));
    filas.push(...d);
    if (d.length < 1000) return filas;
  }
}

async function cargar() {
  const mes = $('#mes').value || hoyLocal().slice(0, 4), hoy = hoyLocal();
  const [aj, cor, prod, movs, salud, aves, productos] = await Promise.all([
    todo('ajustes', ['user_id']), todo('corrales', ['numero']), todo('produccion', ['fecha', 'corral']),
    todo('movimientos', ['id']), todo('salud', ['id']), todo('aves', ['fila']), todo('productos', ['codigo'])]);
  let pedidos = [], historico = [], ampliado = true;
  try { [pedidos, historico] = await Promise.all([todo('pedidos', ['id']), todo('historico', ['mes'])]) } catch { ampliado = false }
  const c = aj[0];
  const n = cor.reduce((t, x) => t + x.gallinas, 0), kgDia = n * c.consumo_kg_por_gallina_dia;
  const costo = kgDia * c.precio_saco_postura / c.kg_por_saco, precio = c.precio_kg_huevo / c.huevos_por_kg;
  const huevos = f => f.reduce((t, x) => t + x.huevos, 0);
  const postura = f => { const p = f.reduce((t, x) => t + x.gallinas, 0); return p ? huevos(f) / p : null };
  const delMes = prod.filter(f => f.fecha.startsWith(mes)), deHoy = prod.filter(f => f.fecha === hoy), dias = {};
  delMes.forEach(f => dias[f.fecha] = (dias[f.fecha] || 0) + f.huevos);
  const activos = movs.filter(m => !m.anulado), ventas = activos.filter(m => m.tipo === 'venta'), gastos = activos.filter(m => m.tipo === 'gasto');
  const total = l => l.filter(x => x.fecha.startsWith(mes)).reduce((t, x) => t + +x.monto, 0);
  const pendiente = l => l.filter(x => x.pago === 'credito' && !x.saldado).reduce((t, x) => t + +x.monto, 0);
  const kg = c.alimento_kg == null ? null : Math.max(0, c.alimento_kg - (Date.parse(hoy) - Date.parse(c.alimento_fecha)) / 864e5 * kgDia);
  const desp = salud.filter(x => x.tipo === 'desparasitacion').map(x => x.fecha).sort().pop();
  const corrales = cor.map(k => { const f = delMes.filter(x => x.corral === k.numero); return { corral: String(k.numero), gallinas: k.gallinas, huevos: huevos(f), dias: f.length, postura: postura(f) } });

  // Serie mensual: registros de la app; si un mes no tiene, se usa el historico
  const meses = [...new Set([...historico.map(h => h.mes), ...prod.map(p => p.fecha.slice(0, 7)), ...activos.map(m => m.fecha.slice(0, 7))])].sort().map(m => {
    const h = historico.find(x => x.mes === m), p = prod.filter(x => x.fecha.startsWith(m));
    const v = ventas.filter(x => x.fecha.startsWith(m)).reduce((t, x) => t + +x.monto, 0);
    return { mes: m, huevos: p.length ? huevos(p) : h?.huevos ?? null, ventas: v || +(h?.ventas ?? 0),
      gastos: gastos.filter(x => x.fecha.startsWith(m)).reduce((t, x) => t + +x.monto, 0) };
  });

  const anios = [...new Set([hoy.slice(0, 4), mes, ...meses.map(m => m.mes.slice(0, 4)), ...pedidos.map(p => (p.fecha || '').slice(0, 4))])].filter(Boolean).sort().reverse();

  // Saldos: iniciales + movimientos posteriores a la fecha de corte
  let saldo = null;
  if (ampliado) {
    const corte = c.fecha_saldos || '0000-00-00', nuevos = activos.filter(m => m.fecha > corte);
    const sum = f => activos.filter(f).reduce((t, m) => t + +m.monto, 0);
    const pagado = tipo => sum(m => m.tipo === tipo && (m.pago === 'contado' ? m.fecha > corte : m.saldado && m.saldado > corte));
    // lo cobrado o pagado despues del corte sobre deudas anteriores ya estaba dentro del saldo inicial
    const cobradoInicial = tipo => sum(m => m.tipo === tipo && m.pago === 'credito' && m.fecha <= corte && m.saldado && m.saldado > corte);
    saldo = {
      caja: +c.ini_caja + pagado('venta') - pagado('gasto'),
      cxc: +c.ini_cxc - cobradoInicial('venta') + pendiente(nuevos.filter(m => m.tipo === 'venta')),
      cxp: +c.ini_cxp - cobradoInicial('gasto') + pendiente(nuevos.filter(m => m.tipo === 'gasto')),
      resultados: +c.ini_resultados + nuevos.reduce((t, m) => t + (m.tipo === 'venta' ? 1 : -1) * m.monto, 0)
    };
  }
  const ant = String(mes - 1);
  let incubaciones = null, ingresos = null; // nulos hasta ejecutar actualizacion.sql
  try { [incubaciones, ingresos] = await Promise.all([todo('incubaciones', ['enviado', 'id']), todo('ingresos', ['fecha', 'id'])]) } catch { incubaciones = ingresos = null }
  D = {
    incubaciones, ingresos,
    hoy, mes, mes_ant: ant, config: c, gallinas: n, corrales, prod, meses: meses.filter(m => m.mes.startsWith(mes)), anios, meses_todos: meses, saldo, ampliado, pedidos, historico,
    mejor: corrales.filter(x => x.postura != null).sort((a, b) => b.postura - a.postura)[0],
    dias: Object.entries(dias).sort(), huevos_mes: huevos(delMes), postura_mes: postura(delMes),
    huevos_hoy: huevos(deHoy), corrales_hoy: deHoy.length, postura_hoy: postura(deHoy),
    registro: Object.fromEntries(prod.map(f => [f.fecha + '|' + f.corral, f.huevos])),
    rotos: Object.fromEntries(prod.map(f => [f.fecha + '|' + f.corral, f.rotos ?? 0])),
    costo_dia: costo, equilibrio: costo / precio, kg_dia: kgDia, kg_almacen: kg, dias_alimento: kg != null && kgDia ? kg / kgDia : null,
    desparasitar: desp ? sumaDias(desp, c.dias_desparasitacion ?? 45) : null,
    ventas, gastos, ventas_mes: total(ventas), gastos_mes: total(gastos), por_cobrar: pendiente(ventas), por_pagar: pendiente(gastos),
    salud: salud.map(x => ({ ...x, corral: x.corral ?? '', cantidad: x.cantidad ?? '', nota: x.nota ?? '' })), aves, productos,
    correo: (await sb.auth.getSession()).data.session?.user.email ?? ''
  };
  $('#mes').innerHTML = anios.map(a => `<option>${a}</option>`).join(''); $('#mes').value = mes; dia = dia || hoy; pintar();
}

const num = (v, min = 0) => { const n = Number(v); if (String(v).trim() === '' || !(n >= min)) throw new Error('Revisa el número ingresado: "' + v + '"'); return n };
const fechaOk = f => { if (!(f && f <= hoyLocal())) throw new Error('La fecha no puede estar vacía ni ser futura.'); return f };
const texto = (v, n) => { if (!v) throw new Error('Falta: ' + n); return v };
const uid = async () => ok(await sb.auth.getSession()).session.user.id;

async function guardar(fn, fecha, callar) {
  try {
    await fn();
    if (fecha) { const a = fecha.slice(0, 4), s = $('#mes'); if (![...s.options].some(o => o.value === a)) s.add(new Option(a)); s.value = a }
    await cargar();
    if (!callar) alert('Guardado.');
  } catch (e) { alert('No se guardó: ' + e.message) }
}
const insertar = async (t, fila) => ok(await sb.from(t).insert(fila));
const cambiar = async (t, cambios, col, v) => ok(await sb.from(t).update(cambios).eq(col, v));

// Nacimiento de las aves: fecha exacta, o estimada a partir de la edad en meses
const nacio = f => { if (f > hoyLocal()) throw new Error('La fecha de nacimiento no puede ser futura.'); return { fecha_nacimiento: f, nac_aprox: false } };
const porMeses = m => { const d = new Date(Date.parse(hoyLocal()) - Math.ceil(num(m) * 30.4375) * 864e5); return { fecha_nacimiento: d.toISOString().slice(0, 10), nac_aprox: true } };

const ACCION = {
  gh: () => {
    const l = D.corrales.filter(c => val('c' + c.corral) !== '');
    if (D.corrales.some(c => val('c' + c.corral) === '' && +val('r' + c.corral) > 0)) return alert('Anota también cuántos huevos puso ese corral.');
    if (!l.length) return alert('Anota al menos un corral.');
    if (l.some(c => +val('r' + c.corral) > +val('c' + c.corral))) return alert('Los huevos rotos o dañados no pueden ser más que los huevos puestos.');
    if (l.some(c => +val('c' + c.corral) > c.gallinas) && !confirm('Hay más huevos que gallinas en un corral. ¿Es correcto?')) return;
    guardar(async () => { const u = await uid(); fechaOk(dia);
      ok(await sb.from('produccion').upsert(l.map(c => ({ user_id: u, fecha: dia, corral: +c.corral, gallinas: c.gallinas, huevos: num(val('c' + c.corral)), rotos: val('r' + c.corral) === '' ? 0 : num(val('r' + c.corral)) })), { onConflict: 'user_id,fecha,corral' })) }, dia);
  },
  gm: () => guardar(() => insertar('movimientos', { tipo: val('mt'), fecha: fechaOk(val('mf')), concepto: texto(val('mc'), 'concepto'), monto: num(val('mm'), 0.01), pago: val('mp'),
    ...(D.ampliado && val('mt') === 'gasto' ? { categoria: val('mg') } : {}) }), val('mf')),
  gg: () => guardar(() => { if (!D.ampliado) throw new Error('Falta ejecutar 3_ampliacion.sql');
    const q = num(val('gq'), 0.001);
    return insertar('movimientos', { tipo: 'gasto', fecha: fechaOk(val('gf')), categoria: val('gc'), concepto: texto(val('gd1'), 'detalle'), cantidad: q, unidad: val('gu'),
      monto: Math.round(q * num(val('gp1'), 0.001) * 100) / 100, pago: val('gpg') }) }, val('gf')),
  gpe: () => guardar(() => { const p = D.productos.find(x => x.codigo === val('pp'));
    return insertar('pedidos', { fecha: val('pf') || null, cliente: texto(val('pc'), 'cliente'), persona: val('pn'), contacto: val('pt'), producto: p?.producto, codigo: p?.codigo,
      cantidad: num(val('pq'), 0.001), precio: val('pu') === '' ? +p.precio : num(val('pu')), distrito: val('pd'), region: val('pr1') }) }),
  ga: () => guardar(async () => cambiar('ajustes', { alimento_kg: num(val('kg')), alimento_fecha: hoyLocal() }, 'user_id', await uid())),
  gp: () => guardar(async () => cambiar('ajustes', {
    precio_saco_postura: num(val('p1'), 0.0001), kg_por_saco: num(val('p2'), 0.0001), consumo_kg_por_gallina_dia: num(val('p3'), 0.0001),
    precio_kg_huevo: num(val('p4'), 0.0001), huevos_por_kg: num(val('p5'), 0.0001),
    ...(D.ampliado ? { meta_postura: num(val('p6')), dias_desparasitacion: num(val('p7'), 1), impuesto: num(val('p8')) } : {}) }, 'user_id', await uid())),
  gsa: () => guardar(async () => cambiar('ajustes', { fecha_saldos: val('i_fecha_saldos') || null, ...Object.fromEntries(SALDOS.map(x => [x[0], num(val('i_' + x[0]), -1e12)])) }, 'user_id', await uid())),
  gti: () => guardar(() => insertar('incubaciones', { enviado: fechaOk(val('ti_f')), huevos: num(val('ti_h'), 1), incubador: val('ti_i'), costo: val('ti_c') === '' ? null : num(val('ti_c')) })),
  gia: () => guardar(() => insertar('ingresos', { fecha: fechaOk(val('ia_f')), raza: texto(val('ia_r'), 'raza'), cantidad: num(val('ia_n'), 1), origen: val('ia_o') })),
  gco: () => guardar(() => insertar('corrales', { numero: num(val('nc'), 1), gallinas: num(val('ng')) })),
  gav: () => guardar(() => insertar('aves', { fila: Math.max(0, ...D.aves.map(a => a.fila)) + 1, codigo: texto(val('av1'), 'código'), categoria: val('av2'), sexo: val('av3'), raza: val('av4'), descripcion: val('av5'), cantidad: num(val('av6')),
    ...(val('av7') ? nacio(val('av7')) : val('av8') ? porMeses(val('av8')) : {}) })),
  gpr: () => guardar(() => insertar('productos', { codigo: texto(val('pr_c'), 'código'), producto: texto(val('pr_n'), 'producto'), precio: num(val('pr_p')) })),
  gd: () => guardar(() => insertar('salud', { tipo: 'desparasitacion', fecha: fechaOk(val('sf')) }), val('sf')),
  gb: () => confirm('¿Registrar la baja?') && guardar(async () => ok(await sb.rpc('registrar_baja', { p_fecha: fechaOk(val('bf')), p_corral: +val('bc'), p_cantidad: num(val('bn'), 1), p_nota: val('bm') })), val('bf')),
  gpro: () => { for (const k of ['n', 'g', 'x', 'r', 'h', 'a', 'o']) pro[k] = val('y_' + k); pintar() },
  revlibre: () => { leerLibre(); previa = revisar(convertir()); pintar() },
  gsim: () => { for (const k of ['g', 'r', 'c', 'a', 'h', 'u']) fuc[k] = val('f_' + k); pintar() },
  xls: () => reporte(), pdf: () => print(),
  plantilla: () => plantilla(), importar: () => importar(), respaldo: () => respaldo(),
  salir: async () => { await sb.auth.signOut(); location.reload() }
};

// ---------- Importar y exportar ----------
const HOJAS = {
  Produccion: ['fecha', 'corral', 'huevos', 'gallinas'],
  Movimientos: ['fecha', 'tipo', 'concepto', 'categoria', 'monto', 'pago'],
  Pedidos: ['fecha', 'cliente', 'contacto', 'producto', 'codigo', 'cantidad', 'precio', 'distrito', 'region', 'estado'],
  Historico: ['mes', 'huevos', 'ventas', 'gallinas']
};
const EJEMPLO = {
  Produccion: ['EJEMPLO', 3, 2, 4], Movimientos: ['EJEMPLO', 'gasto', 'Saco de postura', 'Alimento', 95, 'contado'],
  Pedidos: ['EJEMPLO', 'Cliente', '999999999', 'Paquete de 12 und', 'P00004', 1, 12, 'Puente Piedra', 'Lima', 'P'], Historico: ['EJEMPLO', 200, 350.5, 23]
};
function plantilla() {
  const wb = XLSX.utils.book_new();
  for (const [h, cols] of Object.entries(HOJAS)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cols, EJEMPLO[h]]), h);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Reemplaza la fila EJEMPLO (se ignora). Fechas: día/mes/año (15/09/2025). Mes: 2025-09. tipo: venta o gasto. pago: contado o credito. Si gallinas queda vacío se usa la cantidad actual del corral.']]), 'Instrucciones');
  XLSX.writeFile(wb, 'Plantilla_Ponderoza.xlsx');
}
function aFecha(v) {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const t = String(v ?? '').trim(); let m, a, b, c;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, a, b, c] = m;
  else if ((m = t.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/))) [, c, b, a] = m;
  else return null;
  const f = `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`;
  return !isNaN(Date.parse(f)) && new Date(f).toISOString().slice(0, 10) === f ? f : null;
}
function revisar(wb) {
  const errores = [], filas = {}, res = [];
  // Con cuentas: dos filas iguales del mismo archivo son dos operaciones
  const contar = l => l.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  const claves = {
    Produccion: new Set(D.prod.map(p => p.fecha + '|' + p.corral)),
    Movimientos: contar([...D.ventas, ...D.gastos].map(m => [m.fecha, m.tipo, m.concepto, +m.monto].join('|'))),
    Pedidos: contar(D.pedidos.map(p => [p.fecha || '', p.cliente, p.codigo || '', +p.cantidad].join('|'))),
    Historico: new Set(D.historico.map(h => h.mes))
  };
  for (const h of Object.keys(HOJAS)) {
    const ws = wb.Sheets[h]; if (!ws) continue;
    let omitidas = 0; filas[h] = [];
    XLSX.utils.sheet_to_json(ws, { raw: true, defval: '' }).forEach((r, i) => {
      if (Object.values(r).every(x => x === '') || String(r.fecha ?? r.mes).toUpperCase() === 'EJEMPLO' || r.mes === 'EJEMPLO') return;
      try {
        let f, k;
        const s = x => String(r[x] ?? '').trim();
        if (h === 'Produccion') {
          const c = D.corrales.find(c => c.corral === s('corral')); if (!c) throw new Error('corral no existe');
          f = { fecha: fechaOk(aFecha(r.fecha)), corral: +c.corral, huevos: num(r.huevos), gallinas: s('gallinas') === '' ? c.gallinas : num(r.gallinas) };
          if (!Number.isInteger(f.huevos) || !Number.isInteger(f.gallinas)) throw new Error('huevos y gallinas deben ser enteros');
          k = f.fecha + '|' + f.corral;
        } else if (h === 'Movimientos') {
          const tipo = s('tipo').toLowerCase(), pago = s('pago').toLowerCase().replace('é', 'e') || 'contado';
          if (!['venta', 'gasto'].includes(tipo)) throw new Error('tipo debe ser venta o gasto');
          if (!['contado', 'credito'].includes(pago)) throw new Error('pago debe ser contado o credito');
          f = { fecha: fechaOk(aFecha(r.fecha)), tipo, concepto: texto(s('concepto'), 'concepto'), categoria: s('categoria') || null, monto: num(r.monto, 0.01), pago };
          k = [f.fecha, f.tipo, f.concepto, f.monto].join('|');
        } else if (h === 'Pedidos') {
          const fecha = s('fecha') === '' ? null : aFecha(r.fecha); if (s('fecha') !== '' && !fecha) throw new Error('fecha no válida');
          f = { fecha, cliente: texto(s('cliente'), 'cliente'), contacto: s('contacto'), producto: s('producto'), codigo: s('codigo'), cantidad: num(r.cantidad, 0.001), precio: num(r.precio), distrito: s('distrito'), region: s('region'), estado: s('estado') || 'P' };
          k = [f.fecha || '', f.cliente, f.codigo, f.cantidad].join('|');
        } else {
          const m = typeof r.mes === 'number' ? aFecha(r.mes).slice(0, 7) : s('mes');
          if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new Error('mes debe ser como 2025-09');
          const op = x => s(x) === '' ? null : num(r[x]);
          f = { mes: m, huevos: op('huevos'), ventas: op('ventas'), gallinas: op('gallinas') }; k = m;
        }
        // No se repite ni se pisa lo que ya esta guardado
        const ya = claves[h];
        if (ya instanceof Map) { if (ya.get(k) > 0) { ya.set(k, ya.get(k) - 1); omitidas++ } else filas[h].push(f) }
        else if (ya.has(k)) omitidas++; else { ya.add(k); filas[h].push(f) }
      } catch (e) { errores.push(`${h}, fila ${i + 2}: ${e.message}`) }
    });
    res.push([h, filas[h].length, omitidas]);
  }
  if (!res.length) errores.push('El archivo no tiene las hojas de la plantilla (Produccion, Movimientos, Pedidos, Historico).');
  return { filas, res, errores, total: Object.values(filas).reduce((t, l) => t + l.length, 0) };
}
async function importar() {
  if (!previa || !confirm(`¿Guardar ${previa.total} filas?`)) return;
  const tablas = { Produccion: 'produccion', Movimientos: 'movimientos', Pedidos: 'pedidos', Historico: 'historico' };
  const hechas = [];
  try {
    for (const [h, l] of Object.entries(previa.filas)) {
      for (let i = 0; i < l.length; i += 500) ok(await sb.from(tablas[h]).insert(l.slice(i, i + 500)));
      if (l.length) hechas.push(`${h}: ${l.length}`);
    }
    previa = null; await cargar(); alert('Guardado. ' + hechas.join(', '));
  } catch (e) { previa = null; await cargar(); alert(`Se detuvo: ${e.message}. Guardado antes del error: ${hechas.join(', ') || 'nada'}. Puedes volver a subir el archivo: lo ya guardado se omite.`) }
}
function respaldo() {
  const wb = XLSX.utils.book_new(), limpio = l => l.map(({ user_id, ...x }) => x);
  const t = { Produccion: D.prod, Movimientos: [...D.ventas, ...D.gastos], Pedidos: D.pedidos, Historico: D.historico, Aves: D.aves, Productos: D.productos, Salud: D.salud, Incubaciones: D.incubaciones || [], Ingresos: D.ingresos || [] };
  for (const [h, l] of Object.entries(t)) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(limpio(l)), h);
  XLSX.writeFile(wb, `Ponderoza_datos_${D.hoy}.xlsx`);
}

// ---------- Reconocer un Excel con otro formato ----------
const SINONIMOS = {
  fecha: ['fecha', 'dia', 'date', 'fechas'], corral: ['corral', 'galpon', 'jaula', 'lote'], huevos: ['huevos', 'produccion', 'postura', 'cantidad de huevos'],
  gallinas: ['gallinas', 'aves', 'n gallinas'], tipo: ['tipo', 'movimiento'], concepto: ['concepto', 'detalle', 'descripcion', 'glosa', 'item', 'nombre'],
  categoria: ['categoria', 'rubro'], monto: ['monto', 'total', 'importe', 'soles'], pago: ['pago', 'forma de pago'], cliente: ['cliente', 'nombre'],
  contacto: ['contacto', 'celular', 'telefono'], producto: ['producto'], codigo: ['codigo', 'codigo prodc', 'cod'], cantidad: ['cantidad', 'cant', 'cant n'],
  precio: ['precio', 'precio unt s', 'precio unitario', 'pu'], distrito: ['distrito'], region: ['region', 'departamento'], estado: ['estado'],
  mes: ['mes', 'periodo'], ventas: ['ventas', 'venta']
};
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const campoDe = (cab, k) => { for (const s of SINONIMOS[k]) { const i = cab.findIndex(c => norma(c) === s); if (i >= 0) return String(i) } return '' };
function analizar(nombre, filas) {
  // La cabecera es la fila (entre las primeras 15) con mas nombres conocidos
  const conocidos = c => c.filter(x => /^corral \d+/.test(norma(x)) || Object.values(SINONIMOS).some(l => l.includes(norma(x)))).length;
  let ic = 0;
  filas.slice(0, 15).forEach((f, i) => { if (conocidos(f) > conocidos(filas[ic])) ic = i });
  if (!filas.length || conocidos(filas[ic]) < 2) return null;
  const cab = Array.from(filas[ic], x => String(x ?? '').trim()), datos = filas.slice(ic + 1).filter(f => f.some(x => x !== ''));
  const mapa = Object.fromEntries(Object.keys(SINONIMOS).map(k => [k, campoDe(cab, k)]));
  const corrales = cab.map((c, i) => [i, (norma(c).match(/^corral (\d+)/) || [])[1]]).filter(x => x[1]);
  let tipo = '';
  if (corrales.length > 1) { tipo = 'Matriz'; if (!mapa.fecha) mapa.fecha = '0' }
  else if (mapa.fecha && mapa.corral && mapa.huevos) tipo = 'Produccion';
  else if (mapa.cliente && mapa.cantidad && mapa.precio) tipo = 'Pedidos';
  else if (mapa.fecha && mapa.monto) tipo = 'Movimientos';
  else if (mapa.mes) tipo = 'Historico';
  return { nombre, cab, filas: datos, mapa, corrales, tipo, def: 'gasto' };
}
function abrir(wb) {
  previa = null; libre = null;
  const propias = wb.SheetNames.filter(n => HOJAS[n] && XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 })[0]?.join() === HOJAS[n].join());
  if (propias.length) { previa = revisar(wb); return }
  const hojas = wb.SheetNames.map(n => analizar(n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }))).filter(Boolean);
  if (!hojas.length) throw new Error('No encontré una fila de títulos (por ejemplo: fecha, monto, concepto).');
  libre = { hojas };
}
function leerLibre() {
  libre.hojas.forEach((h, i) => {
    const v = k => document.getElementById(`l${i}_${k}`)?.value;
    for (const k of Object.keys(SINONIMOS)) if (v(k) !== undefined) h.mapa[k] = v(k);
    if (v('mes') !== undefined && h.tipo === 'Matriz') h.mes = v('mes');
    if (v('def')) h.def = v('def');
    h.tipo = v('t') ?? h.tipo;
    if (h.tipo === 'Matriz' && !h.mapa.fecha) h.mapa.fecha = '0';
  });
}
// Pasa lo reconocido al formato de la plantilla, para usar las mismas validaciones
function convertir() {
  const salida = {};
  for (const h of libre.hojas) {
    if (!h.tipo) continue;
    const dato = (f, k) => h.mapa[k] === '' || h.mapa[k] === undefined ? '' : f[+h.mapa[k]] ?? '';
    const destino = h.tipo === 'Matriz' ? 'Produccion' : h.tipo, l = salida[destino] ??= [];
    for (const f of h.filas) {
      if (h.tipo === 'Matriz') {
        let fecha = dato(f, 'fecha'); const d = String(fecha).match(/^d[ií]a\s*(\d{1,2})$/i);
        if (d && h.mes) fecha = `${h.mes}-${d[1].padStart(2, '0')}`;
        if (!d && !aFecha(fecha)) continue; // filas de totales o promedios
        for (const [i, c] of h.corrales) if (f[i] !== '') l.push([fecha, c, f[i], '']);
      } else {
        const fila = HOJAS[destino].map(k => dato(f, k));
        if (destino === 'Movimientos') { if (!fila[1]) fila[1] = h.def; if (!fila[2] && !fila[4]) continue }
        l.push(fila);
      }
    }
  }
  const wb = XLSX.utils.book_new();
  for (const [n, l] of Object.entries(salida)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HOJAS[n], ...l]), n);
  return wb;
}

// ---------- Eventos e ingreso ----------
function eventos() {
  $('#nav').onclick = ev => { if (ev.target.tagName === 'BUTTON') { tab = ev.target.textContent; previa = null; libre = null; if (D) pintar(); scrollTo(0, 0) } };
  $('#mes').onchange = () => { if (!D) return; reg = { a: null, d: 1, h: null, c: '', p: null }; cargar() };
  $('#v').oninput = () => sucio = true;
  $('#v').onchange = async ev => {
    const t = ev.target, d = t.dataset;
    if (d.reg) { const k = d.reg; reg[k] = k === 'd' || k === 'h' ? +t.value : t.value; reg.p = null;
      if (k === 'a') { reg.d = 1; reg.h = null } else if (k === 'd' && reg.h && reg.h < reg.d) reg.h = reg.d;
      else if (k === 'h' && reg.d > reg.h) reg.d = reg.h;
      else if (k === 'd' && !reg.h) { const m = 12; if (reg.d > m) reg.h = reg.d }
      $('#reg').innerHTML = registro() }
    else if (t.id === 'dia') { dia = t.value; pintar() }
    else if (t.id === 'archivo' && t.files[0]) { try { abrir(XLSX.read(await t.files[0].arrayBuffer())); pintar() } catch (e) { alert('No pude leer el archivo: ' + e.message) } }
    else if (libre && /^l\d+_/.test(t.id)) { leerLibre(); previa = null; pintar() }
    else if (d.ave) guardar(() => cambiar('aves', { cantidad: num(t.value) }, 'fila', +d.ave), null, true);
    else if (d.nac) guardar(async () => cambiar('aves', t.value ? nacio(t.value) : { fecha_nacimiento: null, nac_aprox: false }, 'fila', +d.nac), null, true);
    else if (d.meses && t.value !== '') guardar(async () => cambiar('aves', porMeses(t.value), 'fila', +d.meses), null, true);
    else if (d.pr) guardar(() => cambiar('productos', { precio: num(t.value) }, 'codigo', d.pr), null, true);
    else if (d.inc || d.ing) guardar(() => cambiar(d.inc ? 'incubaciones' : 'ingresos', { [d.campo]: t.value === '' ? null : num(t.value) }, 'id', +(d.inc || d.ing)), null, true);
    else if (d.cor) guardar(() => cambiar('corrales', { gallinas: num(t.value) }, 'numero', +d.cor), null, true);
    else if (d.ped) guardar(() => cambiar('pedidos', { estado: t.value }, 'id', +d.ped), null, true);
  };
  $('#v').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.et) { etapa = b.dataset.et; pintar() }
    else if (b.dataset.pg) { reg.p = +b.dataset.pg; $('#reg').innerHTML = registro() }
    else if (b.dataset.a) {
      const [a, id] = JSON.parse(b.dataset.a);
      if (confirm((a === 'anular' ? '¿Anular este ' : '¿Marcar como saldado este ') + 'movimiento?'))
        guardar(() => cambiar('movimientos', a === 'anular' ? { anulado: true } : { saldado: hoyLocal() }, 'id', id));
    } else ACCION[b.id]?.();
  };
}

async function entrar() {
  $('#login').hidden = true;
  ok(await sb.from('ajustes').upsert({ user_id: await uid() }, { onConflict: 'user_id', ignoreDuplicates: true }));
  await cargar();
}

async function iniciar() {
  eventos();
  if (!CONFIG.url.startsWith('https://')) { $('#v').innerHTML = '<div class="c">Falta pegar los datos de Supabase en config.js.</div>'; return }
  sb = supabase.createClient(CONFIG.url, CONFIG.clave);
  $('#login').onsubmit = async ev => {
    ev.preventDefault();
    const cred = { email: val('correo'), password: $('#clave').value };
    const r = ev.submitter.name === 'crear' ? await sb.auth.signUp(cred) : await sb.auth.signInWithPassword(cred);
    if (r.error) $('#aviso').textContent = r.error.message;
    else if (!r.data.session) $('#aviso').textContent = 'Revisa tu correo para confirmar la cuenta y luego entra.';
    else entrar().catch(e => alert(e.message));
  };
  if ((await sb.auth.getSession()).data.session) entrar().catch(e => alert(e.message)); else $('#login').hidden = false;
}
