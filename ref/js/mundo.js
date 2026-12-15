// El mundo fuera del campo: móvil, presiones, redes sociales, relación con los clubes,
// amenazas, chantajes, investigación y rueda de prensa tras los partidos polémicos.
import { pick, rint, rellenar, clamp, euros } from './util.js';
import { ajustarRep, categoria, REPS } from './carrera.js';
import { NOMBRE_TIPO } from './motor.js';

const NOMBRE_EMISOR = { directivo: 'El directivo', intermediario: 'El intermediario', mafia: 'La red de apuestas' };

/** Añade los campos de la Fase 4 a cualquier partida (no borra nada). */
export function asegurarMundo(p) {
  p.movil ??= [];
  p.redes ??= null;
  p.clubes ??= {};
  p.regalos ??= [];
  p.amenazaNivel ??= p.amenaza ? 1 : 0;
  p.amenazaEmisor ??= p.amenaza || null;
  p.proteccion ??= 0;
  p.investigacion ??= null;
  p.testigo ??= false;
  p.negroGastado ??= 0;
  p.chantaje ??= null;
  p.ultimoEmisor ??= null;
  p.fotoCena ??= null;
  if ((p.version || 1) < 3) p.version = 3;
  return p;
}

let contador = 0;
export function mensaje(p, m) {
  const msg = { id: `${Date.now().toString(36)}${(contador++).toString(36)}`, temporada: p.temporada, jornada: p.jornada, ...m };
  p.movil.unshift(msg);
  p.movil = p.movil.slice(0, 30);
  return msg;
}
export const pendientes = (p) => p.movil.filter((m) => m.opciones && !m.respuesta);
export const bloqueante = (p) => p.movil.find((m) => m.bloquea && !m.respuesta);

// ---------- Relación con los clubes ----------
export const relacion = (p, id) => p.clubes[id] ?? 0;
export function ajustarClub(p, id, v) { p.clubes[id] = clamp(Math.round(relacion(p, id) + v), -100, 100); }

export function actualizarClubes(p, res, prox) {
  const graves = res.historial.filter((m) => m.puntos < 0.4);
  for (const e of res.perjudicados || []) {
    ajustarClub(p, prox[e].id, -8);
    ajustarClub(p, prox[e === 'L' ? 'V' : 'L'].id, 3);
  }
  if (res.nota >= 8) { ajustarClub(p, prox.L.id, 2); ajustarClub(p, prox.V.id, 2); }
  return graves.length;
}

// ---------- Presiones de la semana ----------
const club = (prox, e) => prox[e];
export function generarPresion(D, p, prox) {
  const P = D.presiones;
  if (Math.random() > P.probabilidadSemanal) return null;
  // los clubes con mala relación hacen declaraciones; los demás intentan ganarse al árbitro
  const peor = relacion(p, prox.L.id) <= relacion(p, prox.V.id) ? 'L' : 'V';
  const tipo = relacion(p, prox[peor].id) < -10 && Math.random() < 0.6 ? 'declaracion' : pick(['regalo', 'regalo', 'cena', 'declaracion', 'llamada']);
  const e = tipo === 'declaracion' ? peor : Math.random() < 0.5 ? 'L' : 'V';
  const c = club(prox, e), vars = { club: c.corto, rival: club(prox, e === 'L' ? 'V' : 'L').corto, arbitro: p.nombre };
  if (tipo === 'regalo') {
    const r = pick(P.regalos);
    return mensaje(p, { tipo, icono: '🎁', club: c.id, clubNombre: c.corto, valor: r.valor, remitente: rellenar(r.remitente, vars), texto: rellenar(r.texto, vars),
      opciones: [['aceptar', 'Quedártelo'], ['devolver', 'Devolverlo'], ['declarar', 'Devolverlo y avisar a la federación']],
      aviso: 'Si no respondes antes del partido, te lo quedas.' });
  }
  if (tipo === 'cena') {
    const r = pick(P.cenas);
    return mensaje(p, { tipo, icono: '🍷', club: c.id, clubNombre: c.corto, remitente: rellenar(r.remitente, vars), texto: rellenar(r.texto, vars),
      opciones: [['aceptar', 'Ir a la cena'], ['rechazar', 'Rechazar con educación']], aviso: 'Si no respondes, no vas.' });
  }
  prox.factores.presion = e; // sube la tensión del partido
  const lista = tipo === 'declaracion' ? P.declaraciones : P.llamadas;
  return mensaje(p, { tipo, icono: tipo === 'declaracion' ? '🎙️' : '📞', club: c.id, clubNombre: c.corto, remitente: tipo === 'declaracion' ? c.nombre : 'Comité arbitral', texto: rellenar(pick(lista), vars) });
}

const DEFECTO = { regalo: 'aceptar', cena: 'rechazar', amenaza: 'ignorar' };
/** Antes del partido: los mensajes sin responder se quedan con su respuesta por defecto. */
export function responderPendientes(D, p, prox) {
  for (const m of pendientes(p)) if (DEFECTO[m.tipo]) responder(D, p, m.id, DEFECTO[m.tipo], prox);
}

/** Responde a un mensaje del móvil. Devuelve { texto, tono, final? }. */
export function responder(D, p, id, op, prox) {
  const m = p.movil.find((x) => x.id === id);
  if (!m || m.respuesta) return null;
  m.respuesta = op;
  const nota = (texto, tono = '') => { m.resultado = texto; return { texto, tono }; };
  const noticia = (cat, vars) => {
    const lista = D.prensa.titulares[cat];
    if (lista) p.noticias = [{ medio: pick(D.prensa.medios), texto: rellenar(pick(lista), { arbitro: p.nombre, ...vars }), jornada: p.jornada }, ...p.noticias].slice(0, 12);
  };
  switch (m.tipo) {
    case 'regalo':
      if (op === 'aceptar') {
        p.sospecha = clamp(p.sospecha + m.valor, 0, 100);
        ajustarClub(p, m.club, 8);
        p.regalos.push({ club: m.club, partidos: p.partidos });
        return nota(`Te quedas el regalo. ${m.clubNombre} te lo agradece… y alguien toma nota. Sospecha +${m.valor}.`, 'mal');
      }
      if (op === 'devolver') { ajustarClub(p, m.club, -3); return nota('Devuelves el regalo sin hacer ruido.', 'bien'); }
      ajustarClub(p, m.club, -6);
      ajustarRep(p, { federacion: 3 });
      noticia('declara_regalo', { club: m.clubNombre });
      return nota(`Devuelves el regalo y lo comunicas a la federación. Federación +3. A ${m.clubNombre} no le ha gustado.`, 'bien');
    case 'cena':
      if (op === 'aceptar') {
        ajustarClub(p, m.club, 10);
        p.sospecha = clamp(p.sospecha + 3, 0, 100);
        p.regalos.push({ club: m.club, partidos: p.partidos });
        if (Math.random() < 0.3) {
          p.sospecha = clamp(p.sospecha + 6, 0, 100);
          p.fotoCena = m.clubNombre;
          noticia('cena_foto', { club: m.clubNombre });
          return nota(`Vas a la cena… y alguien os hace una foto. Ya está en la prensa. Sospecha +9.`, 'mal');
        }
        return nota('Cenas con el directivo. Todo muy cordial. Sospecha +3.', 'mal');
      }
      return nota('Rechazas la invitación con educación.', 'bien');
    case 'amenaza':
      if (op === 'policia') {
        p.proteccion = 5;
        return nota('Denuncias las amenazas. La policía te pone protección durante 5 semanas.', 'bien');
      }
      return nota('Decides no darle importancia… de momento.', '');
    case 'citacion':
      return resolverCitacion(D, p, op, m, noticia);
  }
  return null;
}

// ---------- Amenazas y chantajes ----------
export function subirAmenaza(p, emisor) {
  p.amenazaNivel = Math.min(3, p.amenazaNivel + 1);
  p.amenazaEmisor = emisor;
}
export const amenazaActiva = (p) => p.amenazaNivel > 0 && p.proteccion <= 0;

/** Lo que pasa cada semana fuera del campo. Devuelve líneas para el resumen. */
export function semana(D, p) {
  const lineas = [];
  if (p.proteccion > 0) {
    p.proteccion--;
    if (p.proteccion === 0) {
      p.amenazaNivel = 0;
      lineas.push({ icono: '👮', texto: 'Termina tu protección policial. Las amenazas han cesado.', tono: 'bien' });
    }
  } else if (p.amenazaNivel > 0) {
    const n = p.amenazaNivel;
    mensaje(p, { tipo: 'amenaza', icono: n >= 3 ? '☠️' : n === 2 ? '🚗' : '✉️', remitente: 'Número desconocido', texto: rellenar(pick(D.sobornos.amenazas[String(n)]), { arbitro: p.nombre }),
      opciones: [['policia', 'Denunciar a la policía'], ['ignorar', 'Ignorarlo']] });
    p.fatiga = clamp(p.fatiga + 4 * n, 0, 100);
    lineas.push({ icono: '⚠️', texto: `Sigues recibiendo amenazas (nivel ${n} de 3). El estrés te cansa. Mira tu móvil.`, tono: 'mal' });
    if (Math.random() < 0.2) p.amenazaNivel--;
  }
  // chantaje: si aceptaste antes, pueden volver a por ti
  if (!p.chantaje && p.sobornosAceptados > 0 && p.ultimoEmisor && Math.random() < D.sobornos.probabilidadChantaje) {
    p.chantaje = p.ultimoEmisor;
  }
  return lineas;
}

/** Oferta de chantaje (sustituye a la oferta normal de soborno). */
export function ofertaChantaje(D, p, prox) {
  const emisor = p.chantaje;
  p.chantaje = null;
  const c = pick(D.sobornos.chantajes);
  const peticion = pick(Object.keys(D.sobornos.peticiones));
  const vars = { local: prox.L.corto, visitante: prox.V.corto, arbitro: p.nombre, emisor_nombre: NOMBRE_EMISOR[emisor] || 'Alguien' };
  return {
    chantaje: true, emisor, remitente: rellenar(c.remitente, vars), mensaje: rellenar(c.mensaje, vars),
    peticion, peticionTexto: rellenar(D.sobornos.peticiones[peticion], vars), dinero: 0, riesgo: 'alto', riesgoValor: 25,
  };
}

// ---------- Investigación ----------
export function abrirInvestigacion(D, p) {
  if (p.investigacion) return false;
  const cat = categoria(D.carrera, p.categoria);
  const abogado = Math.max(2000, cat.sueldo * 4);
  p.investigacion = { abierta: true, abogado };
  const opciones = [['colaborar', 'Colaborar y contar la verdad'], ['negar', 'Negarlo todo'], ['abogado', `Contratar un abogado (${euros(abogado)})`]];
  if (p.sobornosAceptados > 0) opciones.push(['delatar', 'Delatar a la red (testigo protegido)']);
  mensaje(p, { tipo: 'citacion', icono: '⚖️', remitente: 'Comité de Integridad de la Federación', bloquea: true,
    texto: 'Te citan a declarar por posibles irregularidades en tus partidos. Tienes que decidir cómo afrontarlo antes de volver a arbitrar.', opciones,
    aviso: p.sobornosAceptados > 0
      ? 'Colaborar te costará una sanción larga, pero salvarás tu carrera. Negarlo puede salir muy bien… o terminar con tu expulsión.'
      : 'Si no has hecho nada, negarlo es razonable. Un abogado reduce el riesgo de que algo se malinterprete.' });
  return true;
}

/** Confesar: sanción larga, pierdes el dinero negro, pero sigues en el arbitraje. */
export function confesar(p) {
  const jornadas = Math.min(12, 3 + 2 * p.sobornosAceptados);
  p.suspension = Math.max(p.suspension, jornadas);
  const perdido = p.dineroNegro;
  p.dineroNegro = 0;
  p.sospecha = 15;
  ajustarRep(p, { federacion: -10, prensa: -5, aficionados: -5 });
  p.investigacion = null;
  return { jornadas, perdido };
}

function resolverCitacion(D, p, op, m, noticia) {
  const res = (texto, tono, final = null) => { m.resultado = texto; return { texto, tono, final }; };
  if (op === 'colaborar') {
    const { jornadas, perdido } = confesar(p);
    noticia('confiesa', {});
    return res(`Lo cuentas todo. Te suspenden ${jornadas} jornadas${perdido ? ` y te embargan ${euros(perdido)}` : ''}, pero sigues siendo árbitro.`, 'mal');
  }
  if (op === 'delatar') {
    p.suspension = Math.max(p.suspension, 3);
    p.dineroNegro = 0;
    p.sospecha = 10;
    p.testigo = true;
    p.amenazaNivel = 3; p.proteccion = 8;
    p.investigacion = null;
    ajustarRep(p, { federacion: 5, prensa: 5 });
    noticia('testigo', {});
    return res('Delatas a la red. Pasas a ser testigo protegido: 3 jornadas de sanción, protección policial… y enemigos muy peligrosos.', 'bien');
  }
  // negar (con o sin abogado)
  let prob = clamp((p.sospecha - 45) / 55, 0.05, 0.95) * (p.sobornosAceptados > 0 ? 1 : 0.2);
  if (op === 'abogado') { p.dinero -= p.investigacion.abogado; prob *= 0.5; }
  const pillado = Math.random() < prob;
  if (pillado && p.sobornosAceptados === 0) {
    // nunca aceptaste un soborno: como mucho, una sanción por los regalos
    p.suspension = Math.max(p.suspension, 2);
    p.sospecha = clamp(p.sospecha - 30, 0, 100);
    p.investigacion = null;
    ajustarRep(p, { federacion: -5 });
    return res('No hay pruebas de amaños, pero sí de regalos que no debiste aceptar. Te suspenden 2 jornadas. Sospecha −30.', 'mal');
  }
  if (pillado) {
    p.estado = 'expulsado';
    return res('La federación tenía pruebas. Tu versión no se sostiene.', 'mal', p.sobornosAceptados >= 3 ? 'escandalo' : 'expulsion');
  }
  p.sospecha = clamp(p.sospecha - 30, 0, 100);
  p.investigacion = null;
  noticia('archivada', {});
  return res(`La investigación se archiva por falta de pruebas${op === 'abogado' ? ' (tu abogado ha hecho un gran trabajo)' : ''}. Sospecha −30.`, 'bien');
}

// ---------- Redes sociales ----------
const LIKES = { pequeno: [3, 60], mediano: [40, 900], grande: [300, 9000] };
export function generarRedes(D, p, res, prox, extra = {}) {
  const R = D.redes, posts = [], lineas = [];
  const aforo = prox.factores?.aforo || 'grande';
  const [a, b] = LIKES[aforo] || LIKES.grande;
  const graves = res.historial.filter((m) => m.puntos < 0.4 && m.guion);
  const peor = graves.find((m) => ['penalti', 'gol', 'fuera'].includes(m.tipo)) || graves[0];
  const vars = (eq) => ({
    arbitro: p.nombre, local: prox.L.corto, visitante: prox.V.corto, marcador: `${res.marcador.L}-${res.marcador.V}`,
    minuto: peor?.minuto ?? '', jugada: peor ? NOMBRE_TIPO[peor.tipo].toLowerCase() : '',
    equipo: eq ? prox[eq].corto : '', rival: eq ? prox[eq === 'L' ? 'V' : 'L'].corto : '', abrev: eq ? prox[eq].abrev : '',
  });
  const usuario = (tipo, eq) => rellenar(pick(R.usuarios[tipo]), eq ? { abrev: prox[eq].abrev, corto: prox[eq].corto.replace(/\s/g, '') } : {});
  const add = (cat, tipo, eq, tono, viral = false) => {
    const lista = R.publicaciones[cat];
    if (!lista) return;
    const likes = rint(a, b) * (viral ? 25 : 1);
    posts.push({ usuario: usuario(tipo, eq), texto: rellenar(pick(lista), vars(eq)), likes, rts: Math.round(likes * (0.1 + Math.random() * 0.3)), tono, viral, eq: eq ? prox[eq].abrev : null });
  };
  // viral
  let viral = null;
  if ((peor && peor.puntos === 0 && ['penalti', 'gol', 'fuera'].includes(peor.tipo) && Math.random() < 0.6) || (res.ignoroVar && Math.random() < 0.7)) viral = 'mal';
  else if (res.nota >= 9 && Math.random() < 0.35) viral = 'bien';
  if (viral === 'mal') add('viral_error', 'neutral', null, 'mal', true);
  if (viral === 'bien') add('viral_bien', 'neutral', null, 'bien', true);
  // valoración general
  add(res.nota >= 8 ? 'elogio' : res.nota >= 5.5 ? 'normal' : 'critica_neutral', res.nota >= 6.5 ? 'periodista' : 'neutral', null, res.nota >= 8 ? 'bien' : res.nota >= 5.5 ? '' : 'mal');
  // aficionados
  for (const e of res.perjudicados || []) {
    add('critica_fan', 'aficionado', e, 'mal');
    const otro = e === 'L' ? 'V' : 'L';
    const otroGana = res.marcador[otro] >= res.marcador[e];
    if (!(res.perjudicados || []).includes(otro) && otroGana && Math.random() < 0.6) add('defensa_fan', 'aficionado', otro, '');
  }
  if (!(res.perjudicados || []).length) {
    const gana = res.marcador.L >= res.marcador.V ? 'L' : 'V';
    add(res.nota >= 7 ? 'elogio' : 'normal', 'aficionado', gana, res.nota >= 7 ? 'bien' : '');
  }
  if (res.ignoroVar) add('var_ignorado', 'periodista', null, 'mal');
  if (extra.denuncia) add('denuncia', 'neutral', null, 'bien');
  if (p.fotoCena) { posts.push({ usuario: pick(R.usuarios.periodista), texto: rellenar(pick(R.publicaciones.cena), { arbitro: p.nombre, equipo: p.fotoCena }), likes: rint(a, b) * 5, rts: rint(a, b), tono: 'mal', viral: false }); p.fotoCena = null; }
  if (p.negroGastado > 0) {
    add('dinero', 'neutral', null, 'mal');
    p.sospecha = clamp(p.sospecha + 3, 0, 100);
    lineas.push({ icono: '🤔', texto: 'En redes se preguntan de dónde sale tu dinero. Sospecha +3.', tono: 'mal' });
    p.negroGastado = 0;
  }
  if (p.sospecha >= 40 && Math.random() < 0.5) add('sospecha', 'neutral', null, 'mal');
  // efectos
  if (viral === 'mal') { ajustarRep(p, { aficionados: -5, prensa: -2 }); lineas.push({ icono: '🔥', texto: 'Tu error se ha hecho viral en redes. Aficionados −5, prensa −2.', tono: 'mal' }); }
  if (viral === 'bien') { ajustarRep(p, { aficionados: 4 }); lineas.push({ icono: '✨', texto: 'Tu arbitraje se ha hecho viral para bien. Aficionados +4.', tono: 'bien' }); }
  p.redes = { temporada: p.temporada, jornada: p.jornada, partido: `${prox.L.corto} ${res.marcador.L}-${res.marcador.V} ${prox.V.corto}`, viral, posts };
  return lineas;
}

// ---------- ¿Árbitro casero? ----------
export function comprobarCasero(p, res, prox) {
  const favorecido = new Set();
  for (const e of res.perjudicados || []) favorecido.add(prox[e === 'L' ? 'V' : 'L'].id);
  const reciente = p.regalos.filter((r) => p.partidos - r.partidos <= 2 && favorecido.has(r.club));
  if (!reciente.length) return null;
  p.sospecha = clamp(p.sospecha + 10, 0, 100);
  return reciente[0].club === prox.L.id ? prox.L : prox.V;
}

// ---------- Rueda de prensa tras un partido polémico ----------
export const RESPUESTAS_RUEDA = [
  ['reconocer', '🙏 Reconocer el error y pedir disculpas'],
  ['defender', '🛡️ Defender tu decisión'],
  ['culpar', '👉 Culpar a los jugadores: «Me engañaron»'],
  ['silencio', '🤐 Sin comentarios'],
];
export function preguntaRueda(D, res, etiqueta = (t, d) => d) {
  const H = res.historial.filter((m) => m.guion);
  const varMal = H.find((m) => m.var?.ignorado);
  const orden = ['penalti', 'gol', 'fuera', 'falta', 'lesion', 'tangana'];
  const grave = H.filter((m) => m.puntos < 0.4).sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo))[0];
  const roja = H.find((m) => m.decision === 'roja');
  const m = varMal || grave || (roja && Math.random() < 0.6 ? roja : null);
  if (!m) return null;
  const clave = varMal ? 'var' : m.tipo;
  return { m, texto: rellenar(D.prensa.preguntasJugada[clave] || D.prensa.preguntasJugada.falta, { minuto: m.minuto, decision: etiqueta(m.tipo, m.decision) }), acerto: m.puntos >= 0.9 };
}

const EFECTOS_RUEDA = {
  mal: { reconocer: { prensa: 4, federacion: 2, aficionados: 3, jugadores: -1 }, defender: { prensa: -6, aficionados: -4, federacion: -2 }, culpar: { jugadores: -6, prensa: -2 }, silencio: { prensa: -3 } },
  bien: { reconocer: { federacion: -4, prensa: -1, jugadores: -2 }, defender: { prensa: 4, jugadores: 2, federacion: 1 }, culpar: { jugadores: -5, prensa: 1 }, silencio: { prensa: -1 } },
};
export function responderRueda(p, q, op) {
  const c = ajustarRep(p, EFECTOS_RUEDA[q.acerto ? 'bien' : 'mal'][op]);
  const txt = Object.entries(c).map(([k, v]) => `${REPS[k].nombre} ${v > 0 ? '+' : ''}${v}`).join(', ') || 'sin cambios';
  const motivo = q.acerto
    ? { reconocer: 'Pides perdón por algo que hiciste bien: la federación no lo entiende.', defender: 'Las imágenes te dan la razón.', culpar: 'Los jugadores no olvidan que les señales.', silencio: 'Tu silencio deja dudas.' }[op]
    : { reconocer: 'Reconocer el error te honra.', defender: 'Las repeticiones te desmienten y la prensa no perdona.', culpar: 'Echar la culpa a otros no convence a nadie.', silencio: 'Tu silencio suena a excusa.' }[op];
  const malo = Object.values(c).reduce((s, v) => s + v, 0) < 0;
  return { icono: '🎙️', texto: `Rueda de prensa: ${motivo} (${txt}).`, tono: malo ? 'mal' : 'bien', cat: { reconocer: 'rueda_reconoce', defender: 'rueda_defiende', culpar: 'rueda_culpa' }[op] };
}
