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
 }
};
