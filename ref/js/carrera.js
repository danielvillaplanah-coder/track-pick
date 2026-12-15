// Modo carrera: categorías, semana, habilidades, cansancio, dinero, reputación y temporadas.
import { clamp, pick } from './util.js';

export const REPS = {
  federacion: { nombre: 'Federación', icono: '🏛️', efecto: 'Decide tus ascensos.' },
  aficionados: { nombre: 'Aficionados', icono: '📣', efecto: 'Cuanto peor te ven, más tensa está la grada.' },
  prensa: { nombre: 'Prensa', icono: '📰', efecto: 'Influye en el tono de los titulares.' },
  jugadores: { nombre: 'Jugadores', icono: '👕', efecto: 'Marca la autoridad con la que empiezas cada partido.' },
};

export const categoria = (C, id) => C.categorias.find((c) => c.id === id) || C.categorias[0];
export const indiceCat = (C, id) => C.categorias.findIndex((c) => c.id === id);
export const repMedia = (p) => Math.round(Object.values(p.rep).reduce((s, v) => s + v, 0) / 4);
export const mediaDe = (notas) => (notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length : 0);

/** Cambia una o varias barras de reputación. Devuelve el cambio real aplicado. */
export function ajustarRep(p, cambios) {
  const real = {};
  for (const [k, v] of Object.entries(cambios)) {
    if (!(k in p.rep) || !v) continue;
    const antes = p.rep[k];
    p.rep[k] = clamp(Math.round(antes + v), 0, 100);
    if (p.rep[k] !== antes) real[k] = p.rep[k] - antes;
  }
  return real;
}

function semanaNueva() { return { hechas: [], estudio: false, prensa: false }; }

/** Completa un perfil recién creado con los datos de la carrera. */
export function prepararNuevo(p, C) {
  p.version = 2;
  p.categoria = C.categoriaInicial;
  p.temporada = 1;
  p.jornada = 1;
  p.habilidades = { ...C.nivelInicial };
  p.rep = { federacion: 50, aficionados: 50, prensa: 50, jugadores: 50 };
  delete p.reputacion;
  p.fatiga = 0;
  p.preparador = false;
  p.semana = semanaNueva();
  p.notasTemporada = [];
  p.temporadas = [];
  p.prox = null;
  return p;
}

/** Convierte una partida de la versión anterior sin perder nada. Se queda en Primera. */
export function migrar(p, C) {
  if (!p || p.version >= 2) return p;
  const rep = p.reputacion ?? 50;
  const jugadas = Math.max(0, (p.jornada || 1) - 1);
  const enTemporada = jugadas % C.jornadasPorTemporada;
  p.version = 2;
  p.categoria = 'primera';
  p.temporada = 1 + Math.floor(jugadas / C.jornadasPorTemporada);
  p.jornada = enTemporada + 1;
  p.habilidades = { lectura: 50, fisico: 50, gestion: 50, presion: 50, var: 40 };
  p.rep = { federacion: rep, aficionados: rep, prensa: rep, jugadores: rep };
  delete p.reputacion;
  p.fatiga = 0;
  p.preparador = false;
  p.semana = semanaNueva();
  p.notasTemporada = p.notas.slice(p.notas.length - Math.min(p.notas.length, enTemporada));
  p.temporadas = [];
  p.prox = null;
  return p;
}

/** Modificadores que el perfil aplica al motor del partido. */
export function modsPartido(p, C) {
  const cat = categoria(C, p.categoria), H = p.habilidades, f = (v) => v / 100;
  return {
    fisico: 1 - p.fatiga / 200,
    drenaje: 1.3 - f(H.fisico) * 0.6,
    claridad: (f(H.lectura) - 0.5) * 0.3 + (p.semana.estudio ? C.estudioVideo.claridad : 0),
    tiempo: cat.tiempoDecision + (H.presion - 50) / 12 + (p.semana.estudio ? C.estudioVideo.tiempo : 0),
    perdida: 1.3 - f(H.gestion) * 0.6,
    tensionMult: 1.3 - f(H.presion) * 0.6,
    tension: cat.presion + (50 - p.rep.aficionados) * 0.2,
    autoridad: 50 + 0.4 * p.rep.jugadores,
    menosTanganas: f(H.gestion) * 0.5,
  };
}

export const accionesRestantes = (p, C) => C.accionesPorSemana - p.semana.hechas.length;

// ---------- Acciones de la semana ----------
export function entrenar(p, C, hab) {
  const nivel = p.habilidades[hab];
  let mejora = C.entrenamiento.mejoraBase * (1 - nivel / 120);
  if (p.preparador && hab === 'fisico') mejora *= 1 + C.entrenamiento.bonusPreparador;
  if (p.fatiga > 70) mejora *= 0.5; // entrenar agotado rinde poco
  mejora = Math.max(1, Math.round(mejora));
  p.habilidades[hab] = Math.min(100, nivel + mejora);
  p.fatiga = clamp(p.fatiga + C.fatiga.porEntrenamiento * (p.preparador ? 0.75 : 1), 0, 100);
  p.semana.hechas.push('entrenar');
  return { mejora, cansado: p.fatiga > 70 };
}

export function descansar(p, C) {
  p.fatiga = clamp(p.fatiga - C.fatiga.descanso, 0, 100);
  p.semana.hechas.push('descansar');
}

export function estudiar(p) {
  p.semana.estudio = true;
  p.semana.hechas.push('estudiar');
}

export function preguntaPrensa(C) { return pick(C.ruedaPrensa); }

export function responderPrensa(p, respuesta) {
  // un tono polémico tiene algo de azar: a veces la prensa lo compra y a veces no
  const efectos = { ...respuesta.efectos };
  if (respuesta.tono === 'polemico' && Math.random() < 0.35) {
    for (const k of Object.keys(efectos)) if (efectos[k] > 0) efectos[k] = -Math.ceil(efectos[k] / 2);
  }
  p.semana.prensa = true;
  p.semana.hechas.push('prensa');
  return ajustarRep(p, efectos);
}

// ---------- Dinero ----------
export function gastarNegro(p, C, cantidad) {
  const cat = categoria(C, p.categoria);
  cantidad = Math.min(cantidad, p.dineroNegro);
  if (cantidad <= 0) return 0;
  const sosp = Math.min(C.dineroNegro.maxSospechaPorGasto, Math.max(1, Math.round(cantidad / cat.sueldo * C.dineroNegro.sospechaPorSueldo)));
  p.dineroNegro -= cantidad;
  p.negroGastado = (p.negroGastado || 0) + cantidad;
  p.dinero += cantidad;
  p.sospecha = clamp(p.sospecha + sosp, 0, 100);
  return sosp;
}

/** Fin de semana (tras un partido o una jornada de sanción): cansancio, gastos y semana nueva. */
export function cerrarSemana(p, C, jugoPartido) {
  const cat = categoria(C, p.categoria), lineas = [];
  if (jugoPartido) p.fatiga = clamp(p.fatiga + C.fatiga.porPartido, 0, 100);
  p.fatiga = clamp(p.fatiga - C.fatiga.recuperacionSemanal, 0, 100);
  const gastos = cat.gastosSemana + (p.preparador ? cat.preparador : 0);
  p.dinero -= gastos;
  lineas.push({ icono: '🧾', texto: `Gastos de la semana (equipación, viajes${p.preparador ? ', preparador físico' : ''}): −${gastos.toLocaleString('es-ES')} €.`, tono: '' });
  if (p.dinero < 0) lineas.push({ icono: '⚠️', texto: 'Tu cuenta está en números rojos. Las deudas te hacen más vulnerable a ofertas turbias.', tono: 'mal' });
  if (p.fatiga >= 60) lineas.push({ icono: '😮‍💨', texto: `Acumulas mucho cansancio (${Math.round(p.fatiga)}). Descansa o empezarás el próximo partido sin fuerzas.`, tono: 'mal' });
  p.semana = semanaNueva();
  return lineas;
}

export const temporadaTerminada = (p, C) => p.jornada > C.jornadasPorTemporada;

/** Cierra la temporada: ascenso, descenso o permanencia. */
export function cerrarTemporada(p, C) {
  const cat = categoria(C, p.categoria), i = indiceCat(C, p.categoria);
  const jugados = p.notasTemporada.length;
  const media = mediaDe(p.notasTemporada);
  let resultado = 'permanencia', motivo = '';
  if (cat.ascenso && jugados > 0 && media >= cat.ascenso.media && p.rep.federacion >= cat.ascenso.federacion) {
    resultado = 'ascenso';
    motivo = `Tu nota media (${media.toFixed(1).replace('.', ',')}) y la confianza de la federación (${p.rep.federacion}) te dan el ascenso.`;
  } else if (cat.descenso != null && (jugados === 0 || media < cat.descenso)) {
    resultado = 'descenso';
    motivo = jugados === 0 ? 'No has pitado ningún partido esta temporada.' : `Tu nota media (${media.toFixed(1).replace('.', ',')}) no llega al mínimo de la categoría (${String(cat.descenso).replace('.', ',')}).`;
  } else if (cat.ascenso) {
    const falta = [];
    if (media < cat.ascenso.media) falta.push(`nota media de ${String(cat.ascenso.media).replace('.', ',')} (tienes ${media.toFixed(1).replace('.', ',')})`);
    if (p.rep.federacion < cat.ascenso.federacion) falta.push(`reputación en la federación de ${cat.ascenso.federacion} (tienes ${p.rep.federacion})`);
    motivo = `Para ascender necesitabas ${falta.join(' y ')}.`;
  } else motivo = 'Sigues en la élite del arbitraje nacional.';
  const nueva = resultado === 'ascenso' ? C.categorias[i + 1] : resultado === 'descenso' ? C.categorias[i - 1] : cat;
  p.temporadas.unshift({ temporada: p.temporada, categoria: cat.id, partidos: jugados, media, resultado });
  p.categoria = nueva.id;
  p.temporada++;
  p.jornada = 1;
  p.notasTemporada = [];
  p.prox = null;
  if (resultado === 'ascenso') ajustarRep(p, { jugadores: -5, aficionados: -5 }); // nadie te conoce todavía
  if (resultado === 'descenso') ajustarRep(p, { federacion: 5 }); // segunda oportunidad
  return { resultado, motivo, media, jugados, de: cat, a: nueva };
}
