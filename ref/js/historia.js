// Modo historia: academia, capítulos, escenas con diálogo, relaciones, llamadas y rival.
import { clamp, pick, shuffle, rellenar } from './util.js';
import * as K from './carrera.js';
import * as Int from './internacional.js';

const REL0 = { mentor: 50, rival: 50, agente: 40, periodista: 50 };

export function crear() {
  return {
    fase: 'academia',
    acad: { paso: 'llegada', fisica: null, reglas: null, practica: null, nota: null, notaRival: null, ofertas: null },
    capitulo: 0, completados: [], cola: [], vistas: [],
    rel: { ...REL0 }, agenteFirmado: false,
    rival: null, rivalNoticias: [],
    hitos: { partidos: 0, derbiPrimera: false, finalCopa: false, granInternacional: false, finalMundial: false },
    ultimoEv: {}, objetivo: null, objetivosHechos: [], debutPrimera: false,
  };
}

export const esHistoria = (p) => p?.modo === 'historia' && !!p.historia;

// ---------- Textos ----------
export function vars(D, p, extra = {}) {
  const P = D.historia.personajes, h = p.historia;
  const nombrePais = (id) => D.paises.find((x) => x.id === id)?.nombre || '';
  return {
    nombre: p.nombre, pais: nombrePais(p.pais), paisRival: nombrePais(h.rival?.pais),
    rival: P.rival.nombre, mentor: P.mentor.nombre, agente: P.agente.nombre, periodista: P.periodista.nombre,
    categoria: catNombre(D, p.pais, p.categoria),
    ...extra,
  };
}
function catNombre(D, paisId, catId) { return K.categoria(D.carrera, catId)?.nombre || catId; }
export const texto = (D, p, t, extra) => rellenar(t, vars(D, p, extra));
export function personaje(D, p, id) {
  const x = D.historia.personajes[id] || D.historia.personajes.narrador;
  return { id, ...x, nombre: texto(D, p, x.nombre) };
}

// ---------- Efectos de las decisiones ----------
const NOMBRE_REL = { mentor: 'mentor', rival: 'rival', agente: 'agente', periodista: 'periodista' };
export function aplicar(D, p, ef = {}) {
  const h = p.historia, lineas = [];
  const P = D.historia.personajes;
  for (const [k, v] of Object.entries(ef.rel || {})) {
    if (!v || !(k in h.rel)) continue;
    h.rel[k] = clamp(Math.round(h.rel[k] + v), 0, 100);
    lineas.push({ icono: v > 0 ? '🤝' : '💢', texto: `Relación con ${P[k].nombre} (${NOMBRE_REL[k]}) ${v > 0 ? '+' : ''}${v}`, tono: v > 0 ? 'bien' : 'mal' });
  }
  const r = K.ajustarRep(p, ef.rep || {});
  for (const [k, v] of Object.entries(r)) lineas.push({ icono: K.REPS[k].icono, texto: `${K.REPS[k].nombre} ${v > 0 ? '+' : ''}${v}`, tono: v > 0 ? 'bien' : 'mal' });
  if (ef.repInt && p.insignia) { Int.ajustarInt(p, ef.repInt); lineas.push({ icono: '🌐', texto: `Comité Continental ${ef.repInt > 0 ? '+' : ''}${ef.repInt}`, tono: ef.repInt > 0 ? 'bien' : 'mal' }); }
  if (ef.dinero) { p.dinero += ef.dinero; lineas.push({ icono: '💶', texto: `${ef.dinero > 0 ? '+' : ''}${ef.dinero.toLocaleString('es-ES')} €`, tono: ef.dinero > 0 ? 'bien' : 'mal' }); }
  if (ef.fatiga) { p.fatiga = clamp(p.fatiga + ef.fatiga, 0, 100); lineas.push({ icono: '🛌', texto: `Cansancio ${ef.fatiga > 0 ? '+' : ''}${ef.fatiga}`, tono: ef.fatiga < 0 ? 'bien' : 'mal' }); }
  for (const [k, v] of Object.entries(ef.hab || {})) {
    if (!(k in p.habilidades)) continue;
    p.habilidades[k] = clamp(p.habilidades[k] + v, 0, 100);
    lineas.push({ icono: '📈', texto: `${D.carrera.habilidades[k]?.nombre || k} +${v}`, tono: 'bien' });
  }
  if (ef.sospecha) { p.sospecha = clamp(p.sospecha + ef.sospecha, 0, 100); lineas.push({ icono: '🔎', texto: `Sospecha ${ef.sospecha > 0 ? '+' : ''}${ef.sospecha}`, tono: ef.sospecha > 0 ? 'mal' : 'bien' }); }
  if (ef.firmaAgente && !h.agenteFirmado) { h.agenteFirmado = true; lineas.push({ icono: '💼', texto: `Has firmado con ${P.agente.nombre}: cobrarás un 10 % más por partido.`, tono: 'bien' }); }
  return lineas;
}

// ---------- Cola de escenas ----------
export function encolar(p, id, extra = null) {
  const h = p.historia;
  if (h.cola.some((x) => x.id === id)) return;
  h.cola.push({ id, extra });
}
export const pendiente = (p) => (esHistoria(p) && p.historia.fase === 'carrera' ? p.historia.cola[0] || null : null);
export function escena(D, id) { return D.historia.escenas[id] || null; }
export function terminar(p, id) {
  const h = p.historia;
  h.cola = h.cola.filter((x) => x.id !== id);
  if (!h.vistas.includes(id)) h.vistas.push(id);
}

// ---------- Capítulos ----------
export const capitulo = (D, p) => D.historia.capitulos.find((c) => c.n === p.historia.capitulo) || null;
function cumple(D, p, cond) {
  const h = p.historia.hitos;
  if (cond.partidos != null && h.partidos < cond.partidos) return false;
  if (cond.primera && p.categoria !== 'primera') return false;
  if (cond.insignia && !p.insignia) return false;
  for (const k of ['derbiPrimera', 'finalCopa', 'granInternacional', 'finalMundial']) if (cond[k] && !h[k]) return false;
  return true;
}
export function empezarCarrera(D, p) {
  const h = p.historia;
  h.fase = 'carrera';
  h.capitulo = 1;
  encolar(p, 'cap1_inicio');
}
/** Comprueba el objetivo del capítulo actual. Si se cumple, encola el cierre y el siguiente capítulo. */
export function revisar(D, p) {
  if (!esHistoria(p) || p.historia.fase !== 'carrera') return [];
  const h = p.historia, hechos = [];
  for (let c = capitulo(D, p); c && cumple(D, p, c.cond); c = capitulo(D, p)) {
    h.completados.push(c.n);
    hechos.push(c);
    encolar(p, `cap${c.n}_fin`);
    h.capitulo++;
    if (capitulo(D, p)) encolar(p, `cap${h.capitulo}_inicio`);
  }
  return hechos;
}

// ---------- Después de cada partido ----------
const claveProx = (x) => `${x.L.id}-${x.V.id}-${x.copa?.nombreRonda || ''}`;
export function trasPartido(D, p, prox, res, sueldo) {
  if (!esHistoria(p)) return [];
  const h = p.historia, H = h.hitos, lineas = [];
  const P = D.historia.personajes;
  H.partidos++;
  const tipo = prox.copa ? prox.copa.tipo || 'copa' : null;
  if (p.categoria === 'primera' && prox.derbi && !prox.internacional && res.nota >= 7) H.derbiPrimera = true;
  if (tipo === 'copa' && prox.copa.final) H.finalCopa = true;
  if (tipo === 'cc' && prox.copa.final) H.granInternacional = true;
  if (tipo === 'torneo' && (prox.copa.ronda === 'semis' || prox.copa.final)) H.granInternacional = true;
  if (tipo === 'torneo' && prox.copa.final && prox.copa.nombre === D.competiciones.mundial.nombre) H.finalMundial = true;
  if (p.categoria === 'primera' && !tipo) h.debutPrimera = true;

  // Objetivo pactado en la llamada previa
  if (h.objetivo && h.objetivo.clave === claveProx(prox)) {
    const O = D.historia.objetivos[h.objetivo.id];
    const ok = {
      sinErrores: res.errores === 0, nota7: res.nota >= 7, nota8: res.nota >= 8,
      autoridad: res.ind.autoridad >= 60, varBien: !res.ignoroVar && res.nota >= 6,
    }[h.objetivo.id];
    const quien = P[h.objetivo.quien]?.nombre || '';
    lineas.push({ icono: ok ? '🎯' : '❌', texto: `Objetivo «${O.texto}»: ${ok ? `cumplido. ${quien} toma nota.` : `no cumplido. ${quien} esperaba más.`}`, tono: ok ? 'bien' : 'mal' });
    lineas.push(...aplicar(D, p, { ...(ok ? O.exito : O.fallo), rel: { [h.objetivo.quien]: ok ? 6 : -4 } }));
    h.objetivosHechos.push({ id: h.objetivo.id, ok, temporada: p.temporada });
    h.objetivo = null;
  }

  // Relaciones con efecto
  if (h.rel.mentor >= 70 && res.nota < 5) {
    K.ajustarRep(p, { federacion: 3 });
    lineas.push({ icono: '🧓', texto: `${P.mentor.nombre} te defiende ante el Comité: «Todos hemos tenido días así». Federación +3.`, tono: 'bien' });
  }
  if (h.rel.periodista >= 70 && res.nota >= 7) { K.ajustarRep(p, { prensa: 2 }); lineas.push({ icono: '🎙️', texto: `${P.periodista.nombre} destaca tu partido en su columna. Prensa +2.`, tono: 'bien' }); }
  if (h.rel.periodista <= 30 && res.nota < 6) { K.ajustarRep(p, { prensa: -2 }); lineas.push({ icono: '🎙️', texto: `${P.periodista.nombre} no te perdona una: columna muy dura. Prensa −2.`, tono: 'mal' }); }
  if (h.agenteFirmado && sueldo > 0) {
    const plus = Math.round(sueldo * 0.1);
    p.dinero += plus;
    lineas.push({ icono: '💼', texto: `${P.agente.nombre} ha negociado un plus: +${plus.toLocaleString('es-ES')} €.`, tono: 'bien' });
  }

  // Eventos de historia (como mucho uno por partido)
  const pasa = new Set(['partido']);
  if (res.nota < 5) pasa.add('malPartido');
  if (res.nota >= 8.5) pasa.add('granPartido');
  if (prox.respuesta === 'aceptar' && !prox.oferta?.chantaje) pasa.add('sobornoAceptado');
  if (prox.respuesta === 'denunciar') pasa.add('sobornoDenunciado');
  for (const ev of D.historia.eventos) {
    if (!pasa.has(ev.cuando)) continue;
    if (ev.capituloMin && h.capitulo < ev.capituloMin) continue;
    if (ev.agente && !h.agenteFirmado) continue;
    if (ev.unaVez && h.vistas.includes(ev.escena)) continue;
    const ult = h.ultimoEv[ev.escena];
    if (ev.espera && ult != null && H.partidos - ult < ev.espera) continue;
    h.ultimoEv[ev.escena] = H.partidos;
    encolar(p, ev.escena);
    break;
  }
  revisar(D, p);
  return lineas;
}

// ---------- Llamadas antes de los grandes partidos ----------
export function llamada(D, p, prox) {
  if (!esHistoria(p) || p.historia.fase !== 'carrera' || prox.llamada != null) return null;
  const tipo = prox.copa ? prox.copa.tipo || 'copa' : null;
  let k = null;
  if (tipo === 'torneo') k = 'torneo';
  else if (prox.internacional) k = (prox.copa.final || prox.copa.ronda === 'semis' || Math.random() < 0.5) ? 'internacional' : null;
  else if (tipo === 'copa' && prox.copa.final) k = 'final';
  else if (!tipo && p.categoria === 'primera' && !p.historia.debutPrimera) k = 'debutPrimera';
  else if (prox.derbi && p.categoria === 'primera') k = Math.random() < 0.6 ? 'derbi' : null;
  prox.llamada = k || false;
  return k;
}
export function aceptarLlamada(D, p, prox, k, op) {
  const L = D.historia.llamadas[k], o = L.opciones[op];
  const lineas = aplicar(D, p, { rel: o.rel || {} });
  p.historia.objetivo = o.objetivo ? { id: o.objetivo, quien: L.quien, clave: claveProx(prox) } : null;
  return lineas;
}
export function objetivoDe(D, p, prox) {
  const o = p.historia?.objetivo;
  return o && prox && o.clave === claveProx(prox) ? { ...o, texto: D.historia.objetivos[o.id].texto, quien: D.historia.personajes[o.quien].nombre } : null;
}

// ---------- Rival ----------
export function crearRival(D, p) {
  const otros = D.paises.filter((x) => x.id !== p.pais);
  const pa = pick(otros);
  p.historia.rival = { pais: pa.id, cat: 0, nCats: pa.categorias.length, insignia: false, finales: 0, mundial: false };
}
export function estadoRival(D, p) {
  const r = p.historia.rival;
  if (!r) return '';
  const pa = D.paises.find((x) => x.id === r.pais);
  const c = pa.categorias[Math.min(r.cat, pa.categorias.length - 1)];
  const cn = K.categoria(D.carrera, c.id).nombre;
  return `${cn} de ${pa.nombre}${r.insignia ? ' · 🌐 insignia internacional' : ''}${r.finales ? ` · ${r.finales} final${r.finales > 1 ? 'es' : ''} internacional${r.finales > 1 ? 'es' : ''}` : ''}${r.mundial ? ' · 🏆 final del Mundial' : ''}`;
}
/** Al final de cada temporada el rival también avanza (o no). Encola una escena con la noticia. */
export function finTemporada(D, p) {
  if (!esHistoria(p) || p.historia.fase !== 'carrera') return;
  const h = p.historia, r = h.rival;
  if (!r) return;
  const pa = D.paises.find((x) => x.id === r.pais);
  const cn = (i) => K.categoria(D.carrera, pa.categorias[i].id).nombre;
  const top = r.nCats - 1;
  let noticia, mensaje;
  const x = Math.random();
  if (r.cat < top && x < 0.55) {
    r.cat++;
    noticia = `{rival} asciende a ${cn(r.cat)} en ${pa.nombre}.`;
    mensaje = r.cat === top ? '(Mensaje) ¡Primera División! Ya te dije que iba a ser el número uno 😎' : '(Mensaje) Un escalón más. ¿Tú por dónde vas?';
  } else if (r.cat > 0 && r.cat < top && x > 0.9) {
    r.cat--;
    noticia = `Mala temporada para {rival}: la federación de ${pa.nombre} le baja a ${cn(r.cat)}.`;
    mensaje = '(Mensaje) No digas nada. Ya volveré.';
  } else if (r.cat === top && !r.insignia && x < 0.4) {
    r.insignia = true;
    noticia = `{rival} recibe la insignia internacional en ${pa.nombre}.`;
    mensaje = '(Mensaje) Insignia internacional. Te espero en el continente 😏';
  } else if (r.insignia && !r.mundial && x < 0.3) {
    r.finales++;
    if (r.finales >= 3 && Math.random() < 0.35) { r.mundial = true; noticia = '{rival} será uno de los árbitros elegidos para las grandes citas de selecciones.'; }
    else noticia = `{rival} arbitra una final internacional con muy buena nota.`;
    mensaje = '(Mensaje) Otra final. Esto empieza a ser costumbre.';
  } else {
    noticia = `Temporada tranquila para {rival} en ${cn(r.cat)} de ${pa.nombre}.`;
    mensaje = '(Mensaje) Temporada normalita. La próxima es la mía. ¿Qué tal la tuya?';
  }
  h.rivalNoticias.unshift({ temporada: p.temporada - 1, texto: texto(D, p, noticia) });
  h.rivalNoticias = h.rivalNoticias.slice(0, 8);
  encolar(p, 'ev_rival', { noticiaRival: texto(D, p, noticia), mensajeRival: mensaje });
  revisar(D, p);
}

// ---------- Academia ----------
export function notaAcademia(a) {
  const n = ((a.fisica ?? 5) + (a.reglas ?? 5) + (a.practica ?? 5)) / 3;
  return Math.round(n * 10) / 10;
}
export function cerrarAcademia(D, p) {
  const a = p.historia.acad;
  a.nota = notaAcademia(a);
  a.notaRival = Math.round(clamp(a.nota + D.historia.academia.rival.notaExtra + (Math.random() - 0.5) * 1.6, 4, 9.8) * 10) / 10;
  const O = D.historia.academia.ofertas;
  const de = (l, n) => shuffle(l).slice(0, n);
  a.ofertas = a.nota >= 7.5 ? [...de(O.alta, 2), ...de(O.media, 1)]
    : a.nota >= 6 ? [...de(O.alta, 1), ...de(O.media, 1), ...de(O.baja, 1)]
    : [...de(O.media, 1), ...de(O.baja, 1)];
  a.paso = 'graduacion';
}
export function compararRival(a) {
  const d = a.notaRival - a.nota;
  if (d > 1) return '«Te he ganado, y con margen. Tendrás que espabilar ahí fuera.»';
  if (d > 0.3) return '«Te he ganado. Pero por poco… no te relajes.»';
  if (d < -1) return '«Me has dado un repaso. No te acostumbres.»';
  if (d < -0.3) return '«Me has ganado. Disfrútalo: no volverá a pasar.»';
  return '«Empate técnico. Esto no ha hecho más que empezar.»';
}
/** Aplica la nota de la academia: mejoras de habilidades y reputación inicial con la federación. */
export function aplicarAcademia(D, p, paisId) {
  const a = p.historia.acad;
  const hab = p.habilidades;
  hab.fisico = clamp(hab.fisico + Math.round((a.fisica ?? 5) - 5), 20, 60);
  hab.lectura = clamp(hab.lectura + Math.round((a.reglas ?? 5) - 5), 20, 60);
  hab.gestion = clamp(hab.gestion + Math.round((a.practica ?? 5) - 5), 20, 60);
  p.rep.federacion = clamp(Math.round(40 + a.nota * 2.5), 40, 70);
  p.pais = paisId;
  crearRival(D, p);
  a.paso = 'despedida';
}
