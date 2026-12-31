const TABS=['Inicio','Producción','Caja','Gastos','Ventas','Finanzas','Proyecciones','Rendimiento','Inventario','Salud','Datos','Configuración'];
let D,tab='Inicio',dia,sucio=false,fuc={},previa=null,libre=null,pro={};
const $=s=>document.querySelector(s),e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pct=x=>x==null||!isFinite(x)?'—':(x*100).toFixed(1)+'%',s=x=>'S/ '+Number(x||0).toFixed(2),r2=x=>x==null||!isFinite(x)?'—':x.toFixed(2);
const card=(t,v,n='')=>`<div class="c"><span>${t}</span><b>${v}</b><small>${n}</small></div>`;
const caja=(t,c)=>`<div class="c"><h2>${t}</h2>${c}</div>`;
const tabla=(h,f)=>`<table><tr>${h.map(x=>'<th>'+x+'</th>').join('')}</tr>${f.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')||`<tr><td colspan="${h.length}"><small>Sin registros</small></td></tr>`}</table>`;
const campo=(l,id,t='text',v='')=>`<div><label>${l}</label><input id="${id}" type="${t}" value="${e(v)}" step="any"></div>`;
const sel=(l,id,o,v)=>`<div><label>${l}</label><select id="${id}">${o.map(x=>`<option value="${e(x[0])}"${x[0]==v?' selected':''}>${e(x[1])}</option>`).join('')}</select></div>`;
const val=id=>$('#'+id).value.trim();
const form=(t,campos,btn,id,nota='')=>`<div class="c form"><h2>${t}</h2><div class="r">${campos}</div><button id="${id}">${btn}</button> <small>${nota}</small></div>`;
const barras=(p,f=x=>x)=>{const max=Math.max(1,...p.map(x=>x[1]));return `<div class="bar">${p.map(x=>`<i style="height:${x[1]/max*100}%" title="${e(x[0])}: ${f(x[1])}"></i>`).join('')||'<small>Sin datos</small>'}</div><small>${p.length?e(p[0][0])+' → '+e(p[p.length-1][0]):''}</small>`};
const pares=l=>l.length?`<div class="par">${(max=>l.map(x=>`<div title="${x.mes}: ventas ${s(x.ventas)}, gastos ${s(x.gastos)}"><i class="ve" style="height:${x.ventas/max*100}%"></i><i class="ga" style="height:${x.gastos/max*100}%"></i></div>`).join(''))(Math.max(1,...l.flatMap(x=>[x.ventas,x.gastos])))}</div><small class="key">${l[0].mes} → ${l[l.length-1].mes}<i class="ve"></i>Ventas<i class="ga"></i>Gastos</small>`:'<small>Sin datos</small>';
const ICONOS=['🏠','🥚','💵','🧾','🛒','📊','📈','🎯','🐔','🩺','📁','⚙️'];
const suma=(l,f)=>l.reduce((t,x)=>t+ +f(x),0);
const porGrupo=(l,k,v)=>{const o={};l.forEach(x=>o[k(x)]=(o[k(x)]||0)+ +v(x));return Object.entries(o).sort((a,b)=>b[1]-a[1])};
const CATS=['Alimento','Medicinas','Insumos para corrales','Calefacción','Transporte','Salarios','Adquisiciones','Costo de ventas','Otros'];
const falta='<div class="c al">Para ver esta pantalla falta ejecutar <b>3_ampliacion.sql</b> en Supabase (una sola vez).</div>';
const mov=()=>[...D.ventas.map(x=>({...x,t:'venta'})),...D.gastos.map(x=>({...x,t:'gasto'}))];
const tablaMov=l=>tabla(['Fecha','Tipo','Concepto','Categoría','Monto','Pago',''],l.sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(x=>[x.fecha,x.t,e(x.concepto),e(x.categoria),s(x.monto),x.pago+(x.saldado?' (saldado)':''),`${x.pago=='credito'&&!x.saldado?`<button class="s" data-a='["saldar",${+x.id}]'>Saldar</button> `:''}<button class="s" data-a='["anular",${+x.id}]'>Anular</button>`]));

const dias=f=>Math.round((Date.parse(D.hoy)-Date.parse(f))/864e5);
const edad=f=>{const d=dias(f);if(d<0)return'—';if(d<14)return d+(d==1?' día':' días');if(d<84)return Math.floor(d/7)+' semanas';const m=Math.floor(d/30.4375);return m<24?m+' meses':Math.floor(m/12)+' años'+(m%12?' y '+m%12+' meses':'')};
const filtroAves={categoria:'',raza:'',sexo:'',ceros:false};
const ORDEN_CAT=['POLLITO','POLLO','AVE JOVEN','AVE ADULTA'];
const tablaAves=()=>{const hay=!D.aves.length||'fecha_nacimiento' in D.aves[0];
 const lista=D.aves.filter(a=>['categoria','raza','sexo'].every(c=>!filtroAves[c]||a[c]===filtroAves[c])&&(filtroAves.ceros||a.cantidad>0))
  .sort((a,b)=>ORDEN_CAT.indexOf(a.categoria)-ORDEN_CAT.indexOf(b.categoria)||String(a.raza).localeCompare(String(b.raza))||String(a.sexo).localeCompare(String(b.sexo)));
 const elegir=(c,t)=>`<div><label>${t}</label><select data-fa="${c}"><option value="">Todas</option>${[...new Set(D.aves.map(a=>a[c]).filter(Boolean))].sort().map(x=>`<option value="${e(x)}"${x===filtroAves[c]?' selected':''}>${e(x)}</option>`).join('')}</select></div>`;
 const filtros=`<div class="r">${elegir('categoria','Categoría')}${elegir('raza','Raza')}${elegir('sexo','Sexo')}</div><p><label><input type="checkbox" data-fa="ceros"${filtroAves.ceros?' checked':''}> Mostrar también los que están en 0</label><br><strong>${suma(lista,a=>a.cantidad)} aves</strong> en ${lista.length} filas</p>`;
 const t=tabla(['Código','Categoría','Sexo','Raza','Descripción','Cantidad',...(hay?['Nacimiento','Edad']:[])],lista.map(a=>[...['codigo','categoria','sexo','raza','descripcion'].map(c=>e(a[c])),`<input type="number" style="width:80px" data-ave="${+a.fila}" value="${+a.cantidad}">`,
  ...(hay?[`<input type="date" style="width:150px" max="${D.hoy}" data-nac="${+a.fila}" value="${e(a.fecha_nacimiento)}">`,a.fecha_nacimiento?edad(a.fecha_nacimiento)+(a.nac_aprox?' <small>(aprox.)</small>':''):`<input type="number" style="width:130px" min="0" placeholder="meses" data-meses="${+a.fila}">`]:[])]));
 return (hay?'<small>Pon la fecha de nacimiento. Si no la recuerdas, escribe en Edad cuántos meses tiene aproximadamente.</small>':'<div class="c al">Para anotar nacimientos falta ejecutar <b>agregar_nacimiento.sql</b> en Supabase (una sola vez).</div>')+filtros+t};

const V={
Inicio(){const a=[];
 if(D.corrales_hoy<D.corrales.length)a.push(`Faltan ${D.corrales.length-D.corrales_hoy} corrales por anotar hoy.`);
 if(D.dias_alimento!=null&&D.dias_alimento<7)a.push(`Alimento para ${D.dias_alimento.toFixed(0)} días.`);
 if(D.desparasitar&&D.desparasitar<=D.hoy)a.push('Toca desparasitar.');
 const prom=D.dias.length?D.huevos_mes/D.dias.length:null;
 if(prom!=null&&prom<D.equilibrio)a.push(`Este mes promedias ${prom.toFixed(1)} huevos por día; el alimento pide ${D.equilibrio.toFixed(1)}.`);
 return `<div class="r">${card('Gallinas activas',D.gallinas)}${card('Huevos hoy',D.huevos_hoy,pct(D.postura_hoy)+' de postura')}${card('Huevos del mes',D.huevos_mes,pct(D.postura_mes)+' de postura')}${card('Equilibrio (solo alimento)',r2(D.equilibrio),'huevos por día · '+s(D.costo_dia)+' diarios')}${card('Alimento',D.dias_alimento==null?'—':D.dias_alimento.toFixed(0)+' días',D.kg_almacen==null?'anótalo en Inventario':D.kg_almacen.toFixed(1)+' kg estimados')}${card('Resultado del mes',s(D.ventas_mes-D.gastos_mes),'ventas menos gastos')}</div>
 ${a.length?'<div class="c al">'+a.join('<br>')+'</div>':''}${caja('Huevos por día',barras(D.dias))}${caja('Ventas por mes',barras(D.meses.map(m=>[m.mes,m.ventas]),s))}`},
'Producción'(){const meta=D.config.meta_postura??.35,nums=D.corrales.map(c=>c.corral);
 const sem=f=>[0,0,0,0,0].map((_,i)=>suma(f.filter(x=>Math.min(4,Math.floor((+x.fecha.slice(8)-1)/7))==i),x=>x.huevos));
 const act=sem(D.prod.filter(x=>x.fecha.startsWith(D.mes))),ant=sem(D.prod.filter(x=>x.fecha.startsWith(D.mes_ant)));
 return `<div class="r">${card('Huevos del mes',D.huevos_mes)}${card('Promedio por día',D.dias.length?(D.huevos_mes/D.dias.length).toFixed(1):'—')}${card('Postura',pct(D.postura_mes),'meta '+pct(meta))}${card('Mejor corral',D.mejor?'Corral '+D.mejor.corral:'—',D.mejor?pct(D.mejor.postura):'')}</div>
 ${form('Anotar huevos',campo('Fecha','dia','date',dia),'Guardar','gh','Deja vacío lo que no anotes; 0 significa que no puso.').replace('</div><button',D.corrales.map(c=>campo(`Corral ${c.corral} (${c.gallinas} gall.)`,'c'+c.corral,'number',D.registro[dia+'|'+c.corral]??'')).join('')+'</div><button')}
 ${caja('Huevos por día',barras(D.dias))}
 ${caja('Rendimiento por corral',tabla(['Corral','Gallinas','Huevos','Prom. diario','Postura','Cumple meta'],D.corrales.map(c=>[c.corral,c.gallinas,c.huevos,c.dias?(c.huevos/c.dias).toFixed(2):'—',pct(c.postura),c.postura==null?'—':c.postura>=meta?'✅':'⚠️'])))}
 ${caja('Semanas: este mes vs. el anterior',tabla(['Semana','Mes anterior','Este mes','Diferencia'],['1','2','3','4','Resto'].map((n,i)=>D.prod.some(x=>x.fecha.startsWith(D.mes_ant))?[n,ant[i],act[i],act[i]-ant[i]]:[n,'—',act[i],'—'])))}
 ${caja('Producción por mes',tabla(['Mes','Huevos','Variación'],D.meses.filter(m=>m.huevos!=null).map((m,i,l)=>[m.mes,m.huevos,i&&l[i-1].huevos?pct(m.huevos/l[i-1].huevos-1):'—']).slice(-12)))}
 ${caja('Registro por corral',`<div id="reg">${registro()}</div>`)}`},
Rendimiento(){return rendimiento()},
Caja(){const l=mov().filter(x=>x.fecha.startsWith(D.mes)||(x.pago=='credito'&&!x.saldado));
 return `<div class="r">${card('Efectivo en caja',D.saldo?s(D.saldo.caja):'—','saldo inicial + cobros − pagos')}${card('Ventas del mes',s(D.ventas_mes))}${card('Gastos del mes',s(D.gastos_mes))}${card('Por cobrar',s(D.saldo?D.saldo.cxc:D.por_cobrar))}${card('Por pagar',s(D.saldo?D.saldo.cxp:D.por_pagar))}</div>
 ${form('Nuevo movimiento',sel('Tipo','mt',[['venta','Venta'],['gasto','Gasto']])+campo('Fecha','mf','date',D.hoy)+campo('Concepto','mc')+sel('Categoría (solo gastos)','mg',CATS.map(c=>[c,c]),'Otros')+campo('Monto (S/)','mm','number')+sel('Pago','mp',[['contado','Contado'],['credito','Crédito']]),'Guardar','gm')}
 ${caja('Movimientos del mes y pendientes',tablaMov(l))}`},
Gastos(){const l=D.gastos.filter(x=>x.fecha.startsWith(D.mes)),g=porGrupo(l,x=>x.categoria||'Sin categoría',x=>x.monto),t=suma(l,x=>x.monto);
 return `<div class="r">${card('Gastos del mes',s(t))}${card('Mayor categoría',g[0]?e(g[0][0]):'—',g[0]?s(g[0][1]):'')}${card('Costo por huevo',D.huevos_mes?s(t/D.huevos_mes):'—','gastos del mes / huevos del mes')}</div>
 ${form('Anotar gasto de insumos',campo('Fecha','gf','date',D.hoy)+sel('Categoría','gc',CATS.map(c=>[c,c]),'Alimento')+campo('Detalle','gd1')+campo('Cantidad','gq','number',1)+campo('Unidad','gu')+campo('Precio unitario (S/)','gp1','number')+sel('Pago','gpg',[['contado','Contado'],['credito','Crédito']]),'Guardar','gg')}
 ${caja('Por categoría',tabla(['Categoría','Total','%'],g.map(x=>[e(x[0]),s(x[1]),pct(x[1]/t)])))}
 ${caja('Detalle del mes',tabla(['Fecha','Categoría','Detalle','Cantidad','Unidad','Total'],l.map(x=>[x.fecha,e(x.categoria),e(x.concepto),e(x.cantidad),e(x.unidad),s(x.monto)])))}
 ${caja('Gastos por mes',barras(D.meses.map(m=>[m.mes,m.gastos]),s))}`},
Ventas(){if(!D.ampliado)return falta;const P=D.pedidos,tot=x=>x.cantidad*x.precio;
 return `<div class="r">${card('Ventas del mes',s(D.ventas_mes))}${card('Pedidos',P.length,s(suma(P,tot))+' tentativo')}${card('Pendientes (P)',P.filter(x=>x.estado=='P').length)}</div>
 ${caja('Ventas por mes',barras(D.meses.map(m=>[m.mes,m.ventas]),s)+tabla(['Mes','Ventas','Variación'],D.meses.filter(m=>m.ventas).map((m,i,l)=>[m.mes,s(m.ventas),i&&l[i-1].ventas?pct(m.ventas/l[i-1].ventas-1):'—'])))}
 ${form('Nuevo pedido',campo('Fecha','pf','date',D.hoy)+campo('Cliente','pc')+sel('Persona','pn',[['Natural','Natural'],['Jurídica','Jurídica']])+campo('Contacto','pt')+sel('Producto','pp',D.productos.filter(p=>p.producto).map(p=>[p.codigo,p.codigo+' · '+p.producto]))+campo('Cantidad','pq','number',1)+campo('Precio unitario (vacío = lista)','pu','number')+campo('Distrito','pd')+campo('Región','pr1'),'Guardar pedido','gpe')}
 ${caja('Pedidos por producto',tabla(['Producto','Cantidad'],porGrupo(P,x=>x.producto||x.codigo,x=>x.cantidad).map(x=>[e(x[0]),x[1]])))}
 ${caja('Pedidos por región',tabla(['Región','Monto tentativo'],porGrupo(P,x=>x.region||'—',tot).map(x=>[e(x[0]),s(x[1])])))}
 ${caja('Detalle de pedidos',tabla(['Fecha','Cliente','Contacto','Producto','Código','Cant.','Precio','Distrito','Región','Monto','Estado'],[...P].reverse().map(x=>[x.fecha||'',e(x.cliente),e(x.contacto),e(x.producto),e(x.codigo),+x.cantidad,s(x.precio),e(x.distrito),e(x.region),s(tot(x)),`<select data-ped="${+x.id}">${[...new Set(['P','C','F',x.estado])].map(o=>`<option${o==x.estado?' selected':''}>${e(o)}</option>`).join('')}</select>`])))}`},
Finanzas(){if(!D.ampliado)return falta;const F=estados(),m=F.m,dv=(a,b)=>b?a/b:null;
 const gm=D.gastos.filter(x=>x.fecha.startsWith(D.mes)),alim=suma(gm.filter(x=>x.categoria=='Alimento'),x=>x.monto),kgh=D.huevos_mes/D.config.huevos_por_kg;
 const ms=D.meses.filter(x=>x.ventas||x.gastos).slice(-8);
 return `<div class="r">${card('Ventas del mes',s(m.v))}${card('Utilidad del mes',s(m.n),'margen '+pct(dv(m.n,m.v)))}${card('Costo por huevo',D.huevos_mes?s(dv(D.gastos_mes,D.huevos_mes)):'—','todos los gastos del mes')}${card('Costo por kilo de huevo',kgh?s(D.gastos_mes/kgh):'—','precio de venta '+s(D.config.precio_kg_huevo))}${card('Alimento en el gasto',pct(dv(alim,D.gastos_mes)),s(alim)+' este mes')}${card('Postura del mes',pct(D.postura_mes),'equilibrio: '+r2(D.equilibrio)+' huevos al día')}</div>
 ${caja('Ventas y gastos por mes',pares(ms))}
 ${caja('Estado de resultados',F.resultados)}`},
Proyecciones(){if(!D.ampliado)return falta;const c=D.config,F=estados(),S=D.saldo;
 const g={g:+(fuc.g??D.gallinas),r:+(fuc.r??(D.postura_mes??.3)),c:+(fuc.c??c.consumo_kg_por_gallina_dia*1000),a:+(fuc.a??c.precio_saco_postura/c.kg_por_saco),h:+(fuc.h??c.precio_kg_huevo),u:+(fuc.u??c.huevos_por_kg)};
 const huevos=g.g*g.r*30,alim=g.g*g.c/1000*30*g.a,venta=huevos/g.u*g.h;
 return `<div class="r">${card('Efectivo en caja',s(S.caja))}${card('Total activos',s(F.act))}${card('Capital de trabajo',s(F.ac_-F.pc))}</div>
 ${caja('Flujo de caja por mes',tabla(['Mes','Cobros','Pagos','Flujo neto','Saldo final'],flujo().map(f=>[f.mes,s(f.cobros),s(f.pagos),s(f.cobros-f.pagos),f.saldo==null?'—':s(f.saldo)])))}
 ${proyeccion()}
 ${F.balance}
 ${form('Cálculo de ganancia mensual (simulador)',campo('Gallinas','f_g','number',g.g)+campo('Postura (0 a 1)','f_r','number',+g.r.toFixed(3))+campo('Consumo (g por gallina al día)','f_c','number',g.c)+campo('Alimento (S/ por kg)','f_a','number',+g.a.toFixed(3))+campo('Huevo (S/ por kg)','f_h','number',g.h)+campo('Huevos por kg','f_u','number',g.u),'Calcular','gsim','No guarda nada.')}
 ${caja('Resultado del simulador',tabla(['Concepto','Al mes'],[['Huevos',huevos.toFixed(0)],['Kilos de huevo',(huevos/g.u).toFixed(1)],['Cartones de 30',(huevos/30).toFixed(1)],['Costo de alimento',s(alim)],['Venta bruta',s(venta)],['<b>Ganancia</b>',s(venta-alim)]]))}`},
Inventario(){const porCat=porGrupo(D.aves,x=>x.categoria,x=>x.cantidad);
 return `<div class="r">${card('Aves',suma(D.aves,a=>a.cantidad))}${porCat.slice(0,4).map(x=>card(e(x[0]),x[1])).join('')}${card('Productos',D.productos.filter(p=>p.producto).length)}</div>
 ${form('Alimento en almacén',campo('Kilos que tienes ahora','kg','number'),'Actualizar','ga',D.kg_almacen==null?'':D.kg_almacen.toFixed(1)+' kg estimados hoy')}
 ${caja('Aves',tablaAves())}
 ${form('Agregar ave',campo('Código','av1')+campo('Categoría','av2')+campo('Sexo','av3')+campo('Raza','av4')+campo('Descripción','av5')+campo('Cantidad','av6','number',1)+campo('Fecha de nacimiento','av7','date')+campo('o edad aproximada (meses)','av8','number'),'Agregar','gav','Una fila por camada (mismo día de nacimiento).')}
 ${caja('Productos',tabla(['Código','Producto','Precio (S/)'],D.productos.filter(p=>p.producto).map(p=>[e(p.codigo),e(p.producto),`<input type="number" style="width:90px" data-pr="${e(p.codigo)}" value="${e(p.precio)}">`])))}
 ${form('Agregar producto',campo('Código','pr_c')+campo('Producto','pr_n')+campo('Precio (S/)','pr_p','number'),'Agregar','gpr')}`},
Salud(){const bajas=D.salud.filter(x=>x.tipo=='baja');
 return `<div class="r">${card('Próxima desparasitación',D.desparasitar||'sin registro','cada '+(D.config.dias_desparasitacion??45)+' días')}${card('Bajas del mes',suma(bajas.filter(x=>x.fecha.startsWith(D.mes)),x=>x.cantidad))}${card('Bajas totales',suma(bajas,x=>x.cantidad))}</div>
 ${form('Desparasitación',campo('Fecha','sf','date',D.hoy),'Registrar desparasitación','gd')}
 ${form('Baja de gallinas',campo('Fecha','bf','date',D.hoy)+sel('Corral','bc',D.corrales.map(c=>[c.corral,'Corral '+c.corral]))+campo('Cantidad','bn','number',1)+campo('Motivo','bm'),'Registrar baja','gb','Descuenta del corral. La tabla de aves se ajusta aparte.')}
 ${caja('Historial',tabla(['Fecha','Tipo','Corral','Cantidad','Nota'],[...D.salud].reverse().map(x=>[x.fecha,x.tipo,e(x.corral),e(x.cantidad),e(x.nota)])))}`},
Datos(){if(!D.ampliado)return falta;
 return `${vistaLibre()}<div class="c form"><h2>1. Descarga la plantilla</h2><p>Tiene una hoja por tipo de dato, con una fila de ejemplo que debes reemplazar.</p><button id="plantilla">Descargar plantilla Excel</button></div>
 <div class="c form"><h2>2. Sube tu archivo</h2><p>La plantilla llena o tu propio Excel: si las columnas son distintas, te preguntaré qué es cada una.</p><input type="file" id="archivo" accept=".xlsx,.xls,.csv"><p><small>Primero verás un resumen; no se guarda nada hasta que confirmes.</small></p></div>
 ${previa?caja('Resumen antes de guardar',tabla(['Hoja','Filas nuevas','Se omiten'],previa.res)+(previa.errores.length?`<p class="al">${previa.errores.slice(0,15).map(e).join('<br>')}</p>`:'')+(previa.total?'<button id="importar">Guardar '+previa.total+' filas</button>':'')):''}
 <div class="c form"><h2>Descargar todo</h2><button id="respaldo">Descargar mis datos en Excel</button></div>`},
'Configuración'(){const c=D.config,a=D.ampliado;
 return `${form('Precios y consumo',campo('Saco de postura (S/)','p1','number',c.precio_saco_postura)+campo('Kg por saco','p2','number',c.kg_por_saco)+campo('Kg por gallina al día','p3','number',c.consumo_kg_por_gallina_dia)+campo('Kilo de huevo (S/)','p4','number',c.precio_kg_huevo)+campo('Huevos por kilo','p5','number',c.huevos_por_kg)+(a?campo('Meta de postura (0 a 1)','p6','number',c.meta_postura)+campo('Días entre desparasitaciones','p7','number',c.dias_desparasitacion)+campo('Impuesto (0 a 1)','p8','number',c.impuesto):''),'Guardar','gp')}
 ${caja('Gallinas por corral',tabla(['Corral','Gallinas'],D.corrales.map(k=>[k.corral,`<input type="number" style="width:90px" data-cor="${+k.corral}" value="${k.gallinas}">`])))}
 ${form('Agregar corral',campo('Número de corral','nc','number',D.corrales.length+1)+campo('Gallinas','ng','number',0),'Agregar','gco')}
 ${a?form('Saldos iniciales para finanzas',campo('Fecha de los saldos','i_fecha_saldos','date',c.fecha_saldos||'')+SALDOS.map(x=>campo(x[1],'i_'+x[0],'number',c[x[0]])).join(''),'Guardar saldos','gsa','Solo cuentan los movimientos posteriores a esa fecha.'):falta}
 <div class="c form"><h2>Cuenta</h2><p>${e(D.correo)}</p><button id="salir">Cerrar sesión</button></div>`}};
const SALDOS=[['ini_caja','Efectivo'],['ini_cxc','Cuentas por cobrar'],['ini_inventario','Inventario (valor)'],['ini_inversion','Inversión en valores'],['ini_muebles','Muebles y equipos'],['ini_depreciacion','Depreciación acumulada'],['ini_diferidos','Gastos diferidos'],['ini_cxp','Cuentas por pagar'],['ini_prestamo','Préstamo bancario'],['ini_ingresos_dif','Ingresos diferidos'],['ini_capital','Capital'],['ini_resultados','Resultados acumulados']];

// Una foto por hoja: se agrega aqui cuando este el archivo en la carpeta fotos
const F=n=>`fotos/${n}.jpg?v=17`;
// Registro por corral con filtro: nunca más de 12 filas
let reg={a:null,d:1,h:null,c:'',p:null};
const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Setiembre','Octubre','Noviembre','Diciembre'];
function registro(){
 const anios=[...new Set([D.mes.slice(0,4),...D.meses.filter(m=>m.huevos!=null).map(m=>m.mes.slice(0,4))])].sort().reverse();
 const a=reg.a||D.mes.slice(0,4), d=reg.d, h=reg.h||(a==D.mes.slice(0,4)?+D.mes.slice(5):12), nums=D.corrales.map(c=>c.corral);
 const clave=(y,m)=>y+'-'+String(m).padStart(2,'0');
 const delMes=k=>D.prod.filter(x=>x.fecha.startsWith(k));
 const total=k=>{const l=delMes(k);return l.length?suma(l,x=>x.huevos):D.meses.find(m=>m.mes==k)?.huevos??'—'};
 const sel=(n,t,ops,v)=>`<label style="display:inline-block;margin:0 10px 10px 0"><small>${t}</small><br><select data-reg="${n}">${ops.map(([x,y])=>`<option value="${x}" ${x==v?'selected':''}>${y}</option>`).join('')}</select></label>`;
 const meses=MESES.map((n,i)=>[i+1,n]);
 let filtro=sel('a','Año',anios.map(x=>[x,x]),a)+sel('d','Desde',meses,d)+sel('h','Hasta',meses,h)+sel('c','Comparar con',[['','Ninguno'],...anios.filter(x=>x!=a).map(x=>[x,x])],reg.c==a?'':reg.c);
 const rango=Array.from({length:h-d+1},(_,i)=>d+i);
 if(reg.c&&reg.c!=a)return filtro+tabla(['Mes',a,reg.c,'Diferencia'],rango.map(m=>{const x=total(clave(a,m)),y=total(clave(reg.c,m));return[MESES[m-1],x,y,x=='—'||y=='—'?'—':x-y]}));
 if(d==h){ // un solo mes: día por día, de 12 en 12
  const f=[...new Set(delMes(clave(a,d)).map(x=>x.fecha))].sort(), n=Math.max(1,Math.ceil(f.length/12)), p=Math.min(reg.p??n-1,n-1), fin=f.length-(n-1-p)*12;
  return filtro+tabla(['Fecha',...nums.map(c=>'C'+c),'Total'],f.slice(Math.max(0,fin-12),fin).map(x=>[x,...nums.map(c=>D.registro[x+'|'+c]??''),suma(D.prod.filter(y=>y.fecha==x),y=>y.huevos)]))
   +(n>1?`<div><button class="s" data-pg="${p-1}" ${p?'':'disabled'}>‹ Anteriores</button> <small>${p+1} de ${n}</small> <button class="s" data-pg="${p+1}" ${p<n-1?'':'disabled'}>Siguientes ›</button></div>`:'')}
 return filtro+tabla(['Mes',...nums.map(c=>'C'+c),'Total'],rango.map(m=>{const l=delMes(clave(a,m));return[MESES[m-1],...nums.map(c=>l.some(x=>x.corral==c)?suma(l.filter(x=>x.corral==c),x=>x.huevos):'—'),total(clave(a,m))]}))
  +'<small>Elige el mismo mes en Desde y Hasta para verlo día por día.</small>'}
// Rendimiento: cada indicador sale de datos reales; si falta el dato, "Por registrar"
let etapa='incubacion';
const ETAPAS=[
 ['incubacion','Incubación','Los huevos que manda a incubar y cuántos pollitos regresan.','Pollitos nacidos ÷ huevos enviados','Envió 24 huevos y nacieron 18: 75 %.','80 % o más',['Antigüedad de los huevos al enviarlos','Huevos limpios, sin fisuras','Comparar un incubador con otro','Proporción de gallos por gallinas']],
 ['crianza','Crianza','Cuidar a los pollitos desde que llegan hasta que empiezan a poner.','Bajas en crianza ÷ pollitos nacidos','1 baja de 40 pollitos: 2,5 %.','5 % o menos',['Calor de los pollitos','Agua y alimento según la edad','Limpieza del corral']],
 ['postura','Postura','La etapa en que las gallinas ponen huevos.','Huevos ÷ gallinas al día (mes elegido)','12 huevos con 23 gallinas: 52 %.','',['Cantidad y calidad del alimento','Horas de luz','Edad de las gallinas','Salud y desparasitación']],
 ['recoleccion','Recolección','Recoger, revisar y guardar los huevos.','Huevos rotos ÷ recogidos','2 rotos de 60: 3,3 %.','2 % o menos',['Recoger más veces al día','Cama suficiente en los nidos','Forma de almacenar']],
 ['venta','Venta y entrega','Desde que el cliente pide hasta que recibe.','Pedidos entregados a tiempo','8 de 10 a tiempo: 80 %.','90 % o más',['Acordar fecha de entrega','Separar el stock comprometido','Agrupar entregas por zona']],
 ['cuarentena','Cuarentena','Tener separadas las aves nuevas hasta ver que están sanas.','Aves que pasan sanas ÷ aves traídas','5 sanas de 6 traídas: 83 %.','100 %',['Separarlas 2 a 4 semanas','Revisar parásitos y respiración al llegar','Anotar de qué criadero vienen']],
 ['mejora','Mejora de la línea','Ver si las crías de las aves traídas rinden más que las anteriores.','Postura de las crías frente a las anteriores','Crías 60 % y anteriores 52 %: 8 puntos más.','Cada generación mejor',['Anotar padre y madre de cada lote','Comparar a la misma edad','Elegir reproductores por postura y peso']]];
function medida(id){
 const inc=D.incubaciones||[],ing=D.ingresos||[],lleno=x=>x!=null&&x!=='';
 const razon=(l,n,d)=>{const a=suma(l,x=>x[n]),b=suma(l,x=>x[d]);return b?a/b:null};
 if(id=='incubacion'){const l=inc.filter(x=>lleno(x.nacidos));const r=razon(l,'nacidos','huevos');return{r,bien:r>=.8,barras:l.slice(-12).map(x=>[x.enviado,Math.round(x.nacidos/x.huevos*100)])}}
 if(id=='crianza'){const l=inc.filter(x=>lleno(x.bajas)&&+x.nacidos>0);const r=razon(l,'bajas','nacidos');return{r,bien:r<=.05,barras:l.slice(-12).map(x=>[x.enviado,Math.round(x.bajas/x.nacidos*100)])}}
 if(id=='postura'){const r=D.postura_mes;return{r,bien:r>=(D.config.meta_postura??.35),barras:D.dias}}
 if(id=='cuarentena'){const l=ing.filter(x=>lleno(x.sanas));const r=razon(l,'sanas','cantidad');return{r,bien:r>=1,barras:l.slice(-12).map(x=>[x.fecha,Math.round(x.sanas/x.cantidad*100)])}}
 return{r:null,barras:[]}}
function rendimiento(){
 const falta=!D.incubaciones;
 const tarjetas=ETAPAS.map(([id,n],i)=>{const m=medida(id);return `<button class="et${id==etapa?' on':''}" data-et="${id}"><img src="fotos/r/${id}.jpg" alt=""><small>Paso ${i+1}</small><span>${n}</span><b>${pct(m.r)}</b><em class="${m.r==null?'nd':m.bien?'ok':'rv'}">${m.r==null?'Por registrar':m.bien?'Bien':'Revisar'}</em></button>`}).join('');
 const [id,n,que,ind,ej,meta0,rev]=ETAPAS.find(x=>x[0]==etapa),m=medida(id),meta=id=='postura'?pct(D.config.meta_postura??.35)+' o más':meta0;
 const num=(t,c,x,max)=>`<input type="number" min="0" max="${max}" style="width:80px" data-${t}="${x.id}" data-campo="${c}" value="${x[c]??''}">`;
 return `<div class="c"><h2>Rendimiento</h2><small>Dónde se puede trabajar mejor. Toque una etapa.</small><div class="ets">${tarjetas}</div></div>
 <div class="c"><img class="gr" src="fotos/r/${id}.jpg" alt=""><h2>${n}: ${pct(m.r)}</h2><p>${que}</p><p><strong>Indicador:</strong> ${ind}<br><small>Ejemplo: ${ej}</small><br><strong>Meta:</strong> ${meta}</p><p><strong>Qué revisar:</strong></p><ul>${rev.map(x=>'<li>'+x+'</li>').join('')}</ul>${m.barras.length?barras(m.barras):'<small>Todavía no hay datos para graficar.</small>'}</div>
 ${falta?'<div class="c al">Para anotar tandas e ingresos falta ejecutar <b>actualizacion.sql</b> en Supabase (una sola vez).</div>':
 form('Tanda a incubar',campo('Fecha de envío','ti_f','date',D.hoy)+campo('Huevos enviados','ti_h','number')+campo('Incubador','ti_i')+campo('Costo (S/)','ti_c','number'),'Guardar','gti','Nacidos y bajas se llenan después, en la tabla.')
 +caja('Tandas',tabla(['Enviado','Huevos','Incubador','Costo','Nacidos','Bajas en crianza'],D.incubaciones.slice().reverse().map(x=>[x.enviado,x.huevos,e(x.incubador),x.costo==null?'—':s(x.costo),num('inc','nacidos',x,x.huevos),num('inc','bajas',x,x.nacidos??0)])))
 +form('Ingreso de aves',campo('Fecha de ingreso','ia_f','date',D.hoy)+campo('Raza','ia_r')+campo('Cantidad','ia_n','number')+campo('Criadero de origen','ia_o'),'Guardar','gia','Las sanas se anotan al terminar la cuarentena.')
 +caja('Ingresos',tabla(['Fecha','Raza','Cantidad','Origen','Pasan sanas'],D.ingresos.slice().reverse().map(x=>[x.fecha,e(x.raza),x.cantidad,e(x.origen),num('ing','sanas',x,x.cantidad)])))}`}
const FOTOS={Rendimiento:F('rendimiento'),Inicio:F('inicio'),'Producción':F('produccion'),Caja:F('caja'),Gastos:F('gastos'),Ventas:F('ventas'),Finanzas:F('finanzas'),Proyecciones:F('proyecciones'),Inventario:F('inventario'),Salud:F('salud'),'Configuración':F('configuracion'),Datos:F('datos')};
function portada(){const h=document.querySelector('.hero');let f=tab in FOTOS?FOTOS[tab]:FOTOS.Inicio;if(tab=='Proyecciones'&&matchMedia('(max-width:520px)').matches)f=F('proyecciones_cel');h.classList.toggle('foto',!!f);h.style.backgroundImage=f?`url(${f})`:''}
function pintar(){sucio=false;portada();const rep=['Datos','Configuración'].includes(tab)||(!D.ampliado&&['Ventas','Finanzas','Proyecciones'].includes(tab))?'':'<div class="acc"><button class="s" id="xls">Descargar reporte (Excel)</button><button class="s" id="pdf">Imprimir / PDF</button></div>';
 $('#v').innerHTML=rep+V[tab]();$('#nav').innerHTML=TABS.map((t,i)=>`<button data-i="${ICONOS[i]}" class="${t==tab?'on':''}">${t}</button>`).join('')}

// Reporte: cada tabla visible pasa a una hoja
function reporte(){const wb=XLSX.utils.book_new(),usados={};
 const res=[...document.querySelectorAll('#v .r .c')].filter(c=>!c.closest('.form')&&c.querySelector('b')).map(c=>[c.querySelector('span').textContent,c.querySelector('b').textContent,c.querySelector('small').textContent]);
 if(res.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Indicador','Valor','Nota'],...res]),'Resumen');
 document.querySelectorAll('#v table').forEach(t=>{const h=t.closest('.c').querySelector('h2').textContent.replace(/[\\\/?*\[\]:]/g,' ').slice(0,27);usados[h]=(usados[h]||0)+1;
  const f=[...t.rows].map(r=>[...r.cells].map(td=>{const i=td.querySelector('input,select');const x=i?i.value:td.querySelector('button')?'':td.textContent;const n=x.replace(/^S\/ /,'');return /^-?\d+(\.\d+)?$/.test(n)&&!/^0\d/.test(n)&&n.length<9?+n:x}));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(f),usados[h]>1?h+' '+usados[h]:h)});
 if(!wb.SheetNames.length)return alert('No hay datos para el reporte.');
 XLSX.writeFile(wb,`Ponderoza_${tab}_${D.mes}.xlsx`)}

function flujo(){const corte=D.config.fecha_saldos||'0000-00-00',o={};
 mov().forEach(m=>{const f=m.pago=='contado'?m.fecha:m.saldado;if(!f)return;const x=o[f.slice(0,7)]??={cobros:0,pagos:0,neto:0};const v=+m.monto;
  m.t=='venta'?x.cobros+=v:x.pagos+=v;if(f>corte)x.neto+=m.t=='venta'?v:-v});
 let saldo=+D.config.ini_caja;const mc=corte.slice(0,7);if(mc!='0000-00')o[mc]??={cobros:0,pagos:0,neto:0};
 return Object.keys(o).sort().map(mes=>{saldo+=o[mes].neto;return{mes,...o[mes],saldo:mes<mc?null:saldo}})}

function estados(){const c=D.config,S=D.saldo,imp=+c.impuesto;
 const er=f=>{const v=suma(D.ventas.filter(f),x=>x.monto),g=D.gastos.filter(f),cv=suma(g.filter(x=>x.categoria=='Costo de ventas'),x=>x.monto),op=suma(g,x=>x.monto)-cv,ai=v-cv-op;return{v,cv,ub:v-cv,op,ai,i:ai>0?ai*imp:0,n:ai>0?ai*(1-imp):ai,g}};
 const m=er(x=>x.fecha.startsWith(D.mes)),ac=er(x=>x.fecha<=D.mes+'-31');
 const fila=(t,k)=>[t,s(m[k]),s(ac[k])],cats=porGrupo(ac.g.filter(x=>x.categoria!='Costo de ventas'),x=>x.categoria||'Sin categoría',x=>x.monto);
 const ac_=S.caja+S.cxc+ +c.ini_inventario+ +c.ini_diferidos+ +c.ini_inversion,anc=c.ini_muebles-c.ini_depreciacion,act=ac_+anc;
 const pc=S.cxp+ +c.ini_ingresos_dif,pas=pc+ +c.ini_prestamo,pat=+c.ini_capital+S.resultados,dif=act-pas-pat;
 const div=(a,b)=>b?a/b:null;
 return{m,act,ac_,pc,
  resultados:tabla(['Concepto',D.mes,'Acumulado'],[fila('Ventas','v'),fila('Costo de ventas','cv'),fila('<b>Utilidad bruta</b>','ub'),fila('Gastos operativos','op'),fila('Utilidad antes de impuestos','ai'),fila('Impuestos','i'),fila('<b>Utilidad neta</b>','n')])+'<h3>Gastos operativos acumulados</h3>'+tabla(['Categoría','Monto'],cats.map(x=>[e(x[0]),s(x[1])])),
  balance:`${caja('Estado de situación financiera (a hoy)',tabla(['Activo','S/'],[['Efectivo',s(S.caja)],['Cuentas por cobrar',s(S.cxc)],['Inventario',s(c.ini_inventario)],['Gastos diferidos',s(c.ini_diferidos)],['Inversión en valores',s(c.ini_inversion)],['Muebles y equipos (neto)',s(anc)],['<b>Total activo</b>',s(act)]])+'<h3></h3>'+tabla(['Pasivo y patrimonio','S/'],[['Cuentas por pagar',s(S.cxp)],['Ingresos diferidos',s(c.ini_ingresos_dif)],['Préstamo bancario',s(c.ini_prestamo)],['Capital',s(c.ini_capital)],['Resultados acumulados',s(S.resultados)],['<b>Total pasivo y patrimonio</b>',s(pas+pat)],['Diferencia por explicar',s(dif)]])+'<small>Inventario, préstamo, capital y demás saldos se cambian en Configuración.</small>')}
 ${caja('Ratios',tabla(['Ratio','Valor'],[['Razón corriente',r2(div(ac_,pc))],['Prueba ácida',r2(div(ac_-c.ini_inventario-c.ini_diferidos,pc))],['Razón de caja',r2(div(S.caja,pc))],['Activo / Pasivo',r2(div(act,pas))],['Pasivo / Patrimonio',r2(div(pas,pat))],['ROE (acumulado)',pct(div(S.resultados,pat))],['ROA (acumulado)',pct(div(S.resultados,act))]]))}`}}

function proyeccion(){const c=D.config;
 // Otros gastos: promedio de los meses con gastos que no son alimento ni costo de ventas
 const otros=D.gastos.filter(g=>!/alimento|costo de ventas/i.test(g.categoria||'')),nm=new Set(otros.map(g=>g.fecha.slice(0,7))).size;
 const p={n:+(pro.n??12),g:+(pro.g??D.gallinas),x:+(pro.x??0),r:+(pro.r??+(D.postura_mes??.3).toFixed(3)),h:+(pro.h??c.precio_kg_huevo),a:+(pro.a??c.precio_saco_postura),o:+(pro.o??(nm?suma(otros,g=>g.monto)/nm:0).toFixed(2))};
 let acum=D.saldo.caja,[y,m]=D.hoy.split('-').map(Number);const filas=[];
 for(let i=0;i<Math.min(Math.max(p.n,1),60);i++){m++;if(m>12){m=1;y++}
  const gall=Math.max(0,p.g+p.x*i),huevos=gall*p.r*30,venta=huevos/c.huevos_por_kg*p.h,alim=gall*c.consumo_kg_por_gallina_dia*30*p.a/c.kg_por_saco,neto=venta-alim-p.o;
  acum+=neto;filas.push([y+'-'+String(m).padStart(2,'0'),Math.round(gall),Math.round(huevos),s(venta),s(alim),s(p.o),s(neto),s(acum)])}
 return form('Supuestos de la proyección',campo('Meses','y_n','number',p.n)+campo('Gallinas al inicio','y_g','number',p.g)+campo('Gallinas nuevas por mes','y_x','number',p.x)+campo('Postura (0 a 1)','y_r','number',p.r)+campo('Huevo (S/ por kg)','y_h','number',p.h)+campo('Saco de postura (S/)','y_a','number',p.a)+campo('Otros gastos por mes (S/)','y_o','number',p.o),'Proyectar','gpro','Es un estimado: no incluye la compra de las aves nuevas y no guarda nada.')
  +caja('Proyección de flujo de caja',tabla(['Mes','Gallinas','Huevos','Ventas','Alimento','Otros','Flujo neto','Caja acumulada'],filas))}

// ---------- Excel con formato propio ----------
const CAMPOS={Produccion:['fecha*','corral*','huevos*','gallinas'],Movimientos:['fecha*','tipo','concepto*','categoria','monto*','pago'],Pedidos:['fecha','cliente*','contacto','producto','codigo','cantidad*','precio*','distrito','region','estado'],Historico:['mes*','huevos','ventas','gallinas']};
function vistaLibre(){if(!libre)return'';
 return libre.hojas.map((h,i)=>{const cols=[['','— ninguna —'],...h.cab.map((c,j)=>[String(j),c||'Columna '+(j+1)])];
  return `<div class="c form"><h2>Hoja "${e(h.nombre)}" (${h.filas.length} filas)</h2><div class="r">${sel('¿Qué contiene?','l'+i+'_t',[['','No subir'],['Matriz','Huevos por día, una columna por corral'],['Produccion','Huevos (una fila por corral)'],['Movimientos','Ventas y gastos'],['Pedidos','Pedidos'],['Historico','Totales por mes']],h.tipo)}
  ${h.tipo=='Matriz'?sel('Columna de fecha o día','l'+i+'_fecha',cols,h.mapa.fecha)+campo('Mes (solo si dice "Día 1, Día 2")','l'+i+'_mes','month',h.mes||''):
    (CAMPOS[h.tipo]||[]).map(c=>{const k=c.replace('*','');return sel(c,'l'+i+'_'+k,cols,h.mapa[k])}).join('')}
  ${h.tipo=='Movimientos'&&!h.mapa.tipo?sel('Si no hay columna "tipo", todo es','l'+i+'_def',[['gasto','Gasto'],['venta','Venta']],h.def):''}</div>
  ${h.tipo=='Matriz'?'<small>Corrales reconocidos: '+h.corrales.map(x=>x[1]).join(', ')+'</small>':''}</div>`}).join('')+'<div class="c form"><button id="revlibre">Revisar datos</button> <small>Los campos con * son obligatorios.</small></div>'}
