/* Montos ocultos con el botón del ojo: «Mostrar» los vuelve a ver sin PIN; las acciones con montos avisan dónde mostrarlos. */
import { setOcultos } from "../priv.js";
export function abrirPin(ctx) { setOcultos(false); ctx.redraw(); ctx.toast("Montos visibles"); }
export function avisoOcultos(ctx) { ctx.toast("Montos ocultos: toca el ojo de arriba para mostrarlos"); }
