// Asistente: la persona habla o escribe, se ordena por palabras clave y ella confirma antes de guardar.
// No usa IA de pago: entiende frases como "corral 2 puso 4 huevos, vendí un kilo a 15 al contado".
const asis = { abierto: false, texto: '', items: null, sinEntender: [], escucha: null };

const UNIDADES = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
  veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const CIENTOS = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

// "noventa y cinco" -> "95", "ciento veinte" -> "120", "dos mil" -> "2000"
function aNumeros(t) {
  const p = t.split(/(\s+|[.,;:!?])/).filter(x => x !== undefined && x !== '');
  const sal = []; let total = 0, parte = 0, hay = false;
  const soltar = () => { if (hay) { sal.push(String(total + parte), ' '); total = parte = 0; hay = false } };
  for (let i = 0; i < p.length; i++) {
    const w = p[i];
    if (/^\s+$/.test(w)) { if (!hay) sal.push(w); continue }
    const sig = p.slice(i + 1).find(x => !/^\s+$/.test(x));
    if (w in CIENTOS) { if (hay && parte % 1000) soltar(); parte += CIENTOS[w]; hay = true }
    else if (w in DECENAS) { if (hay && parte % 100) soltar(); parte += DECENAS[w]; hay = true }
    else if (w in UNIDADES) { if (hay && (parte % 10 || parte % 100 === 10 || parte % 100 === 20 || (hay && parte === 0))) soltar(); parte += UNIDADES[w]; hay = true }
    else if (w === 'mil') { total += (parte || 1) * 1000; parte = 0; hay = true }
    else if (w === 'y' && hay && parte % 100 >= 30 && parte % 10 === 0 && sig in UNIDADES) continue;
    else { soltar(); sal.push(w) }
  }
  soltar();
  return sal.join('').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim().replace(/^de /, '');
}

const limpiar = t => aNumeros(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');
const N = '(\\d+(?:\\.\\d+)?)';
const enContado = t => /credito|fiad|me debe|le debo|por cobrar|por pagar|a cuenta/.test(t) ? 'credito' : 'contado';
const categoria = t => /alimento|maiz|afrecho|soya|concentrado|postura|inicio|engorde|saco/.test(t) ? 'Alimento'
  : /medicin|vacuna|vitamina|desparasit|antibiotico|veterinari/.test(t) ? 'Medicinas'
  : /viruta|bebedero|comedero|malla|corral|nidal|cascarilla/.test(t) ? 'Insumos para corrales'
  : /gas\b|foco|calefac|campana|luz/.test(t) ? 'Calefacción'
  : /pasaje|flete|transporte|taxi|gasolina/.test(t) ? 'Transporte'
  : /sueldo|jornal|salario|ayudante/.test(t) ? 'Salarios' : 'Otros';

// Importe: "S/ 15", "15 soles", "a 15" (precio unitario si hay cantidad), "por 15" (total)
function importe(t) {
  const porTotal = t.match(new RegExp('(?:\\bpor|\\ben total|\\btotal de)\\s+(?:s/\\.?\\s*)?' + N));
  if (porTotal) return { monto: +porTotal[1], usado: porTotal[0] };
  const unit = t.match(new RegExp('\\ba\\s+(?:s/\\.?\\s*)?' + N + '(?!\\s*(?:huevos|dias))'));
  if (unit) {
    const q = t.slice(0, unit.index).match(new RegExp(N + '\\s*(?:kilos?|kg|sacos?|paquetes?|docenas?|jabas?|cajas?|unidades|pollos?|gallinas?|gallos?|pollitos?|bolsas?|planchas?)'));
    return { monto: Math.round((q ? +q[1] : 1) * +unit[1] * 100) / 100, usado: unit[0] };
  }
  const soles = t.match(new RegExp('s/\\.?\\s*' + N)) || t.match(new RegExp(N + '\\s*(?:nuevos )?soles')) || t.match(new RegExp('\\ben\\s+' + N + '\\b'));
  return soles ? { monto: +soles[1], usado: soles[0] } : null;
}

const conceptoDe = (t, usado) => t.replace(usado || '', ' ')
  .replace(/\b(hoy|ayer|tambien|luego|despues|vendi|vendimos|compre|compramos|pague|pagamos|gaste|gastamos|al contado|contado|al credito|a credito|credito|fiado|soles)\b/g, ' ')
  .replace(/\s+/g, ' ').trim().replace(/^de /, '');

function clasificar(original) {
  const t = limpiar(original);
  const partes = t.split(/[.;!?]+(?!\d)|,(?!\d)|\s+(?=(?:y\s+)?(?:vendi|compre|compramos|pague|gaste|mande|envie|lleve|puse a incubar|murio|murieron|trajeron|traje|nacieron|llegaron)\b)|\s+y\s+(?=(?:del |en el |el )?corral)|\b(?:tambien|luego|ademas)\b/)
    .map(x => x && x.replace(/^\s*y\s+/, '').replace(/\s+y\s*$/, '').trim()).filter(x => x && x !== 'y');
  const items = [], sin = [];
  for (const c of partes) {
    let m;
    if (/^(ayer|hoy|al contado|contado|al credito|a credito|fiado)$/.test(c)) {
      const u = items[items.length - 1]; if (u && u.pago && !/ayer|hoy/.test(c)) u.pago = enContado(c); continue;
    }
    if (/ninguna?\b.*(baja|muert)|sin bajas|no hubo/.test(c)) continue;
    if (/incub/.test(c) && (m = c.match(/(\d+)/))) items.push({ clase: 'incubacion', huevos: +m[1] });
    else if (/muri|muert|\bbajas?\b/.test(c)) {
      const k = c.match(/corral\D{0,5}(\d+)/), n = c.replace(/corral\D{0,5}\d+/, '').match(/(\d+)/);
      items.push({ clase: 'baja', corral: k ? +k[1] : '', cantidad: n ? +n[1] : 1, nota: c });
    } else if (/\bvend/.test(c) || /\bcompr|\bpagu|\bpago\b|\bgast/.test(c)) {
      const tipo = /\bvend/.test(c) ? 'venta' : 'gasto', imp = importe(c);
      items.push({ clase: 'movimiento', tipo, concepto: conceptoDe(c, imp?.usado) || tipo, monto: imp ? imp.monto : '', pago: enContado(c), categoria: tipo === 'gasto' ? categoria(c) : '' });
    } else if (/(traje|trajeron|llegaron|nacieron|ingres)/.test(c) && (m = c.match(/(\d+)\s+(.*)/))) {
      const raza = m[2].replace(/\b(pollos?|pollitos?|pollitas?|gallinas?|gallos?|aves?|de|del|raza|nuevos?|nuevas?)\b/g, ' ').split(/\bdesde\b|\bdonde\b/)[0].replace(/\s+/g, ' ').trim().replace(/^de /, '');
      items.push({ clase: 'ingreso', raza, cantidad: +m[1], origen: '' });
    } else if ((m = c.match(/corral\D{0,5}?(\d+)\D+?(\d+)/))) items.push({ clase: 'huevos', corral: +m[1], huevos: +m[2] });
    else if ((m = c.match(/(\d+)\s+huevos?\D*?corral\D{0,5}?(\d+)/))) items.push({ clase: 'huevos', corral: +m[2], huevos: +m[1] });
    else if ((m = c.match(/(\d+)\s+huevos?/))) items.push({ clase: 'huevos', corral: '', huevos: +m[1] });
    else if (/^(al )?(contado|credito)|fiado/.test(c) && items.length && items[items.length - 1].pago) items[items.length - 1].pago = enContado(c);
    else sin.push(c);
  }
  const fecha = /\bayer\b/.test(t) ? sumaDias(D.hoy, -1) : D.hoy;
  return { items: items.map(x => ({ ...x, fecha })), sin };
}

// ---------- Pregunta cuando baja la postura ----------
const CAUSAS = {
  Clueca: 'Es normal que baje mientras quiere empollar. Sepárela del nido; no insistiré por unos días.',
  Muda: 'Al cambiar plumas la postura baja por varias semanas. Cuide el alimento.',
  'Aún no pone': 'Es normal en aves jóvenes. Anote su fecha de nacimiento en Inventario.',
  Enferma: 'Sepárela y consulte a un veterinario.',
  Calor: 'Revise sombra y agua fresca.',
  'No sé': 'Revise agua, alimento y horas de luz. Le volveré a preguntar.'
};
const claveResp = () => 'respuestas|' + (D.correo || '');
const respuestas = () => { try { return JSON.parse(localStorage.getItem(claveResp())) || {} } catch { return {} } };
let ultima = null;

// Cada corral se compara consigo mismo: ultimos 3 registros contra los anteriores (hasta 14)
function bajones() {
  const r = respuestas(), dias = { 'No sé': 1, Enferma: 3, Calor: 2, Clueca: 7, 'Aún no pone': 14, Muda: 21 };
  return D.corrales.map(k => {
    const f = D.prod.filter(x => String(x.corral) === k.corral).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ult = f.slice(-3), antes = f.slice(-17, -3);
    if (ult.length < 3 || antes.length < 5 || ult[2].fecha < sumaDias(D.hoy, -5)) return null;
    const a = suma(ult, x => x.huevos) / 3, b = suma(antes, x => x.huevos) / antes.length;
    const q = r[k.corral];
    if (b < 1 || a > b * 0.6 || (q && D.hoy < sumaDias(q.fecha, dias[q.causa] || 1))) return null;
    return { corral: k.corral, ahora: +a.toFixed(1), antes: +b.toFixed(1) };
  }).filter(Boolean);
}

function preguntas() {
  const hecho = ultima ? `<div class="c al"><b style="font-size:15px">Corral ${e(ultima.corral)}: ${e(ultima.causa)}</b>${CAUSAS[ultima.causa]}</div>` : '';
  return hecho + bajones().map(x => `<div class="c al">El corral ${e(x.corral)} puso ${x.ahora} en promedio en sus últimos 3 registros y solía poner ${x.antes}. <strong>¿Qué pasó?</strong><div>${Object.keys(CAUSAS).map((c, i) =>
    `<button class="s chip" id="as_causa_${x.corral}_${i}">${c}</button>`).join(' ')}</div></div>`).join('');
}

// ---------- Pantalla ----------
const NOMBRE = { huevos: '🥚 Producción', movimiento: '💰 Venta o gasto', incubacion: '🐣 Incubación', baja: '🩺 Baja', ingreso: '🐔 Ingreso de aves' };
const entrada = (i, k, l, v, tipo = 'text') => `<div><label>${l}</label><input id="as_${i}_${k}" type="${tipo}" step="any" value="${e(v)}"></div>`;
const opciones = (i, k, l, o, v) => `<div><label>${l}</label><select id="as_${i}_${k}">${o.map(x => `<option value="${e(x)}"${x == v ? ' selected' : ''}>${e(x || '—')}</option>`).join('')}</select></div>`;

function tarjeta(x, i) {
  const corrales = ['', ...D.corrales.map(c => c.corral)];
  let campos = '';
  if (x.clase === 'huevos') campos = opciones(i, 'corral', 'Corral', corrales, x.corral) + entrada(i, 'huevos', 'Huevos', x.huevos, 'number');
  if (x.clase === 'movimiento') campos = opciones(i, 'tipo', 'Tipo', ['venta', 'gasto'], x.tipo) + entrada(i, 'concepto', 'Concepto', x.concepto) + entrada(i, 'monto', 'Monto total (S/)', x.monto, 'number')
    + opciones(i, 'pago', 'Pago', ['contado', 'credito'], x.pago) + (x.tipo === 'gasto' && D.ampliado ? opciones(i, 'categoria', 'Categoría', CATS, x.categoria) : '');
  if (x.clase === 'incubacion') campos = entrada(i, 'huevos', 'Huevos a incubar', x.huevos, 'number');
  if (x.clase === 'baja') campos = opciones(i, 'corral', 'Corral', corrales, x.corral) + entrada(i, 'cantidad', 'Aves', x.cantidad, 'number') + entrada(i, 'nota', 'Nota', x.nota);
  if (x.clase === 'ingreso') campos = entrada(i, 'raza', 'Raza', x.raza) + entrada(i, 'cantidad', 'Cantidad', x.cantidad, 'number') + entrada(i, 'origen', 'Criadero de origen', x.origen);
  return `<div class="c"><div class="top"><h2>${NOMBRE[x.clase]}</h2><button class="s" id="as_quitar_${i}">Quitar</button></div><div class="r">${campos}${entrada(i, 'fecha', 'Fecha', x.fecha, 'date')}</div></div>`;
}

function pantallaAsistente() {
  const voz = window.SpeechRecognition || window.webkitSpeechRecognition;
  return `<div class="c form"><div class="top"><h2>Cuénteme su día. Yo lo ordeno.</h2><button class="s" id="as_cerrar">Cerrar</button></div>
  ${voz ? `<p><button id="as_hablar" class="grande">${asis.escucha ? '⏹ Terminar de hablar' : '🎤 Tocar para hablar'}</button></p>` : '<p><small>Este navegador no permite dictar: escriba abajo.</small></p>'}
  <textarea id="as_texto" rows="4" placeholder="Ej.: Del corral dos salieron cuatro huevos, vendí un kilo a quince al contado, compré un saco de alimento a noventa y cinco y mandé veinticuatro huevos a incubar">${e(asis.texto)}</textarea>
  <p><button id="as_ordenar">Ordenar</button></p>
  <small>Separe cada cosa con «y» o con una pausa. Diga el número de corral. Al dictar, el audio lo procesa el navegador (en Chrome, Google).</small></div>
  ${asis.items ? asis.items.map(tarjeta).join('') + (asis.sinEntender.length ? `<div class="c al">No entendí: «${asis.sinEntender.map(e).join('», «')}». Corrija el texto y toque Ordenar otra vez.</div>` : '')
    + (asis.items.length ? '<p><button id="as_guardar" class="grande">Confirmar y guardar</button></p>' : '<div class="c">No encontré nada para guardar.</div>') : ''}`;
}

const INICIO = V.Inicio.bind(V);
V.Inicio = () => asis.abierto ? pantallaAsistente() + preguntas()
  : `<p><button id="as_abrir" class="grande">🎤 Hablar con el asistente</button></p>${preguntas()}${INICIO()}`;

function leerTarjetas() {
  (asis.items || []).forEach((x, i) => { for (const k in x) { const el = document.getElementById(`as_${i}_${k}`); if (el) x[k] = el.value } });
}

function dictar() {
  if (asis.escucha) { asis.escucha.stop(); return }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, r = new R();
  r.lang = 'es-PE'; r.continuous = true; r.interimResults = false;
  r.onresult = ev => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) asis.texto = (asis.texto ? asis.texto + ', ' : '') + ev.results[i][0].transcript.trim();
    const t = document.getElementById('as_texto'); if (t) t.value = asis.texto;
  };
  r.onerror = ev => { if (ev.error !== 'aborted' && ev.error !== 'no-speech') alert(ev.error === 'not-allowed' ? 'Permita el micrófono para dictar, o escriba el texto.' : 'No pude escuchar (' + ev.error + '). Puede escribir el texto.') };
  r.onend = () => { asis.escucha = null; if (asis.abierto && tab === 'Inicio') pintar() };
  asis.escucha = r; r.start(); pintar();
}

async function guardarItem(x, u) {
  const fecha = fechaOk(x.fecha);
  if (x.clase === 'huevos') {
    const c = D.corrales.find(k => k.corral === String(x.corral));
    if (!c) throw new Error('Elija el corral de los huevos.');
    ok(await sb.from('produccion').upsert([{ user_id: u, fecha, corral: +c.corral, gallinas: c.gallinas, huevos: num(x.huevos) }], { onConflict: 'user_id,fecha,corral' }));
  } else if (x.clase === 'movimiento') {
    await insertar('movimientos', { tipo: x.tipo, fecha, concepto: texto(String(x.concepto).trim(), 'concepto'), monto: num(x.monto, 0.01), pago: x.pago,
      ...(D.ampliado && x.tipo === 'gasto' ? { categoria: x.categoria || 'Otros' } : {}) });
  } else if (x.clase === 'incubacion') {
    if (!D.incubaciones) throw new Error('Falta activar el registro de incubación.');
    await insertar('incubaciones', { enviado: fecha, huevos: num(x.huevos, 1), incubador: '' });
  } else if (x.clase === 'baja') {
    if (!x.corral) throw new Error('Elija el corral de la baja.');
    ok(await sb.rpc('registrar_baja', { p_fecha: fecha, p_corral: +x.corral, p_cantidad: num(x.cantidad, 1), p_nota: x.nota }));
  } else {
    if (!D.ingresos) throw new Error('Falta activar el registro de ingresos.');
    await insertar('ingresos', { fecha, raza: texto(String(x.raza).trim(), 'raza'), cantidad: num(x.cantidad, 1), origen: x.origen });
  }
}

async function guardarTodo() {
  leerTarjetas();
  const pisa = asis.items.filter(x => x.clase === 'huevos' && D.registro[x.fecha + '|' + x.corral] != null);
  if (pisa.length && !confirm('Ya hay huevos anotados ese día en el corral ' + pisa.map(x => x.corral).join(', ') + '. ¿Reemplazarlos?')) return;
  const boton = document.getElementById('as_guardar'); if (boton) boton.disabled = true;
  let hechos = 0;
  try {
    const u = await uid();
    // se quita cada uno al guardarse, para que un reintento no lo duplique
    while (asis.items.length) { await guardarItem(asis.items[0], u); asis.items.shift(); hechos++ }
    Object.assign(asis, { texto: '', items: null, sinEntender: [], abierto: false });
    await cargar(); alert('Guardado: ' + hechos + (hechos === 1 ? ' registro.' : ' registros.'));
  } catch (err) {
    await cargar().catch(() => { });
    alert((hechos ? 'Se guardaron ' + hechos + '. ' : '') + 'Falta corregir: ' + err.message);
  }
}

// Los botones del asistente se atienden aqui, antes que los del resto de la app
document.getElementById('v').addEventListener('input', ev => { if (ev.target.id === 'as_texto') asis.texto = ev.target.value });
document.getElementById('v').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !b.id.startsWith('as_')) return;
  const [, que, a, i] = b.id.split('_');
  if (que === 'abrir') { asis.abierto = true; pintar(); scrollTo(0, 0) }
  else if (que === 'cerrar') { asis.abierto = false; asis.escucha?.abort(); pintar() }
  else if (que === 'hablar') dictar();
  else if (que === 'ordenar') {
    asis.texto = document.getElementById('as_texto').value;
    if (!asis.texto.trim()) return alert('Hable o escriba primero.');
    const r = clasificar(asis.texto); asis.items = r.items; asis.sinEntender = r.sin; pintar();
  }
  else if (que === 'quitar') { leerTarjetas(); asis.items.splice(+a, 1); pintar() }
  else if (que === 'guardar') guardarTodo();
  else if (que === 'causa') {
    ultima = { corral: a, causa: Object.keys(CAUSAS)[+i] };
    const r = respuestas(); r[a] = { causa: ultima.causa, fecha: D.hoy };
    try { localStorage.setItem(claveResp(), JSON.stringify(r)) } catch { }
    pintar();
  }
});
