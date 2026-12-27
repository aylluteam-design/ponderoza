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
  const mes = $('#mes').value || hoyLocal().slice(0, 7), hoy = hoyLocal();
  const [aj, cor, prod, mov, salud, aves, productos] = await Promise.all([
    todo('ajustes', ['user_id']), todo('corrales', ['numero']), todo('produccion', ['fecha', 'corral']),
    todo('movimientos', ['id']), todo('salud', ['id']), todo('aves', ['fila']), todo('productos', ['codigo'])]);
  const c = aj[0];
  const n = cor.reduce((t, x) => t + x.gallinas, 0), kgDia = n * c.consumo_kg_por_gallina_dia;
  const costo = kgDia * c.precio_saco_postura / c.kg_por_saco, precio = c.precio_kg_huevo / c.huevos_por_kg;
  const huevos = f => f.reduce((t, x) => t + x.huevos, 0);
  const postura = f => { const p = f.reduce((t, x) => t + x.gallinas, 0); return p ? huevos(f) / p : null };
  const delMes = prod.filter(f => f.fecha.startsWith(mes)), deHoy = prod.filter(f => f.fecha === hoy), dias = {};
  delMes.forEach(f => dias[f.fecha] = (dias[f.fecha] || 0) + f.huevos);
  const activos = mov.filter(m => !m.anulado), ventas = activos.filter(m => m.tipo === 'venta'), gastos = activos.filter(m => m.tipo === 'gasto');
  const total = l => l.filter(x => x.fecha.startsWith(mes)).reduce((t, x) => t + +x.monto, 0);
  const pendiente = l => l.filter(x => x.pago === 'credito' && !x.saldado).reduce((t, x) => t + +x.monto, 0);
  const kg = c.alimento_kg == null ? null : Math.max(0, c.alimento_kg - (Date.parse(hoy) - Date.parse(c.alimento_fecha)) / 864e5 * kgDia);
  const desp = salud.filter(x => x.tipo === 'desparasitacion').map(x => x.fecha).sort().pop();
  D = {
    hoy, mes, config: c, gallinas: n,
    corrales: cor.map(k => { const f = delMes.filter(x => x.corral === k.numero); return { corral: String(k.numero), gallinas: k.gallinas, huevos: huevos(f), dias: f.length, postura: postura(f) } }),
    dias: Object.entries(dias).sort(), huevos_mes: huevos(delMes), postura_mes: postura(delMes),
    huevos_hoy: huevos(deHoy), corrales_hoy: deHoy.length, postura_hoy: postura(deHoy),
    registro: Object.fromEntries(prod.map(f => [f.fecha + '|' + f.corral, f.huevos])),
    costo_dia: costo, equilibrio: costo / precio, kg_dia: kgDia, kg_almacen: kg, dias_alimento: kg != null && kgDia ? kg / kgDia : null,
    desparasitar: desp ? sumaDias(desp, 45) : null,
    ventas, gastos, ventas_mes: total(ventas), gastos_mes: total(gastos), por_cobrar: pendiente(ventas), por_pagar: pendiente(gastos),
    salud: salud.map(x => ({ ...x, corral: x.corral ?? '', cantidad: x.cantidad ?? '', nota: x.nota ?? '' })), aves, productos
  };
  $('#mes').value = mes; dia = dia || hoy; pintar();
}

// Mismos comandos que usa la pantalla: aqui se guardan en Supabase
async function ejecutar([cmd, ...r]) {
  const o = {}, p = [];
  r.map(String).forEach(a => { if (a.startsWith('--')) { const i = a.indexOf('='); if (i < 0) o[a.slice(2)] = true; else o[a.slice(2, i)] = a.slice(i + 1) } else p.push(a) });
  if (o.fecha !== undefined && !(o.fecha && o.fecha <= hoyLocal())) throw new Error('La fecha no puede estar vacía ni ser futura.');
  const uid = ok(await sb.auth.getUser()).user.id;
  const num = (v, min = 0) => { const n = Number(v); if (String(v).trim() === '' || !(n >= min)) throw new Error('Revisa el número ingresado.'); return n };
  if (cmd === 'huevos') {
    const filas = p.map(x => { const [c, h] = x.split('='); return { user_id: uid, fecha: o.fecha, corral: +c, gallinas: D.corrales.find(k => k.corral === c).gallinas, huevos: num(h) } });
    ok(await sb.from('produccion').upsert(filas, { onConflict: 'user_id,fecha,corral' }));
  } else if (cmd === 'venta' || cmd === 'gasto') {
    ok(await sb.from('movimientos').insert({ tipo: cmd, fecha: o.fecha, concepto: o.concepto, monto: num(o.monto, 0.01), pago: o.pago }));
  } else if (cmd === 'anular' || cmd === 'saldar') {
    ok(await sb.from('movimientos').update(cmd === 'anular' ? { anulado: true } : { saldado: hoyLocal() }).eq('id', +p[1]));
  } else if (cmd === 'salud') {
    if (p[0] === 'baja') ok(await sb.rpc('registrar_baja', { p_fecha: o.fecha, p_corral: +o.corral, p_cantidad: num(o.cantidad, 1), p_nota: o.nota }));
    else ok(await sb.from('salud').insert({ tipo: p[0], fecha: o.fecha }));
  } else if (cmd === 'alimento') {
    ok(await sb.from('ajustes').update({ alimento_kg: num(p[0]), alimento_fecha: hoyLocal() }).eq('user_id', uid));
  } else if (cmd === 'ajustes') {
    ok(await sb.from('ajustes').update(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v, 0.0001)]))).eq('user_id', uid));
  } else if (cmd === 'ave') {
    ok(await sb.from('aves').update({ cantidad: num(p[1]) }).eq('fila', +p[0]));
  } else if (cmd === 'precio') {
    ok(await sb.from('productos').update({ precio: num(p[1]) }).eq('codigo', p[0]));
  }
}

async function enviar(args, callar) {
  try {
    await ejecutar(args);
    const f = args.map(String).find(a => a.startsWith('--fecha='));
    if (f) $('#mes').value = f.slice(8, 15);
    await cargar();
    if (!callar) alert('Guardado.');
  } catch (e) { alert('No se guardó: ' + e.message) }
}

async function entrar() {
  $('#login').hidden = true;
  ok(await sb.from('ajustes').upsert({ user_id: ok(await sb.auth.getUser()).user.id }, { onConflict: 'user_id', ignoreDuplicates: true }));
  await cargar();
}

async function iniciar() {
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
