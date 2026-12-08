/* Generado por tools/extract_motor.py desde index.html (app actual). No editar a mano.
   Mismas reglas de cálculo que la app actual; el estado y la fecha de hoy entran como parámetros. */
const COLS = ['cambios', 'fijos', 'clientes', 'cotizaciones', 'obras', 'cobros', 'gastos', 'materiales', 'agenda', 'equipo', 'config', 'marketing', 'productos', 'ventas', 'servicios', 'plantillas', 'bitacora', 'fotos', 'solicitudes', 'guias', 'importaciones', 'movcaja', 'cuadraturas'];
export function makeMotor(S, opts = {}) {
  S = S || {};
  COLS.forEach(function (c) { if (!Array.isArray(S[c])) S[c] = []; });
  var __today = opts.today;
  var IVA=0.19;
  var OB_ACT={"En curso":1,"Programada":1,"Pausada":1,"Aceptada":1};
  var KS_PRE={"1361":[20905830,3360000],"1362":[16857450,2400000],"1363":[20905830,3360000],"1364":[16857450,2400000],"1367":[16513240,2640000],"1368":[13203220,1920000],"1365":[1602690,480000],"1366":[2109410,600000],"1358":[2835000,600000],"1359":[3861755,720000],"1360":[1050000,360000],"1369":[10731150,2160000],"1370":[8598600,1920000]};
  var CIERRE=[["informe","Informe final enviado al cliente"],["garantia","Carta o certificado de garantía entregado"],["factura","Factura emitida por lo cobrado"],["saldo","Saldo cobrado completo"],["fotos","Fotos de antes y después"],["resena","Reseña en Google pedida"],["revision","Revisión anual agendada"]];
  function today(){return __today||iso(new Date())}
function addDays(s,n){var p=s.split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return iso(d)}
function addMonths(s,n){var d=pdate(s);d.setMonth(d.getMonth()+(+n||0));return iso(d)}
function byId(c,id){if(!id)return null;for(var i=0;i<S[c].length;i++)if(S[c][i].id===id)return S[c][i];return null}
function cajaAcum(m){var k=cajaInicio(),acc=0;while(k<=m){acc+=cajaMes(k).saldo;k=mesNext(k)}return acc}
function cajaInicio(){var f=[];S.cobros.forEach(function(x){if(pagado(x)&&x.fecha)f.push(x.fecha)});S.ventas.forEach(function(v){if(v.fecha)f.push(v.fecha)});S.gastos.forEach(function(g){if(g.fecha)f.push(g.fecha)});S.movcaja.forEach(function(x){if(x.fecha)f.push(x.fecha)});f.sort();return f.length?f[0].slice(0,7):today().slice(0,7)}
function cajaMes(m){var ent=sum(S.cobros.filter(function(x){return pagado(x)&&(x.fecha||"").slice(0,7)===m}),function(x){return x.monto})+sum(S.ventas.filter(function(v){return v.estado!=="Pendiente de pago"&&(v.fecha||"").slice(0,7)===m}),ventaTotal);
  var sal=sum(S.gastos.filter(function(g){return (g.fecha||"").slice(0,7)===m&&!gInterno(g)}),function(g){return gastoNum(g).total});
  var mv=movMes(m);return {ent:ent,sal:sal,ret:mv.ret,apo:mv.apo,imp:mv.imp,aj:mv.aj,saldo:ent+mv.apo-sal-mv.imp-mv.ret+mv.aj}}
function cierreEst(o){var c=o.cierre||{},cb=S.cobros.filter(function(x){return x.obraId===o.id}),k=obraCalc(o);
  var auto={factura:cb.length>0&&cb.every(function(x){return docVenta(x)==="Sin documento"||!!x.documento}),saldo:k.porCobrar<=0,fotos:!!(o.fotos||(S.fotos||[]).some(function(f){return f.obraId===o.id})),resena:!!o.resenaPedida,revision:!!revAnual(o)};
  var it=CIERRE.map(function(x){var a=auto[x[0]],ok=!!(c[x[0]]||a);return {k:x[0],l:x[1],ok:ok,auto:!!a}});return {it:it,n:it.filter(function(x){return x.ok}).length,tot:it.length,falta:it.filter(function(x){return !x.ok})}}
function cobRef(x){if(x.c==="obras"){var o=byId("obras",x.id)||{},pc=S.cobros.filter(function(c){return c.obraId===o.id&&!pagado(c)&&c.vence}).map(function(c){return c.vence}).sort()[0];return pc||o.termino||today()}var cb=byId("cobros",x.id)||{};return cb.vence||today()}
function cobTramos(){var t=today(),L=porCobrarRes().filter(function(x){return x.exig>0}).map(function(x){var r=cobRef(x),d=Math.max(0,Math.round((pdate(t)-pdate(r))/864e5));return Object.assign({},x,{ref:r,dias:d})});
  return [["Al día o hasta 30 días",L.filter(function(x){return x.dias<=30})],["31 a 60 días",L.filter(function(x){return x.dias>30&&x.dias<=60})],["Más de 60 días",L.filter(function(x){return x.dias>60})]]}
function cobroNum(x){var d=docVenta(x),t=Math.round(+x.monto||0),r;if(x.tipo==="IVA"&&d!=="Sin documento")r={neto:0,iva:t,total:t};else if(x.ivaAparte==="Sí")r={neto:t,iva:0,total:t};else r=splitIva(x.monto,d);r.doc=d;return r}
function cobroQuien(x){return nameOf("obras",x.obraId)||nameOf("clientes",x.clienteId)||"Sin obra ni cliente"}
function contaMes(m){var V=libroVentas(m),C=libroCompras(m),cfg=byId("config","contabilidad")||{},aj=ivaAj(m),ajm=aj?aj.monto:0;
  var deb=sum(V,function(x){return x.iva}),cred=sum(C,function(x){return x.iva}),ret=sum(C,function(x){return x.ret||0});
  var all=mesesConta(),first=all[0]||m,rem=0,k=first;
  while(k<m){var Vk=libroVentas(k),Ck=libroCompras(k);var d=sum(Vk,function(x){return x.iva}),c=sum(Ck,function(x){return x.iva});var ak=ivaAj(k);rem=Math.max(0,c+rem-d-(ak?ak.monto:0));var dk=f29Dec(k);if(dk&&dk.c77!=null&&dk.c77!=="")rem=Math.max(0,Math.round(+dk.c77)||0);var dd=pdate(k+"-01");dd.setMonth(dd.getMonth()+1);k=iso(dd).slice(0,7)}
  var ventasNeto=sum(V,function(x){return x.neto}),ventasDoc=sum(V.filter(function(x){return x.doc!=="Sin documento"}),function(x){return x.neto});
  var ppmR=(cfg.ppmDesde&&m<cfg.ppmDesde&&cfg.ppmAnt!=null)?+cfg.ppmAnt||0:+cfg.ppm||0,ppm=Math.round(ventasDoc*ppmR/100);
  var ivaPagar=Math.max(0,deb-cred-rem+ajm),remSig=Math.max(0,cred+rem-deb-ajm);
  var compNeto=sum(C,function(x){return x.neto});
  var dec=f29Dec(m);return {aj:aj,dec:dec,f29dec:dec&&dec.c91!=null&&dec.c91!==""?Math.round(+dec.c91)||0:null,ivaPend:sum(C,function(x){return x.ivaPend||0}),V:V,C:C,deb:deb,cred:cred,rem:rem,ivaPagar:ivaPagar,remSig:remSig,ret:ret,ppm:ppm,ppmR:ppmR,f29:ivaPagar+ret+ppm,ventasNeto:ventasNeto,ventasTotal:sum(V,function(x){return x.total}),compNeto:compNeto,compTotal:sum(C,function(x){return x.total}),resultado:ventasNeto-compNeto}}
function costoPrev(o){if(+o.costoPrevisto>0){var mp=+o.moPrevista||0;return {mat:Math.max(0,+o.costoPrevisto-mp),mo:mp,tot:+o.costoPrevisto}}var c=byId("cotizaciones",o.cotizacionId);if(!c)return null;var k=ksCost(c);if(k.mat==null&&k.mo==null)return null;var f=(+c.neto||0)&&(+o.neto||0)?(+o.neto)/(+c.neto):1;return {mat:Math.round((+k.mat||0)*f),mo:Math.round((+k.mo||0)*f),tot:Math.round(((+k.mat||0)+(+k.mo||0))*f)}}
function costoReal(o){var G=S.gastos.filter(function(x){return x.obraId===o.id}),mo=sum(G.filter(function(x){return x.categoria==="Mano de obra"}),function(x){return x.monto});var tot=obraCalc(o).gastos;return {mo:mo,mat:tot-mo,tot:tot}}
function docVenta(x){if(x.doc)return x.doc;var o=byId("obras",x.obraId);return o&&o.conIva==="No"?"Sin documento":"Factura"}
function embudo(dias){var t=today(),d0=addDays(t,-(dias||90));
  var sol=S.solicitudes.filter(function(x){return (x.fecha||"")>=d0}),vis=S.agenda.filter(function(a){return a.tipo==="Visita técnica"&&a.hecho&&(a.fecha||"")>=d0&&(a.fecha||"")<=t});
  var cot=S.cotizaciones.filter(function(c){return (c.fecha||"")>=d0&&(+c.neto||0)>0&&c.estado!=="Borrador"}),cli={};cot.forEach(function(c){cli[c.clienteId]=1});
  var ac=cot.filter(function(c){return c.estado==="Aceptada"}),acCli={};ac.forEach(function(c){acCli[c.clienteId]=1});
  var vc=vis.filter(function(a){return a.cobroVisita==="Sí"}),vn=vis.filter(function(a){return a.cobroVisita==="No"}),vs=vis.filter(function(a){return a.cobroVisita!=="Sí"&&a.cobroVisita!=="No"});
  var visGan=vis.filter(function(a){return a.clienteId&&acCli[a.clienteId]}).length;
  return {d0:d0,sol:sol.length,vis:vis.length,vc:vc.length,vn:vn.length,vs:vs.length,cotCli:Object.keys(cli).length,cot:cot.length,ac:ac.length,acCli:Object.keys(acCli).length,acNeto:sum(ac,function(c){return c.neto}),ven:cot.filter(function(c){return c.estado==="Vencida"}).length,rech:cot.filter(function(c){return c.estado==="Rechazada"}).length,abiertas:cot.filter(function(c){return c.estado==="Enviada"}).length,visGan:visGan,tasaVis:vis.length?visGan/vis.length:null}}
function f29Dec(m){var c=byId("config","f29")||{};return c.periodos&&c.periodos[m]||null}
function f29Pend(hasta){var k=cajaInicio(),L=[],tot=0;hasta=hasta||today().slice(0,7);
  while(k<=hasta){var ck=contaMes(k),P=S.movcaja.filter(function(x){return x.tipo==="Pago de impuestos (F29)"&&x.periodo===k}),pg=sum(P,function(x){return +x.monto||0});
    var f=ck.f29dec!=null?Math.max(0,ck.f29dec-pg):(P.length?0:ck.f29);if(f>0){L.push({m:k,f29:f,dec:ck.f29dec!=null});tot+=f}k=mesNext(k)}return {tot:tot,L:L}}
function fdate(s,long){var d=pdate(s);if(!d)return "";return d.toLocaleDateString("es-CL",long?{weekday:"long",day:"numeric",month:"long"}:{day:"numeric",month:"short",year:(s.slice(0,4)==today().slice(0,4)?undefined:"numeric")})}
function fechaVenta(x){if(x.porEmitir==="Sí"&&!x.fdoc)return "";return x.fdoc||(pagado(x)?x.fecha:"")||""}
function fijoAnual(f){return f&&f.frecuencia==="Anual"}
function fijoAplica(f,m){if(f.activo==="No"||!(+f.monto>0))return false;if(m<fijoDesde(f))return false;if(f.hasta&&m>f.hasta)return false;return m<=today().slice(0,7)}
function fijoDesde(f){return f.desde||(f.creado?iso(new Date(+f.creado)).slice(0,7):today().slice(0,7))}
function fijoGastos(f,m){var lo=fijoAnual(f)?addMonths(m+"-01",-11).slice(0,7):m;return S.gastos.filter(function(g){var gm=(g.fecha||"").slice(0,7);return g.fijoId===f.id&&gm>=lo&&gm<=m})}
function fijoNum(f,m){return gastoNum({documento:f.documento||"Sin documento",total:Math.round((+f.monto||0)/(fijoAnual(f)?12:1)),fecha:(m||today().slice(0,7))+"-01"})}
function fijosEst(m){return S.fijos.filter(function(f){return fijoAplica(f,m)&&!fijoGastos(f,m).length}).map(function(f){var k=fijoNum(f,m);return {id:f.id,nombre:f.nombre||"Gasto fijo",cat:f.categoria||"",doc:f.documento||"",neto:k.neto,total:k.total}})}
function flowPend(){return S.cobros.filter(function(x){return pagado(x)&&/^Flow/.test(x.medio||"")&&!S.gastos.some(function(g){return g.comisionDe===x.id})&&!x.sinComision})}
function flowRate(){var c=byId("config","renta")||{};return +c.flowPct>0?+c.flowPct:3.19}
function gInterno(g){return g.documento==="Saldo de otra obra"||g.documento==="Salida de bodega"}
function gItem(g){var k=gastoNum(g);return {c:"gastos",id:g.id,fecha:g.fecha||"",doc:k.doc,folio:g.folio||"",quien:g.proveedor||g.descripcion||g.categoria||"Gasto",det:[g.categoria,g.proveedor&&g.descripcion?String(g.descripcion).split("\n")[0].slice(0,90):""].filter(Boolean).join(" · "),cat:g.categoria||"Otros",desc:String(g.descripcion||"").split("\n")[0].split(/[.(]/)[0].slice(0,70),obra:g.obraId||"",neto:k.neto,iva:k.iva,total:k.total}}
function gastoIva(g){if(g.iva!=null&&g.iva!=="")return +g.iva||0;return g.documento==="Factura"?Math.round((+g.monto||0)*IVA):0}
function gastoNum(g){var d=g.documento||"Sin documento";
  if(d==="Saldo de otra obra"||d==="Salida de bodega"){var tt=Math.round(+(g.total!=null&&g.total!==""?g.total:g.monto)||0);return {doc:d,neto:tt,iva:0,ret:0,total:tt,pago:0}}
  if(g.total!=null&&g.total!==""){var t=Math.round(+g.total||0);
    if(d==="Factura"){var iv=g.ivaManual!=null&&g.ivaManual!==""?Math.round(+g.ivaManual):t-Math.round(t/(1+IVA));return {doc:d,neto:t-iv,iva:iv,ret:0,total:t,pago:t}}
    if(d==="Boleta de honorarios"){var r=Math.round(t*retRate(g.fecha));return {doc:d,neto:t,iva:0,ret:r,total:t,pago:t-r}}
    return {doc:d,neto:t,iva:0,ret:0,total:t,pago:t}}
  var n=Math.round(+g.monto||0),i=gastoIva(g);return {doc:d,neto:n,iva:i,ret:0,total:n+i,pago:n+i}}
function idpcRate(y){var c=byId("config","renta")||{};if(c.idpc!=null&&c.idpc!=="")return +c.idpc;y=+y||+today().slice(0,4);return y<=2027?12.5:y===2028?15:25}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function ivaAj(m){var c=byId("config","iva")||{},a=c.ajustes&&c.ajustes[m];return a&&+a.monto?{monto:Math.round(+a.monto),sii:+a.sii||0,fecha:a.fecha||"",nota:a.nota||""}:null}
function ksCost(c){var p=KS_PRE[String(c.numero||"").replace(/\D/g,"")];return {mat:c.simMat!=null?+c.simMat:(p?p[0]:null),mo:c.simMo!=null?+c.simMo:(p?p[1]:null)}}
function libroCompras(m){return S.gastos.filter(function(g){return (g.fecha||"").slice(0,7)===m&&!gInterno(g)}).map(function(g){var k=gastoNum(g);return {c:"gastos",id:g.id,fecha:g.fecha,doc:k.doc,folio:g.folio||"",quien:g.proveedor||"",det:[g.porRecibir==="Sí"&&k.iva?"factura por recibir":"",g.descripcion,g.categoria,nameOf("obras",g.obraId)].filter(Boolean).join(" · "),cat:g.categoria||"",obra:g.obraId||"",neto:k.neto,iva:g.porRecibir==="Sí"?0:k.iva,ivaPend:g.porRecibir==="Sí"?k.iva:0,ret:k.ret,total:k.total,pago:k.pago}}).sort(function(a,b){return a.fecha.localeCompare(b.fecha)})}
function libroVentas(m){var L=[];
  S.cobros.forEach(function(x){var f=fechaVenta(x);if(f.slice(0,7)!==m)return;var k=cobroNum(x);L.push({c:"cobros",id:x.id,fecha:f,doc:k.doc,folio:x.documento||"",quien:cobroQuien(x),det:x.tipo||"",neto:k.neto,iva:k.iva,total:k.total,pag:pagado(x)})});
  S.ventas.forEach(function(v){if((v.fecha||"").slice(0,7)!==m)return;var k=ventaNum(v);L.push({c:"ventas",id:v.id,fecha:v.fecha,doc:k.doc,folio:"",quien:v.comprador||"",det:"Venta "+(nameOf("productos",v.productoId)||"Acrimper"),neto:k.neto,iva:k.iva,total:k.total,pag:v.estado!=="Pendiente de pago"})});
  return L.sort(function(a,b){return a.fecha.localeCompare(b.fecha)})}
function mesLabel(m,long){return pdate(m+"-01").toLocaleDateString("es-CL",long?{month:"long",year:"numeric"}:{month:"short"})}
function mesNext(m){var d=pdate(m+"-01");d.setMonth(d.getMonth()+1);return iso(d).slice(0,7)}
function mesPrev(m){var d=pdate(m+"-01");d.setMonth(d.getMonth()-1);return iso(d).slice(0,7)}
function mesesConta(){var ms={};S.cobros.forEach(function(x){var f=fechaVenta(x);if(f)ms[f.slice(0,7)]=1});S.ventas.forEach(function(v){if(v.fecha)ms[v.fecha.slice(0,7)]=1});S.gastos.forEach(function(g){if(g.fecha)ms[g.fecha.slice(0,7)]=1});ms[today().slice(0,7)]=1;return Object.keys(ms).sort()}
function misAnio(y,hasta){var out=[],acc=0;for(var i=1;i<=12;i++){var m=y+"-"+pad(i);if(m>hasta)break;var r=misMes(m);acc+=r.gan;r.acc=acc;out.push(r)}return out}
function misMes(m){var k=contaMes(m);
  var OB=S.obras.filter(function(o){return o.estado==="Terminada"&&obraFecha(o).slice(0,7)===m}).map(obraRes).sort(function(a,b){return a.fin.localeCompare(b.fin)});
  var OV=[];S.cobros.forEach(function(x){if(x.obraId&&byId("obras",x.obraId))return;var f=fechaVenta(x)||(pagado(x)?x.fecha||"":"");if(f.slice(0,7)!==m)return;var n=cobroNum(x);OV.push({c:"cobros",id:x.id,fecha:f,doc:n.doc,folio:x.documento||"",quien:cobroQuien(x),det:x.tipo||"",neto:n.neto,iva:n.iva,total:n.total,pag:pagado(x)})});
  S.ventas.forEach(function(v){if((v.fecha||"").slice(0,7)!==m)return;var n=ventaNum(v);OV.push({c:"ventas",id:v.id,fecha:v.fecha,doc:n.doc,folio:"",quien:v.comprador||"",det:"Venta "+(nameOf("productos",v.productoId)||"Acrimper"),neto:n.neto,iva:n.iva,total:n.total,pag:v.estado!=="Pendiente de pago"})});
  OV.sort(function(a,b){return a.fecha.localeCompare(b.fecha)});
  var gen=S.gastos.filter(function(g){return (g.fecha||"").slice(0,7)===m&&!gInterno(g)&&!(g.obraId&&byId("obras",g.obraId))&&!fijoAnual(byId("fijos",g.fijoId))}).map(gItem);
  S.fijos.filter(fijoAnual).forEach(function(f){fijoGastos(f,m).forEach(function(g){var it=gItem(g);it.neto=Math.round(it.neto/12);it.iva=Math.round((it.iva||0)/12);it.total=Math.round((it.total||0)/12);it.desc=(f.nombre||"Gasto anual")+" · 1/12 del pago anual de "+fdate(g.fecha);gen.push(it)})});
  gen.sort(function(a,b){return a.fecha.localeCompare(b.fecha)});
  var fe=fijosEst(m),vO=sum(OB,function(x){return x.venta}),vX=sum(OV,function(x){return x.neto}),ventas=vO+vX,cd=sum(OB,function(x){return x.costo}),cgr=sum(gen,function(x){return x.neto}),cfe=sum(fe,function(x){return x.neto}),cg=cgr+cfe,mb=ventas-cd,gan=mb-cg;
  var conDoc=sum(OB.filter(function(x){return !x.sinIva}),function(x){return x.venta})+sum(OV.filter(function(x){return x.doc!=="Sin documento"}),function(x){return x.neto});
  var dir=[];OB.forEach(function(r){r.G.forEach(function(g){var c=Object.assign({},g);c.det=[r.nombre,g.det].filter(Boolean).join(" · ");dir.push(c)})});
  var V=OB.map(function(r){return {c:"obras",id:r.id,fecha:r.fin,doc:r.sinIva?"Sin documento":"Factura",folio:"",quien:r.nombre,det:[r.cliente,r.cots,"obra terminada"].filter(Boolean).join(" · "),neto:r.venta,iva:0}}).concat(OV);
  return {m:m,k:k,OB:OB,OV:OV,V:V,gen:gen,fe:fe,dir:dir,vO:vO,vX:vX,ventas:ventas,conDoc:conDoc,sinDoc:ventas-conDoc,ivaCobrado:k.deb,nV:V.length,cd:cd,cg:cg,cgr:cgr,cfe:cfe,mb:mb,mbp:ventas?mb/ventas:0,gan:gan,ganp:ventas?gan/ventas:0}}
function movDe(m,tipo){return S.movcaja.filter(function(x){return (x.fecha||"").slice(0,7)===m&&(!tipo||x.tipo===tipo)})}
function movMes(m){return {aj:sum(movDe(m,"Ajuste de caja (suma)"),function(x){return +x.monto||0})-sum(movDe(m,"Ajuste de caja (resta)"),function(x){return +x.monto||0}),ret:sum(movDe(m,"Retiro de utilidades"),function(x){return +x.monto||0}),apo:sum(movDe(m,"Aporte del dueño"),function(x){return +x.monto||0}),imp:sum(movDe(m,"Pago de impuestos (F29)"),function(x){return +x.monto||0})}}
function nameOf(c,id){var r=byId(c,id);if(!r)return "";return c==="cotizaciones"?("COT "+r.numero):(r.nombre||r.titulo||"")}
function obraCalc(o){var g=sum(S.gastos.filter(function(x){return x.obraId===o.id}),function(x){return x.monto})-sum(S.gastos.filter(function(x){return x.documento==="Saldo de otra obra"&&x.obraOrigenId===o.id&&x.obraId!==o.id}),function(x){return x.monto});var c=sum(S.cobros.filter(function(x){return x.obraId===o.id&&pagado(x)}),function(x){return x.monto});var cn=sum(S.cobros.filter(function(x){return x.obraId===o.id&&pagado(x)}),function(x){return cobroNum(x).neto});var neto=+o.neto||0;var ivaAp=sum(S.cobros.filter(function(x){return x.obraId===o.id&&x.tipo==="IVA"}),function(x){return x.monto});var total=o.conIva==="No"?Math.round(neto+ivaAp):Math.round(neto*(1+IVA));return {gastos:g,cobrado:c,cobradoNeto:cn,disponible:cn-g,total:total,porCobrar:Math.max(0,total-c),ganancia:neto-g,margen:neto?(neto-g)/neto:0}}
function obraFecha(o){return o.termino||o.inicio||((byId("cotizaciones",o.cotizacionId)||{}).fecha)||""}
function obraRes(o){var c=obraCalc(o),pend=S.cobros.filter(function(x){return x.obraId===o.id&&!pagado(x)}),pc=pend.length?sum(pend,function(x){return x.monto}):c.porCobrar;
  var ids=(o.cotizaciones&&o.cotizaciones.length?o.cotizaciones:[o.cotizacionId]),cots=ids.map(function(id){var q=byId("cotizaciones",id);return q&&q.numero?q.numero:""}).filter(Boolean);
  var G=S.gastos.filter(function(g){return g.obraId===o.id&&g.documento!=="Saldo de otra obra"}).map(gItem),cat={};G.forEach(function(g){cat[g.cat]=(cat[g.cat]||0)+g.neto});
  var prev=+o.costoPrevisto||0,v=+o.neto||0;
  return {o:o,id:o.id,nombre:o.nombre||"Obra",cliente:nameOf("clientes",o.clienteId)||"",cots:cots.length?"COT "+cots.join(" + "):"",estado:o.estado||"",fin:obraFecha(o),venta:v,costo:c.gastos,gan:c.ganancia,margen:c.margen,cobrado:c.cobrado,total:c.total,porCobrar:pc,G:G,cat:cat,prev:prev,ganPrev:prev?v-prev:null,sinIva:o.conIva==="No"}}
function pad(n){return (n<10?"0":"")+n}
function pagado(x){return x.estado!=="Pendiente"}
function pdate(s){if(!s)return null;var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function porCobrarRes(){var t=today(),L=[];
  S.obras.forEach(function(o){var x=obraRes(o);if(!(x.porCobrar>0))return;var ter=o.estado==="Terminada",venc=sum(S.cobros.filter(function(c){return c.obraId===o.id&&!pagado(c)&&c.vence&&c.vence<=t}),function(c){return c.monto}),ex=ter?x.porCobrar:Math.min(x.porCobrar,venc);
    L.push({c:"obras",id:o.id,quien:x.nombre,det:[x.cliente,x.cots,x.estado].filter(Boolean).join(" · "),monto:x.porCobrar,exig:ex,ter:ter})});
  S.cobros.forEach(function(x){if(pagado(x)||(x.obraId&&byId("obras",x.obraId)))return;var v=!!(x.vence&&x.vence<=t);L.push({c:"cobros",id:x.id,quien:cobroQuien(x),det:[x.tipo,x.vence?"esperado "+fdate(x.vence):""].filter(Boolean).join(" · "),monto:+x.monto||0,exig:v?+x.monto||0:0,ter:v})});return L}
function proyCaja(){var t=today(),E=[],fin=addDays(t,90);function add(f,tipo,q,mto,o){if(!(mto>0))return;if(!f||f<t)f=t;if(f>fin)return;E.push({f:f,tipo:tipo,q:q,m:Math.round(mto),o:o||null})}
  var sinF=0;
  S.cobros.filter(function(x){return !pagado(x)}).forEach(function(x){var o=x.obraId&&byId("obras",x.obraId),f=x.vence||"";
    if(!f&&o){if(o.estado==="Terminada")f=t;else if(/Anticipo/.test(x.tipo||""))f=o.inicio||t;else f=o.termino||(o.inicio?addDays(o.inicio,14):"")}
    if(!f){sinF+=+x.monto||0;return}add(f,"ent",(x.tipo||"Cobro")+" · "+cobroQuien(x),+x.monto,["cobros",x.id])});
  var m=t.slice(0,7);for(var i=0;i<4;i++){var mm=m;S.fijos.forEach(function(f){if(f.activo==="No"||!(+f.monto>0)||mm<fijoDesde(f)||(f.hasta&&mm>f.hasta))return;var dia=pad(Math.min(28,Math.max(1,+f.dia||25))),fe=mm+"-"+dia;
      if(fijoAnual(f)){var lg=S.gastos.filter(function(g){return g.fijoId===f.id&&g.fecha}).map(function(g){return g.fecha.slice(0,7)}).sort().pop(),due=false;if(lg)due=addMonths(lg+"-01",12).slice(0,7)===mm;else{var k=fijoDesde(f);while(k<=mm){if(k===mm)due=true;k=addMonths(k+"-01",12).slice(0,7)}}if(!due)return;add(fe,"sal","Gasto fijo anual · "+(f.nombre||""),+f.monto)}
      else{if(S.gastos.some(function(g){return g.fijoId===f.id&&(g.fecha||"").slice(0,7)===mm}))return;add(fe,"sal","Gasto fijo · "+(f.nombre||""),+f.monto)}});m=mesNext(m)}
  var fp=f29Pend(mesPrev(t.slice(0,7)));fp.L.forEach(function(x){add(mesNext(x.m)+"-20","sal","F29 de "+mesLabel(x.m,true),x.f29)});
  var kc=contaMes(t.slice(0,7));add(mesNext(t.slice(0,7))+"-20","sal","F29 estimado de "+mesLabel(t.slice(0,7),true),kc.f29);
  S.obras.filter(function(o){return OB_ACT[o.estado]}).forEach(function(o){var p=costoPrev(o);if(!p||!p.tot)return;var r=costoReal(o),mat=Math.max(0,p.mat-r.mat),mo=Math.max(0,p.mo-r.mo);
    if(!p.mo&&!r.mo){mat=Math.max(0,p.tot-r.tot);mo=0}add(o.inicio||t,"sal","Materiales previstos · "+o.nombre,Math.round(mat*(1+IVA)),["obras",o.id]);add(o.termino||(o.inicio?addDays(o.inicio,7):t),"sal","Mano de obra prevista · "+o.nombre,mo,["obras",o.id])});
  E.sort(function(a,b){return a.f.localeCompare(b.f)});var caja=cajaAcum(t.slice(0,7)),B=[[0,30],[31,60],[61,90]].map(function(r){var a=addDays(t,r[0]),b=addDays(t,r[1]);var L=E.filter(function(x){return x.f>=(r[0]?a:t)&&x.f<=b});return {r:r,L:L,ent:sum(L.filter(function(x){return x.tipo==="ent"}),function(x){return x.m}),sal:sum(L.filter(function(x){return x.tipo==="sal"}),function(x){return x.m})}});
  var acc=caja;B.forEach(function(b){acc+=b.ent-b.sal;b.fin=acc});return {caja:caja,B:B,sinF:sinF}}
function push(t,i,s){bal+=i-s;mn=Math.min(mn,bal);ev.push({t:t,i:i,s:s,b:bal})}
function retRate(f){var y=+String(f||today()).slice(0,4);return y<=2025?0.145:y===2026?0.1525:y===2027?0.16:0.17}
function revAnual(o){return S.agenda.filter(function(a){return a.obraId===o.id&&(a.tipo==="Revisión de obra"||/revisi[oó]n (preventiva|anual)/i.test(a.titulo||""))&&(!o.termino||(a.fecha||"")>o.termino)})[0]}
function splitIva(t,d){t=Math.round(+t||0);if(d==="Sin documento")return {neto:t,iva:0,total:t};var n=Math.round(t/(1+IVA));return {neto:n,iva:t-n,total:t}}
function sum(a,f){return a.reduce(function(t,x){return t+(+f(x)||0)},0)}
function ventaNum(v){var d=v.documento||"Boleta",r=splitIva(ventaTotal(v),d);r.doc=d;return r}
function ventaTotal(v){return Math.round((+v.cantidad||0)*(+v.precioUnit||0)+(+v.despacho||0))}
  return { S: S, obraCalc, obraRes, porCobrarRes, cobTramos, contaMes, misMes, proyCaja, gastoNum, costoPrev, costoReal, pagado, cierreEst, revAnual, misAnio, flowPend, flowRate, idpcRate, fijosEst, fijoNum, fijoGastos, fijoAplica, fijoAnual, mesLabel, ksCost, embudo, cajaMes, cajaAcum, f29Dec };
}
