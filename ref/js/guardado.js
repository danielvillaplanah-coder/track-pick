// Partida guardada en el navegador (localStorage).
// Hay dos ranuras independientes: el Modo temporada y el Modo historia.
const CLAVES = { temporada: 'ref-simulador-arbitro-v1', historia: 'ref-historia-v1' };
let CLAVE = CLAVES.temporada;
export function usarRanura(r) { CLAVE = CLAVES[r] || CLAVES.temporada; }
export const ranura = () => (CLAVE === CLAVES.historia ? 'historia' : 'temporada');
export function cargarDe(r) {
  try { return JSON.parse(localStorage.getItem(CLAVES[r])); } catch { return null; }
}

export function cargar() {
  try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; }
}
export function guardar(perfil) {
  try { localStorage.setItem(CLAVE, JSON.stringify(perfil)); } catch { /* sin espacio o modo privado */ }
}
export function borrar() { try { localStorage.removeItem(CLAVE); } catch { /* sin acceso */ } }

export function perfilNuevo(nombre) {
  return {
    version: 1,
    nombre: nombre || 'Árbitro',
    liga: 'liga-iberica',
    jornada: 1,
    partidos: 0,
    notas: [],
    dinero: 0,
    dineroNegro: 0,
    reputacion: 50,
    sospecha: 0,
    suspension: 0,
    estado: 'activo',
    sobornosAceptados: 0,
    sobornosDenunciados: 0,
    enemigos: [],
    amenaza: null,
    noticias: [],
    historial: [],
  };
}
