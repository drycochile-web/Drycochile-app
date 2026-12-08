export const EXEC = "https://script.google.com/macros/s/AKfycbzhS66Ekgyq2HF7yVkoACSj7WFBG5AD1Hyj1h0sC_NCJdzKDqi_niiHfNk-gMDgZKzHdA/exec";
/* Modo prueba: lee los datos reales y no escribe nada en la planilla. Se apaga solo en el cambio final, con aprobación. */
export const SANDBOX = !(globalThis.location && location.hostname === "127.0.0.1" && globalThis.__DN_SANDBOX === false);  /* solo las pruebas locales lo apagan */
export const TZ = "America/Santiago";
