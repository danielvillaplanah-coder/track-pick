// Partida guardada en el navegador (localStorage).
const CLAVE = 'ref-simulador-arbitro-v1';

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
