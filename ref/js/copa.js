// Copas nacionales: cuadro de 16 equipos, designaciones del árbitro, resultados y final.
import { pick, shuffle, euros, clamp, rint } from './util.js';
import { categoria, ajustarRep, mediaDe } from './carrera.js';
import { mensaje } from './mundo.js';

// Rondas de la copa y jornada de liga en la que se juega cada una
export const RONDAS = [
  { id: 'octavos', nombre: 'Octavos de final', jornada: 3, prima: 0.5, fed: 40 },
  { id: 'cuartos', nombre: 'Cuartos de final', jornada: 5, prima: 0.75, fed: 50 },
  { id: 'semis', nombre: 'Semifinales', jornada: 7, prima: 1, fed: 55, soloPrimera: true },
  { id: 'final', nombre: 'Final', jornada: 9, prima: 3, fed: 62, soloPrimera: true, media: 6.5 },
];

const equipo = (D, ref) => D.ligas[ref.liga]?.equipos.find((e) => e.id === ref.id);

/** Crea la copa de la temporada: los 10 de Primera y 6 de Segunda al azar. */
export function crearCopa(D, pais, temporada) {
  const ligaDe = (id) => pais.categorias.find((c) => c.id === id)?.liga;
  const lp = ligaDe('primera'), ls = ligaDe('segunda');
  const prim = D.ligas[lp].equipos.map((e) => ({ id: e.id, liga: lp }));
  const seg = shuffle(D.ligas[ls].equipos).slice(0, 6).map((e) => ({ id: e.id, liga: ls }));
  const bombo = shuffle([...prim, ...seg]);
  const cruces = [];
  for (let k = 0; k < 16; k += 2) cruces.push({ L: bombo[k], V: bombo[k + 1] });
  return { temporada, pais: pais.id, nombre: pais.copa.nombre, rondas: [{ ...RONDAS[0], cruces }], campeon: null, ofrecidas: {} };
}

/** Simula un cruce que no pita el jugador. */
function simular(D, c) {
  const a = equipo(D, c.L), b = equipo(D, c.V);
  const pL = clamp(0.5 + ((a?.nivel || 70) - (b?.nivel || 70)) / 60 + 0.05, 0.15, 0.85);
  let gl = rint(0, 3), gv = rint(0, 3);
  const empate = Math.random() < 0.22;
  if (empate) gv = gl;
  else if (gl === gv) { if (Math.random() < pL) gl++; else gv++; }
  else if ((gl > gv) !== (Math.random() < pL) && Math.random() < 0.5) [gl, gv] = [gv, gl];
  let pen = null;
  if (gl === gv) { const g = Math.random() < pL; pen = g ? [rint(3, 5), 0] : [0, rint(3, 5)]; pen[g ? 1 : 0] = pen[g ? 0 : 1] - rint(1, 2); }
  c.marcador = `${gl}-${gv}${pen ? ` (${pen[0]}-${pen[1]} pen.)` : ''}`;
  c.ganador = gl > gv || (pen && pen[0] > pen[1]) ? 'L' : 'V';
}

/** Pone la copa al día: crea la de la temporada, simula rondas pasadas y sortea la siguiente. */
export function ponerAlDia(D, p, pais) {
  if (!p.copa || p.copa.temporada !== p.temporada || p.copa.pais !== pais.id) p.copa = crearCopa(D, pais, p.temporada);
  const cp = p.copa;
  for (;;) {
    const r = cp.rondas[cp.rondas.length - 1];
    if (p.jornada <= r.jornada) break;
    for (const c of r.cruces) if (!c.ganador) simular(D, c);
    // las designaciones que no se respondieron caducan
    for (const m of p.movil) if (m.tipo === 'designacion' && !m.respuesta && m.ronda === r.id) { m.respuesta = 'caducada'; m.resultado = 'La designación caducó: la federación eligió a otro árbitro.'; }
    const ganadores = r.cruces.map((c) => c[c.ganador]);
    const sig = RONDAS[RONDAS.findIndex((x) => x.id === r.id) + 1];
    if (!sig) { cp.campeon = ganadores[0]; break; }
    const cruces = [];
    for (let k = 0; k < ganadores.length; k += 2) cruces.push({ L: ganadores[k], V: ganadores[k + 1] });
    cp.rondas.push({ ...sig, cruces });
  }
  return cp;
}

/** Ronda de copa de esta semana (si la hay y no se ha jugado). */
export function rondaActual(p) {
  const r = p.copa?.rondas[p.copa.rondas.length - 1];
  return r && r.jornada === p.jornada && !p.copa.campeon ? r : null;
}

/** ¿La federación confía en ti para esta ronda? */
export function puedeDesignar(p, r) {
  if (!r || p.suspension > 0 || p.investigacion) return false;
  if (!['segunda', 'primera'].includes(p.categoria)) return false;
  if (r.soloPrimera && p.categoria !== 'primera') return false;
  if (p.rep.federacion < r.fed) return false;
  if (r.media && p.notasTemporada.length && mediaDe(p.notasTemporada) < r.media) return false;
  return true;
}

/** Si toca, manda al móvil la designación para un partido de copa. */
export function ofrecerDesignacion(D, p) {
  const r = rondaActual(p);
  if (!r || p.copa.ofrecidas[r.id] || !puedeDesignar(p, r)) return null;
  // la federación te elige el cruce más llamativo de la ronda
  const libres = r.cruces.map((c, i) => ({ c, i })).filter(({ c }) => !c.ganador);
  const elegido = r.id === 'final' ? libres[0] : pick(libres);
  if (!elegido) return null;
  p.copa.ofrecidas[r.id] = true;
  const L = equipo(D, elegido.c.L), V = equipo(D, elegido.c.V);
  const final = r.id === 'final';
  return mensaje(p, {
    tipo: 'designacion', icono: final ? '🏆' : '📋', remitente: 'Comité de Árbitros',
    texto: final
      ? `Enhorabuena: el comité te ha elegido para dirigir la FINAL de la ${p.copa.nombre}: ${L.nombre} contra ${V.nombre}. Es el partido más importante del año. Si aceptas, esta semana no pitarás en liga.`
      : `El comité te designa para los ${r.nombre.toLowerCase()} de la ${p.copa.nombre}: ${L.nombre} contra ${V.nombre}. Si aceptas, ese partido sustituye a tu partido de liga de esta semana.`,
    opciones: [['aceptar', final ? 'Aceptar la final' : 'Aceptar la designación'], ['rechazar', 'Prefiero mi partido de liga']],
    aviso: 'En copa no hay empates: si acaba igualado, prórroga y penaltis.',
    ronda: r.id, cruce: elegido.i,
  });
}

/** Respuesta a la designación. Devuelve { texto, tono, aceptada }. */
export function responderDesignacion(p, m, op) {
  m.respuesta = op;
  const r = p.copa.rondas.find((x) => x.id === m.ronda);
  if (op === 'aceptar' && r && rondaActual(p) === r) {
    p.copa.designado = { ronda: r.id, cruce: m.cruce };
    m.resultado = 'Aceptada. Tu próximo partido es de copa.';
    return { texto: `Aceptas la designación: esta semana pitas ${r.nombre.toLowerCase()} de copa.`, tono: 'bien', aceptada: true };
  }
  const fed = r?.id === 'final' ? -4 : -1;
  ajustarRep(p, { federacion: fed });
  m.resultado = `Rechazada. Al comité no le ha gustado (federación ${fed}).`;
  return { texto: `Rechazas la designación. Federación ${fed}.`, tono: 'mal', aceptada: false };
}

/** Cruce designado de esta semana (o null). */
export function cruceDesignado(p) {
  const r = rondaActual(p), d = p.copa?.designado;
  if (!r || !d || d.ronda !== r.id) return null;
  const c = r.cruces[d.cruce];
  return c && !c.ganador ? { r, c } : null;
}

/** Datos del partido de copa para generar el próximo partido. */
export function datosPartido(D, p, pais) {
  const x = cruceDesignado(p);
  if (!x) return null;
  const L = equipo(D, x.c.L), V = equipo(D, x.c.V);
  const final = x.r.id === 'final';
  return {
    L, V, ligaL: x.c.L.liga, ligaV: x.c.V.liga,
    copa: { ronda: x.r.id, nombreRonda: x.r.nombre, nombre: p.copa.nombre, final },
    sede: final ? `Estadio Nacional de ${pais.nombre}` : null,
  };
}

/** Después de pitar un partido de copa: clasificado, prima y portadas. */
export function cerrarCopa(D, p, res, prox) {
  const x = cruceDesignado(p);
  const lineas = [], titulares = [];
  if (!x) return { lineas, titulares };
  const { r, c } = x;
  const cat = categoria(D.carrera, p.categoria);
  const pen = res.penaltis ? ` (${res.penaltis.L}-${res.penaltis.V} pen.)` : '';
  c.marcador = `${res.marcador.L}-${res.marcador.V}${pen}`;
  c.ganador = res.ganador || 'L';
  c.arbitro = true;
  p.copa.designado = null;
  const gana = prox[c.ganador];
  const prima = Math.round(cat.sueldo * r.prima / 50) * 50;
  p.dinero += prima;
  lineas.push({ icono: '🏆', texto: `${gana.corto} pasa ${r.id === 'final' ? 'a ser campeón' : 'de ronda'}${res.prorroga ? (res.penaltis ? ' en los penaltis' : ' en la prórroga') : ''}. Prima por pitar ${r.nombre.toLowerCase()}: ${euros(prima)}.`, tono: 'bien' });
  const bien = res.nota >= 7, mal = res.nota < 5;
  const fed = r.id === 'final' ? (bien ? 6 : mal ? -8 : 0) : (bien ? 2 : mal ? -3 : 0);
  if (fed) {
    ajustarRep(p, { federacion: fed });
    lineas.push({ icono: '🏛️', texto: bien ? `El comité está encantado con tu actuación en copa (federación +${fed}).` : `El comité no olvida tu mal partido en copa (federación ${fed}).`, tono: bien ? 'bien' : 'mal' });
  }
  if (r.id === 'final') {
    p.finales ??= [];
    p.finales.unshift({ temporada: p.temporada, copa: p.copa.nombre, partido: `${prox.L.corto} ${c.marcador} ${prox.V.corto}`, nota: res.nota });
    const medio = () => pick(D.prensa.medios);
    const nom = p.nombre;
    titulares.push({ medio: medio(), cat: bien ? 'final buen_arbitraje' : mal ? 'final mal_arbitraje' : 'final', texto: bien ? `${gana.nombre}, campeón de la ${p.copa.nombre}. Y ${nom}, impecable` : mal ? `${gana.nombre} gana una final manchada por el arbitraje de ${nom}` : `${gana.nombre} levanta la ${p.copa.nombre}` });
    if (res.penaltis) titulares.push({ medio: medio(), cat: 'final', texto: `Una final de infarto que se decidió en los penaltis (${res.penaltis.L}-${res.penaltis.V})` });
  }
  return { lineas, titulares };
}
