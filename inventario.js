// Inventario desplegable: pocas categorias a la vista y el detalle se abre por partes
const abiertos = new Set();
let verCeros = false;
const sinTilde = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const nodo = (clave, titulo, total, dentro) => `<details data-k="${e(clave)}"${abiertos.has(clave) ? ' open' : ''}><summary><span>${titulo}</span><b>${total}</b></summary><div class="dentro">${dentro}</div></details>`;

// ---------- Aves: etapa por edad ----------
const ETAPAS_AVE = ['Pollitos (0 a 3 meses)', 'Pollos (3 a 6 meses)', 'Jóvenes sin fecha de nacimiento', 'Gallinas', 'Gallos', 'Adultas sin sexo anotado'];
function etapaAve(a) {
  const porSexo = () => a.sexo === 'HEMBRA' ? ETAPAS_AVE[3] : a.sexo === 'MACHO' ? ETAPAS_AVE[4] : ETAPAS_AVE[5];
  if (a.fecha_nacimiento) { const m = dias(a.fecha_nacimiento) / 30.4375; return m < 3 ? ETAPAS_AVE[0] : m < 6 ? ETAPAS_AVE[1] : porSexo() }
  const c = String(a.categoria).toUpperCase();
  return c === 'POLLITO' ? ETAPAS_AVE[0] : c === 'POLLO' ? ETAPAS_AVE[1] : c === 'AVE JOVEN' ? ETAPAS_AVE[2] : porSexo();
}

const agrupar = (lista, f) => lista.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m }, {});

function filaAve(a) {
  const hay = 'fecha_nacimiento' in a;
  return `<div class="item"><div><strong>${e(a.descripcion || a.raza)}</strong><br><small>${a.sexo && a.sexo !== '-' ? e(a.sexo.toLowerCase()) + ' · ' : ''}${e(a.codigo)}${a.fecha_nacimiento ? ' · ' + edad(a.fecha_nacimiento) + (a.nac_aprox ? ' (aprox.)' : '') : ''}</small></div>
  <div class="campos"><label>Cantidad<input type="number" data-ave="${+a.fila}" value="${+a.cantidad}"></label>${hay ? `<label>Nacimiento<input type="date" max="${D.hoy}" data-nac="${+a.fila}" value="${e(a.fecha_nacimiento)}"></label>`
    + (a.fecha_nacimiento ? '' : `<label>o meses<input type="number" min="0" data-meses="${+a.fila}"></label>`) : ''}</div></div>`;
}

function arbolAves() {
  const lista = D.aves.filter(a => verCeros || a.cantidad > 0), porEtapa = agrupar(lista, etapaAve);
  return ETAPAS_AVE.filter(t => porEtapa[t]).map(t => nodo('ave|' + t, t, suma(porEtapa[t], a => a.cantidad),
    Object.entries(agrupar(porEtapa[t], a => a.raza || 'Sin raza')).sort().map(([raza, l]) => nodo('ave|' + t + '|' + raza, e(raza), suma(l, a => a.cantidad), l.map(filaAve).join(''))).join(''))).join('') || '<small>No hay aves registradas.</small>';
}

// ---------- Productos: categoria segun el prefijo del codigo o el nombre ----------
const ACCESORIOS = { AMB: 'Ambiente (cascarilla, viruta)', ALI: 'Alimentación (bebederos, comederos)', VIT: 'Vitaminas', ANT: 'Antibióticos', MED: 'Otras medicinas',
  EQU: 'Focos, termómetros y equipos', INC: 'Repuestos de incubadora', OTR: 'Otros' };
const HUEVOS = ['Paquetes', 'Bandejas', 'Java (por mayor)', 'Por kilo', 'De color', 'Otras presentaciones'];
const NUEVO = { CON: 'Huevos de consumo', FER: 'Huevos fértiles', AVE: 'Aves en venta', ...ACCESORIOS, SER: 'Servicios' };

function tipoProducto(p) {
  const pre = String(p.codigo).split('-')[0]; if (NUEVO[pre] && String(p.codigo).includes('-')) return pre;
  const n = sinTilde(p.producto);
  if (/vitamin/.test(n)) return 'VIT';
  if (/antibio|corimicina|tylan|enroflox|oxitetra/.test(n)) return 'ANT';
  if (/medic|vacuna|desparasit/.test(n)) return 'MED';
  if (/incubadora|repuesto|recambio/.test(n)) return 'INC';
  if (/cascarilla|viruta|piruta|aserrin|cama /.test(n)) return 'AMB';
  if (/bebedero|comedero|alimento|maiz|afrecho/.test(n)) return 'ALI';
  if (/foco|termometro|higrometro|lampara|campana/.test(n)) return 'EQU';
  if (/fertil/.test(n)) return 'FER';
  if (/^(pollo|pollito|gallina|gallo)/.test(n)) return 'AVE';
  if (/servicio|transporte|delivery/.test(n)) return 'SER';
  if (/huevo|paquete|bandeja|java/.test(n)) return 'CON';
  return 'OTR';
}
const presentacion = p => { const n = sinTilde(p.producto); return /java/.test(n) ? HUEVOS[2] : /kilo|\bkg\b/.test(n) ? HUEVOS[3] : /bandeja/.test(n) ? HUEVOS[1] : /color/.test(n) ? HUEVOS[4] : /paquete/.test(n) ? HUEVOS[0] : HUEVOS[5] };
const RAZA_PRODUCTO = [[/sussex/, 'Sussex'], [/rhode|rodhe|\brir\b/, 'Rhode Island Red'], [/ameru/, 'Amerucana'], [/easter/, 'Easter Egg'], [/oliver/, 'Oliver Egg'], [/careoco/, 'Careoco'],
  [/wy?no|wyan/, 'Wyandotte'], [/jersey/, 'Jersey Gigante'], [/criol/, 'Criollo'], [/negro/, 'Negro mejorado']];
const razaProducto = p => (RAZA_PRODUCTO.find(([r]) => r.test(sinTilde(p.producto))) || [, 'Otras'])[1];

const filaProducto = p => `<div class="item"><div>${e(p.producto)}<br><small>${e(p.codigo)}</small></div><div class="campos"><label>Precio S/<input type="number" data-pr="${e(p.codigo)}" value="${e(p.precio)}"></label></div></div>`;
const porPartes = (clave, lista, f, orden) => { const g = agrupar(lista, f); return (orden || Object.keys(g).sort()).filter(k => g[k]).map(k => nodo(clave + '|' + k, e(k), g[k].length, g[k].map(filaProducto).join(''))).join('') };
const vacio = '<small>Aún no hay productos aquí. Agréguelos abajo.</small>';

function arbolProductos() {
  const t = agrupar(D.productos.filter(p => p.producto), tipoProducto), de = k => t[k] || [], n = l => l.length + (l.length === 1 ? ' producto' : ' productos');
  const acc = Object.keys(ACCESORIOS).flatMap(de);
  return nodo('con', '🥚 Huevos de consumo', n(de('CON')), porPartes('con', de('CON'), presentacion, HUEVOS) || vacio)
    + nodo('fer', '🐣 Huevos fértiles', n(de('FER')), porPartes('fer', de('FER'), razaProducto) || vacio)
    + nodo('vta', '🏷️ Aves en venta', n(de('AVE')), porPartes('vta', de('AVE'), razaProducto) || vacio)
    + nodo('acc', '🧺 Accesorios e insumos', n(acc), Object.entries(ACCESORIOS).filter(([k]) => k !== 'OTR' || de(k).length)
      .map(([k, nombre]) => nodo('acc|' + k, nombre, de(k).length, de(k).map(filaProducto).join('') || vacio)).join(''))
    + nodo('ser', '🚚 Servicios', n(de('SER')), de('SER').map(filaProducto).join('') || vacio);
}

V.Inventario = () => `<div class="c inv">${nodo('aves', '🐔 Aves', suma(D.aves, a => a.cantidad) + ' aves',
    `<p><label><input type="checkbox" id="inv_ceros"${verCeros ? ' checked' : ''}> Mostrar también las que están en 0</label></p>${arbolAves()}`)}${arbolProductos()}</div>
  ${form('Alimento en almacén', campo('Kilos que tienes ahora', 'kg', 'number'), 'Actualizar', 'ga', D.kg_almacen == null ? '' : D.kg_almacen.toFixed(1) + ' kg estimados hoy')}
  <div class="inv">${nodo('nueva-ave', '➕ Agregar ave', '', form('Agregar ave', campo('Código', 'av1') + sel('Categoría', 'av2', ['POLLITO', 'POLLO', 'AVE JOVEN', 'AVE ADULTA'].map(x => [x, x])) + sel('Sexo', 'av3', ['-', 'HEMBRA', 'MACHO'].map(x => [x, x])) + campo('Raza', 'av4') + campo('Descripción', 'av5') + campo('Cantidad', 'av6', 'number', 1) + campo('Fecha de nacimiento', 'av7', 'date') + campo('o edad aproximada (meses)', 'av8', 'number'), 'Agregar', 'gav', 'Una fila por camada.'))}
  ${nodo('nuevo-producto', '➕ Agregar producto', '', form('Agregar producto', sel('Categoría', 'pr_cat', Object.entries(NUEVO)) + campo('Producto', 'pr_n') + campo('Precio (S/)', 'pr_p', 'number'), 'Agregar', 'gpr'))}</div>`;

// El codigo se crea solo, con el prefijo de la categoria elegida
ACCION.gpr = () => guardar(() => {
  const pre = val('pr_cat'), n = Math.max(0, ...D.productos.filter(p => String(p.codigo).startsWith(pre + '-')).map(p => +p.codigo.split('-')[1] || 0)) + 1;
  return insertar('productos', { codigo: pre + '-' + String(n).padStart(3, '0'), producto: texto(val('pr_n'), 'producto'), precio: num(val('pr_p')) });
});

// se recuerda que quedo abierto, porque la pantalla se vuelve a dibujar al guardar
document.getElementById('v').addEventListener('toggle', ev => { const k = ev.target.dataset?.k; if (k) ev.target.open ? abiertos.add(k) : abiertos.delete(k) }, true);
document.getElementById('v').addEventListener('change', ev => { if (ev.target.id === 'inv_ceros') { verCeros = ev.target.checked; pintar() } });
