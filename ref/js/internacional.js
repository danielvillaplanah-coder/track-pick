// Competiciones internacionales: insignia, Copa Continental de Clubes y torneos de selecciones
// (Copa Continental de Naciones y Copa del Mundo).
import { pick, shuffle, euros, clamp, rint } from './util.js';
import { categoria, ajustarRep, mediaDe } from './carrera.js';
import { mensaje } from './mundo.js';

/** Añade los campos de la Fase 6 a cualquier partida (no borra nada). */
export function asegurar(p) {
  p.insignia ??= false;
  p.repInt ??= null;        // reputación ante el Comité Continental (solo con insignia)
  p.internacionales ??= []; // partidos internacionales pitados
  p.finales ??= [];
  p.torneos ??= [];         // torneos de selecciones (los hayas pitado o no)
  p.sobornosInt ??= 0;
  p.cc ??= null;
  p.torneo ??= null;
  return p;
}

export function ajustarInt(p, v) {
  if (p.repInt == null || !v) return 0;
  const antes = p.repInt;
  p.repInt = clamp(Math.round(antes + v), 0, 100);
  return p.repInt - antes;
}

// ---------- Estilo de juego en partidos internacionales ----------
const paisDeLiga = (D, liga) => D.paises.find((pa) => pa.categorias.some((c) => c.liga === liga));
export function estiloEquipo(D, eq, liga) {
  if (liga === 'selecciones') return eq.estilo || D.paises.find((pa) => pa.id === eq.pais)?.estilo || {};
  return paisDeLiga(D, liga)?.estilo || {};
}
/** Mezcla el estilo de los dos equipos: cada uno trae su forma de jugar. */
export function mezclarEstilos(a, b) {
  const media = (x, y) => (x == null ? y : y == null ? x : (x + y) / 2);
  const pesos = {};
  for (const tipo of new Set([...Object.keys(a.pesos || {}), ...Object.keys(b.pesos || {})])) {
    const pa = a.pesos?.[tipo] || {}, pb = b.pesos?.[tipo] || {};
    pesos[tipo] = {};
    for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) pesos[tipo][k] = media(pa[k], pb[k]);
  }
  const est = { tension: Math.round(media(a.tension || 0, b.tension || 0)) + 4, pesos };
  const t = Math.max(a.tanganas || 0, b.tanganas || 0); if (t) est.tanganas = t;
  const v = media(a.ventaja, b.ventaja); if (v != null) est.ventaja = v;
  return est;
}

// ---------- Insignia internacional ----------
/** Al cerrar la temporada: se gana, se conserva o se pierde la insignia. Devuelve líneas para mostrar. */
export function revisarInsignia(D, p, r) {
  const I = D.competiciones.insignia, out = [];
  if (!p.insignia) {
    if (r.de.id === 'primera' && r.a.id === 'primera' && r.jugados > 0 && r.media >= I.media && p.rep.federacion >= I.federacion) {
      p.insignia = true; p.repInt = I.repInicial;
      out.push({ icono: '🌍', texto: '¡Recibes la insignia internacional! A partir de ahora el Comité Continental puede designarte para partidos internacionales.', tono: 'bien' });
    }
  } else if (r.a.id !== 'primera') {
    p.insignia = false; p.repInt = null;
    out.push({ icono: '🌍', texto: 'Al bajar de Primera pierdes la insignia internacional.', tono: 'mal' });
  } else if (p.repInt < I.retirarPorDebajoDe) {
    p.insignia = false; p.repInt = null;
    out.push({ icono: '🌍', texto: 'El Comité Continental te retira la insignia internacional por tus malas actuaciones.', tono: 'mal' });
  }
  return out;
}

// ---------- Utilidades de cuadros ----------
export function buscarEquipo(D, liga, id) {
  if (liga === 'selecciones') return D.selecciones.find((s) => s.id === id);
  return D.ligas[liga]?.equipos.find((e) => e.id === id);
}
const eqRef = (D, ref) => buscarEquipo(D, ref.liga, ref.id);
function simular(D, c) {
  const a = eqRef(D, c.L), b = eqRef(D, c.V);
  const pL = clamp(0.5 + ((a?.nivel || 75) - (b?.nivel || 75)) / 40, 0.15, 0.85);
  let gl = rint(0, 3), gv = rint(0, 3);
  if (Math.random() < 0.24) gv = gl;
  else if (gl === gv) { if (Math.random() < pL) gl++; else gv++; }
  else if ((gl > gv) !== (Math.random() < pL) && Math.random() < 0.5) [gl, gv] = [gv, gl];
  let pen = null;
  if (gl === gv) { const g = Math.random() < pL; const n = rint(3, 5); pen = g ? [n, n - rint(1, 2)] : [n - rint(1, 2), n]; }
  c.marcador = `${gl}-${gv}${pen ? ` (${pen[0]}-${pen[1]} pen.)` : ''}`;
  c.ganador = gl > gv || (pen && pen[0] > pen[1]) ? 'L' : 'V';
}
const emparejar = (lista) => { const out = []; for (let k = 0; k < lista.length; k += 2) out.push({ L: lista[k], V: lista[k + 1] }); return out; };
const tieneEquipoDe = (c, pais) => c.L.pais === pais || c.V.pais === pais;
// Sorteo: intenta que no se crucen dos equipos del mismo país
function sorteo(lista) {
  for (let intento = 0; intento < 50; intento++) {
    const l = shuffle(lista);
    let ok = true;
    for (let k = 0; k < l.length; k += 2) if (l[k].pais && l[k].pais === l[k + 1].pais) { ok = false; break; }
    if (ok) return l;
  }
  return shuffle(lista);
}

// ---------- Copa Continental de Clubes ----------
export function crearCC(D, temporada) {
  const por = D.paises.map((pa) => {
    const liga = pa.categorias.find((c) => c.id === 'primera').liga;
    return D.ligas[liga].equipos.map((e) => ({ id: e.id, liga, pais: pa.id, nivel: e.nivel + Math.random() * 4 })).sort((a, b) => b.nivel - a.nivel);
  });
  const campeones = por.map((l) => l[0]);
  const resto = por.flatMap((l) => l.slice(1)).sort((a, b) => b.nivel - a.nivel).slice(0, 6);
  const bombo = sorteo([...campeones, ...resto].map(({ id, liga, pais }) => ({ id, liga, pais })));
  const R = D.competiciones.clubes;
  return { temporada, nombre: R.nombre, corto: R.corto, rondas: [{ ...R.rondas[0], cruces: emparejar(bombo) }], campeon: null, ofrecidas: {}, designado: null };
}

/** Crea la copa de la temporada (si tienes insignia), simula rondas pasadas y sortea la siguiente. */
export function ponerAlDiaCC(D, p) {
  if (!p.cc || p.cc.temporada !== p.temporada) {
    if (!p.insignia) { p.cc = null; return null; }
    p.cc = crearCC(D, p.temporada);
  }
  const cc = p.cc, R = D.competiciones.clubes.rondas;
  for (;;) {
    const r = cc.rondas[cc.rondas.length - 1];
    if (cc.campeon || p.jornada <= r.jornada) break;
    for (const c of r.cruces) if (!c.ganador) simular(D, c);
    for (const m of p.movil) if (m.tipo === 'designacionCC' && !m.respuesta && m.ronda === r.id) { m.respuesta = 'caducada'; m.resultado = 'La designación caducó.'; }
    const ganadores = r.cruces.map((c) => c[c.ganador]);
    const sig = R[R.findIndex((x) => x.id === r.id) + 1];
    if (!sig) { cc.campeon = ganadores[0]; break; }
    cc.rondas.push({ ...sig, cruces: emparejar(ganadores) });
  }
  return cc;
}

/** Ronda de la Copa Continental de esta jornada (la final es la «jornada 11», al acabar la liga). */
export function rondaCC(p) {
  const r = p.cc?.rondas[p.cc.rondas.length - 1];
  return r && r.jornada === p.jornada && !p.cc.campeon ? r : null;
}

export function puedeDesignarCC(p, r) {
  if (!r || !p.insignia || p.categoria !== 'primera' || p.suspension > 0 || p.investigacion) return false;
  if (p.repInt < r.rep) return false;
  if (r.media && p.notasTemporada.length && mediaDe(p.notasTemporada) < r.media) return false;
  return r.cruces.some((c) => !c.ganador && !tieneEquipoDe(c, p.pais));
}

function textoCruce(D, c) { return `${eqRef(D, c.L).nombre} contra ${eqRef(D, c.V).nombre}`; }

/** Designación de octavos, cuartos o semis: llega al móvil. */
export function ofrecerCC(D, p) {
  const r = rondaCC(p);
  if (!r || r.id === 'final' || p.cc.ofrecidas[r.id] || !puedeDesignarCC(p, r)) return null;
  p.cc.ofrecidas[r.id] = true;
  const libres = r.cruces.map((c, i) => ({ c, i })).filter(({ c }) => !c.ganador && !tieneEquipoDe(c, p.pais));
  const x = pick(libres);
  return mensaje(p, {
    tipo: 'designacionCC', icono: '🌍', remitente: 'Comité Continental de Árbitros',
    texto: `El Comité Continental te designa para los ${r.nombre.toLowerCase()} de la ${p.cc.nombre}: ${textoCruce(D, x.c)}. Si aceptas, sustituye a tu partido de liga de esta semana.`,
    opciones: [['aceptar', 'Aceptar la designación'], ['rechazar', 'Prefiero mi partido de liga']],
    aviso: 'Partido internacional: VAR siempre, afición que no te conoce y mucha más prima.',
    ronda: r.id, cruce: x.i,
  });
}

/** ¿Toca ofrecerte la final de la Copa Continental al acabar la liga? */
export function finalCCPendiente(D, p) {
  ponerAlDiaCC(D, p);
  const r = rondaCC(p);
  if (!r || r.id !== 'final' || p.cc.ofrecidas.final || r.cruces[0].ganador) return null;
  if (!puedeDesignarCC(p, r)) return null;
  p.cc.ofrecidas.final = true;
  return { r, c: r.cruces[0], texto: textoCruce(D, r.cruces[0]) };
}

export function responderCC(p, m, op) {
  m.respuesta = op;
  const r = p.cc?.rondas.find((x) => x.id === m.ronda);
  if (op === 'aceptar' && r && rondaCC(p) === r) {
    p.cc.designado = { ronda: r.id, cruce: m.cruce };
    m.resultado = 'Aceptada. Tu próximo partido es internacional.';
    return { texto: `Aceptas: esta semana pitas ${r.nombre.toLowerCase()} de la ${p.cc.corto}.`, tono: 'bien', aceptada: true };
  }
  const d = ajustarInt(p, -2);
  m.resultado = `Rechazada (Comité Continental ${d}).`;
  return { texto: `Rechazas la designación. Comité Continental ${d}.`, tono: 'mal', aceptada: false };
}
export function aceptarFinalCC(p) { p.cc.designado = { ronda: 'final', cruce: 0 }; }
export function rechazarFinalCC(p) { ajustarInt(p, -4); }

/** Termina la copa sin ti (simula lo que quede). */
export function cerrarCC(D, p) {
  if (!p.cc || p.cc.campeon) return;
  for (const r of p.cc.rondas) for (const c of r.cruces) if (!c.ganador) simular(D, c);
  const r = p.cc.rondas[p.cc.rondas.length - 1];
  if (r.id === 'final') p.cc.campeon = r.cruces[0][r.cruces[0].ganador];
}

export function cruceDesignadoCC(p) {
  const r = rondaCC(p), d = p.cc?.designado;
  if (!r || !d || d.ronda !== r.id) return null;
  const c = r.cruces[d.cruce];
  return c && !c.ganador ? { r, c } : null;
}

export function datosPartidoCC(D, p) {
  const x = cruceDesignadoCC(p);
  if (!x) return null;
  const L = eqRef(D, x.c.L), V = eqRef(D, x.c.V), final = x.r.id === 'final';
  return {
    L, V, ligaL: x.c.L.liga, ligaV: x.c.V.liga, internacional: true,
    estilo: mezclarEstilos(estiloEquipo(D, L, x.c.L.liga), estiloEquipo(D, V, x.c.V.liga)),
    copa: { tipo: 'cc', ronda: x.r.id, nombreRonda: x.r.nombre, nombre: p.cc.nombre, final },
    sede: final ? 'Estadio Olímpico Continental' : null,
  };
}

// ---------- Cierre común de un partido internacional ----------
function cierreInternacional(D, p, res, prox, { c, ronda, comp, prima, final, temporada = p.temporada }) {
  const lineas = [], titulares = [];
  const pen = res.penaltis ? ` (${res.penaltis.L}-${res.penaltis.V} pen.)` : '';
  c.marcador = `${res.marcador.L}-${res.marcador.V}${pen}`;
  c.ganador = res.ganador || 'L';
  c.arbitro = true;
  const gana = prox[c.ganador];
  const cat = categoria(D.carrera, p.categoria);
  const euro = Math.round(cat.sueldo * prima / 50) * 50;
  p.dinero += euro;
  lineas.push({ icono: '🌍', texto: `${gana.corto} ${final ? 'es campeón' : 'pasa de ronda'}${res.penaltis ? ' en los penaltis' : res.prorroga ? ' en la prórroga' : ''}. Prima internacional: ${euros(euro)}.`, tono: 'bien' });
  const d = ajustarInt(p, Math.round((res.nota - 6) * 3) + (res.ignoroVar ? -4 : 0) + (final && res.nota >= 7 ? 4 : 0));
  if (d) lineas.push({ icono: '🌐', texto: `Comité Continental ${d > 0 ? '+' : ''}${d} (ahora ${p.repInt}).`, tono: d > 0 ? 'bien' : 'mal' });
  const partido = `${prox.L.corto} ${c.marcador} ${prox.V.corto}`;
  p.internacionales.unshift({ temporada, comp, ronda, partido, nota: res.nota });
  p.internacionales = p.internacionales.slice(0, 30);
  if (final) {
    p.finales.unshift({ temporada, copa: comp, partido, nota: res.nota, internacional: true });
    const medio = () => pick(D.competiciones.mediosExtranjeros);
    const bien = res.nota >= 7, mal = res.nota < 5;
    titulares.push({ medio: medio(), cat: bien ? 'final buen_arbitraje' : mal ? 'final mal_arbitraje' : 'final', texto: bien ? `${gana.nombre} conquista la ${comp}. El árbitro ${p.nombre}, a la altura` : mal ? `Una final de la ${comp} marcada por el arbitraje de ${p.nombre}` : `${gana.nombre}, campeón de la ${comp}` });
    if (res.penaltis) titulares.push({ medio: medio(), cat: 'final', texto: `La ${comp} se decide desde los once metros (${res.penaltis.L}-${res.penaltis.V})` });
  } else if (res.nota < 5) {
    titulares.push({ medio: pick(D.competiciones.mediosExtranjeros), cat: 'mal_arbitraje', texto: `La prensa extranjera critica a ${p.nombre}: «No está preparado para este nivel»` });
  }
  return { lineas, titulares };
}

export function cerrarPartidoCC(D, p, res, prox) {
  const x = cruceDesignadoCC(p);
  if (!x) return { lineas: [], titulares: [] };
  p.cc.designado = null;
  return cierreInternacional(D, p, res, prox, { c: x.c, ronda: x.r.nombre, comp: p.cc.nombre, prima: x.r.prima, final: x.r.id === 'final' });
}

// ---------- Torneos de selecciones (en verano) ----------
/** Torneo que toca al acabar la temporada t: Naciones en las temporadas 2, 6, 10…; Mundial en las 4, 8, 12… */
export const torneoDeTemporada = (t) => (t % 2 ? null : t % 4 === 2 ? 'naciones' : 'mundial');

export function crearTorneo(D, p, tipo, temporada) {
  const cfg = D.competiciones[tipo];
  let equipos = D.selecciones.map((s) => ({ s, n: s.nivel + Math.random() * 6 }));
  if (tipo === 'naciones') equipos = equipos.filter(({ s }) => s.continente === 'continental');
  equipos = equipos.sort((a, b) => b.n - a.n).slice(0, cfg.equipos).map(({ s }) => ({ id: s.id, liga: 'selecciones', pais: s.pais }));
  const sedeId = pick(equipos).id, sede = D.selecciones.find((s) => s.id === sedeId);
  const t = {
    tipo, nombre: cfg.nombre, corto: cfg.corto, temporada, sede: { id: sede.id, nombre: sede.corto, estadios: sede.estadios },
    rondas: [{ ...cfg.rondas[0], cruces: emparejar(shuffle(equipos)) }],
    campeon: null, designado: null, fuera: false, motivoFuera: null, notas: [], terminado: false, convocado: false,
  };
  return t;
}

/** Al acabar una temporada par: crea el torneo y decide si estás convocado. Devuelve el torneo. */
export function prepararTorneo(D, p) {
  const t0 = p.temporada - 1, tipo = torneoDeTemporada(t0);
  if (!tipo || p.torneo?.temporada === t0) return null;
  const t = crearTorneo(D, p, tipo, t0);
  const cfg = D.competiciones[tipo];
  t.convocado = !!(p.insignia && p.repInt >= cfg.convocatoria && !p.investigacion && !(p.suspension > 0) && p.estado !== 'expulsado');
  p.torneo = t;
  if (t.convocado) designarTorneo(D, p, t);
  else { t.fuera = true; avanzarTorneo(D, p); }
  return t;
}

function designarTorneo(D, p, t) {
  if (t.fuera) return;
  const cfg = D.competiciones[t.tipo], ri = t.rondas.length - 1, r = t.rondas[ri], cr = cfg.rondas[ri];
  const ultima = t.notas[t.notas.length - 1];
  const merece = ri === 0 || ((cr.nota == null || ultima >= cr.nota) && p.repInt >= cr.rep && (!cr.media || mediaDe(t.notas) >= cr.media));
  const libres = r.cruces.map((c, i) => ({ c, i })).filter(({ c }) => !c.ganador && !tieneEquipoDe(c, p.pais));
  if (merece && libres.length) {
    const x = pick(libres);
    t.designado = { ronda: ri, cruce: x.i, estadio: r.id === 'final' ? t.sede.estadios[0] : pick(t.sede.estadios) };
  } else {
    t.fuera = true;
    t.motivoFuera = !merece ? 'nota' : 'propio';
  }
}

/** Simula lo que no pitas y avanza ronda a ronda hasta que te toque un partido o acabe el torneo. */
export function avanzarTorneo(D, p) {
  const t = p.torneo, cfg = D.competiciones[t.tipo];
  if (!t || t.terminado) return 'fin';
  for (;;) {
    const ri = t.rondas.length - 1, r = t.rondas[ri];
    if (t.designado && t.designado.ronda === ri && !r.cruces[t.designado.cruce].ganador) return 'esperando';
    for (const c of r.cruces) if (!c.ganador) simular(D, c);
    const ganadores = r.cruces.map((c) => c[c.ganador]);
    if (ri === cfg.rondas.length - 1) {
      t.campeon = ganadores[0]; t.terminado = true;
      const camp = D.selecciones.find((s) => s.id === t.campeon.id);
      p.torneos.unshift({ temporada: t.temporada, nombre: t.nombre, campeon: camp.corto, partidos: t.notas.length, media: t.notas.length ? mediaDe(t.notas) : null, final: t.rondas[ri].cruces[0].arbitro || false });
      p.noticias = [{ medio: pick(D.competiciones.mediosExtranjeros), texto: `${camp.nombre} gana la ${t.nombre}`, jornada: 0 }, ...p.noticias].slice(0, 12);
      return 'fin';
    }
    t.rondas.push({ ...cfg.rondas[ri + 1], cruces: emparejar(ganadores) });
    designarTorneo(D, p, t);
  }
}

export const torneoActivo = (p) => !!(p.torneo && !p.torneo.terminado && p.torneo.convocado);

export function cruceTorneo(p) {
  const t = p.torneo, d = t?.designado;
  if (!t || t.terminado || !d) return null;
  const r = t.rondas[d.ronda], c = r?.cruces[d.cruce];
  return c && !c.ganador ? { t, r, c, d } : null;
}

export function datosPartidoTorneo(D, p) {
  const x = cruceTorneo(p);
  if (!x) return null;
  const L = eqRef(D, x.c.L), V = eqRef(D, x.c.V), final = x.r.id === 'final';
  return {
    L, V, ligaL: 'selecciones', ligaV: 'selecciones', internacional: true, torneo: true,
    estilo: mezclarEstilos(estiloEquipo(D, L, 'selecciones'), estiloEquipo(D, V, 'selecciones')),
    copa: { tipo: 'torneo', ronda: x.r.id, nombreRonda: x.r.nombre, nombre: x.t.nombre, final },
    sede: `${x.d.estadio} (${x.t.sede.nombre})`,
  };
}

export function cerrarPartidoTorneo(D, p, res, prox) {
  const x = cruceTorneo(p);
  if (!x) return { lineas: [], titulares: [] };
  x.t.designado = null;
  x.t.notas.push(res.nota);
  return cierreInternacional(D, p, res, prox, { c: x.c, ronda: x.r.nombre, comp: x.t.nombre, prima: x.r.prima, final: x.r.id === 'final', temporada: x.t.temporada });
}
