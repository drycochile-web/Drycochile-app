/* Generado por tools/extract_sch.py desde index.html (app actual). No editar a mano. */
export const SCH = {
 "materiales": {
  "label": "Materiales",
  "one": "material",
  "filter": "categoria",
  "fields": [
   {
    "k": "nombre",
    "l": "Producto",
    "t": "text",
    "req": 1
   },
   {
    "k": "marca",
    "l": "Marca / fabricante",
    "t": "text"
   },
   {
    "k": "categoria",
    "l": "Categoría",
    "t": "select",
    "o": [
     "Membranas",
     "Imprimantes",
     "Selladores",
     "Terminaciones",
     "Geotextil y refuerzos",
     "Herramientas",
     "Otros"
    ]
   },
   {
    "k": "sistema",
    "l": "Sistema del cotizador",
    "t": "select",
    "o": [
     "Poliuretano (Texpur + Polyglaze)",
     "Acrílico (MC Proof DF8)",
     "Cementicio flexible (MC Proof)",
     "Poliuretano Sika",
     "Epóxico / alto tráfico",
     "Pinturas y revestimientos",
     "Fragüe epóxico",
     "General",
     "Poliuretano MC Traffic (estacionamientos)",
     "Poliuretano Alsan Pur Trafik (estacionamientos)",
     "Poliuretano bajo porcelanato",
     "Poliuretano transparente sobre cerámica"
    ],
    "d": "General",
    "hint": "General se ofrece en todos los sistemas"
   },
   {
    "k": "unidad",
    "l": "Unidad",
    "t": "select",
    "o": [
     "tineta",
     "kg",
     "litro",
     "galón",
     "cartucho",
     "rollo",
     "m²",
     "unidad"
    ],
    "d": "unidad"
   },
   {
    "k": "stock",
    "l": "Stock actual",
    "t": "num",
    "d": 0
   },
   {
    "k": "minimo",
    "l": "Stock mínimo",
    "t": "num",
    "d": 0
   },
   {
    "k": "precio",
    "l": "Precio por unidad (con IVA)",
    "t": "money",
    "hint": "Como aparece en la factura o boleta"
   },
   {
    "k": "rendimiento",
    "l": "Rendimiento por unidad",
    "t": "num",
    "hint": "Para el cotizador. Ej: 15 si una unidad cubre 15 m²"
   },
   {
    "k": "rendUnidad",
    "l": "Rendimiento en",
    "t": "select",
    "o": [
     "m²",
     "ml"
    ],
    "d": "m²",
    "hint": "m² de superficie o metros lineales de encuentros"
   },
   {
    "k": "proveedor",
    "l": "Proveedor",
    "t": "text"
   },
   {
    "k": "notas",
    "l": "Notas (uso, tiempos)",
    "t": "area",
    "full": 1
   }
  ]
 },
 "productos": {
  "label": "Acrimper",
  "one": "producto",
  "filter": null,
  "fields": [
   {
    "k": "nombre",
    "l": "Producto",
    "t": "text",
    "req": 1
   },
   {
    "k": "presentacion",
    "l": "Presentación",
    "t": "text",
    "d": "Tineta 22 kg"
   },
   {
    "k": "precioVenta",
    "l": "Precio de venta (con IVA)",
    "t": "money",
    "req": 1
   },
   {
    "k": "costo",
    "l": "Costo de compra (con IVA)",
    "t": "money",
    "hint": "Para calcular tu margen por venta"
   },
   {
    "k": "stock",
    "l": "Stock",
    "t": "num",
    "d": 0
   },
   {
    "k": "colores",
    "l": "Colores",
    "t": "text"
   },
   {
    "k": "rendimiento",
    "l": "Rendimiento",
    "t": "text",
    "hint": "Ej: aprox. 2 kg/m², 11 m² por tineta"
   },
   {
    "k": "uso",
    "l": "Uso",
    "t": "area",
    "full": 1
   },
   {
    "k": "notas",
    "l": "Notas de la ficha",
    "t": "area",
    "full": 1
   }
  ]
 },
 "ventas": {
  "label": "Ventas Acrimper",
  "one": "venta",
  "filter": "estado",
  "fields": [
   {
    "k": "fecha",
    "l": "Fecha",
    "t": "date",
    "d": "today"
   },
   {
    "k": "productoId",
    "l": "Producto",
    "t": "ref",
    "req": 1,
    "ref": "productos"
   },
   {
    "k": "cantidad",
    "l": "Cantidad",
    "t": "num",
    "d": 1,
    "req": 1
   },
   {
    "k": "precioUnit",
    "l": "Precio unitario (con IVA)",
    "t": "money",
    "req": 1,
    "hint": "Se completa con el precio de venta del producto"
   },
   {
    "k": "despacho",
    "l": "Despacho (con IVA)",
    "t": "money",
    "d": 0
   },
   {
    "k": "comprador",
    "l": "Comprador",
    "t": "text",
    "req": 1
   },
   {
    "k": "telefono",
    "l": "Teléfono",
    "t": "tel"
   },
   {
    "k": "comuna",
    "l": "Comuna o ciudad",
    "t": "text"
   },
   {
    "k": "entrega",
    "l": "Entrega",
    "t": "select",
    "o": [
     "Retiro",
     "Starken",
     "Despacho propio",
     "Otro"
    ],
    "d": "Retiro"
   },
   {
    "k": "documento",
    "l": "Documento",
    "t": "select",
    "o": [
     "Boleta",
     "Factura",
     "Sin documento"
    ],
    "d": "Boleta"
   },
   {
    "k": "estado",
    "l": "Estado",
    "t": "select",
    "o": [
     "Pagada",
     "Pendiente de pago"
    ],
    "d": "Pagada"
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "plantillas": {
  "label": "Plantillas de cotización",
  "one": "plantilla",
  "filter": null,
  "fields": [
   {
    "k": "nombre",
    "l": "Nombre de la plantilla",
    "t": "text",
    "req": 1,
    "full": 1
   },
   {
    "k": "servicio",
    "l": "Tipo de servicio",
    "t": "select",
    "o": [
     "Cubiertas",
     "Terrazas",
     "Terrazas y balcones",
     "Subterráneos y estacionamientos",
     "Hormigón y estanques",
     "Salas técnicas",
     "Jardineras",
     "Canales y canaletas",
     "Fachadas",
     "Otro"
    ]
   },
   {
    "k": "orden",
    "l": "Orden",
    "t": "num"
   },
   {
    "k": "proyecto",
    "l": "Título del proyecto por defecto",
    "t": "text",
    "full": 1
   },
   {
    "k": "items",
    "l": "Ítems del sistema (sin precio)",
    "t": "area",
    "full": 1,
    "hint": "Uno por línea: TÍTULO | Descripción | Unidad"
   },
   {
    "k": "plazo",
    "l": "Plazo de entrega",
    "t": "text",
    "hint": "Ej: 5 días hábiles"
   },
   {
    "k": "garantia",
    "l": "Garantía (meses)",
    "t": "num"
   },
   {
    "k": "beneficios",
    "l": "Beneficios",
    "t": "area",
    "full": 1,
    "hint": "Uno por línea"
   },
   {
    "k": "observaciones",
    "l": "Observaciones del procedimiento",
    "t": "area",
    "full": 1
   },
   {
    "k": "nota",
    "l": "Nota bajo los beneficios",
    "t": "area",
    "full": 1
   }
  ]
 },
 "servicios": {
  "label": "Servicios",
  "one": "servicio",
  "filter": null,
  "fields": [
   {
    "k": "nombre",
    "l": "Servicio",
    "t": "text",
    "req": 1,
    "hint": "Nombre corto. Ej: Terrazas"
   },
   {
    "k": "titulo",
    "l": "Título para el cliente",
    "t": "text",
    "hint": "Ej: Impermeabilización de terrazas"
   },
   {
    "k": "servicio",
    "l": "Tipo de cotización",
    "t": "select",
    "o": [
     "Cubiertas",
     "Terrazas",
     "Terrazas y balcones",
     "Subterráneos y estacionamientos",
     "Hormigón y estanques",
     "Salas técnicas",
     "Jardineras",
     "Canales y canaletas",
     "Fachadas",
     "Otro"
    ],
    "hint": "Para ofrecer esta ficha desde las cotizaciones de ese tipo"
   },
   {
    "k": "orden",
    "l": "Orden en la lista",
    "t": "num"
   },
   {
    "k": "resumen",
    "l": "Resumen",
    "t": "area",
    "full": 1
   },
   {
    "k": "problemas",
    "l": "Problemas que resolvemos",
    "t": "area",
    "full": 1,
    "hint": "Uno por línea"
   },
   {
    "k": "solucion",
    "l": "Cómo lo resolvemos",
    "t": "area",
    "full": 1,
    "hint": "Uno por línea"
   },
   {
    "k": "proceso",
    "l": "Proceso de trabajo",
    "t": "area",
    "full": 1,
    "hint": "Un paso por línea"
   },
   {
    "k": "plazos",
    "l": "Plazos",
    "t": "area",
    "full": 1
   },
   {
    "k": "garantia",
    "l": "Garantía",
    "t": "area",
    "full": 1
   },
   {
    "k": "datos",
    "l": "Por qué elegir a Dryco (4 datos clave)",
    "t": "area",
    "full": 1,
    "hint": "Uno por línea: dato | explicación. Ej: 900 % | elongación de la membrana"
   },
   {
    "k": "sistema",
    "l": "Especificación técnica",
    "t": "area",
    "full": 1,
    "hint": "Una por línea: Etapa | Producto | Función y dato técnico"
   },
   {
    "k": "comparativa",
    "l": "Comparativa",
    "t": "area",
    "full": 1,
    "hint": "Primera línea: Criterio | Nuestro sistema | Alternativa. Luego una fila por línea"
   },
   {
    "k": "fotos",
    "l": "Fotos",
    "t": "area",
    "full": 1,
    "hint": "Una por línea: archivo | pie de foto. La primera es la foto principal"
   },
   {
    "k": "url",
    "l": "Página en drycochile.cl",
    "t": "text",
    "full": 1
   },
   {
    "k": "notasInternas",
    "l": "Notas internas (no se comparten)",
    "t": "area",
    "full": 1
   }
  ]
 },
 "equipo": {
  "label": "Equipo",
  "one": "persona",
  "filter": null,
  "fields": [
   {
    "k": "nombre",
    "l": "Nombre",
    "t": "text",
    "req": 1
   },
   {
    "k": "rol",
    "l": "Rol",
    "t": "text",
    "hint": "Ej: Maestro aplicador"
   },
   {
    "k": "telefono",
    "l": "Teléfono",
    "t": "tel"
   },
   {
    "k": "valorDia",
    "l": "Valor día",
    "t": "money"
   },
   {
    "k": "activo",
    "l": "Activo",
    "t": "select",
    "o": [
     "Sí",
     "No"
    ],
    "d": "Sí"
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "clientes": {
  "label": "Clientes",
  "one": "cliente",
  "filter": null,
  "fields": [
   {
    "k": "nombre",
    "l": "Nombre o razón social",
    "t": "text",
    "req": 1,
    "full": 1
   },
   {
    "k": "tipo",
    "l": "Tipo",
    "t": "select",
    "o": [
     "Persona",
     "Empresa",
     "Comunidad / edificio",
     "Inmobiliaria / constructora"
    ],
    "d": "Persona"
   },
   {
    "k": "rut",
    "l": "RUT",
    "t": "text"
   },
   {
    "k": "contacto",
    "l": "Persona de contacto",
    "t": "text"
   },
   {
    "k": "telefono",
    "l": "Teléfono",
    "t": "tel"
   },
   {
    "k": "email",
    "l": "Correo",
    "t": "email"
   },
   {
    "k": "comuna",
    "l": "Comuna",
    "t": "text"
   },
   {
    "k": "direccion",
    "l": "Dirección",
    "t": "text",
    "full": 1
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "cotizaciones": {
  "label": "Cotizaciones",
  "one": "cotización",
  "filter": "estado",
  "fields": [
   {
    "k": "numero",
    "l": "N° de cotización",
    "t": "text",
    "req": 1
   },
   {
    "k": "fecha",
    "l": "Fecha",
    "t": "date",
    "d": "today"
   },
   {
    "k": "clienteId",
    "l": "Cliente",
    "t": "ref",
    "full": 1,
    "ref": "clientes"
   },
   {
    "k": "servicio",
    "l": "Servicio",
    "t": "select",
    "o": [
     "Cubiertas",
     "Terrazas",
     "Terrazas y balcones",
     "Subterráneos y estacionamientos",
     "Hormigón y estanques",
     "Salas técnicas",
     "Jardineras",
     "Canales y canaletas",
     "Fachadas",
     "Otro"
    ]
   },
   {
    "k": "m2",
    "l": "Superficie (m²)",
    "t": "num"
   },
   {
    "k": "neto",
    "l": "Valor neto",
    "t": "money",
    "req": 1,
    "hint": "El IVA (19 %) se calcula solo"
   },
   {
    "k": "estado",
    "l": "Estado",
    "t": "select",
    "o": [
     "Borrador",
     "Enviada",
     "Aceptada",
     "Rechazada",
     "Vencida"
    ],
    "d": "Enviada",
    "hint": "Las enviadas pasan solas a Vencida a los 40 días sin respuesta"
   },
   {
    "k": "seguimiento",
    "l": "Próximo seguimiento",
    "t": "date"
   },
   {
    "k": "validez",
    "l": "Validez (días)",
    "t": "num",
    "hint": "Si la dejas vacía, se usa la del PDF o 20 días"
   },
   {
    "k": "paquete",
    "l": "Paquete (opcional)",
    "t": "text",
    "hint": "Mismo nombre en las cotizaciones que se negocian juntas"
   },
   {
    "k": "opciones",
    "l": "Grupo de opciones (opcional)",
    "t": "text",
    "hint": "Mismo nombre en las alternativas de un mismo trabajo (opción A, B…). En el Panel cuentan una sola vez y, al aceptar una, la app ofrece cerrar las otras"
   },
   {
    "k": "motivoRechazo",
    "l": "Motivo de rechazo",
    "t": "select",
    "o": [
     "Precio",
     "Plazo",
     "Eligió otra empresa",
     "Eligió otra opción",
     "Sin respuesta",
     "Postergó el trabajo",
     "Otro"
    ]
   },
   {
    "k": "descripcion",
    "l": "Descripción del trabajo",
    "t": "area",
    "full": 1
   },
   {
    "k": "notas",
    "l": "Notas internas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "obras": {
  "label": "Obras",
  "one": "obra",
  "filter": "estado",
  "fields": [
   {
    "k": "nombre",
    "l": "Nombre de la obra",
    "t": "text",
    "req": 1,
    "full": 1,
    "hint": "Ej: Cubierta Calle Ejemplo 100"
   },
   {
    "k": "clienteId",
    "l": "Cliente",
    "t": "ref",
    "ref": "clientes"
   },
   {
    "k": "cotizacionId",
    "l": "Cotización",
    "t": "ref",
    "ref": "cotizaciones"
   },
   {
    "k": "servicio",
    "l": "Servicio",
    "t": "select",
    "o": [
     "Cubiertas",
     "Terrazas",
     "Terrazas y balcones",
     "Subterráneos y estacionamientos",
     "Hormigón y estanques",
     "Salas técnicas",
     "Jardineras",
     "Canales y canaletas",
     "Fachadas",
     "Otro"
    ]
   },
   {
    "k": "sistema",
    "l": "Sistema aplicado (opcional)",
    "t": "select",
    "o": [
     "Poliuretano (Texpur + Polyglaze)",
     "Acrílico (MC Proof DF8)",
     "Cementicio flexible (MC Proof)",
     "Poliuretano Sika",
     "Epóxico / alto tráfico",
     "Pinturas y revestimientos",
     "Fragüe epóxico",
     "Poliuretano MC Traffic (estacionamientos)",
     "Poliuretano Alsan Pur Trafik (estacionamientos)",
     "Poliuretano bajo porcelanato",
     "Poliuretano transparente sobre cerámica",
     "Impelast",
     "Membrana asfáltica",
     "Otro"
    ],
    "hint": "Sirve para comparar el costo real por m² de cada sistema en «Costos y margen»"
   },
   {
    "k": "m2",
    "l": "Superficie (m²)",
    "t": "num"
   },
   {
    "k": "neto",
    "l": "Valor neto",
    "t": "money",
    "req": 1
   },
   {
    "k": "conIva",
    "l": "Se cobra con IVA",
    "t": "select",
    "o": [
     "Sí",
     "No"
    ],
    "d": "Sí",
    "hint": "Elige No si el cliente paga solo el neto"
   },
   {
    "k": "costoPrevisto",
    "l": "Costo previsto neto",
    "t": "money",
    "hint": "Materiales, mano de obra y otros, sin IVA. Si lo dejas vacío se usa la simulación de la cotización; sin ninguno, la app te lo pide"
   },
   {
    "k": "moPrevista",
    "l": "Mano de obra prevista (opcional)",
    "t": "money",
    "hint": "Parte del costo previsto que es mano de obra"
   },
   {
    "k": "estado",
    "l": "Estado",
    "t": "select",
    "o": [
     "Programada",
     "En curso",
     "Pausada",
     "Terminada"
    ],
    "d": "Programada"
   },
   {
    "k": "avance",
    "l": "Avance (%)",
    "t": "num",
    "d": 0
   },
   {
    "k": "garantia",
    "l": "Garantía (meses)",
    "t": "num",
    "d": 24
   },
   {
    "k": "inicio",
    "l": "Inicio",
    "t": "date"
   },
   {
    "k": "termino",
    "l": "Término",
    "t": "date"
   },
   {
    "k": "direccion",
    "l": "Dirección",
    "t": "text"
   },
   {
    "k": "comuna",
    "l": "Comuna",
    "t": "text"
   },
   {
    "k": "equipo",
    "l": "Equipo asignado",
    "t": "multi",
    "full": 1,
    "ref": "equipo"
   },
   {
    "k": "fotos",
    "l": "Carpeta de fotos (enlace)",
    "t": "text",
    "full": 1,
    "hint": "Enlace a la carpeta de Google Drive con fotos de antes, proceso y después"
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "cobros": {
  "label": "Cobros",
  "one": "cobro",
  "filter": "estado",
  "fields": [
   {
    "k": "obraId",
    "l": "Obra",
    "t": "ref",
    "full": 1,
    "hint": "Déjala vacía para una visita técnica u otro cobro sin obra",
    "ref": "obras"
   },
   {
    "k": "clienteId",
    "l": "Cliente (si no hay obra)",
    "t": "ref",
    "full": 1,
    "ref": "clientes"
   },
   {
    "k": "estado",
    "l": "Estado",
    "t": "select",
    "o": [
     "Pagado",
     "Pendiente"
    ],
    "d": "Pagado"
   },
   {
    "k": "doc",
    "l": "Documento",
    "t": "select",
    "o": [
     "Factura",
     "Boleta",
     "Sin documento"
    ],
    "d": "Factura",
    "hint": "Factura y boleta llevan IVA incluido (suma IVA a pagar). Sin documento no mueve el IVA"
   },
   {
    "k": "monto",
    "l": "Monto total",
    "t": "money",
    "req": 1,
    "hint": "Lo que paga el cliente, con IVA si lleva documento"
   },
   {
    "k": "documento",
    "l": "N° de documento (folio)",
    "t": "text"
   },
   {
    "k": "fdoc",
    "l": "Fecha del documento",
    "t": "date",
    "hint": "Solo si la factura se emitió en otra fecha que el pago"
   },
   {
    "k": "porEmitir",
    "l": "Factura por emitir",
    "t": "select",
    "o": [
     "No",
     "Sí"
    ],
    "d": "No",
    "hint": "Sí: ya cobraste pero aún no emites la factura. Su IVA no se cuenta hasta que anotes el folio y la fecha del documento"
   },
   {
    "k": "fecha",
    "l": "Fecha de pago",
    "t": "date",
    "d": "today",
    "hint": "Si está pendiente, déjala vacía"
   },
   {
    "k": "vence",
    "l": "Fecha esperada de pago",
    "t": "date",
    "hint": "Para cobros pendientes"
   },
   {
    "k": "tipo",
    "l": "Tipo",
    "t": "select",
    "o": [
     "Anticipo",
     "Estado de pago",
     "Prueba de agua",
     "Saldo final",
     "Visita técnica",
     "Otro"
    ],
    "d": "Anticipo"
   },
   {
    "k": "medio",
    "l": "Medio de pago",
    "t": "select",
    "o": [
     "Transferencia",
     "Flow (tarjeta)",
     "Efectivo",
     "Cheque",
     "Otro"
    ],
    "d": "Transferencia",
    "hint": "Con Flow, la app te propone registrar la comisión"
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 },
 "gastos": {
  "label": "Compras y gastos",
  "one": "compra",
  "filter": "documento",
  "fields": [
   {
    "k": "documento",
    "l": "Documento",
    "t": "select",
    "o": [
     "Factura",
     "Boleta",
     "Boleta de honorarios",
     "Sin documento",
     "Saldo de otra obra",
     "Salida de bodega"
    ],
    "d": "Factura",
    "hint": "Solo la factura de compra descuenta IVA. «Saldo de otra obra»: material que sobró en otra obra y usas aquí (no es una compra nueva). «Salida de bodega»: material que ya tenías comprado y usas en esta obra"
   },
   {
    "k": "fecha",
    "l": "Fecha del documento",
    "t": "date",
    "d": "today",
    "req": 1
   },
   {
    "k": "total",
    "l": "Monto total del documento",
    "t": "money",
    "req": 1,
    "hint": "Factura o boleta: el total pagado, con IVA. Honorarios: el monto bruto"
   },
   {
    "k": "ivaManual",
    "l": "IVA de la factura, si es distinto",
    "t": "money",
    "hint": "Déjalo vacío: se calcula solo"
   },
   {
    "k": "folio",
    "l": "N° de documento",
    "t": "text"
   },
   {
    "k": "porRecibir",
    "l": "¿Falta recibir la factura?",
    "t": "select",
    "o": [
     "No",
     "Sí"
    ],
    "d": "No",
    "hint": "Marca Sí si pagaste y la factura aún no llega"
   },
   {
    "k": "proveedor",
    "l": "Proveedor o persona",
    "t": "text"
   },
   {
    "k": "categoria",
    "l": "Categoría",
    "t": "select",
    "o": [
     "Materiales",
     "Mano de obra",
     "Productos para venta",
     "Transporte y combustible",
     "Herramientas y equipos",
     "Publicidad",
     "Administración",
     "Otros"
    ],
    "d": "Materiales",
    "hint": "Materiales, mano de obra y productos para venta son costos directos. La mano de obra se registra sin IVA"
   },
   {
    "k": "obraId",
    "l": "Obra (opcional)",
    "t": "ref",
    "hint": "Puedes elegir cualquier obra, también las terminadas",
    "ref": "obras"
   },
   {
    "k": "obraOrigenId",
    "l": "Saldo sacado de la obra",
    "t": "ref",
    "hint": "Solo para «Saldo de otra obra»: ese costo se descuenta de la obra de origen y se carga a la obra de arriba. No mueve caja ni IVA",
    "ref": "obras"
   },
   {
    "k": "productoId",
    "l": "Producto Acrimper comprado (opcional)",
    "t": "ref",
    "hint": "Si compras para vender, suma al stock",
    "ref": "productos"
   },
   {
    "k": "cantidadProd",
    "l": "Unidades compradas",
    "t": "num"
   },
   {
    "k": "descripcion",
    "l": "Descripción",
    "t": "text",
    "full": 1
   }
  ]
 },
 "solicitudes": {
  "label": "Solicitudes",
  "one": "solicitud",
  "filter": "estado",
  "fields": [
   {
    "k": "nombre",
    "l": "Nombre",
    "t": "text",
    "req": 1
   },
   {
    "k": "estado",
    "l": "Estado",
    "t": "select",
    "o": [
     "Nueva",
     "Por cotizar",
     "En contacto",
     "Visita agendada",
     "Cotizada",
     "Descartada"
    ],
    "d": "Nueva"
   },
   {
    "k": "fecha",
    "l": "Fecha",
    "t": "date",
    "d": "today"
   },
   {
    "k": "hora",
    "l": "Hora",
    "t": "time"
   },
   {
    "k": "telefono",
    "l": "Teléfono",
    "t": "tel"
   },
   {
    "k": "email",
    "l": "Correo",
    "t": "email"
   },
   {
    "k": "comuna",
    "l": "Comuna",
    "t": "text"
   },
   {
    "k": "tipoCliente",
    "l": "Tipo de cliente",
    "t": "select",
    "o": [
     "Particular",
     "Comunidad o edificio",
     "Empresa"
    ]
   },
   {
    "k": "servicios",
    "l": "Servicios",
    "t": "list",
    "full": 1,
    "hint": "Separados por coma"
   },
   {
    "k": "m2",
    "l": "Superficie (m²)",
    "t": "num"
   },
   {
    "k": "urgencia",
    "l": "Urgencia",
    "t": "select",
    "o": [
     "Tengo una filtración activa",
     "Estoy planificando o cotizando"
    ]
   },
   {
    "k": "tipoCaso",
    "l": "Tipo de caso",
    "t": "select",
    "o": [
     "Garantía (postventa)",
     "Filtración activa",
     "Mantención programada",
     "Licitación",
     "Planificación o cotización"
    ],
    "hint": "Si lo dejas vacío y el cliente marcó filtración activa, se toma como filtración activa"
   },
   {
    "k": "responsable",
    "l": "Responsable",
    "t": "text",
    "hint": "Quién lleva el caso"
   },
   {
    "k": "proxAccion",
    "l": "Próxima acción",
    "t": "text",
    "full": 1,
    "hint": "Ej: llamar para coordinar visita · enviar cotización · esperar respuesta del comité"
   },
   {
    "k": "canal",
    "l": "Canal",
    "t": "select",
    "o": [
     "Google Ads",
     "Web",
     "Formulario web",
     "Google Maps / Perfil",
     "WhatsApp",
     "Llamada",
     "Correo",
     "Referido",
     "Instagram / Facebook"
    ]
   },
   {
    "k": "origen",
    "l": "Origen",
    "t": "text",
    "full": 1
   },
   {
    "k": "clienteId",
    "l": "Cliente",
    "t": "ref",
    "full": 1,
    "ref": "clientes"
   },
   {
    "k": "mensaje",
    "l": "Mensaje y seguimiento",
    "t": "area",
    "full": 1
   }
  ]
 },
 "agenda": {
  "label": "Agenda",
  "one": "actividad",
  "filter": null,
  "fields": [
   {
    "k": "titulo",
    "l": "Actividad",
    "t": "text",
    "req": 1,
    "full": 1
   },
   {
    "k": "tipo",
    "l": "Tipo",
    "t": "select",
    "o": [
     "Visita técnica",
     "Inicio de obra",
     "Trabajo en obra",
     "Revisión de obra",
     "Entrega",
     "Seguimiento",
     "Compra de materiales",
     "Reunión",
     "Tarea",
     "Otro"
    ],
    "d": "Visita técnica"
   },
   {
    "k": "fecha",
    "l": "Fecha",
    "t": "date",
    "d": "today",
    "req": 1
   },
   {
    "k": "hora",
    "l": "Hora",
    "t": "time"
   },
   {
    "k": "clienteId",
    "l": "Cliente",
    "t": "ref",
    "ref": "clientes"
   },
   {
    "k": "obraId",
    "l": "Obra",
    "t": "ref",
    "ref": "obras"
   },
   {
    "k": "direccion",
    "l": "Dirección",
    "t": "text",
    "full": 1
   },
   {
    "k": "cobroVisita",
    "l": "Visita técnica cobrada",
    "t": "select",
    "o": [
     "Sin definir",
     "Sí",
     "No"
    ],
    "d": "Sin definir",
    "hint": "Solo para visitas técnicas: sirve para medir cuánto cuesta conseguir cada obra"
   },
   {
    "k": "notas",
    "l": "Notas",
    "t": "area",
    "full": 1
   }
  ]
 }
};
