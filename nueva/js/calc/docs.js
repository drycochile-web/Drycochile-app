/* Generado por tools/extract_docs.py desde index.html (app anterior). No editar a mano.
   Motor de PDF y cálculos de los cotizadores, idénticos a la app anterior. La fecha de hoy entra como parámetro. */
export function makeDocs(opts = {}) {
  var __today = opts.today, S = opts.S || {};
  ["obras","gastos","cobros","ventas","cotizaciones","clientes","materiales","productos","agenda","solicitudes","fijos","movcaja","fotos","plantillas","servicios","guias","equipo","config"].forEach(function(c){if(!Array.isArray(S[c]))S[c]=[]});  /* colecciones vacías: la planilla no trae las que no tienen filas */
  function today(){return __today||iso(new Date())}
  var downloads = opts.downloads || null;
  var fetch = opts.fetch || globalThis.fetch;  var XLSX = opts.XLSX || globalThis.XLSX;  /* fotos «img/…»: la app nueva las pide a la planilla */  /* {save({filename,data})}: la app nueva descarga o comparte el PDF */
  function toast(m){opts.toast && opts.toast(m)}
  function byId(c,id){return (S[c]||[]).filter(function(x){return x.id===id})[0]||null}
  var qp=null,cz=null,czTouched=false,ip=null,ipTouched=false,ks=null;
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var IVA=0.19;
var SIST=["Poliuretano (Texpur + Polyglaze)","Acrílico (MC Proof DF8)","Cementicio flexible (MC Proof)","Poliuretano Sika","Epóxico / alto tráfico","Pinturas y revestimientos","Fragüe epóxico","General"];
var SISTOBRA=SIST.filter(function(x){return x!=="General"}).concat(["Poliuretano MC Traffic (estacionamientos)","Poliuretano Alsan Pur Trafik (estacionamientos)","Poliuretano bajo porcelanato","Poliuretano transparente sobre cerámica","Impelast","Membrana asfáltica","Otro"]);
var SERV=["Cubiertas","Terrazas","Terrazas y balcones","Subterráneos y estacionamientos","Hormigón y estanques","Salas técnicas","Jardineras","Canales y canaletas","Fachadas","Otro"];
var TIPOCASO=["Garantía (postventa)","Filtración activa","Mantención programada","Licitación","Planificación o cotización"];
var SCH={
 clientes:{label:"Clientes",one:"cliente",icon:"cli",fields:[
  {k:"nombre",l:"Nombre o razón social",t:"text",req:1,full:1},
  {k:"tipo",l:"Tipo",t:"select",o:["Persona","Empresa","Comunidad / edificio","Inmobiliaria / constructora"],d:"Persona"},
  {k:"rut",l:"RUT",t:"text"},
  {k:"contacto",l:"Persona de contacto",t:"text"},
  {k:"telefono",l:"Teléfono",t:"tel"},
  {k:"email",l:"Correo",t:"email"},
  {k:"comuna",l:"Comuna",t:"text"},
  {k:"direccion",l:"Dirección",t:"text",full:1},
  {k:"notas",l:"Notas",t:"area",full:1}]},
 cotizaciones:{label:"Cotizaciones",one:"cotización",icon:"cot",filter:"estado",fields:[
  {k:"numero",l:"N° de cotización",t:"text",req:1},
  {k:"fecha",l:"Fecha",t:"date",d:"today"},
  {k:"clienteId",l:"Cliente",t:"ref",ref:"clientes",full:1},
  {k:"servicio",l:"Servicio",t:"select",o:SERV},
  {k:"m2",l:"Superficie (m²)",t:"num"},
  {k:"neto",l:"Valor neto",t:"money",req:1,hint:"El IVA (19 %) se calcula solo"},
  {k:"estado",l:"Estado",t:"select",o:["Borrador","Enviada","Aceptada","Rechazada","Vencida"],d:"Enviada",hint:"Las enviadas pasan solas a Vencida a los 40 días sin respuesta"},
  {k:"seguimiento",l:"Próximo seguimiento",t:"date"},
  {k:"validez",l:"Validez (días)",t:"num",hint:"Si la dejas vacía, se usa la del PDF o 20 días"},
  {k:"paquete",l:"Paquete (opcional)",t:"text",hint:"Mismo nombre en las cotizaciones que se negocian juntas"},
  {k:"opciones",l:"Grupo de opciones (opcional)",t:"text",hint:"Mismo nombre en las alternativas de un mismo trabajo (opción A, B…). En el Panel cuentan una sola vez y, al aceptar una, la app ofrece cerrar las otras"},
  {k:"motivoRechazo",l:"Motivo de rechazo",t:"select",o:["Precio","Plazo","Eligió otra empresa","Eligió otra opción","Sin respuesta","Postergó el trabajo","Otro"]},
  {k:"descripcion",l:"Descripción del trabajo",t:"area",full:1},
  {k:"notas",l:"Notas internas",t:"area",full:1}]},
 obras:{label:"Obras",one:"obra",icon:"obra",filter:"estado",fields:[
  {k:"nombre",l:"Nombre de la obra",t:"text",req:1,full:1,hint:"Ej: Cubierta Calle Ejemplo 100"},
  {k:"clienteId",l:"Cliente",t:"ref",ref:"clientes"},
  {k:"cotizacionId",l:"Cotización",t:"ref",ref:"cotizaciones"},
  {k:"servicio",l:"Servicio",t:"select",o:SERV},
  {k:"sistema",l:"Sistema aplicado (opcional)",t:"select",o:SISTOBRA,hint:"Sirve para comparar el costo real por m² de cada sistema en «Costos y margen»"},
  {k:"m2",l:"Superficie (m²)",t:"num"},
  {k:"neto",l:"Valor neto",t:"money",req:1},
  {k:"conIva",l:"Se cobra con IVA",t:"select",o:["Sí","No"],d:"Sí",hint:"Elige No si el cliente paga solo el neto"},
  {k:"costoPrevisto",l:"Costo previsto neto",t:"money",hint:"Materiales, mano de obra y otros, sin IVA. Si lo dejas vacío se usa la simulación de la cotización; sin ninguno, la app te lo pide"},
  {k:"moPrevista",l:"Mano de obra prevista (opcional)",t:"money",hint:"Parte del costo previsto que es mano de obra"},
  {k:"estado",l:"Estado",t:"select",o:["Programada","En curso","Pausada","Terminada"],d:"Programada"},
  {k:"avance",l:"Avance (%)",t:"num",d:0},
  {k:"garantia",l:"Garantía (meses)",t:"num",d:24},
  {k:"inicio",l:"Inicio",t:"date"},
  {k:"termino",l:"Término",t:"date"},
  {k:"direccion",l:"Dirección",t:"text"},
  {k:"comuna",l:"Comuna",t:"text"},
  {k:"equipo",l:"Equipo asignado",t:"multi",ref:"equipo",full:1},
  {k:"fotos",l:"Carpeta de fotos (enlace)",t:"text",full:1,hint:"Enlace a la carpeta de Google Drive con fotos de antes, proceso y después"},
  {k:"notas",l:"Notas",t:"area",full:1}]},
 cobros:{label:"Cobros",one:"cobro",icon:"cobro",filter:"estado",fields:[
  {k:"obraId",l:"Obra",t:"ref",ref:"obras",full:1,hint:"Déjala vacía para una visita técnica u otro cobro sin obra"},
  {k:"clienteId",l:"Cliente (si no hay obra)",t:"ref",ref:"clientes",full:1},
  {k:"estado",l:"Estado",t:"select",o:["Pagado","Pendiente"],d:"Pagado"},
  {k:"doc",l:"Documento",t:"select",o:["Factura","Boleta","Sin documento"],d:"Factura",hint:"Factura y boleta llevan IVA incluido (suma IVA a pagar). Sin documento no mueve el IVA"},
  {k:"monto",l:"Monto total",t:"money",req:1,hint:"Lo que paga el cliente, con IVA si lleva documento"},
  {k:"documento",l:"N° de documento (folio)",t:"text"},
  {k:"fdoc",l:"Fecha del documento",t:"date",hint:"Solo si la factura se emitió en otra fecha que el pago"},
  {k:"porEmitir",l:"Factura por emitir",t:"select",o:["No","Sí"],d:"No",hint:"Sí: ya cobraste pero aún no emites la factura. Su IVA no se cuenta hasta que anotes el folio y la fecha del documento"},
  {k:"fecha",l:"Fecha de pago",t:"date",d:"today",hint:"Si está pendiente, déjala vacía"},
  {k:"vence",l:"Fecha esperada de pago",t:"date",hint:"Para cobros pendientes"},
  {k:"tipo",l:"Tipo",t:"select",o:["Anticipo","Estado de pago","Prueba de agua","Saldo final","Visita técnica","Otro"],d:"Anticipo"},
  {k:"medio",l:"Medio de pago",t:"select",o:["Transferencia","Flow (tarjeta)","Efectivo","Cheque","Otro"],d:"Transferencia",hint:"Con Flow, la app te propone registrar la comisión"},
  {k:"notas",l:"Notas",t:"area",full:1}]},
 gastos:{label:"Compras y gastos",one:"compra",icon:"gasto",filter:"documento",fields:[
  {k:"documento",l:"Documento",t:"select",o:["Factura","Boleta","Boleta de honorarios","Sin documento","Saldo de otra obra","Salida de bodega"],d:"Factura",hint:"Solo la factura de compra descuenta IVA. «Saldo de otra obra»: material que sobró en otra obra y usas aquí (no es una compra nueva). «Salida de bodega»: material que ya tenías comprado y usas en esta obra"},
  {k:"fecha",l:"Fecha del documento",t:"date",d:"today",req:1},
  {k:"total",l:"Monto total del documento",t:"money",req:1,hint:"Factura o boleta: el total pagado, con IVA. Honorarios: el monto bruto"},
  {k:"ivaManual",l:"IVA de la factura, si es distinto",t:"money",hint:"Déjalo vacío: se calcula solo"},
  {k:"folio",l:"N° de documento",t:"text"},
  {k:"porRecibir",l:"¿Falta recibir la factura?",t:"select",o:["No","Sí"],d:"No",hint:"Marca Sí si pagaste y la factura aún no llega"},
  {k:"proveedor",l:"Proveedor o persona",t:"text"},
  {k:"categoria",l:"Categoría",t:"select",o:["Materiales","Mano de obra","Productos para venta","Transporte y combustible","Herramientas y equipos","Publicidad","Administración","Otros"],d:"Materiales",hint:"Materiales, mano de obra y productos para venta son costos directos. La mano de obra se registra sin IVA"},
  {k:"obraId",l:"Obra (opcional)",t:"ref",ref:"obras",hint:"Puedes elegir cualquier obra, también las terminadas"},
  {k:"obraOrigenId",l:"Saldo sacado de la obra",t:"ref",ref:"obras",hint:"Solo para «Saldo de otra obra»: ese costo se descuenta de la obra de origen y se carga a la obra de arriba. No mueve caja ni IVA"},
  {k:"productoId",l:"Producto Acrimper comprado (opcional)",t:"ref",ref:"productos",hint:"Si compras para vender, suma al stock"},
  {k:"cantidadProd",l:"Unidades compradas",t:"num"},
  {k:"descripcion",l:"Descripción",t:"text",full:1}]},
 solicitudes:{label:"Solicitudes",one:"solicitud",icon:"cli",filter:"estado",fields:[
  {k:"nombre",l:"Nombre",t:"text",req:1},
  {k:"estado",l:"Estado",t:"select",o:["Nueva","Por cotizar","En contacto","Visita agendada","Cotizada","Descartada"],d:"Nueva"},
  {k:"fecha",l:"Fecha",t:"date",d:"today"},
  {k:"hora",l:"Hora",t:"time"},
  {k:"telefono",l:"Teléfono",t:"tel"},
  {k:"email",l:"Correo",t:"email"},
  {k:"comuna",l:"Comuna",t:"text"},
  {k:"tipoCliente",l:"Tipo de cliente",t:"select",o:["Particular","Comunidad o edificio","Empresa"]},
  {k:"servicios",l:"Servicios",t:"list",full:1,hint:"Separados por coma"},
  {k:"m2",l:"Superficie (m²)",t:"num"},
  {k:"urgencia",l:"Urgencia",t:"select",o:["Tengo una filtración activa","Estoy planificando o cotizando"]},
  {k:"tipoCaso",l:"Tipo de caso",t:"select",o:TIPOCASO,hint:"Si lo dejas vacío y el cliente marcó filtración activa, se toma como filtración activa"},
  {k:"responsable",l:"Responsable",t:"text",hint:"Quién lleva el caso"},
  {k:"proxAccion",l:"Próxima acción",t:"text",full:1,hint:"Ej: llamar para coordinar visita · enviar cotización · esperar respuesta del comité"},
  {k:"canal",l:"Canal",t:"select",o:["Google Ads","Web","Formulario web","Google Maps / Perfil","WhatsApp","Llamada","Correo","Referido","Instagram / Facebook"]},
  {k:"origen",l:"Origen",t:"text",full:1},
  {k:"clienteId",l:"Cliente",t:"ref",ref:"clientes",full:1},
  {k:"mensaje",l:"Mensaje y seguimiento",t:"area",full:1}]},
 bitacora:{label:"Bitácora de obra",one:"registro",icon:"obra",fields:[
  {k:"obraId",l:"Obra",t:"ref",ref:"obras",req:1,full:1},
  {k:"fecha",l:"Fecha",t:"date",d:"today",req:1},
  {k:"tipo",l:"Tipo de registro",t:"select",o:["Humedad del soporte","Prueba de agua","Termografía","Consumo de material","Avance","Incidencia","Nota"],d:"Humedad del soporte"},
  {k:"valor",l:"Medición o resultado",t:"text",hint:"Ej: 3,8 %  ·  48 h sin filtración  ·  2,0 kg/m²"},
  {k:"materialId",l:"Material (solo consumo)",t:"ref",ref:"materiales",hint:"Para comparar el consumo real con el rendimiento de la ficha del material"},
  {k:"cantidad",l:"Cantidad usada (solo consumo)",t:"num",hint:"En la unidad del material: tinetas, kg, rollos…"},
  {k:"m2",l:"Superficie cubierta (solo consumo)",t:"num",hint:"m², o metros lineales si el material rinde por ml"},
  {k:"fotos",l:"Enlace a fotos",t:"text"},
  {k:"nota",l:"Detalle",t:"area",full:1}]},
 movcaja:{label:"Retiros y movimientos de caja",one:"movimiento",icon:"cobro",fields:[
  {k:"tipo",l:"Tipo",t:"select",o:["Retiro de utilidades","Aporte del dueño","Pago de impuestos (F29)","Ajuste de caja (suma)","Ajuste de caja (resta)"],d:"Retiro de utilidades",hint:"Retiro: dinero que sacas para ti. Aporte: dinero tuyo que pones en la empresa. Pago de F29: el pago mensual de impuestos al SII. Ajuste de caja: corrige el saldo para cuadrar con el banco, sin contar como retiro ni aporte"},
  {k:"fecha",l:"Fecha",t:"date",d:"today",req:1},
  {k:"monto",l:"Monto",t:"money",req:1},
  {k:"medio",l:"Medio",t:"select",o:["Transferencia","Efectivo","Otro"],d:"Transferencia"},
  {k:"periodo",l:"Mes del F29 que pagas",t:"month",hint:"Solo para pago de impuestos: el mes declarado (el F29 de noviembre se paga en diciembre)"},
  {k:"nota",l:"Nota",t:"area",full:1}]},
 f29:{label:"F29 presentado",one:"F29 presentado",icon:"cobro",fields:[
  {k:"periodo",l:"Mes declarado",t:"month",req:1,hint:"El período del F29 (el de noviembre se presenta en diciembre)"},
  {k:"folio",l:"Folio del F29",t:"text"},
  {k:"fecha",l:"Fecha de presentación",t:"date",d:"today",req:1},
  {k:"c502",l:"Débito por facturas emitidas (cód. 502)",t:"money"},
  {k:"c511",l:"Crédito por facturas recibidas (cód. 511)",t:"money"},
  {k:"c537",l:"Total de créditos (cód. 537)",t:"money"},
  {k:"c77",l:"Remanente para el mes siguiente (cód. 77)",t:"money",hint:"Si tu F29 dejó remanente, la app lo descuenta del IVA del mes siguiente"},
  {k:"c563",l:"Base imponible del PPM (cód. 563)",t:"money"},
  {k:"c91",l:"Total pagado (cód. 91)",t:"money",req:1,hint:"Lo que pagaste en el SII; escribe 0 si no hubo pago"},
  {k:"pagoCaja",l:"Registrar el pago en la caja",t:"select",o:["Sí","No"],d:"Sí",hint:"Agrega el pago como «Pago de impuestos (F29)» en Caja y retiros, si aún no está"},
  {k:"nota",l:"Nota",t:"area",full:1}]},
 materiales:{label:"Materiales",one:"material",icon:"mat",filter:"categoria",fields:[
  {k:"nombre",l:"Producto",t:"text",req:1},
  {k:"marca",l:"Marca / fabricante",t:"text"},
  {k:"categoria",l:"Categoría",t:"select",o:["Membranas","Imprimantes","Selladores","Terminaciones","Geotextil y refuerzos","Herramientas","Otros"]},
  {k:"sistema",l:"Sistema del cotizador",t:"select",o:SIST.concat(["Poliuretano MC Traffic (estacionamientos)","Poliuretano Alsan Pur Trafik (estacionamientos)","Poliuretano bajo porcelanato","Poliuretano transparente sobre cerámica"]),d:"General",hint:"General se ofrece en todos los sistemas"},
  {k:"unidad",l:"Unidad",t:"select",o:["tineta","kg","litro","galón","cartucho","rollo","m²","unidad"],d:"unidad"},
  {k:"stock",l:"Stock actual",t:"num",d:0},
  {k:"minimo",l:"Stock mínimo",t:"num",d:0},
  {k:"precio",l:"Precio por unidad (con IVA)",t:"money",hint:"Como aparece en la factura o boleta"},
  {k:"rendimiento",l:"Rendimiento por unidad",t:"num",hint:"Para el cotizador. Ej: 15 si una unidad cubre 15 m²"},
  {k:"rendUnidad",l:"Rendimiento en",t:"select",o:["m²","ml"],d:"m²",hint:"m² de superficie o metros lineales de encuentros"},
  {k:"proveedor",l:"Proveedor",t:"text"},
  {k:"notas",l:"Notas (uso, tiempos)",t:"area",full:1}]},
 agenda:{label:"Agenda",one:"actividad",icon:"agenda",fields:[
  {k:"titulo",l:"Actividad",t:"text",req:1,full:1},
  {k:"tipo",l:"Tipo",t:"select",o:["Visita técnica","Inicio de obra","Trabajo en obra","Revisión de obra","Entrega","Seguimiento","Compra de materiales","Reunión","Tarea","Otro"],d:"Visita técnica"},
  {k:"fecha",l:"Fecha",t:"date",req:1,d:"today"},
  {k:"hora",l:"Hora",t:"time"},
  {k:"clienteId",l:"Cliente",t:"ref",ref:"clientes"},
  {k:"obraId",l:"Obra",t:"ref",ref:"obras"},
  {k:"direccion",l:"Dirección",t:"text",full:1},
  {k:"cobroVisita",l:"Visita técnica cobrada",t:"select",o:["Sin definir","Sí","No"],d:"Sin definir",hint:"Solo para visitas técnicas: sirve para medir cuánto cuesta conseguir cada obra"},
  {k:"notas",l:"Notas",t:"area",full:1}]},
 productos:{label:"Acrimper",one:"producto",icon:"mat",fields:[
  {k:"nombre",l:"Producto",t:"text",req:1},
  {k:"presentacion",l:"Presentación",t:"text",d:"Tineta 22 kg"},
  {k:"precioVenta",l:"Precio de venta (con IVA)",t:"money",req:1},
  {k:"costo",l:"Costo de compra (con IVA)",t:"money",hint:"Para calcular tu margen por venta"},
  {k:"stock",l:"Stock",t:"num",d:0},
  {k:"colores",l:"Colores",t:"text"},
  {k:"rendimiento",l:"Rendimiento",t:"text",hint:"Ej: aprox. 2 kg/m², 11 m² por tineta"},
  {k:"uso",l:"Uso",t:"area",full:1},
  {k:"notas",l:"Notas de la ficha",t:"area",full:1}]},
 ventas:{label:"Ventas Acrimper",one:"venta",icon:"cobro",filter:"estado",fields:[
  {k:"fecha",l:"Fecha",t:"date",d:"today"},
  {k:"productoId",l:"Producto",t:"ref",ref:"productos",req:1},
  {k:"cantidad",l:"Cantidad",t:"num",d:1,req:1},
  {k:"precioUnit",l:"Precio unitario (con IVA)",t:"money",req:1,hint:"Se completa con el precio de venta del producto"},
  {k:"despacho",l:"Despacho (con IVA)",t:"money",d:0},
  {k:"comprador",l:"Comprador",t:"text",req:1},
  {k:"telefono",l:"Teléfono",t:"tel"},
  {k:"comuna",l:"Comuna o ciudad",t:"text"},
  {k:"entrega",l:"Entrega",t:"select",o:["Retiro","Starken","Despacho propio","Otro"],d:"Retiro"},
  {k:"documento",l:"Documento",t:"select",o:["Boleta","Factura","Sin documento"],d:"Boleta"},
  {k:"estado",l:"Estado",t:"select",o:["Pagada","Pendiente de pago"],d:"Pagada"},
  {k:"notas",l:"Notas",t:"area",full:1}]},
 plantillas:{label:"Plantillas de cotización",one:"plantilla",icon:"pdf",fields:[
  {k:"nombre",l:"Nombre de la plantilla",t:"text",req:1,full:1},
  {k:"servicio",l:"Tipo de servicio",t:"select",o:SERV},
  {k:"orden",l:"Orden",t:"num"},
  {k:"proyecto",l:"Título del proyecto por defecto",t:"text",full:1},
  {k:"items",l:"Ítems del sistema (sin precio)",t:"area",full:1,hint:"Uno por línea: TÍTULO | Descripción | Unidad"},
  {k:"plazo",l:"Plazo de entrega",t:"text",hint:"Ej: 5 días hábiles"},
  {k:"garantia",l:"Garantía (meses)",t:"num"},
  {k:"beneficios",l:"Beneficios",t:"area",full:1,hint:"Uno por línea"},
  {k:"observaciones",l:"Observaciones del procedimiento",t:"area",full:1},
  {k:"nota",l:"Nota bajo los beneficios",t:"area",full:1}]},
 servicios:{label:"Servicios",one:"servicio",icon:"serv",fields:[
  {k:"nombre",l:"Servicio",t:"text",req:1,hint:"Nombre corto. Ej: Terrazas"},
  {k:"titulo",l:"Título para el cliente",t:"text",hint:"Ej: Impermeabilización de terrazas"},
  {k:"servicio",l:"Tipo de cotización",t:"select",o:SERV,hint:"Para ofrecer esta ficha desde las cotizaciones de ese tipo"},
  {k:"orden",l:"Orden en la lista",t:"num"},
  {k:"resumen",l:"Resumen",t:"area",full:1},
  {k:"problemas",l:"Problemas que resolvemos",t:"area",full:1,hint:"Uno por línea"},
  {k:"solucion",l:"Cómo lo resolvemos",t:"area",full:1,hint:"Uno por línea"},
  {k:"proceso",l:"Proceso de trabajo",t:"area",full:1,hint:"Un paso por línea"},
  {k:"plazos",l:"Plazos",t:"area",full:1},
  {k:"garantia",l:"Garantía",t:"area",full:1},
  {k:"datos",l:"Por qué elegir a Dryco (4 datos clave)",t:"area",full:1,hint:"Uno por línea: dato | explicación. Ej: 900 % | elongación de la membrana"},
  {k:"sistema",l:"Especificación técnica",t:"area",full:1,hint:"Una por línea: Etapa | Producto | Función y dato técnico"},
  {k:"comparativa",l:"Comparativa",t:"area",full:1,hint:"Primera línea: Criterio | Nuestro sistema | Alternativa. Luego una fila por línea"},
  {k:"fotos",l:"Fotos",t:"area",full:1,hint:"Una por línea: archivo | pie de foto. La primera es la foto principal"},
  {k:"url",l:"Página en drycochile.cl",t:"text",full:1},
  {k:"notasInternas",l:"Notas internas (no se comparten)",t:"area",full:1}]},
 equipo:{label:"Equipo",one:"persona",icon:"equipo",fields:[
  {k:"nombre",l:"Nombre",t:"text",req:1},
  {k:"rol",l:"Rol",t:"text",hint:"Ej: Maestro aplicador"},
  {k:"telefono",l:"Teléfono",t:"tel"},
  {k:"valorDia",l:"Valor día",t:"money"},
  {k:"activo",l:"Activo",t:"select",o:["Sí","No"],d:"Sí"},
  {k:"notas",l:"Notas",t:"area",full:1}]}
};
var PDFW={R:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],B:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]};
var LOGO_NAVY={w:720,h:204,b64:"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"};
var WAMAP={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
var EMP={razon:"DRYCO CHILE SPA",rut:"78.517.352-K",giro:"Revestimientos industriales",dir:"Av. Apoquindo 6410, of. 212, Las Condes, Región Metropolitana",tel:"+56 9 5606 9678",tel2:"+56 9 2737 9196",mail:"contacto@drycochile.cl",mail2:"n.vergara@drycochile.cl",web:"www.drycochile.cl",
  firma:"Nicolás Vergara C.",cargo:"Jefe técnico",banco:"BCI",cuenta:"80992639",tipoCta:"Cuenta corriente"};
var PC={navy:"#0B1630",ink:"#0D1B2E",mut:"#5B6B80",line:"#DCE3EE",soft:"#F3F6FB",soft2:"#EAF0F8",acc:"#3B5FD0",cyan:"#8BE3DE",sky:"#C9D3E6",violet:"#4512BC",blue:"#5795DC",warn:"#C97A12"};
var GRAD=["#8BE3DE","#5795DC","#4512BC"];
var IMGC={};
var INCLUYE="Visita técnica y diagnóstico en terreno\nPropuesta técnica con precio por m²\nGarantía por escrito\nRegistro fotográfico y acta de recepción\nFichas técnicas de los productos";
var CHK=["Registro fotográfico del estado inicial","Soporte preparado: limpio, sin material suelto y con poro abierto","Humedad del soporte medida y dentro del límite del sistema","Grietas, juntas y encuentros tratados antes de impermeabilizar","Imprimación aplicada, si el sistema la requiere","Refuerzos en esquinas, encuentros, desagües y pasadas","Membrana aplicada con el consumo especificado","Tiempos entre capas respetados según la ficha técnica","Prueba de agua o de estanqueidad aprobada","Terminación o protección final aplicada","Limpieza y retiro de residuos","Fotos del resultado y recorrido de entrega con el cliente"];
var CZD={sistema:SIST[0],m2:100,ml:40,tec:2,dias:5,perd:0,pet:100000,men:150000,pm2:45000,mo:50000,margen:40,servicio:"Cubiertas"};
var IPT=["Techo metálico o de zinc","Losa o cubierta plana","Manto asfáltico","Terraza o balcón","Baño o ducha","Fundación o sobrecimiento"];
var IPMANOS={"Terraza o balcón":[0,2]};
var IPSERV={"Techo metálico o de zinc":"Cubiertas","Losa o cubierta plana":"Cubiertas","Manto asfáltico":"Cubiertas","Terraza o balcón":"Terrazas y balcones","Baño o ducha":"Otro","Fundación o sobrecimiento":"Hormigón y estanques"};
var IPP={pSis:17500,base:"m2",pTN:160000,pTFR:160000,p3m:6000,pTela:59900,mo:50000,pet:100000,men:150000,margen:40,
  r1a:32000,r1b:36000,r2a:36000,r2b:40000,r3a:40000,r3b:45000,pc:35000,vina:3000,acc:2000,tope:45000,min:500000,mermaPct:10,hret:20};
var IPK=Object.keys(IPP);
var IPTXT={
  "Techo metálico o de zinc":{p:"techo metálico",prep:"Limpieza y desengrase de las planchas, tratamiento del óxido donde corresponda y sellado de fijaciones y traslapos con 3M 550 PU."},
  "Losa o cubierta plana":{p:"losa",prep:"Limpieza profunda, retiro de material suelto y reparación de fisuras y baches. Sellado de juntas y encuentros con 3M 550 PU."},
  "Manto asfáltico":{p:"cubierta con manto asfáltico",prep:"Limpieza, restauración de los sectores dañados del manto y sellado de encuentros con 3M 550 PU."},
  "Terraza o balcón":{p:"terraza",prep:"Limpieza profunda, revisión de fragües y piezas sueltas, y sellado de encuentros y juntas con 3M 550 PU."},
  "Baño o ducha":{p:"baño",prep:"Limpieza y preparación del sustrato de hormigón, y sellado de encuentros, ductos y desagües con 3M 550 PU."},
  "Fundación o sobrecimiento":{p:"fundación y sobrecimiento",prep:"Limpieza, retiro de salitre y material suelto, y reparación de fisuras del muro."}};
var KS_PRE={"1361":[20905830,3360000],"1362":[16857450,2400000],"1363":[20905830,3360000],"1364":[16857450,2400000],"1367":[16513240,2640000],"1368":[13203220,1920000],"1365":[1602690,480000],"1366":[2109410,600000],"1358":[2835000,600000],"1359":[3861755,720000],"1360":[1050000,360000],"1369":[10731150,2160000],"1370":[8598600,1920000]};
var OH=["Obra","Cliente","Cotización","Estado","Avance %","Neto","Con IVA","Total a cobrar","Cobrado","Por cobrar","Gastos","Ganancia","Margen %","Inicio","Término","Dirección","Notas"],OM=[5,7,8,9,10,11];
var GH=["Fecha","Obra","Categoría","Proveedor","Descripción","Documento","Neto","IVA","Total"];
var CH=["Fecha de pago","Obra o cliente","Estado","Fecha esperada","Tipo","Medio","Documento","Monto"];
var SERVMAP={"Cubiertas y techos":"Cubiertas","Terrazas y balcones":"Terrazas y balcones","Subterráneos y estacionamientos":"Subterráneos y estacionamientos","Salas técnicas":"Salas técnicas","Salas técnicas e industriales":"Salas técnicas","Hormigón y estanques":"Hormigón y estanques","Jardineras":"Jardineras","Fachadas":"Fachadas"};
function ic(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[n]+'</svg>'}
function money(n){n=Math.round(+n||0);return (n<0?"−$":"$")+Math.abs(n).toLocaleString("es-CL")}
function num(n){return (+n||0).toLocaleString("es-CL",{maximumFractionDigits:2})}
function pad(n){return (n<10?"0":"")+n}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function pdate(s){if(!s)return null;var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
function fdate(s,long){var d=pdate(s);if(!d)return "";return d.toLocaleDateString("es-CL",long?{weekday:"long",day:"numeric",month:"long"}:{day:"numeric",month:"short",year:(s.slice(0,4)==today().slice(0,4)?undefined:"numeric")})}
function sum(a,f){return a.reduce(function(t,x){return t+(+f(x)||0)},0)}
function nameOf(c,id){var r=byId(c,id);if(!r)return "";return c==="cotizaciones"?("COT "+r.numero):(r.nombre||r.titulo||"")}
function ventaTotal(v){return Math.round((+v.cantidad||0)*(+v.precioUnit||0)+(+v.despacho||0))}
function obraCalc(o){var g=sum(S.gastos.filter(function(x){return x.obraId===o.id}),function(x){return x.monto})-sum(S.gastos.filter(function(x){return x.documento==="Saldo de otra obra"&&x.obraOrigenId===o.id&&x.obraId!==o.id}),function(x){return x.monto});var c=sum(S.cobros.filter(function(x){return x.obraId===o.id&&pagado(x)}),function(x){return x.monto});var cn=sum(S.cobros.filter(function(x){return x.obraId===o.id&&pagado(x)}),function(x){return cobroNum(x).neto});var neto=+o.neto||0;var ivaAp=sum(S.cobros.filter(function(x){return x.obraId===o.id&&x.tipo==="IVA"}),function(x){return x.monto});var total=o.conIva==="No"?Math.round(neto+ivaAp):Math.round(neto*(1+IVA));return {gastos:g,cobrado:c,cobradoNeto:cn,disponible:cn-g,total:total,porCobrar:Math.max(0,total-c),ganancia:neto-g,margen:neto?(neto-g)/neto:0}}
function pagado(x){return x.estado!=="Pendiente"}
function docVenta(x){if(x.doc)return x.doc;var o=byId("obras",x.obraId);return o&&o.conIva==="No"?"Sin documento":"Factura"}
function splitIva(t,d){t=Math.round(+t||0);if(d==="Sin documento")return {neto:t,iva:0,total:t};var n=Math.round(t/(1+IVA));return {neto:n,iva:t-n,total:t}}
function cobroNum(x){var d=docVenta(x),t=Math.round(+x.monto||0),r;if(x.tipo==="IVA"&&d!=="Sin documento")r={neto:0,iva:t,total:t};else if(x.ivaAparte==="Sí")r={neto:t,iva:0,total:t};else r=splitIva(x.monto,d);r.doc=d;return r}
function ventaNum(v){var d=v.documento||"Boleta",r=splitIva(ventaTotal(v),d);r.doc=d;return r}
function retRate(f){var y=+String(f||today()).slice(0,4);return y<=2025?0.145:y===2026?0.1525:y===2027?0.16:0.17}
function gInterno(g){return g.documento==="Saldo de otra obra"||g.documento==="Salida de bodega"}
function gastoNum(g){var d=g.documento||"Sin documento";
  if(d==="Saldo de otra obra"||d==="Salida de bodega"){var tt=Math.round(+(g.total!=null&&g.total!==""?g.total:g.monto)||0);return {doc:d,neto:tt,iva:0,ret:0,total:tt,pago:0}}
  if(g.total!=null&&g.total!==""){var t=Math.round(+g.total||0);
    if(d==="Factura"){var iv=g.ivaManual!=null&&g.ivaManual!==""?Math.round(+g.ivaManual):t-Math.round(t/(1+IVA));return {doc:d,neto:t-iv,iva:iv,ret:0,total:t,pago:t}}
    if(d==="Boleta de honorarios"){var r=Math.round(t*retRate(g.fecha));return {doc:d,neto:t,iva:0,ret:r,total:t,pago:t-r}}
    return {doc:d,neto:t,iva:0,ret:0,total:t,pago:t}}
  var n=Math.round(+g.monto||0),i=gastoIva(g);return {doc:d,neto:n,iva:i,ret:0,total:n+i,pago:n+i}}
function fechaVenta(x){if(x.porEmitir==="Sí"&&!x.fdoc)return "";return x.fdoc||(pagado(x)?x.fecha:"")||""}
function libroVentas(m){var L=[];
  S.cobros.forEach(function(x){var f=fechaVenta(x);if(f.slice(0,7)!==m)return;var k=cobroNum(x);L.push({c:"cobros",id:x.id,fecha:f,doc:k.doc,folio:x.documento||"",quien:cobroQuien(x),det:x.tipo||"",neto:k.neto,iva:k.iva,total:k.total,pag:pagado(x)})});
  S.ventas.forEach(function(v){if((v.fecha||"").slice(0,7)!==m)return;var k=ventaNum(v);L.push({c:"ventas",id:v.id,fecha:v.fecha,doc:k.doc,folio:"",quien:v.comprador||"",det:"Venta "+(nameOf("productos",v.productoId)||"Acrimper"),neto:k.neto,iva:k.iva,total:k.total,pag:v.estado!=="Pendiente de pago"})});
  return L.sort(function(a,b){return a.fecha.localeCompare(b.fecha)})}
function libroCompras(m){return S.gastos.filter(function(g){return (g.fecha||"").slice(0,7)===m&&!gInterno(g)}).map(function(g){var k=gastoNum(g);return {c:"gastos",id:g.id,fecha:g.fecha,doc:k.doc,folio:g.folio||"",quien:g.proveedor||"",det:[g.porRecibir==="Sí"&&k.iva?"factura por recibir":"",g.descripcion,g.categoria,nameOf("obras",g.obraId)].filter(Boolean).join(" · "),cat:g.categoria||"",obra:g.obraId||"",neto:k.neto,iva:g.porRecibir==="Sí"?0:k.iva,ivaPend:g.porRecibir==="Sí"?k.iva:0,ret:k.ret,total:k.total,pago:k.pago}}).sort(function(a,b){return a.fecha.localeCompare(b.fecha)})}
function mesesConta(){var ms={};S.cobros.forEach(function(x){var f=fechaVenta(x);if(f)ms[f.slice(0,7)]=1});S.ventas.forEach(function(v){if(v.fecha)ms[v.fecha.slice(0,7)]=1});S.gastos.forEach(function(g){if(g.fecha)ms[g.fecha.slice(0,7)]=1});ms[today().slice(0,7)]=1;return Object.keys(ms).sort()}
function ivaAj(m){var c=byId("config","iva")||{},a=c.ajustes&&c.ajustes[m];return a&&+a.monto?{monto:Math.round(+a.monto),sii:+a.sii||0,fecha:a.fecha||"",nota:a.nota||""}:null}
function f29Dec(m){var c=byId("config","f29")||{};return c.periodos&&c.periodos[m]||null}
function contaMes(m){var V=libroVentas(m),C=libroCompras(m),cfg=byId("config","contabilidad")||{},aj=ivaAj(m),ajm=aj?aj.monto:0;
  var deb=sum(V,function(x){return x.iva}),cred=sum(C,function(x){return x.iva}),ret=sum(C,function(x){return x.ret||0});
  var all=mesesConta(),first=all[0]||m,rem=0,k=first;
  while(k<m){var Vk=libroVentas(k),Ck=libroCompras(k);var d=sum(Vk,function(x){return x.iva}),c=sum(Ck,function(x){return x.iva});var ak=ivaAj(k);rem=Math.max(0,c+rem-d-(ak?ak.monto:0));var dk=f29Dec(k);if(dk&&dk.c77!=null&&dk.c77!=="")rem=Math.max(0,Math.round(+dk.c77)||0);var dd=pdate(k+"-01");dd.setMonth(dd.getMonth()+1);k=iso(dd).slice(0,7)}
  var ventasNeto=sum(V,function(x){return x.neto}),ventasDoc=sum(V.filter(function(x){return x.doc!=="Sin documento"}),function(x){return x.neto});
  var ppmR=(cfg.ppmDesde&&m<cfg.ppmDesde&&cfg.ppmAnt!=null)?+cfg.ppmAnt||0:+cfg.ppm||0,ppm=Math.round(ventasDoc*ppmR/100);
  var ivaPagar=Math.max(0,deb-cred-rem+ajm),remSig=Math.max(0,cred+rem-deb-ajm);
  var compNeto=sum(C,function(x){return x.neto});
  var dec=f29Dec(m);return {aj:aj,dec:dec,f29dec:dec&&dec.c91!=null&&dec.c91!==""?Math.round(+dec.c91)||0:null,ivaPend:sum(C,function(x){return x.ivaPend||0}),V:V,C:C,deb:deb,cred:cred,rem:rem,ivaPagar:ivaPagar,remSig:remSig,ret:ret,ppm:ppm,ppmR:ppmR,f29:ivaPagar+ret+ppm,ventasNeto:ventasNeto,ventasTotal:sum(V,function(x){return x.total}),compNeto:compNeto,compTotal:sum(C,function(x){return x.total}),resultado:ventasNeto-compNeto}}
function gastoIva(g){if(g.iva!=null&&g.iva!=="")return +g.iva||0;return g.documento==="Factura"?Math.round((+g.monto||0)*IVA):0}
function cobroQuien(x){return nameOf("obras",x.obraId)||nameOf("clientes",x.clienteId)||"Sin obra ni cliente"}
function obraFecha(o){return o.termino||o.inicio||((byId("cotizaciones",o.cotizacionId)||{}).fecha)||""}
function mesLabel(m,long){return pdate(m+"-01").toLocaleDateString("es-CL",long?{month:"long",year:"numeric"}:{month:"short"})}
function clean(o){var r={};Object.keys(o).forEach(function(k){if(k!=="id"&&o[k]!==undefined)r[k]=o[k]});return r}
function cotProy(L){var g={};L.forEach(function(c){var k=c.opciones?"O|"+c.opciones:(c.clienteId||c.id)+"|"+(+c.m2||0);g[k]=Math.max(g[k]||0,+c.neto||0)});var ks=Object.keys(g);return {n:ks.length,neto:ks.reduce(function(a,k){return a+g[k]},0)}}
function gItem(g){var k=gastoNum(g);return {c:"gastos",id:g.id,fecha:g.fecha||"",doc:k.doc,folio:g.folio||"",quien:g.proveedor||g.descripcion||g.categoria||"Gasto",det:[g.categoria,g.proveedor&&g.descripcion?String(g.descripcion).split("\n")[0].slice(0,90):""].filter(Boolean).join(" · "),cat:g.categoria||"Otros",desc:String(g.descripcion||"").split("\n")[0].split(/[.(]/)[0].slice(0,70),obra:g.obraId||"",neto:k.neto,iva:k.iva,total:k.total}}
function obraRes(o){var c=obraCalc(o),pend=S.cobros.filter(function(x){return x.obraId===o.id&&!pagado(x)}),pc=pend.length?sum(pend,function(x){return x.monto}):c.porCobrar;
  var ids=(o.cotizaciones&&o.cotizaciones.length?o.cotizaciones:[o.cotizacionId]),cots=ids.map(function(id){var q=byId("cotizaciones",id);return q&&q.numero?q.numero:""}).filter(Boolean);
  var G=S.gastos.filter(function(g){return g.obraId===o.id&&g.documento!=="Saldo de otra obra"}).map(gItem),cat={};G.forEach(function(g){cat[g.cat]=(cat[g.cat]||0)+g.neto});
  var prev=+o.costoPrevisto||0,v=+o.neto||0;
  return {o:o,id:o.id,nombre:o.nombre||"Obra",cliente:nameOf("clientes",o.clienteId)||"",cots:cots.length?"COT "+cots.join(" + "):"",estado:o.estado||"",fin:obraFecha(o),venta:v,costo:c.gastos,gan:c.ganancia,margen:c.margen,cobrado:c.cobrado,total:c.total,porCobrar:pc,G:G,cat:cat,prev:prev,ganPrev:prev?v-prev:null,sinIva:o.conIva==="No"}}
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
function Y(v){return T+ph-(v-bot)/(top-bot)*ph}
function head(c,sub){var s=SCH[c];return '<div class="head"><div><h1>'+esc(s.label)+'</h1><p>'+esc(sub)+'</p></div><div class="row-actions">'+(c==="cotizaciones"?'<a class="btn" href="#cotpdf">'+ic("pdf")+'Cotizador rápido (PDF)</a>':'')+(c==="plantillas"?'<a class="btn" href="#cotpdf">'+ic("pdf")+'Volver al cotizador</a>':'')+((c==="obras"||c==="gastos"||c==="cobros")&&downloads?'<button class="btn" data-xlsx="all">'+ic("dl")+'Excel</button>':'')+(S[c].length?'<button class="btn" data-csv="'+c+'"'+(downloads?'':' hidden')+'>'+ic("dl")+'Exportar CSV</button>':'')+'<button class="btn pri add" data-new="'+c+'">'+ic("plus")+'Agregar '+esc(s.one)+'</button></div></div>'}
function sorter(c){
  if(c==="cotizaciones")return function(a,b){return (b.fecha||"").localeCompare(a.fecha||"")||String(b.numero).localeCompare(String(a.numero),undefined,{numeric:true})};
  if(c==="obras"){var ord={"En curso":0,"Programada":1,"Pausada":2,"Terminada":3};return function(a,b){return (ord[a.estado]-ord[b.estado])||(b.inicio||"").localeCompare(a.inicio||"")}}
  if(c==="gastos"||c==="cobros"||c==="ventas")return function(a,b){return (b.fecha||"").localeCompare(a.fecha||"")};
  if(c==="servicios"||c==="plantillas")return function(a,b){return ((+a.orden||99)-(+b.orden||99))||String(a.nombre||"").localeCompare(String(b.nombre||""),"es")};
  return function(a,b){return String(a.nombre||"").localeCompare(String(b.nombre||""),"es")};
}
function waCode(ch){var c=ch.charCodeAt(0);if(c>=32&&c<127)return c;if(c>=160&&c<=255)return c;if(WAMAP[c])return WAMAP[c];if(c===9)return 32;if(c===8722)return 45;return 63}
function pdfStr(s){var o="";s=String(s==null?"":s);for(var i=0;i<s.length;i++){var c=waCode(s[i]),ch=String.fromCharCode(c);o+=(ch==="("||ch===")"||ch==="\\")?"\\"+ch:ch}return "("+o+")"}
function tw(s,f,sz,ls){s=String(s==null?"":s);var w=PDFW[f||"R"],t=0;for(var i=0;i<s.length;i++)t+=w[waCode(s[i])]||556;return t*sz/1000+(ls||0)*Math.max(0,s.length-1)}
function wrapText(s,f,sz,max){var out=[];pdfNorm(s).split(/\n/).forEach(function(par){var words=par.split(/\s+/).filter(Boolean),line="";if(!words.length){out.push("");return}
  words.forEach(function(w){var test=line?line+" "+w:w;if(tw(test,f,sz)<=max){line=test;return}if(line)out.push(line);
    if(tw(w,f,sz)>max){var part="";for(var i=0;i<w.length;i++){if(tw(part+w[i],f,sz)>max){out.push(part);part=""}part+=w[i]}line=part}else line=w});
  out.push(line)});return out}
function b64bytes(b){if(typeof atob==="function"){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}return new Uint8Array(Buffer.from(b,"base64"))}
function hexrgb(h){h=h.replace("#","");return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255].map(function(v){return +v.toFixed(3)})}
function nf(n){return +(+n).toFixed(2)}
function PDFDoc(title){this.W=595.28;this.H=841.89;this.pages=[];this.imgs=[];this.title=title||"Documento"}
PDFDoc.prototype.addPage=function(){var p={c:[],links:[]};this.pages.push(p);this.p=p;return p};
PDFDoc.prototype.op=function(s){this.p.c.push(s)};
PDFDoc.prototype.rect=function(x,y,w,h,fill,stroke,lw){var Y=this.H-y-h;var s="";if(fill)s+=hexrgb(fill).join(" ")+" rg ";if(stroke)s+=hexrgb(stroke).join(" ")+" RG "+(lw||0.6)+" w ";s+=nf(x)+" "+nf(Y)+" "+nf(w)+" "+nf(h)+" re "+(fill&&stroke?"B":fill?"f":"S");this.op(s)};
PDFDoc.prototype.rrect=function(x,y,w,h,r,fill,stroke,lw){var Y=this.H-y-h,k=0.5523*r;var s="";if(fill)s+=hexrgb(fill).join(" ")+" rg ";if(stroke)s+=hexrgb(stroke).join(" ")+" RG "+(lw||0.6)+" w ";
  var x2=x+w,y2=Y+h;s+=nf(x+r)+" "+nf(Y)+" m "+nf(x2-r)+" "+nf(Y)+" l "+nf(x2-r+k)+" "+nf(Y)+" "+nf(x2)+" "+nf(Y+r-k)+" "+nf(x2)+" "+nf(Y+r)+" c "+nf(x2)+" "+nf(y2-r)+" l "+nf(x2)+" "+nf(y2-r+k)+" "+nf(x2-r+k)+" "+nf(y2)+" "+nf(x2-r)+" "+nf(y2)+" c "+nf(x+r)+" "+nf(y2)+" l "+nf(x+r-k)+" "+nf(y2)+" "+nf(x)+" "+nf(y2-r+k)+" "+nf(x)+" "+nf(y2-r)+" c "+nf(x)+" "+nf(Y+r)+" l "+nf(x)+" "+nf(Y+r-k)+" "+nf(x+r-k)+" "+nf(Y)+" "+nf(x+r)+" "+nf(Y)+" c h "+(fill&&stroke?"B":fill?"f":"S");this.op(s)};
PDFDoc.prototype.circle=function(cx,cy,r,fill){this.rrect(cx-r,cy-r,2*r,2*r,r,fill)};
PDFDoc.prototype.line=function(x1,y1,x2,y2,col,lw){this.op(hexrgb(col||"#000000").join(" ")+" RG "+(lw||0.6)+" w "+nf(x1)+" "+nf(this.H-y1)+" m "+nf(x2)+" "+nf(this.H-y2)+" l S")};
PDFDoc.prototype.grad=function(x,y,w,h,cols){var n=60,sw=w/n;for(var i=0;i<n;i++){var t=i/(n-1),seg=t*(cols.length-1),a=Math.min(cols.length-2,Math.floor(seg)),f=seg-a,c1=hexrgb(cols[a]),c2=hexrgb(cols[a+1]);var c=[0,1,2].map(function(k){return +(c1[k]+(c2[k]-c1[k])*f).toFixed(3)});this.op(c.join(" ")+" rg "+nf(x+i*sw)+" "+nf(this.H-y-h)+" "+nf(sw+0.4)+" "+nf(h)+" re f")}};
PDFDoc.prototype.text=function(s,x,y,o){o=o||{};s=pdfNorm(s);var f=o.f||"R",sz=o.sz||9,ls=o.ls||0,w=tw(s,f,sz,ls);if(o.align==="right")x-=w;else if(o.align==="center")x-=w/2;
  this.op("BT /"+(f==="B"?"F2":"F1")+" "+sz+" Tf "+(ls||0)+" Tc "+hexrgb(o.c||"#0D1B2E").join(" ")+" rg "+nf(x)+" "+nf(this.H-y)+" Td "+pdfStr(s)+" Tj ET");if(o.link)this.link(x,y-sz,w,sz*1.3,o.link);return w};
PDFDoc.prototype.para=function(s,x,y,maxw,o){o=o||{};var sz=o.sz||9,lh=o.lh||sz*1.38,lines=wrapText(s,o.f||"R",sz,maxw),self=this;lines.forEach(function(l,i){self.text(l,x,y+i*lh,o)});return lines.length*lh};
PDFDoc.prototype.link=function(x,y,w,h,url){this.p.links.push([x,this.H-y-h,x+w,this.H-y,url])};
PDFDoc.prototype.image=function(img,x,y,w,h){var idx=this.imgs.indexOf(img);if(idx<0){this.imgs.push(img);idx=this.imgs.length-1}this.op("q "+nf(w)+" 0 0 "+nf(h)+" "+nf(x)+" "+nf(this.H-y-h)+" cm /Im"+(idx+1)+" Do Q")};
PDFDoc.prototype.output=function(){
  var parts=[],len=0,offs=[],self=this;function add(x){if(typeof x==="string"){var u=new Uint8Array(x.length);for(var i=0;i<x.length;i++)u[i]=x.charCodeAt(i)&255;x=u}parts.push(x);len+=x.length}
  var nImg=this.imgs.length,firstPage=5+nImg+1,objs=[];
  // ids: 1 catalog, 2 pages, 3 F1, 4 F2, 5..4+nImg images, 5+nImg info, then pages
  var pageIds=[],cur=firstPage;this.pages.forEach(function(p){var o={page:cur++,content:cur++,annots:[]};p.links.forEach(function(){o.annots.push(cur++)});pageIds.push(o)});
  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  function obj(id,body,stream){offs[id]=len;add(id+" 0 obj\n");if(stream){add(body);add("stream\n");add(stream);add("\nendstream\n")}else add(body+"\n");add("endobj\n")}
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Kids ["+pageIds.map(function(o){return o.page+" 0 R"}).join(" ")+"] /Count "+pageIds.length+" >>");
  obj(3,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(4,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  this.imgs.forEach(function(im,i){var b=im.bytes||(im.bytes=b64bytes(im.b64));obj(5+i,"<< /Type /XObject /Subtype /Image /Width "+im.w+" /Height "+im.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+b.length+" >>\n",b)});
  obj(5+nImg,"<< /Title "+pdfStr(this.title)+" /Author (Dryco Chile SpA) /Creator (DrycoChile app) /Producer (DrycoChile app) >>");
  var xo="";for(var i=0;i<nImg;i++)xo+="/Im"+(i+1)+" "+(5+i)+" 0 R ";
  this.pages.forEach(function(p,i){var o=pageIds[i];var content=p.c.join("\n");
    obj(o.page,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+self.W+" "+self.H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>"+(nImg?" /XObject << "+xo+">>":"")+" >> /Contents "+o.content+" 0 R"+(o.annots.length?" /Annots ["+o.annots.map(function(a){return a+" 0 R"}).join(" ")+"]":"")+" >>");
    obj(o.content,"<< /Length "+content.length+" >>\n",content);
    p.links.forEach(function(l,j){obj(o.annots[j],"<< /Type /Annot /Subtype /Link /Rect ["+[l[0],l[1],l[2],l[3]].map(nf).join(" ")+"] /Border [0 0 0] /A << /S /URI /URI "+pdfStr(l[4])+" >> >>")})});
  var total=cur,xref=len;add("xref\n0 "+total+"\n0000000000 65535 f \n");for(var k=1;k<total;k++)add(("0000000000"+(offs[k]||0)).slice(-10)+" 00000 n \n");
  add("trailer\n<< /Size "+total+" /Root 1 0 R /Info "+(5+nImg)+" 0 R >>\nstartxref\n"+xref+"\n%%EOF");
  var out=new Uint8Array(len),pos=0;parts.forEach(function(u){out.set(u,pos);pos+=u.length});return out};
PDFDoc.prototype.rrPath=function(x,y,w,h,r){var Y=this.H-y-h,k=0.5523*r,x2=x+w,y2=Y+h;return nf(x+r)+" "+nf(Y)+" m "+nf(x2-r)+" "+nf(Y)+" l "+nf(x2-r+k)+" "+nf(Y)+" "+nf(x2)+" "+nf(Y+r-k)+" "+nf(x2)+" "+nf(Y+r)+" c "+nf(x2)+" "+nf(y2-r)+" l "+nf(x2)+" "+nf(y2-r+k)+" "+nf(x2-r+k)+" "+nf(y2)+" "+nf(x2-r)+" "+nf(y2)+" c "+nf(x+r)+" "+nf(y2)+" l "+nf(x+r-k)+" "+nf(y2)+" "+nf(x)+" "+nf(y2-r+k)+" "+nf(x)+" "+nf(y2-r)+" c "+nf(x)+" "+nf(Y+r)+" l "+nf(x)+" "+nf(Y+r-k)+" "+nf(x+r-k)+" "+nf(Y)+" "+nf(x+r)+" "+nf(Y)+" c h"};
PDFDoc.prototype.imageR=function(img,x,y,w,h,r){var idx=this.imgs.indexOf(img);if(idx<0){this.imgs.push(img);idx=this.imgs.length-1}
  var ir=img.w/img.h,br=w/h,dw=w,dh=h,dx=x,dy=y;if(ir>br){dw=h*ir;dx=x-(dw-w)/2}else{dh=w/ir;dy=y-(dh-h)/2}
  this.op("q "+this.rrPath(x,y,w,h,r)+" W n "+nf(dw)+" 0 0 "+nf(dh)+" "+nf(dx)+" "+nf(this.H-dy-dh)+" cm /Im"+(idx+1)+" Do Q")};
PDFDoc.prototype.check=function(x,y,col){this.op(hexrgb(col).join(" ")+" RG 1.4 w 1 J 1 j "+nf(x)+" "+nf(this.H-y)+" m "+nf(x+2.6)+" "+nf(this.H-y-2.6)+" l "+nf(x+7)+" "+nf(this.H-y+3)+" l S 0 J 0 j")};
function pdfNorm(s){return String(s==null?"":s).replace(/\u00b2/g,"2").replace(/\u00b3/g,"3").replace(/\u2264/g,"<=").replace(/\u2265/g,">=").replace(/\u2248/g,"~").replace(/\u2192/g,"->").replace(/[\u2713\u2714]/g,"")}
function clp(n){n=Math.round(+n||0);var s=String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,".");return (n<0?"-$ ":"$ ")+s}
function dmy(s){if(!s)return "";var p=String(s).split("-");return p.length===3?p[2]+"-"+p[1]+"-"+p[0]:s}
function cotTotals(q){
  var lines=[];(q.items||[]).forEach(function(it){if(it.on===false)return;var c=+it.cant||0,p=+it.precio||0;lines.push({t:it.t,d:it.d,ud:it.ud||"",cant:c||"",precio:p||"",total:c&&p?Math.round(c*p):0,priced:!!(c&&p)})});
  var m2=+q.m2||0,vm=+q.valorM2||0;
  if(q.mo!==false)lines.push({t:"MANO DE OBRA Y GASTOS OPERACIONALES",d:q.moDesc||"Índice de remuneraciones de la mano de obra y supervisión. Se consideran los gastos generales y administrativos para la ejecución completa del proyecto, incluyendo imprevistos.",ud:q.moUd||"m2",cant:m2||"",precio:vm||"",total:Math.round(m2*vm),priced:!!(m2&&vm)});
  (q.extras||[]).forEach(function(e){var c=+e.cant||0,p=+e.precio||0;if(!e.t&&!c&&!p)return;lines.push({t:String(e.t||"ÍTEM ADICIONAL").toUpperCase(),d:e.d||"",ud:e.ud||"Ud",cant:c||"",precio:p||"",total:Math.round(c*p),priced:!!(c&&p)})});
  var sub=lines.reduce(function(a,l){return a+l.total},0),dto=Math.round(sub*(+q.dcto||0)/100),neto=sub-dto,iva=q.iva==="No"?0:Math.round(neto*0.19),total=neto+iva,ant=+q.anticipo>=0&&q.anticipo!==""&&q.anticipo!=null?+q.anticipo:60;
  return {lines:lines,sub:sub,dto:dto,neto:neto,iva:iva,total:total,ant:ant,p1:Math.round(total*ant/100),p2:total-Math.round(total*ant/100),vm2:m2?neto/m2:0};
}
function buildCotPDF(q){
  var T=cotTotals(q),d=new PDFDoc("Cotización "+q.numero+" / "+String(q.fecha||"").slice(0,4)+" · Dryco Chile"),W=d.W,H=d.H,M=36,CW=W-2*M,y=0,num=q.numero+" / "+String(q.fecha||"").slice(0,4);
  var BOT=H-56;
  function header(first){d.addPage();if(first){d.rect(0,0,W,98,PC.navy);d.image(LOGO_NAVY,M,26,152,152*LOGO_NAVY.h/LOGO_NAVY.w);
      d.text("COTIZACIÓN",W-M,38,{f:"B",sz:8.5,c:PC.cyan,ls:2.2,align:"right"});d.text("N° "+num,W-M,62,{f:"B",sz:21,c:"#FFFFFF",align:"right"});
      d.text("Fecha "+dmy(q.fecha)+"  ·  Válida por "+(q.validez||20)+" días",W-M,80,{sz:8.5,c:PC.sky,align:"right"});d.grad(0,98,W,4,GRAD);y=124}
    else{d.rect(0,0,W,46,PC.navy);d.image(LOGO_NAVY,M,13,72,72*LOGO_NAVY.h/LOGO_NAVY.w);d.text("Cotización N° "+num+"  ·  continuación",W-M,28,{f:"B",sz:9,c:"#FFFFFF",align:"right"});d.grad(0,46,W,3,GRAD);y=70}}
  function need(h,cb){if(y+h>BOT){header(false);if(cb)cb()}}
  function secTitle(t){d.text(t,M,y,{f:"B",sz:8,c:PC.acc,ls:1.4});y+=6;d.line(M,y,W-M,y,PC.line,0.6);y+=12}
  header(true);
  // emisor
  d.text(EMP.razon+"  ·  RUT "+EMP.rut+"  ·  "+EMP.giro.toUpperCase(),M,y,{f:"B",sz:8.2,c:PC.navy});y+=12;
  d.text(EMP.dir+"  ·  "+EMP.tel+"  ·  "+EMP.tel2,M,y,{sz:8,c:PC.mut});y+=11;
  var xx=M;xx+=d.text(EMP.mail,xx,y,{sz:8,c:PC.mut,link:"mailto:"+EMP.mail});xx+=d.text("  ·  ",xx,y,{sz:8,c:PC.mut});xx+=d.text(EMP.mail2,xx,y,{sz:8,c:PC.mut,link:"mailto:"+EMP.mail2});xx+=d.text("  ·  ",xx,y,{sz:8,c:PC.mut});d.text(EMP.web,xx,y,{f:"B",sz:8,c:PC.acc,link:"https://drycochile.cl"});y+=18;
  // cajas cliente / condiciones
  var c=q.cliente||{},lw=316,rw=CW-lw-12,rx=M+lw+12,top=y,rowH=15.5;
  var L=[["Nombre",c.nombre],["Empresa",c.empresa],["RUT",c.rut],["Dirección",[c.direccion,c.comuna].filter(Boolean).join(", ")],["Teléfono",c.telefono],["Email",c.email]];
  var R=[["Medio de pago",q.pago||"Transferencia"],["Visita técnica",q.visita||"Realizada"],["Plazo de entrega",q.plazo||""],["Garantía",q.garantia?q.garantia+" meses":"Según sistema"],["Validez",(q.validez||20)+" días"]];
  var bh=20+L.length*rowH+6;
  d.rrect(M,top,lw,bh,6,"#FFFFFF",PC.line,0.7);d.rrect(rx,top,rw,bh,6,"#FFFFFF",PC.line,0.7);
  d.rrect(M,top,lw,20,6,PC.soft2);d.rect(M,top+12,lw,8,PC.soft2);d.rrect(rx,top,rw,20,6,PC.soft2);d.rect(rx,top+12,rw,8,PC.soft2);
  d.text("DATOS DEL CLIENTE",M+10,top+13.5,{f:"B",sz:7.6,c:PC.navy,ls:1.1});d.text("CONDICIONES",rx+10,top+13.5,{f:"B",sz:7.6,c:PC.navy,ls:1.1});
  L.forEach(function(r,i){var yy=top+20+(i+1)*rowH;d.text(r[0],M+10,yy-4,{f:"B",sz:7.8,c:PC.mut});var v=String(r[1]||"");while(v&&tw(v,"R",8.4)>lw-92)v=v.slice(0,-2);d.text(v||"—",M+80,yy-4,{sz:8.4,c:r[1]?PC.ink:PC.line});if(i<L.length-1)d.line(M+10,yy+0.5,M+lw-10,yy+0.5,"#EEF2F7",0.5)});
  R.forEach(function(r,i){var yy=top+20+(i+1)*rowH;d.text(r[0],rx+10,yy-4,{f:"B",sz:7.8,c:PC.mut});d.text(r[1]||"—",rx+rw-10,yy-4,{sz:8.4,c:PC.ink,align:"right"});if(i<R.length-1)d.line(rx+10,yy+0.5,rx+rw-10,yy+0.5,"#EEF2F7",0.5)});
  y=top+bh+12;
  // proyecto
  d.rrect(M,y,CW,30,6,PC.navy);d.grad(M,y,4,30,GRAD);d.text("PROYECTO",M+14,y+18.5,{f:"B",sz:7.4,c:PC.cyan,ls:1.4});
  var pt=(q.proyecto||q.servicio||"").toString();while(pt&&tw(pt,"B",10.5)>CW-100)pt=pt.slice(0,-2);d.text(pt,M+80,y+19,{f:"B",sz:10.5,c:"#FFFFFF"});y+=44;
  // tabla
  var cols=[{k:"n",w:24,h:"N°",a:"center"},{k:"d",w:CW-24-34-40-70-76,h:"Descripción del servicio",a:"left"},{k:"ud",w:34,h:"Ud.",a:"center"},{k:"cant",w:40,h:"Cant.",a:"center"},{k:"pu",w:70,h:"P. unitario",a:"right"},{k:"tot",w:76,h:"Total",a:"right"}];
  function thead(){var x=M;d.rect(M,y,CW,20,PC.navy);cols.forEach(function(cl){var tx=cl.a==="center"?x+cl.w/2:cl.a==="right"?x+cl.w-7:x+7;d.text(cl.h,tx,y+13.3,{f:"B",sz:7.8,c:"#FFFFFF",align:cl.a});x+=cl.w});y+=20}
  var dw=cols[1].w-14;
  // bloque de cálculo (tabla + totales) en una sola página: métrica normal, compacta o página nueva
  var tw_=214,tx=W-M-tw_,bw=CW-tw_-18;
  var ben=String(q.beneficios||"").split(/\n+/).map(function(s){return s.replace(/^\s*[-•*]\s*/,"").trim()}).filter(Boolean);
  var benL=ben.map(function(b){return wrapText(b,"R",8,bw-14)});var benH=ben.length?16+benL.reduce(function(a,l){return a+l.length*10.5+2},0):0;
  var nota=q.nota?wrapText(q.nota,"R",7.6,bw):[];var notaH=nota.length?nota.length*10+10:0;
  var rows=[["Subtotal",clp(T.sub)]];if(T.dto)rows.push(["Descuento "+String(q.dcto).replace(".",",")+" %","- "+clp(T.dto).replace("$ ","$ ")]);rows.push(["Neto",clp(T.neto)]);rows.push([q.iva==="No"?"IVA (no aplica)":"IVA 19 %",clp(T.iva)]);
  var totH=rows.length*17+30+12+16+2*16+8;
  var MN={ts:7.9,ds:7.5,tl:10,dl:9.4,pt:8,pb:6,by:15},MC={ts:7.3,ds:6.8,tl:8.6,dl:7.9,pt:4,pb:3,by:11},MX={ts:7,ds:6.4,tl:8.2,dl:7.4,pt:3,pb:2.5,by:10};
  function rowMet(l,m){var tl=wrapText(l.t,"B",m.ts,dw),dl=l.d?wrapText(l.d,"R",m.ds,dw):[];return {tl:tl,dl:dl,h:m.pt+tl.length*m.tl+dl.length*m.dl+m.pb}}
  function calcH(m){return 20+T.lines.reduce(function(a,l){return a+rowMet(l,m).h},0)+14+Math.max(benH+notaH,totH)+10}
  var mt=MN;
  if(y+calcH(MN)>BOT){if(y+calcH(MC)<=BOT)mt=MC;else if(y+calcH(MX)<=BOT)mt=MX;else mt=MX}
  thead();
  T.lines.forEach(function(l,i){
    var rm=rowMet(l,mt),tl=rm.tl,dl=rm.dl,h=rm.h;
    need(h+2,thead);
    if(i%2===1)d.rect(M,y,CW,h,"#F8FAFD");
    var x=M;d.text(String(i+1),x+cols[0].w/2,y+mt.by,{f:"B",sz:8,c:PC.acc,align:"center"});x+=cols[0].w;
    var yy=y+mt.by;tl.forEach(function(s){d.text(s,x+7,yy,{f:"B",sz:mt.ts,c:PC.navy});yy+=mt.tl});dl.forEach(function(s){d.text(s,x+7,yy-0.5,{sz:mt.ds,c:PC.mut});yy+=mt.dl});x+=cols[1].w;
    d.text(l.ud||"",x+cols[2].w/2,y+mt.by,{sz:7.9,c:PC.ink,align:"center"});x+=cols[2].w;
    d.text(l.cant!==""?String(l.cant).replace(".",","):"",x+cols[3].w/2,y+mt.by,{sz:7.9,c:PC.ink,align:"center"});x+=cols[3].w;
    d.text(l.priced?clp(l.precio):"",x+cols[4].w-7,y+mt.by,{sz:7.9,c:PC.ink,align:"right"});x+=cols[4].w;
    if(l.priced)d.text(clp(l.total),x+cols[5].w-7,y+mt.by,{f:"B",sz:8.1,c:PC.navy,align:"right"});else d.text("Incluido",x+cols[5].w-7,y+mt.by,{sz:7.6,c:PC.acc,align:"right"});
    y+=h;d.line(M,y,W-M,y,PC.line,0.5)});
  y+=(mt===MN?14:8);
  // beneficios + totales
  if(y+Math.max(benH+notaH,totH)+(mt===MN?10:0)>(mt===MN?BOT:H-40))header(false);
  var ty=y;
  rows.forEach(function(r){d.text(r[0],tx+10,ty+11,{sz:8.6,c:PC.mut});d.text(r[1],W-M-10,ty+11,{sz:8.8,c:PC.ink,align:"right",f:r[0]==="Neto"?"B":"R"});ty+=17;d.line(tx,ty-2,W-M,ty-2,"#EEF2F7",0.5)});
  d.rrect(tx,ty+2,tw_,28,6,PC.navy);d.grad(tx,ty+2,4,28,GRAD);d.text("TOTAL",tx+14,ty+20,{f:"B",sz:8.5,c:PC.cyan,ls:1.4});d.text(clp(T.total),W-M-12,ty+20.5,{f:"B",sz:13,c:"#FFFFFF",align:"right"});ty+=42;
  if(T.vm2)d.text("Valor neto por m²: "+clp(T.vm2),W-M,ty-4,{sz:7.6,c:PC.mut,align:"right"});
  ty+=8;d.text("ANTICIPO REQUERIDO",tx,ty,{f:"B",sz:7.6,c:PC.acc,ls:1.2});ty+=6;
  [["Primer pago "+T.ant+" % (al aceptar)",clp(T.p1)],["Término de obra "+(100-T.ant)+" %",clp(T.p2)]].forEach(function(r){ty+=15;d.text(r[0],tx,ty,{sz:8.4,c:PC.ink});d.text(r[1],W-M,ty,{f:"B",sz:8.6,c:PC.navy,align:"right"})});ty+=8;
  var by=y;
  if(ben.length){d.text("BENEFICIOS DEL SISTEMA",M,by+8,{f:"B",sz:7.8,c:PC.acc,ls:1.2});by+=20;benL.forEach(function(ls){d.circle(M+3,by-2.6,1.8,PC.blue);ls.forEach(function(s){d.text(s,M+11,by,{sz:8,c:PC.ink});by+=10.5});by+=2})}
  if(nota.length){by+=6;nota.forEach(function(s){d.text(s,M,by,{sz:7.6,c:PC.mut});by+=10})}
  y=Math.max(ty,by)+16;
  // observaciones
  var obsTxt=obsFormat(q);if(obsTxt){var ol=wrapText(obsTxt,"R",8.3,CW);need(30+Math.min(ol.length,6)*11.6);secTitle("OBSERVACIONES DEL PROCEDIMIENTO");
    ol.forEach(function(s){need(12);d.text(s,M,y,{sz:8.3,c:PC.ink});y+=11.6});y+=10}
  // condiciones + banco
  var cond="Proyecto a concluir en un plazo máximo de "+(q.plazo||"—")+". Al aceptar la cotización se considera el pago del "+T.ant+" % por concepto de materialidad y el "+(100-T.ant)+" % restante el día de recepción de las labores y/o término de faena. "+(q.garantia?"El proyecto cuenta con garantía de "+q.garantia+" meses desde su entrega y no aplica para catástrofes intencionales, naturales o causas desconocidas.":"La garantía se detalla según el sistema aplicado.")+(q.condExtra?" "+q.condExtra:"");
  var bkw=200,cw2=CW-bkw-18,cl=wrapText(cond,"R",8.1,cw2);var blockH=Math.max(cl.length*11+22,136);
  need(blockH+90);
  d.text("CONDICIONES COMERCIALES",M,y,{f:"B",sz:7.8,c:PC.acc,ls:1.2});var cy=y+14;cl.forEach(function(s){d.text(s,M,cy,{sz:8.1,c:PC.ink});cy+=11});
  var bx=W-M-bkw;d.rrect(bx,y-10,bkw,136,6,PC.soft,PC.line,0.6);d.line(bx+12,y+25,bx+bkw-12,y+25,PC.line,0.6);
  d.text("ACTIVACIÓN DEL SERVICIO",bx+12,y+4,{f:"B",sz:7.4,c:PC.acc,ls:1.1});d.text("Orden N° "+num,bx+12,y+18,{f:"B",sz:9.5,c:PC.navy});
  var bk=[["Transferencia bancaria",""],["Nombre","Drycochile SpA"],["RUT",EMP.rut],["Banco",EMP.banco],[EMP.tipoCta,EMP.cuenta],["Correo",EMP.mail]];var byy=y+38;
  bk.forEach(function(r,i){if(i===0){d.text(r[0],bx+12,byy,{f:"B",sz:8,c:PC.navy})}else{d.text(r[0],bx+12,byy,{sz:7.9,c:PC.mut});d.text(r[1],bx+bkw-12,byy,{sz:8,c:PC.ink,align:"right",f:"B"})}byy+=14.5});
  y=Math.max(cy,y+126)+22;
  // firma
  need(70);
  d.text("Saluda cordialmente,",M,y,{sz:8.5,c:PC.mut});y+=18;
  d.text(EMP.firma,M,y,{f:"B",sz:10,c:PC.navy});d.text(EMP.cargo+" · Dryco Chile SpA",M,y+12,{sz:8.2,c:PC.mut});
  var x3=M;x3+=d.text(EMP.mail2,x3,y+24,{sz:8.2,c:PC.acc,link:"mailto:"+EMP.mail2});d.text("  ·  "+EMP.tel,x3,y+24,{sz:8.2,c:PC.mut});
  var sx=W-M-200;d.line(sx,y+16,W-M,y+16,PC.mut,0.6);d.text("Acepto la cotización · Nombre, RUT y firma",sx+100,y+27,{sz:7.4,c:PC.mut,align:"center"});
  // pies
  var n=d.pages.length;d.pages.forEach(function(p,i){d.p=p;d.line(M,H-34,W-M,H-34,PC.line,0.6);d.text("Dryco Chile SpA · Profesionales de la impermeabilización industrial y domiciliaria en Chile",M,H-22,{sz:7,c:PC.mut});d.text(EMP.web+"  ·  Página "+(i+1)+" de "+n,W-M,H-22,{sz:7,c:PC.mut,align:"right"})});
  return d.output();
}
function svRows(txt,n){return String(txt||"").split(/\n+/).map(function(l){return l.split("|").map(function(x){return x.trim()})}).filter(function(a){return a[0]})}
function svFotos(r){return svRows(r.fotos).map(function(a){return {src:a[0],pie:a[1]||""}})}
function jpgSize(u){var i=2;while(i+9<u.length){if(u[i]!==255){i++;continue}var m=u[i+1];if(m>=192&&m<=207&&m!==196&&m!==200&&m!==204)return {h:(u[i+5]<<8)|u[i+6],w:(u[i+7]<<8)|u[i+8]};i+=2+((u[i+2]<<8)|u[i+3])}return null}
function loadImg(p){var c=IMGC[p];if(c)return c.prom||Promise.resolve(c);
  var pr=fetch(p).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(b){var u=new Uint8Array(b),s=jpgSize(u);if(!s)throw 0;IMGC[p]={w:s.w,h:s.h,bytes:u};return IMGC[p]}).catch(function(){IMGC[p]={err:1};return IMGC[p]});
  IMGC[p]={prom:pr};return pr}
function preloadSv(r){return Promise.all(svFotos(r).map(function(f){return loadImg(f.src)}))}
function svImg(p){var c=IMGC[p];return c&&c.bytes?c:null}
function buildFichaPDF(r){
  var d=new PDFDoc((r.titulo||r.nombre)+" · Ficha técnica · Dryco Chile"),W=d.W,H=d.H,M=38,CW=W-2*M,y=0,BOT=H-54;
  var title=r.titulo||r.nombre,tl=wrapText(title,"B",24,CW-10);
  function band(){d.addPage();var bh=92+tl.length*28;d.rect(0,0,W,bh,PC.navy);d.image(LOGO_NAVY,M,24,132,132*LOGO_NAVY.h/LOGO_NAVY.w);
    d.text("FICHA TÉCNICA DE SERVICIO",W-M,36,{f:"B",sz:8.2,c:PC.cyan,ls:2,align:"right"});d.text("Impermeabilización integral · Santiago",W-M,50,{sz:8.3,c:PC.sky,align:"right"});
    tl.forEach(function(s,i){d.text(s,M,96+i*28,{f:"B",sz:24,c:"#FFFFFF"})});d.grad(0,bh,W,4,GRAD);y=bh+20}
  function cont(){d.addPage();d.rect(0,0,W,44,PC.navy);d.image(LOGO_NAVY,M,12,70,70*LOGO_NAVY.h/LOGO_NAVY.w);d.text(title,W-M,27,{f:"B",sz:9,c:"#FFFFFF",align:"right"});d.grad(0,44,W,3,GRAD);y=68}
  function need(h){if(y+h>BOT)cont()}
  function sec(t){d.text(t,M,y,{f:"B",sz:8.4,c:PC.acc,ls:1.5});y+=7;d.line(M,y,W-M,y,PC.line,0.6);y+=14}
  band();
  var fotos=svFotos(r),hero=fotos[0]&&svImg(fotos[0].src),strip=fotos.slice(1).filter(function(f){return svImg(f.src)}).slice(0,3);
  if(hero){var hh=Math.round(CW/3.3);d.imageR(hero,M,y,CW,hh,10);y+=hh+12;if(fotos[0].pie){d.text(fotos[0].pie,M,y,{sz:7.6,c:PC.mut});y+=14}else y+=4}
  if(r.resumen){wrapText(r.resumen,"R",10.8,CW).forEach(function(s){d.text(s,M,y,{sz:10.8,c:PC.ink});y+=15.2});y+=10}
  var datos=svRows(r.datos).slice(0,4);
  if(datos.length){need(100);sec("POR QUÉ ELEGIR A DRYCO");var n=datos.length,gw=(CW-(n-1)*8)/n;
    var DL=datos.map(function(a){return {v:wrapText(a[0],"B",13.5,gw-20),l:wrapText(a[1]||"","R",7.9,gw-20)}});var th=Math.max.apply(null,DL.map(function(o){return o.v.length*16+o.l.length*10}))+26;
    DL.forEach(function(o,i){var x=M+i*(gw+8);d.rrect(x,y,gw,th,8,PC.navy);d.grad(x,y,gw,3,GRAD);var yy=y+22;o.v.forEach(function(s){d.text(s,x+10,yy,{f:"B",sz:13.5,c:"#FFFFFF"});yy+=16});yy+=1;o.l.forEach(function(s){d.text(s,x+10,yy,{sz:7.9,c:PC.sky});yy+=10})});
    y+=th+18}
  var P=svLines(r.problemas),S=svLines(r.solucion),cw=(CW-22)/2;
  function bl(list){return list.map(function(b){return wrapText(b,"R",9.2,cw-14)})}
  var PL=bl(P),SL=bl(S);function hg(L){return L.reduce(function(a,l){return a+l.length*12.2+5},0)}
  if(P.length||S.length){var colH=Math.max(hg(PL),hg(SL))+22;need(colH);var y0=y;
    [[PL,"PROBLEMAS QUE RESOLVEMOS",M,PC.warn],[SL,"CÓMO LO RESOLVEMOS",M+cw+22,PC.blue]].forEach(function(c){if(!c[0].length)return;var yy=y0;d.text(c[1],c[2],yy,{f:"B",sz:8.4,c:PC.acc,ls:1.5});yy+=17;
      c[0].forEach(function(ls){d.circle(c[2]+3.4,yy-3.1,2.4,c[3]);ls.forEach(function(s){d.text(s,c[2]+13,yy,{sz:9.2,c:PC.ink});yy+=12.2});yy+=5})});y=y0+colH+10}
  if(strip.length){var sw=(CW-(strip.length-1)*10)/strip.length,sh=Math.round(sw*0.64);var av=BOT-y-46;if(av>=78&&av<sh)sh=Math.floor(av);need(sh+44);sec(strip.length>=3?"ANTES, PROCESO Y RESULTADO":"NUESTRO TRABAJO");
    strip.forEach(function(f,i){var x=M+i*(sw+10);d.imageR(svImg(f.src),x,y,sw,sh,8);wrapText(f.pie,"R",7.6,sw).slice(0,2).forEach(function(s,k){d.text(s,x,y+sh+12+k*9.6,{sz:7.6,c:PC.mut})})});y+=sh+42}
  // especificación técnica
  var sis=svRows(r.sistema);
  if(sis.length){var c1=86,c2=168,c3=CW-c1-c2;need(60);sec("ESPECIFICACIÓN TÉCNICA DEL SISTEMA");
    function shead(){d.rect(M,y,CW,19,PC.navy);d.text("Etapa",M+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});d.text("Producto / sistema",M+c1+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});d.text("Función y dato técnico",M+c1+c2+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});y+=19}
    shead();
    sis.forEach(function(a,i){var A=wrapText(a[0],"B",8,c1-14),B=wrapText(a[1]||"","R",8,c2-14),C=wrapText(a[2]||"","R",7.8,c3-14);var h=Math.max(A.length,B.length,C.length)*10.2+7;if(y+h>BOT){cont();shead()}
      if(i%2===0)d.rect(M,y,CW,h,"#F5F8FC");[[A,M,"B",8,PC.navy],[B,M+c1,"R",8,PC.ink],[C,M+c1+c2,"R",7.8,PC.mut]].forEach(function(c){c[0].forEach(function(s,k){d.text(s,c[1]+8,y+11.6+k*10.2,{f:c[2],sz:c[3],c:c[4]})})});y+=h;d.line(M,y,W-M,y,PC.line,0.5)});y+=16}
  // comparativa
  var cmp=svRows(r.comparativa);
  if(cmp.length>1){var hd=cmp[0],rows=cmp.slice(1),k1=110,k2=(CW-k1)/2;need(70);sec("COMPARATIVA: POR QUÉ ES LA MEJOR OPCIÓN");
    d.rect(M,y,k1,22,PC.soft2);d.text(hd[0]||"Criterio",M+8,y+14.5,{f:"B",sz:7.9,c:PC.navy});d.rect(M+k1,y,k2,22,PC.acc);d.grad(M+k1,y,k2,3,GRAD);d.text(hd[1]||"Dryco",M+k1+10,y+14.5,{f:"B",sz:8.2,c:"#FFFFFF"});d.rect(M+k1+k2,y,k2,22,"#E9EDF3");d.text(hd[2]||"Alternativa",M+k1+k2+10,y+14.5,{f:"B",sz:7.9,c:PC.mut});y+=22;
    rows.forEach(function(a){var A=wrapText(a[0],"B",8,k1-14),B=wrapText(a[1]||"","R",8.2,k2-30),C=wrapText(a[2]||"","R",7.9,k2-20);var h=Math.max(A.length,B.length,C.length)*10.4+8;need(h);
      d.rect(M+k1,y,k2,h,"#EEF3FD");A.forEach(function(s,k){d.text(s,M+8,y+12.6+k*10.4,{f:"B",sz:8,c:PC.navy})});d.check(M+k1+9,y+9.6,"#16865A");B.forEach(function(s,k){d.text(s,M+k1+22,y+12.6+k*10.4,{sz:8.2,c:PC.ink})});C.forEach(function(s,k){d.text(s,M+k1+k2+10,y+12.6+k*10.4,{sz:7.9,c:PC.mut})});y+=h;d.line(M,y,W-M,y,PC.line,0.5)});y+=16}
  // proceso
  var PR=svLines(r.proceso);
  if(PR.length){need(60);sec("PROCESO DE TRABAJO");var gw2=(CW-18)/2,half=Math.ceil(PR.length/2),cols=[PR.slice(0,half),PR.slice(half)],yc=[y,y];
    cols.forEach(function(list,ci){var x=M+ci*(gw2+18);list.forEach(function(s,k){var n=ci*half+k+1,L=wrapText(s,"R",8.6,gw2-30);if(yc[ci]+L.length*11+8>BOT)return;d.circle(x+8,yc[ci]-3,8,PC.acc);d.text(String(n),x+8,yc[ci],{f:"B",sz:8.2,c:"#FFFFFF",align:"center"});L.forEach(function(t,j){d.text(t,x+24,yc[ci]+j*11,{sz:8.6,c:PC.ink})});yc[ci]+=L.length*11+9})});
    y=Math.max(yc[0],yc[1])+12}
  // plazos, garantía, incluye
  var facts=[["PLAZOS",r.plazos],["GARANTÍA",r.garantia]].filter(function(f){return f[1]});var inc=svLines(INCLUYE);
  var fw=(CW-16)/3,FL=facts.map(function(f){return wrapText(f[1],"R",8.6,fw-22)}),IL=inc.map(function(s){return wrapText(s,"R",8.2,fw-34)});
  var fh=Math.max(Math.max.apply(null,FL.map(function(l){return l.length}).concat([1]))*11.4+32,IL.reduce(function(a,l){return a+l.length*10.4+3},0)+30);need(fh+10);
  facts.forEach(function(f,i){var x=M+i*(fw+8);d.rrect(x,y,fw,fh,7,"#EAF7F6","#BFE8E5",0.6);d.text(f[0],x+11,y+17,{f:"B",sz:7.8,c:"#1E7F86",ls:1.3});FL[i].forEach(function(s,k){d.text(s,x+11,y+31+k*11.4,{sz:8.6,c:PC.ink})})});
  var ix=M+2*(fw+8);d.rrect(ix,y,fw,fh,7,PC.soft,PC.line,0.6);d.text("INCLUYE",ix+11,y+17,{f:"B",sz:7.8,c:PC.acc,ls:1.3});var iy=y+31;IL.forEach(function(ls){d.check(ix+11,iy-3,"#16865A");ls.forEach(function(s){d.text(s,ix+23,iy,{sz:8.2,c:PC.ink});iy+=10.4});iy+=3});
  y+=fh+16;
  // contacto
  var ch=62;if(y+ch>BOT)cont();var cy=Math.max(y,BOT-ch+4);
  d.rrect(M,cy,CW,ch,9,PC.navy);d.grad(M,cy,5,ch,GRAD);
  d.text("Solicita tu visita técnica",M+20,cy+21,{f:"B",sz:12.5,c:"#FFFFFF"});d.text("Diagnóstico en terreno y propuesta técnica por escrito.",M+20,cy+36,{sz:8.6,c:PC.sky});d.text(EMP.firma+" · "+EMP.cargo,M+20,cy+51,{f:"B",sz:8.6,c:PC.cyan});
  d.text(EMP.tel,W-M-18,cy+21,{f:"B",sz:12.5,c:"#FFFFFF",align:"right",link:"https://wa.me/56956069678"});d.text(EMP.mail2,W-M-18,cy+36,{sz:8.6,c:PC.sky,align:"right",link:"mailto:"+EMP.mail2});d.text("Av. Apoquindo 6410, of. 212, Las Condes",W-M-18,cy+51,{sz:8.6,c:PC.sky,align:"right"});
  var np=d.pages.length;d.pages.forEach(function(p,i){d.p=p;d.text("Dryco Chile SpA · Profesionales de la impermeabilización industrial y domiciliaria en Chile",M,H-22,{sz:7,c:PC.mut});d.text(EMP.web+(np>1?"  ·  Página "+(i+1)+" de "+np:""),W-M,H-22,{sz:7,c:PC.mut,align:"right"})});
  return d.output();
}
function band(){d.addPage();var bh=92+tl.length*28;d.rect(0,0,W,bh,PC.navy);d.image(LOGO_NAVY,M,24,132,132*LOGO_NAVY.h/LOGO_NAVY.w);
    d.text("FICHA TÉCNICA DE SERVICIO",W-M,36,{f:"B",sz:8.2,c:PC.cyan,ls:2,align:"right"});d.text("Impermeabilización integral · Santiago",W-M,50,{sz:8.3,c:PC.sky,align:"right"});
    tl.forEach(function(s,i){d.text(s,M,96+i*28,{f:"B",sz:24,c:"#FFFFFF"})});d.grad(0,bh,W,4,GRAD);y=bh+20}
function cont(){d.addPage();d.rect(0,0,W,44,PC.navy);d.image(LOGO_NAVY,M,12,70,70*LOGO_NAVY.h/LOGO_NAVY.w);d.text(title,W-M,27,{f:"B",sz:9,c:"#FFFFFF",align:"right"});d.grad(0,44,W,3,GRAD);y=68}
function sec(t){d.text(t,M,y,{f:"B",sz:8.4,c:PC.acc,ls:1.5});y+=7;d.line(M,y,W-M,y,PC.line,0.6);y+=14}
function bl(list){return list.map(function(b){return wrapText(b,"R",9.2,cw-14)})}
function shead(){d.rect(M,y,CW,19,PC.navy);d.text("Etapa",M+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});d.text("Producto / sistema",M+c1+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});d.text("Función y dato técnico",M+c1+c2+8,y+12.8,{f:"B",sz:7.8,c:"#FFFFFF"});y+=19}
function obsFormat(q){var c=q.cliente||{},cli=c.empresa||c.nombre||"",dir=[c.direccion,c.comuna].filter(Boolean).join(", "),m2=q.moUd==="Gl"?0:(+q.m2||0);
  var body=String(q.observaciones||"").replace(/\s*\n+\s*/g," ").trim();
  if(/^Presupuesto generado por su materialidad completa/i.test(body)){var b2=body.replace(/^Presupuesto generado por su materialidad completa.*?m(?:²|2)\.\s*/i,"");body=b2!==body?b2:body.replace(/^Presupuesto generado por su materialidad completa[^.]*\.\s*/i,"")}
  body=body.replace(/\s*Todos (?:los|nuestros) productos cuentan con (?:sus|las) certificaciones correspondientes\.?/gi,"").trim();
  if(body&&!/[.!?]$/.test(body))body+=".";
  var open="Presupuesto generado por su materialidad completa a "+(cli||"cliente")+(dir?", con dirección "+dir:"")+(m2?", para una superficie de "+num(m2)+" m²":"")+".";
  return (open+" "+body+" Todos los productos cuentan con sus certificaciones correspondientes.").replace(/\s+/g," ").trim()}
function plItems(txt){return String(txt||"").split(/\n+/).map(function(l){var p=l.split("|").map(function(x){return x.trim()});return p[0]?{t:p[0],d:p[1]||"",ud:p[2]||"Ud"}:null}).filter(Boolean)}
function qpTplFor(serv){var l=S.plantillas.slice().sort(sorter("plantillas"));return l.filter(function(x){return x.servicio===serv})[0]||l.filter(function(x){return x.id==="general"})[0]||null}
function qpApplyTpl(tp){if(!tp){qp.plantillaId="";qp.items=[];return}var prevTitle=qp._tplProyecto;qp.plantillaId=tp.id;qp.items=plItems(tp.items).map(function(i){i.on=true;return i});
  if(!qp.proyecto||qp.proyecto===prevTitle)qp.proyecto=tp.proyecto||"";qp._tplProyecto=tp.proyecto||"";
  qp.plazo=tp.plazo||qp.plazo||"";if(tp.garantia)qp.garantia=tp.garantia;qp.beneficios=tp.beneficios||"";qp.observaciones=tp.observaciones||"";qp.nota=tp.nota||""}
function qpInit(){if(qp)return;qp={numero:nextCot(),fecha:today(),validez:20,clienteId:"",cliente:{nombre:"",empresa:"",rut:"",direccion:"",comuna:"",telefono:"",email:""},servicio:"Cubiertas",plantillaId:"",proyecto:"",items:[],m2:"",valorM2:"",dcto:"",iva:"Sí",extras:[],pago:"Transferencia",visita:"Realizada",plazo:"",garantia:24,anticipo:60,beneficios:"",observaciones:"",nota:"",cotId:null};
  qpApplyTpl(qpTplFor(qp.servicio))}
function qpFull(p){var o=JSON.parse(JSON.stringify(p));o.cliente=o.cliente||{};o.items=o.items||[];o.extras=o.extras||[];return o}
function qpFromCot(c){if(c.pdf){qp=qpFull(c.pdf);qp.cotId=c.id;return}qp=null;qpInit();var cl=byId("clientes",c.clienteId);qp.cotId=c.id;qp.numero=c.numero||qp.numero;qp.fecha=c.fecha||qp.fecha;qp.servicio=c.servicio||qp.servicio;qpApplyTpl(qpTplFor(qp.servicio));
  if(cl)qpSetClient(cl.id);qp.m2=+c.m2||"";qp.valorM2=c.m2&&c.neto?Math.round(c.neto/c.m2):(c.neto||"");if(!c.m2&&c.neto){qp.m2=1;qp.items.forEach(function(i){});qp.moUd="Gl"}if(c.descripcion)qp.proyecto=String(c.descripcion).split(/[.:\n]/)[0].slice(0,90)}
function qpSetClient(id){var cl=byId("clientes",id);qp.clienteId=id||"";if(!cl)return;qp.cliente={nombre:cl.contacto&&cl.tipo!=="Persona"?cl.contacto:cl.nombre,empresa:cl.tipo!=="Persona"?cl.nombre:"",rut:cl.rut||"",direccion:cl.direccion||"",comuna:cl.comuna||"",telefono:cl.telefono||"",email:cl.email||""}}
function slug(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,60)}
function cotFileName(p){return "COT"+p.numero+"-"+String(p.fecha||today()).slice(0,4)+"_"+slug(p.proyecto||p.servicio||"cotizacion")+(p.cliente&&(p.cliente.empresa||p.cliente.nombre)?"_"+slug(p.cliente.empresa||p.cliente.nombre):"")+".pdf"}
function savePdf(bytes,name){if(!downloads){toast("La descarga no está disponible aquí");return Promise.resolve(false)}
  return downloads.save({filename:name,data:new Blob([bytes],{type:"application/pdf"})}).then(function(){toast("PDF listo");return true},function(e){if(!(e&&(e.code==="dismissed"||e.code==="declined")))toast("No se pudo descargar el PDF");return false})}
function fichaPDF(r,share){var pend=svFotos(r).some(function(f){var c=IMGC[f.src];return !c||!(c.bytes||c.err)});if(pend){toast("Preparando la ficha…");preloadSv(r).then(function(){fichaPDF(r,false)});return}
  var bytes=buildFichaPDF(r),name="Ficha_tecnica_Dryco_Chile_"+slug(r.titulo||r.nombre)+".pdf";
  if(share){try{var f=new File([bytes],name,{type:"application/pdf"});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:r.titulo||r.nombre}).catch(function(e){if(!e||e.name!=="AbortError")savePdf(bytes,name)});return}}catch(e){}}
  savePdf(bytes,name)}
function nextCot(){var used={},mx=0;S.cotizaciones.forEach(function(x){var n=parseInt(String(x.numero).replace(/\D/g,""),10);if(n){used[n]=1;if(n>mx)mx=n}});
  var cfg=byId("config","numeracion");if(cfg&&+cfg.siguiente){var k=+cfg.siguiente;while(used[k])k++;return String(k)}return mx?String(mx+1):""}
function actaPDF(o,kind){
  var cl=byId("clientes",o.clienteId)||{},cot=byId("cotizaciones",o.cotizacionId),gar=kind==="garantia";
  var d=new PDFDoc((gar?"Certificado de garantía":"Acta de entrega")+" · "+o.nombre),W=d.W,H=d.H,M=42,CW=W-2*M,y=0;
  d.addPage();d.rect(0,0,W,98,PC.navy);d.image(LOGO_NAVY,M,26,152,152*LOGO_NAVY.h/LOGO_NAVY.w);
  d.text(gar?"CERTIFICADO":"DOCUMENTO",W-M,38,{f:"B",sz:8.5,c:PC.cyan,ls:2.2,align:"right"});d.text(gar?"Garantía de impermeabilización":"Acta de entrega de obra",W-M,62,{f:"B",sz:16,c:"#FFFFFF",align:"right"});
  d.text("Emitido el "+dmy(today()),W-M,80,{sz:8.5,c:PC.sky,align:"right"});d.grad(0,98,W,4,GRAD);y=132;
  var vence=o.termino&&o.garantia?addMonths(o.termino,o.garantia):"";
  var rows=[["Cliente",cl.nombre||""],["RUT",cl.rut||""],["Obra",o.nombre],["Dirección",[o.direccion,o.comuna].filter(Boolean).join(", ")],["Servicio",o.servicio||""],["Superficie",o.m2?num(o.m2)+" m²":""],["Cotización",cot?"N° "+cot.numero:""],["Inicio",dmy(o.inicio)],["Término",dmy(o.termino)],["Garantía",o.garantia?o.garantia+" meses"+(vence?", hasta el "+dmy(vence):""):""]].filter(function(r){return r[1]});
  d.rrect(M,y-14,CW,rows.length*17+18,6,PC.soft,PC.line,0.6);rows.forEach(function(r){d.text(r[0],M+14,y,{sz:8.5,c:PC.mut});d.text(r[1],M+120,y,{f:"B",sz:9,c:PC.ink});y+=17});y+=24;
  function para(t,sz){var ls=wrapText(t,"R",sz||9.2,CW);ls.forEach(function(l){d.text(l,M,y,{sz:sz||9.2,c:PC.ink});y+=(sz||9.2)*1.45});y+=8}
  function tit(t){d.text(t,M,y,{f:"B",sz:8,c:PC.acc,ls:1.4});y+=6;d.line(M,y,W-M,y,PC.line,0.6);y+=14}
  if(gar){tit("ALCANCE DE LA GARANTÍA");
    para("Drycochile SpA garantiza la estanqueidad de los trabajos de impermeabilización ejecutados en la obra indicada, por "+(o.garantia||"—")+" meses contados desde su entrega"+(vence?", es decir, hasta el "+dmy(vence):"")+". Durante este período, Drycochile SpA revisará cualquier filtración atribuible a los trabajos realizados y ejecutará a su cargo las reparaciones que correspondan.");
    para("La garantía no aplica para catástrofes intencionales, naturales o causas desconocidas, tal como se indica en las condiciones comerciales de la cotización.");
    para("Para mantener el sistema en buen estado se recomienda una revisión preventiva cada seis meses. Ante cualquier filtración, comuníquese a contacto@drycochile.cl o al +56 9 5606 9678, indicando este certificado.");
  }else{
    tit("TRABAJOS EJECUTADOS");para((cot&&cot.descripcion)||o.servicio||o.nombre);
    var ck=o.check||{},done=CHK.filter(function(x,i){return ck[i]});
    if(done.length){tit("CONTROL DE CALIDAD REALIZADO");done.forEach(function(x){d.check(M+2,y-3,PC.acc);d.text(x,M+14,y,{sz:8.8,c:PC.ink});y+=14});y+=8}
    var pa=S.bitacora.filter(function(b){return b.obraId===o.id&&(b.tipo==="Prueba de agua"||b.tipo==="Humedad del soporte"||b.tipo==="Termografía")}).sort(function(a,b){return (a.fecha||"").localeCompare(b.fecha||"")});
    if(pa.length){tit("REGISTROS TÉCNICOS");pa.forEach(function(b){var t=dmy(b.fecha)+" · "+b.tipo+(b.valor?": "+b.valor:"")+(b.nota?". "+b.nota:"");wrapText(t,"R",8.8,CW).forEach(function(l){d.text(l,M,y,{sz:8.8,c:PC.ink});y+=12.5})});y+=8}
    tit("RECEPCIÓN");para("El cliente declara recibir conforme los trabajos descritos, ejecutados por Drycochile SpA. La obra cuenta con garantía de "+(o.garantia||"—")+" meses desde la fecha de término"+(vence?", hasta el "+dmy(vence):"")+".");
  }
  y=Math.max(y+40,H-170);var sw=(CW-40)/2;
  d.line(M,y,M+sw,y,PC.mut,0.6);d.text(EMP.firma,M+sw/2,y+13,{f:"B",sz:8.6,c:PC.navy,align:"center"});d.text(EMP.cargo+" · Drycochile SpA",M+sw/2,y+25,{sz:7.8,c:PC.mut,align:"center"});
  if(!gar){d.line(W-M-sw,y,W-M,y,PC.mut,0.6);d.text("Recibe conforme",W-M-sw/2,y+13,{f:"B",sz:8.6,c:PC.navy,align:"center"});d.text("Nombre, RUT y firma",W-M-sw/2,y+25,{sz:7.8,c:PC.mut,align:"center"})}
  d.line(M,H-34,W-M,H-34,PC.line,0.6);d.text("Drycochile SpA · RUT "+EMP.rut+" · "+EMP.dir,M,H-22,{sz:7,c:PC.mut});d.text(EMP.web,W-M,H-22,{sz:7,c:PC.mut,align:"right"});
  savePdf(d.output(),(gar?"Garantia_":"Acta_entrega_")+slug(o.nombre)+".pdf")}
function para(t,sz){var ls=wrapText(t,"R",sz||9.2,CW);ls.forEach(function(l){d.text(l,M,y,{sz:sz||9.2,c:PC.ink});y+=(sz||9.2)*1.45});y+=8}
function tit(t){d.text(t,M,y,{f:"B",sz:8,c:PC.acc,ls:1.4});y+=6;d.line(M,y,W-M,y,PC.line,0.6);y+=14}
function svLines(s){return String(s||"").split(/\n+/).map(function(x){return x.replace(/^\s*(?:[-•*]|\d+[.)])\s*/,"").trim()}).filter(Boolean)}
function addMonths(s,n){var d=pdate(s);d.setMonth(d.getMonth()+(+n||0));return iso(d)}
function sistList(){var o=SIST.slice();S.materiales.forEach(function(m){if(m.sistema&&o.indexOf(m.sistema)<0)o.splice(o.length-1,0,m.sistema)});return o}
function czInit(){var cfg=byId("config","cotizador");if(!cz||(!czTouched&&cfg&&!cz._cfg)){cz=Object.assign({},CZD,cfg?clean(cfg):{});cz._cfg=!!cfg;if(!cz.sel)cz.sel={}}}
function czMats(){return S.materiales.filter(function(m){return (+m.rendimiento||0)>0&&((m.sistema||"General")==="General"||m.sistema===cz.sistema)}).sort(function(a,b){var o=["Selladores","Imprimantes","Membranas","Geotextil y refuerzos","Terminaciones"];return (o.indexOf(a.categoria)+9)%9-(o.indexOf(b.categoria)+9)%9||String(a.nombre).localeCompare(String(b.nombre),"es")})}
function czOn(m){return cz.sel[m.id]!==undefined?cz.sel[m.id]:((+m.precio||0)>0&&!m.noCotizar)}
function czCalc(){var f=1+(+cz.perd||0)/100,rows=[],mat=0;
  czMats().forEach(function(m){var base=(m.rendUnidad==="ml"?(+cz.ml||0):(+cz.m2||0))*f;var u=Math.ceil(base/(+m.rendimiento)-1e-9);var neto=u*(+m.precio||0)/(1+IVA);var on=czOn(m);if(on)mat+=neto;rows.push({m:m,base:base,u:u,neto:neto,on:on})});
  var men=(+cz.men||0)/(1+IVA),pet=(+cz.pet||0)/(1+IVA),mo=(+cz.tec||0)*(+cz.dias||0)*(+cz.mo||0);
  var costo=mat+men+pet+mo,venta=(+cz.m2||0)*(+cz.pm2||0),gan=venta-costo;
  var mg=Math.min(95,Math.max(0,+cz.margen||0))/100;var pmin=cz.m2?costo/(1-mg)/cz.m2:0;
  return {rows:rows,mat:mat,men:men,pet:pet,mo:mo,costo:costo,venta:venta,iva:venta*IVA,total:venta*(1+IVA),gan:gan,margen:venta?gan/venta:0,pmin:pmin}}
function ipDefManos(t){var m=IPMANOS[t]||[1,1];return {manosN:m[0],manosFR:m[1]}}
function ipDefImp(t,e){return t==="Techo metálico o de zinc"&&e==="buena"?"no":"11"}
function ipInit(){var cfg=byId("config","impelast");if(!ip||(!ipTouched&&cfg&&!ip._cfg)){
  ip=Object.assign({tipo:IPT[0],estado:"buena",alcance:"completo",planta:100,perim:40,ml:40,comuna:"Las Condes",acceso:false,imp:"11",tec:"",dias:"",pm2:""},IPP,cfg?clean(cfg):{},ipDefManos(IPT[0]));
  ip._cfg=!!cfg;ip.imp=ipDefImp(ip.tipo,ip.estado)}}
function ipNz(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim()}
function ipRango(){var p=ip,r;if(p.alcance==="criticos"){r=[+p.pc,+p.pc]}else{r=p.estado==="activa"?[+p.r3a,+p.r3b]:p.estado==="dano"?[+p.r2a,+p.r2b]:[+p.r1a,+p.r1b]}
  var add=(ipNz(p.comuna)==="vina del mar"?+p.vina:0)+(p.acceso?+p.acc:0);var tp=+p.tope||Infinity;
  return [Math.min(r[0]+add,Math.max(tp,r[0])),Math.min(r[1]+add,Math.max(tp,r[1]))]}
function ipCalc(){var p=ip,I=1.19;
  var planta=+p.planta||0,ret=(+p.perim||0)*(+p.hret||0)/100,A=planta+ret,mf=1+(+p.mermaPct||0)/100;
  var impKg=p.imp==="11"?0.15:p.imp==="30"?0.23:0;
  var kgImp=A*impKg*mf,kgN=A*(+p.manosN||0)*1.0*mf,kgFR=A*(+p.manosFR||0)*1.0*mf;
  var tinN=Math.ceil((kgImp+kgN)/20-1e-9),tinFR=Math.ceil(kgFR/20-1e-9);
  var matImp=p.base==="tineta"?tinN*(+p.pTN||0)+tinFR*(+p.pTFR||0):A*(+p.pSis||0);
  var ml=+p.ml||0,cart=ml>0?Math.ceil(ml/10-1e-9):0,rol=ml>0?Math.ceil(ml/50-1e-9):0;
  var c3m=cart*(+p.p3m||0)/I,cTela=rol*(+p.pTela||0)/I;
  var autoTec=p.alcance==="criticos"||A<=100?2:3,autoDias=p.alcance==="criticos"||A<=100?4:4+Math.ceil((A-100)/65-0.01);
  var tec=p.tec!==""&&p.tec!=null?+p.tec:autoTec,dias=p.dias!==""&&p.dias!=null?+p.dias:autoDias;
  var mo=tec*dias*(+p.mo||0),pet=(+p.pet||0)/I,men=(+p.men||0)/I;
  var mat=matImp+c3m+cTela,costo=mat+mo+pet+men;
  var rg=ipRango(),pm2=p.pm2!==""&&p.pm2!=null?+p.pm2:rg[0];
  var venta=A*pm2,minAp=false;if(A>0&&venta<(+p.min||0)){venta=+p.min;minAp=true}
  var gan=venta-costo,mg=Math.min(95,Math.max(0,+p.margen||0))/100,pmin=A?costo/(1-mg)/A:0;
  var avisos=[];if(p.tipo==="Techo metálico o de zinc"&&p.estado!=="buena")avisos.push("Convertidor de óxido: por cotizar, no incluido en el costo.");
  if(p.tipo==="Manto asfáltico"&&p.estado!=="buena")avisos.push("Restauración previa del manto: se define en la visita, no incluida en el costo.");
  if(p.base==="tineta")avisos.push("Precio por tineta no confirmado por Würth: confirmar lista por versión y color.");
  return {planta:planta,ret:ret,A:A,kgImp:kgImp,kgN:kgN,kgFR:kgFR,tinN:tinN,tinFR:tinFR,matImp:matImp,cart:cart,rol:rol,c3m:c3m,cTela:cTela,tec:tec,dias:dias,autoTec:autoTec,autoDias:autoDias,
    mo:mo,pet:pet,men:men,mat:mat,costo:costo,rg:rg,pm2:pm2,venta:venta,minAp:minAp,iva:venta*0.19,total:venta*1.19,gan:gan,margen:venta?gan/venta:0,pmin:pmin,avisos:avisos}}
function ipManosTxt(){var n=+ip.manosN||0,f=+ip.manosFR||0,w=["","una","dos","tres","cuatro"],a=[];
  if(n)a.push((w[n]||n)+" mano"+(n>1?"s":"")+" de Impelast");if(f)a.push((w[f]||f)+" mano"+(f>1?"s":"")+" de Impelast FR fibrorreforzado");
  var s=a.join(" y ");return s.charAt(0).toUpperCase()+s.slice(1)}
function ipItems(){var T=IPTXT[ip.tipo],it=[];
  it.push({t:"PREPARACIÓN DE LA SUPERFICIE",d:T.prep,ud:"m2",on:true});
  if(ip.imp!=="no")it.push({t:"IMPRIMACIÓN",d:"Imprimación con Impelast diluido para asegurar la adherencia del sistema al sustrato.",ud:"m2",on:true});
  it.push({t:"REFUERZO DE PUNTOS CRÍTICOS",d:"Tela de refuerzo embebida en encuentros, juntas, ductos y desagües"+((+ip.perim||0)>0?", con retorno de "+num(ip.hret)+" cm en muros y pretiles":"")+".",ud:"ml",on:true});
  it.push({t:"MEMBRANA IMPELAST DE WÜRTH",d:ipManosTxt()+", aplicadas en forma cruzada y en color contrastante para controlar el espesor. Membrana elástica y continua, sin juntas ni traslapos.",ud:"m2",on:true});
  it.push({t:ip.tipo==="Fundación o sobrecimiento"?"REVISIÓN FINAL":"PRUEBA DE AGUA",d:ip.tipo==="Baño o ducha"?"Prueba de agua antes de instalar el revestimiento cerámico.":ip.tipo==="Fundación o sobrecimiento"?"Revisión del espesor y continuidad de la membrana, y limpieza final.":"Prueba de agua por sectores y limpieza final.",ud:"Gl",on:true});
  return it}
function ksCots(){return S.cotizaciones.filter(function(c){return (+c.neto||0)>0&&c.estado!=="Rechazada"}).sort(function(a,b){return String(b.numero).localeCompare(String(a.numero),"es",{numeric:true})})}
function ksCost(c){var p=KS_PRE[String(c.numero||"").replace(/\D/g,"")];return {mat:c.simMat!=null?+c.simMat:(p?p[0]:null),mo:c.simMo!=null?+c.simMo:(p?p[1]:null)}}
function ksLoad(id){var c=byId("cotizaciones",id);var o={id:"",neto:10000000,mat:5000000,mo:1000000,pagos:3,a1:50,a2:25,tramos:2,compra:"tramo",iva:"post"};
  if(c){var k=ksCost(c);o.id=c.id;o.neto=+c.neto||0;o.mat=k.mat!=null?k.mat:0;o.mo=k.mo!=null?k.mo:0;
    var pg=c.pagos&&c.pagos.length?c.pagos:null;if(pg&&pg.length===3){o.pagos=3;o.a1=+pg[0].p;o.a2=+pg[1].p}else if(pg&&pg.length===2){o.pagos=2;o.a1=+pg[0].p;o.a2=0}}
  ks=o}
function ksSim(neto,mat,mo,o){var T=neto*1.19,C=mat*1.19,ivaC=mat*0.19,ev=[],bal=0,mn=0,bought=0,f29=0;
  var p1=o.a1/100,p2=o.pagos===3?o.a2/100:0,p3=1-p1-p2;
  function push(t,i,s){bal+=i-s;mn=Math.min(mn,bal);ev.push({t:t,i:i,s:s,b:bal})}
  push("Anticipo "+o.a1+" %",T*p1,0);
  if(o.compra==="ini"){push("Compra de todos los materiales",0,C);bought=C}
  for(var k=1;k<=o.tramos;k++){
    if(o.compra==="tramo"){push("Materiales tramo "+k,0,C/o.tramos);bought+=C/o.tramos}
    push("Mano de obra tramo "+k,0,mo/o.tramos);
    if(k===1&&o.iva==="dur"){var d=T*p1*19/119-bought*19/119;if(d>0){f29=d;push("F29: IVA del anticipo",0,d)}}
    if(k===1&&p2>0)push("Pago de avance "+o.a2+" % (acta firmada)",T*p2,0)}
  if(p3>0)push("Pago de recepción "+Math.round(p3*100)+" %",T*p3,0);
  push("IVA a pagar (F29)",0,(T-neto)-ivaC-f29);
  return {T:T,ev:ev,fin:bal}}
function ksLow(r){var w=r.ev.slice(0,-1);return Math.min.apply(null,w.map(function(e){return e.b}))}
function ksMin(neto,mat,mo,o){for(var a=5;a<=95;a++){var a2=o.pagos===3?Math.min(o.a2,100-a):0;if(a+a2>100)continue;var r=ksSim(neto,mat,mo,Object.assign({},o,{a1:a,a2:a2}));if(ksLow(r)>=0)return a}return null}
function y(x){return T+(mx-x)/((mx-mi)||1)*(H-T-B)}
function canalNorm(t){t=String(t||"").toLowerCase();if(!t)return "Sin dato";if(/ads|anuncio|campa/.test(t))return "Google Ads";if(/insta|facebook|meta|redes/.test(t))return "Redes sociales";if(/refer|recomend|conocid|cliente anterior/.test(t))return "Recomendación";if(/formulario|web|drycochile\.cl|google|maps|perfil|búsqueda|busqueda/.test(t))return "Web y Google";if(/whats/.test(t))return "WhatsApp directo";if(/llam|tel/.test(t))return "Llamada";if(/correo|mail/.test(t))return "Correo";return "Otro"}
function canalCli(id){var cl=byId("clientes",id)||{},so=S.solicitudes.filter(function(x){return x.clienteId===id}).sort(function(a,b){return (a.fecha||"").localeCompare(b.fecha||"")})[0];var txt=[so&&so.origen,so&&so.canal,cl.origen].filter(Boolean).join(" ");return canalNorm(txt)}
function solPagina(r){var pc=r.precot||{},o=String(r.origen||"");if(pc.pagina)return "Cotizador · "+pc.pagina;var m=o.match(/cotizador(?: · WhatsApp)? · página (.+)$/);if(m)return "Cotizador · "+m[1].trim();m=o.match(/· página (.+)$/);if(m)return m[1].trim();if(/formulario de inicio/.test(o))return "Inicio (formulario breve)";if(/Cotiza aquí/i.test(o))return "Cotiza aquí";return o?"Otro origen":"Sin página (ingreso manual)"}
function solEtapas(r){var e=r.estado||"Nueva",cots=S.cotizaciones.filter(function(c){return c.estado!=="Borrador"&&((r.cotizacionId&&c.id===r.cotizacionId)||(r.clienteId&&c.clienteId===r.clienteId&&(c.fecha||"")>=(r.fecha||"")))}),ac=cots.filter(function(c){return c.estado==="Aceptada"});
  var vis=e==="Visita agendada"||(r.clienteId&&S.agenda.some(function(a){return a.clienteId===r.clienteId&&/visita/i.test(a.tipo||a.titulo||"")&&(a.fecha||"")>=(r.fecha||"")}));
  var cot=e==="Cotizada"||cots.length>0;return {con:cot||vis||e==="En contacto"||e==="Por cotizar",vis:vis,cot:cot,ac:ac,des:e==="Descartada"}}
function xlsxSheet(head,rows,money){var ws=XLSX.utils.aoa_to_sheet([head].concat(rows));var rg=XLSX.utils.decode_range(ws["!ref"]);
  for(var R=1;R<=rg.e.r;R++)(money||[]).forEach(function(C){var a=XLSX.utils.encode_cell({r:R,c:C});if(ws[a]&&typeof ws[a].v==="number")ws[a].z='"$"#,##0'});
  ws["!cols"]=head.map(function(h,i){var w=String(h).length;rows.forEach(function(r){var v=r[i];var l=v==null?0:(typeof v==="number"?12:String(v).length);if(l>w)w=l});return {wch:Math.min(60,Math.max(8,w+2))}});
  ws["!autofilter"]={ref:ws["!ref"]};return ws}
function obraRow(o){var k=obraCalc(o);return [o.nombre,nameOf("clientes",o.clienteId),nameOf("cotizaciones",o.cotizacionId),o.estado,+o.avance||0,+o.neto||0,o.conIva==="No"?"No":"Sí",k.total,k.cobrado,k.porCobrar,k.gastos,k.ganancia,Math.round(k.margen*1000)/10,o.inicio||"",o.termino||"",[o.direccion,o.comuna].filter(Boolean).join(", "),o.notas||""]}
function gastoRows(list){return list.map(function(g){var k=gastoNum(g);return [g.fecha||"",nameOf("obras",g.obraId),g.categoria||"",g.proveedor||"",g.descripcion||"",k.doc,k.neto,k.iva,k.total]})}
function cobroRows(list){return list.map(function(c){return [c.fecha||"",cobroQuien(c),pagado(c)?"Pagado":"Pendiente",c.vence||"",c.tipo||"",c.medio||"",c.documento||"",+c.monto||0]})}
function byFecha(a,b){return (a.fecha||"").localeCompare(b.fecha||"")}
function exportXlsx(obraId){
  if(typeof XLSX==="undefined"||!downloads){toast("La descarga de Excel no está disponible aquí");return}
  var wb=XLSX.utils.book_new(),fn;
  if(obraId){var o=byId("obras",obraId);if(!o)return;var k=obraCalc(o);
    var res=[["Obra",o.nombre],["Cliente",nameOf("clientes",o.clienteId)],["Cotización",nameOf("cotizaciones",o.cotizacionId)],["Estado",o.estado],["Avance %",+o.avance||0],["Neto",+o.neto||0],["Se cobra con IVA",o.conIva==="No"?"No":"Sí"],["Total a cobrar",k.total],["Cobrado",k.cobrado],["Cobrado neto",k.cobradoNeto],["Por cobrar",k.porCobrar],["Gastos",k.gastos],["Disponible (cobrado neto − gastos)",k.disponible],["Ganancia",k.ganancia],["Margen %",Math.round(k.margen*1000)/10],["Inicio",o.inicio||""],["Término",o.termino||""],["Garantía (meses)",+o.garantia||""],["Dirección",[o.direccion,o.comuna].filter(Boolean).join(", ")],["Notas",o.notas||""]];
    var ws=XLSX.utils.aoa_to_sheet([["Dryco Chile SpA · Resumen de obra",""],["Generado el "+today(),""]].concat([[]]).concat(res));
    for(var i=0;i<res.length;i++){var a="B"+(i+4);if(ws[a]&&typeof ws[a].v==="number"&&["Neto","Total a cobrar","Cobrado","Cobrado neto","Por cobrar","Gastos","Disponible (cobrado neto − gastos)","Ganancia"].indexOf(res[i][0])>=0)ws[a].z='"$"#,##0'}
    ws["!cols"]=[{wch:20},{wch:50}];XLSX.utils.book_append_sheet(wb,ws,"Resumen");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(GH,gastoRows(S.gastos.filter(function(g){return g.obraId===o.id}).sort(byFecha)),[6,7,8]),"Gastos");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(CH,cobroRows(S.cobros.filter(function(c){return c.obraId===o.id}).sort(byFecha)),[7]),"Cobros");
    fn="Dryco-obra-"+String(o.nombre).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)+"-"+today()+".xlsx";
  }else{
    var ord={"En curso":0,"Programada":1,"Pausada":2,"Terminada":3};
    var pm=mesesConta().map(function(m){var r=misMes(m),k=r.k;return [mesLabel(m,true),r.conDoc,r.sinDoc,r.ventas,r.cd,r.mb,r.cg,r.gan,k.deb,k.cred,k.ret,k.f29]});
    XLSX.utils.book_append_sheet(wb,xlsxSheet(["Mes","Ventas con documento","Ventas sin documento","Ventas netas","Costos directos","Margen","Gastos generales","Ganancia","IVA ventas","IVA compras","Retención honorarios","F29 estimado"],pm,[1,2,3,4,5,6,7,8,9,10,11]),"Por mes");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(OH,S.obras.slice().sort(function(a,b){return (ord[a.estado]-ord[b.estado])}).map(obraRow),OM),"Obras");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(GH,gastoRows(S.gastos.slice().sort(byFecha)),[6,7,8]),"Gastos");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(CH,cobroRows(S.cobros.slice().sort(byFecha)),[7]),"Cobros");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(["N°","Fecha","Cliente","Servicio","m²","Neto","IVA","Total","Estado","Descripción","Notas"],S.cotizaciones.slice().sort(sorter("cotizaciones")).map(function(c){var n=+c.neto||0;return [c.numero,c.fecha||"",nameOf("clientes",c.clienteId),c.servicio||"",c.m2||"",n,Math.round(n*IVA),Math.round(n*(1+IVA)),c.estado||"",c.descripcion||"",c.notas||""]}),[5,6,7]),"Cotizaciones");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(["Nombre","Tipo","RUT","Contacto","Teléfono","Correo","Comuna","Dirección","Notas"],S.clientes.slice().sort(sorter("clientes")).map(function(c){return [c.nombre,c.tipo||"",c.rut||"",c.contacto||"",c.telefono||"",c.email||"",c.comuna||"",c.direccion||"",c.notas||""]}),[]),"Clientes");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(["Producto","Marca","Categoría","Unidad","Stock","Mínimo","Precio c/IVA","Rendimiento","Rinde en","Proveedor"],S.materiales.slice().sort(sorter("materiales")).map(function(m){return [m.nombre,m.marca||"",m.categoria||"",m.unidad||"",+m.stock||0,+m.minimo||0,+m.precio||0,+m.rendimiento||"",m.rendUnidad||"",m.proveedor||""]}),[6]),"Materiales");
    XLSX.utils.book_append_sheet(wb,xlsxSheet(["Fecha","Comprador","Teléfono","Comuna","Producto","Cantidad","Precio unitario","Despacho","Total","Entrega","Documento","Estado"],S.ventas.slice().sort(byFecha).map(function(v){return [v.fecha||"",v.comprador||"",v.telefono||"",v.comuna||"",nameOf("productos",v.productoId),+v.cantidad||0,+v.precioUnit||0,+v.despacho||0,ventaTotal(v),v.entrega||"",v.documento||"",v.estado||""]}),[6,7,8]),"Ventas Acrimper");
    fn="DrycoChile-app-"+today()+".xlsx";
  }
  var out=XLSX.write(wb,{bookType:"xlsx",type:"array"});
  downloads.save({filename:fn,data:new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}).then(function(){toast("Excel guardado")},function(e){if(e&&e.code!=="declined")toast("No se pudo descargar el Excel")});
}
function solServ(x){var l=Array.isArray(x.servicios)?x.servicios:[x.servicios];for(var i=0;i<l.length;i++){var v=SERVMAP[l[i]]||l[i];if(SERV.indexOf(v)>=0)return v}return "Otro"}
function costoReal(o){var G=S.gastos.filter(function(x){return x.obraId===o.id}),mo=sum(G.filter(function(x){return x.categoria==="Mano de obra"}),function(x){return x.monto});var tot=obraCalc(o).gastos;return {mo:mo,mat:tot-mo,tot:tot}}
function rw(l,a,b){var d=b-a,pc=a?Math.round(100*b/a):0;return '<tr><td>'+l+'</td><td class="n">'+money(a)+'</td><td class="n">'+money(b)+'</td><td class="n" style="color:'+(d>0?'var(--bad)':'var(--ok)')+'">'+(d>0?'+':'')+money(d)+'</td></tr>'}
function costoM2Data(){var G={},fuera=0;S.obras.forEach(function(o){if(o.estado!=="Terminada")return;var r=costoReal(o);if(!(+o.m2>0)||!(r.tot>0)){fuera++;return}var k=o.sistema||("Sin sistema · "+(o.servicio||"sin servicio"));var g=G[k]||(G[k]={k:k,sis:!!o.sistema,n:0,m2:0,mat:0,mo:0,tot:0,venta:0});g.n++;g.m2+=+o.m2;g.mat+=r.mat;g.mo+=r.mo;g.tot+=r.tot;g.venta+=+o.neto||0});
  return {L:Object.keys(G).map(function(k){return G[k]}).sort(function(a,b){return (b.sis-a.sis)||(b.m2-a.m2)}),fuera:fuera}}
function mdHTML(t){var L=String(t||"").split("\n"),h="",tb=[],ul=null;
  function flush(){if(ul){h+="</"+ul+">";ul=null}if(tb.length){h+='<div class="tw"><table class="mt" style="min-width:0"><thead><tr>'+tb[0].map(function(c){return "<th>"+esc(c)+"</th>"}).join("")+'</tr></thead><tbody>'+tb.slice(1).map(function(r){return "<tr>"+r.map(function(c){return "<td>"+esc(c)+"</td>"}).join("")+"</tr>"}).join("")+'</tbody></table></div>';tb=[]}}
  L.forEach(function(l){var x=l.trim();if(!x){flush();return}
    if(/^###\s/.test(x)){flush();h+="<h5>"+esc(x.slice(4))+"</h5>";return}
    if(/^##\s/.test(x)){flush();h+="<h4>"+esc(x.slice(3))+"</h4>";return}
    if(x.indexOf(" | ")>0){if(ul){h+="</"+ul+">";ul=null}tb.push(x.split("|").map(function(c){return c.trim()}));return}
    if(/^-\s/.test(x)){if(tb.length)flush();if(ul!=="ul"){if(ul)h+="</"+ul+">";h+="<ul>";ul="ul"}h+="<li>"+esc(x.slice(2))+"</li>";return}
    if(/^\d+\.\s/.test(x)){if(tb.length)flush();if(ul!=="ol"){if(ul)h+="</"+ul+">";h+="<ol>";ul="ol"}h+="<li>"+esc(x.replace(/^\d+\.\s/,""))+"</li>";return}
    flush();h+="<p>"+esc(x)+"</p>"});flush();return h}
function flush(){if(ul){h+="</"+ul+">";ul=null}if(tb.length){h+='<div class="tw"><table class="mt" style="min-width:0"><thead><tr>'+tb[0].map(function(c){return "<th>"+esc(c)+"</th>"}).join("")+'</tr></thead><tbody>'+tb.slice(1).map(function(r){return "<tr>"+r.map(function(c){return "<td>"+esc(c)+"</td>"}).join("")+"</tr>"}).join("")+'</tbody></table></div>';tb=[]}}
function matLinks(m){var out=[],re=/(?:([A-Za-zÁÉÍÓÚáéíóúñ]+(?:\s[A-Za-zÁÉÍÓÚáéíóúñ]+)?)\s*:\s*)?(https?:\/\/[^\s·]+)/g,x;var n=String(m.notas||"");while((x=re.exec(n))){out.push({l:x[1]&&x[1].length<22?x[1]:"Ficha",u:x[2].replace(/[.,;)]+$/,"")})}
  if(m.fichaUrl)out.push({l:"Ficha técnica",u:m.fichaUrl});if(m.sdsUrl)out.push({l:"Hoja de seguridad",u:m.sdsUrl});return out}
function paqList(){var P={};S.cotizaciones.forEach(function(c){if(c.paquete&&c.estado!=="Rechazada"){(P[c.paquete]=P[c.paquete]||[]).push(c)}});return P}
function paqTot(L){var n=0,iv=0;L.forEach(function(c){var ne=+c.neto||0,si=c.pdf&&c.pdf.iva==="No";n+=ne;iv+=si?0:Math.round(ne*IVA)});return {neto:n,iva:iv,total:n+iv}}
function paqDesc(c){var p=c.pdf||{};return p.proyecto||String(c.descripcion||c.servicio||"").split(/[.:\n]/)[0]}
function paqText(k){var L=(paqList()[k]||[]).sort(function(a,b){return String(a.numero).localeCompare(String(b.numero),undefined,{numeric:true})}),T=paqTot(L),cl=byId("clientes",(L[0]||{}).clienteId)||{};
  return "Resumen de propuestas · "+k+(cl.nombre?"\n"+cl.nombre:"")+"\n\n"+L.map(function(c){var t=paqTot([c]);return "COT N° "+c.numero+" · "+paqDesc(c)+"\nNeto "+money(c.neto)+(t.iva?" + IVA "+money(t.iva):" (sin IVA)")+" = "+money(t.total)}).join("\n\n")+"\n\nTotal neto: "+money(T.neto)+"\nIVA: "+money(T.iva)+"\nTotal: "+money(T.total)+"\n\nCada cotización detalla alcance, plazo, forma de pago y garantía.\nNicolás Vergara C. · Drycochile · +56 9 5606 9678"}
function paqPDF(k){var L=(paqList()[k]||[]).sort(function(a,b){return String(a.numero).localeCompare(String(b.numero),undefined,{numeric:true})});if(!L.length)return;var T=paqTot(L),cl=byId("clientes",L[0].clienteId)||{};
  var d=new PDFDoc("Resumen de propuestas · "+k),W=d.W,H=d.H,M=42,CW=W-2*M,y=0;
  d.addPage();d.rect(0,0,W,98,PC.navy);d.image(LOGO_NAVY,M,26,152,152*LOGO_NAVY.h/LOGO_NAVY.w);
  d.text("RESUMEN",W-M,38,{f:"B",sz:8.5,c:PC.cyan,ls:2.2,align:"right"});d.text("Propuestas · "+k,W-M,62,{f:"B",sz:15,c:"#FFFFFF",align:"right"});d.text("Emitido el "+dmy(today()),W-M,80,{sz:8.5,c:PC.sky,align:"right"});d.grad(0,98,W,4,GRAD);y=134;
  if(cl.nombre){d.text("Cliente",M,y,{sz:8.5,c:PC.mut});d.text(cl.nombre,M+80,y,{f:"B",sz:9.5,c:PC.ink});y+=16}
  var dir=[cl.direccion,cl.comuna].filter(Boolean).join(", ");if(dir){d.text("Dirección",M,y,{sz:8.5,c:PC.mut});d.text(dir,M+80,y,{f:"B",sz:9.5,c:PC.ink});y+=16}
  y+=14;var cx=[M,M+62,W-M-190,W-M-110,W-M];
  d.rect(M,y-12,CW,20,PC.soft2);d.text("COT N°",cx[0]+8,y+1,{f:"B",sz:8,c:PC.mut});d.text("Trabajo",cx[1],y+1,{f:"B",sz:8,c:PC.mut});d.text("Neto",cx[2]+60,y+1,{f:"B",sz:8,c:PC.mut,align:"right"});d.text("IVA",cx[3]+40,y+1,{f:"B",sz:8,c:PC.mut,align:"right"});d.text("Total",cx[4]-8,y+1,{f:"B",sz:8,c:PC.mut,align:"right"});y+=24;
  L.forEach(function(c){var t=paqTot([c]),ls=wrapText(paqDesc(c),"R",8.8,cx[2]-cx[1]-10).slice(0,3);
    d.text(String(c.numero),cx[0]+8,y,{f:"B",sz:9.5,c:PC.navy});ls.forEach(function(l,i){d.text(l,cx[1],y+i*12,{sz:8.8,c:PC.ink})});
    d.text(clp(c.neto),cx[2]+60,y,{sz:9,c:PC.ink,align:"right"});d.text(t.iva?clp(t.iva):"—",cx[3]+40,y,{sz:9,c:PC.ink,align:"right"});d.text(clp(t.total),cx[4]-8,y,{f:"B",sz:9,c:PC.ink,align:"right"});
    y+=Math.max(1,ls.length)*12+10;d.line(M,y-6,W-M,y-6,PC.line,0.5)});
  y+=8;[["Total neto",T.neto],["IVA (19 %)",T.iva],["Total",T.total]].forEach(function(r,i){var last=i===2;if(last){d.rrect(W-M-230,y-14,230,24,5,PC.navy)}d.text(r[0],W-M-220,y+(last?2:0),{f:last?"B":"R",sz:last?10:9,c:last?"#FFFFFF":PC.mut});d.text(clp(r[1]),W-M-10,y+(last?2:0),{f:"B",sz:last?11:9.5,c:last?"#FFFFFF":PC.ink,align:"right"});y+=last?30:17});
  y+=18;wrapText("Cada cotización adjunta detalla el alcance, los materiales, el plazo, la forma de pago y la garantía. Los valores están expresados en pesos chilenos. Todos los productos cuentan con sus certificaciones correspondientes.","R",8.8,CW).forEach(function(l){d.text(l,M,y,{sz:8.8,c:PC.ink});y+=13});
  d.line(M,H-34,W-M,H-34,PC.line,0.6);d.text("Drycochile SpA · RUT "+EMP.rut+" · "+EMP.dir,M,H-22,{sz:7,c:PC.mut});d.text(EMP.web,W-M,H-22,{sz:7,c:PC.mut,align:"right"});
  savePdf(d.output(),"Resumen_propuestas_"+slug(k)+".pdf")}
function fijoDesde(f){return f.desde||(f.creado?iso(new Date(+f.creado)).slice(0,7):today().slice(0,7))}
function fijoAplica(f,m){if(f.activo==="No"||!(+f.monto>0))return false;if(m<fijoDesde(f))return false;if(f.hasta&&m>f.hasta)return false;return m<=today().slice(0,7)}
function fijoAnual(f){return f&&f.frecuencia==="Anual"}
function fijoGastos(f,m){var lo=fijoAnual(f)?addMonths(m+"-01",-11).slice(0,7):m;return S.gastos.filter(function(g){var gm=(g.fecha||"").slice(0,7);return g.fijoId===f.id&&gm>=lo&&gm<=m})}
function fijoNum(f,m){return gastoNum({documento:f.documento||"Sin documento",total:Math.round((+f.monto||0)/(fijoAnual(f)?12:1)),fecha:(m||today().slice(0,7))+"-01"})}
function fijosEst(m){return S.fijos.filter(function(f){return fijoAplica(f,m)&&!fijoGastos(f,m).length}).map(function(f){var k=fijoNum(f,m);return {id:f.id,nombre:f.nombre||"Gasto fijo",cat:f.categoria||"",doc:f.documento||"",neto:k.neto,total:k.total}})}
  return { exportXlsx, paqPDF, paqText, paqList, paqTot, buildCotPDF, cotTotals, cotFileName, nextCot, qpInit, qpTplFor, qpApplyTpl, qpSetClient, qpFromCot, qpFull, czInit, czCalc, czMats, czOn, sistList, ipInit, ipCalc, ipItems, ipRango, ipDefImp, ipDefManos, ipManosTxt, ksLoad, ksSim, ksCots, ksCost, ksMin, fichaPDF, buildFichaPDF, actaPDF, SERV, SIST, CZD, IPT, IPP, IPK, IPTXT, IPSERV, IPMANOS, SERVMAP, EMP, obsFormat, plItems, sorter, clean, money, num, costoM2Data, solServ, ksLow, matLinks, mdHTML, cobroNum, solEtapas, solPagina, canalNorm, canalCli, cotProy,
    get qp(){return qp}, set qp(v){qp=v}, get cz(){return cz}, set cz(v){cz=v}, get ip(){return ip}, set ip(v){ip=v}, get ks(){return ks}, set ks(v){ks=v},
    tocarCz(){czTouched=true}, tocarIp(){ipTouched=true} };
}
