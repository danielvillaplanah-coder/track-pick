// Ofertas de soborno y consecuencias de cada partido en la carrera.
import { pick, rellenar, euros, clamp } from './util.js';
import { categoria, ajustarRep, REPS } from './carrera.js';
import * as M from './mundo.js';

const EMISOR = { directivo: 'Directivo', intermediario: 'Intermediario', mafia: 'Mafia de apuestas' };
export const ICONO_EMISOR = { directivo: '🎩', intermediario: '🕴️', mafia: '🎲' };
export const NOMBRE_EMISOR = EMISOR;

export function generarOferta(datos, perfil, prox) {
  if (perfil.chantaje) return M.ofertaChantaje(datos, perfil, prox);
  // el primer partido siempre trae una oferta; las deudas te hacen un blanco más fácil
  // en partidos internacionales solo llaman las redes de apuestas, con mucho más dinero
  const inter = !!prox.internacional;
  const prob = inter ? 0.3 : perfil.partidos === 0 ? 1 : 0.35 + (perfil.dinero < 0 ? 0.2 : 0);
  if (Math.random() > prob) return null;
  const cat = categoria(datos.carrera, perfil.categoria);
  const o = pick(inter ? datos.sobornos.ofertas.filter((x) => x.emisor === 'mafia') : datos.sobornos.ofertas);
  const [a, b] = o.dinero.map((v) => v * cat.multSoborno * (inter ? 2.5 : 1));
  const paso = b < 10000 ? 100 : 500;
  const dinero = Math.round((a + Math.random() * (b - a)) / paso) * paso;
  const vars = { local: prox.L.corto, visitante: prox.V.corto, dinero: euros(dinero), arbitro: perfil.nombre };
  return {
    emisor: o.emisor,
    remitente: rellenar(o.remitente, vars),
    mensaje: rellenar(o.mensaje, vars),
    peticion: o.peticion,
    peticionTexto: rellenar(datos.sobornos.peticiones[o.peticion], vars),
    dinero,
    riesgo: o.riesgo,
    riesgoValor: (datos.sobornos.riesgos[o.riesgo] ?? 25) + (inter ? 10 : 0),
    internacional: inter,
  };
}

function titular(datos, cat, vars) {
  const lista = datos.prensa.titulares[cat];
  if (!lista) return null;
  return { medio: pick(datos.prensa.medios), texto: rellenar(pick(lista), vars), cat };
}

/**
 * Aplica al perfil todo lo que pasa después del partido.
 * Devuelve { lineas: [{icono, texto, tono}], titulares: [...], final: null | 'expulsion' | 'escandalo' }
 */
export function cerrarPartido(datos, perfil, res, prox) {
  const lineas = [], tits = [];
  const vars = {
    arbitro: perfil.nombre, local: prox.L.corto, visitante: prox.V.corto,
    nota: res.nota.toFixed(1).replace('.', ','), marcador: `${res.marcador.L}-${res.marcador.V}`,
  };
  const add = (icono, texto, tono = '') => lineas.push({ icono, texto, tono });
  const tit = (cat, extra = {}) => { const t = titular(datos, cat, { ...vars, ...extra }); if (t) tits.push(t); };

  // Sueldo y reputación
  const cat = categoria(datos.carrera, perfil.categoria);
  const sueldo = cat.sueldo;
  perfil.partidos++;
  perfil.notas.push(res.nota);
  perfil.notasTemporada.push(res.nota);
  perfil.dinero += sueldo;
  add('💶', `Cobras tu sueldo por el partido: ${euros(sueldo)}.`);
  const base = (res.nota - 6) * 2.5;
  const polemicas = (res.polemicaPenalti ? 1 : 0) + (res.polemicaGol ? 1 : 0);
  const repTxt = (cambios) => Object.entries(cambios).map(([k, v]) => `${REPS[k].nombre} ${v > 0 ? '+' : ''}${v}`).join(', ');
  const cRep = ajustarRep(perfil, {
    federacion: base,
    jugadores: (res.ind.autoridad - 60) / 6,
    aficionados: base * 0.6 - polemicas * 3,
    prensa: base * 0.8 - polemicas * 2,
  });
  const sube = Object.values(cRep).reduce((s, v) => s + v, 0) >= 0;
  if (Object.keys(cRep).length) add(sube ? '📈' : '📉', `Reputación por tu nota (${vars.nota}): ${repTxt(cRep)}.`, sube ? 'bien' : 'mal');

  // Prensa según la actuación (si la prensa te tiene manía, te trata peor)
  const notaPrensa = res.nota + (perfil.rep.prensa - 50) / 25;
  tit(notaPrensa >= 8 ? 'buen_arbitraje' : notaPrensa >= 5.5 ? 'arbitraje_normal' : 'mal_arbitraje');
  if (res.polemicaPenalti) tit('polemica_penalti');
  else if (res.polemicaGol) tit('polemica_gol');

  // VAR y lesiones
  if (res.ignoroVar) {
    tit('ignora_var');
    ajustarRep(perfil, { federacion: -5, prensa: -3 });
    add('📺', 'Ignoraste al VAR cuando tenía razón. Federación −5, prensa −3.', 'mal');
  } else if (res.historial.some((m) => m.var && m.var.cambio && m.puntos >= 0.8)) {
    if (Math.random() < 0.5) tit('corrige_var');
    add('📺', 'Supiste rectificar en el monitor del VAR.', 'bien');
  }
  if (res.historial.some((m) => m.tipo === 'lesion' && m.verdad === 'cabeza' && m.decision === 'seguir')) {
    tit('lesion_cabeza');
    ajustarRep(perfil, { federacion: -6, aficionados: -4, jugadores: -4 });
    add('🚑', 'No paraste el juego con un jugador inconsciente. La federación abre un expediente informativo.', 'mal');
  }

  // Soborno
  const sospAntes = perfil.sospecha;
  const of = prox.oferta, resp = prox.respuesta;
  if (of && of.chantaje && resp === 'rechazar') {
    // te niegas al chantaje: pueden cumplir su amenaza
    if (Math.random() < 0.5) {
      perfil.sospecha += 20;
      tit('filtracion');
      add('📰', 'Cumplen su amenaza: filtran a la prensa tus tratos anteriores. Sospecha +20.', 'mal');
    } else add('😮‍💨', 'Te niegas al chantaje. De momento, no han cumplido su amenaza.', 'bien');
    M.subirAmenaza(perfil, of.emisor);
  } else if (of && of.chantaje && resp === 'denunciar') {
    const { jornadas, perdido } = M.confesar(perfil);
    tit('confiesa');
    add('⚖️', `Confiesas tus tratos anteriores a la federación. Te suspenden ${jornadas} jornadas${perdido ? ` y te embargan ${euros(perdido)}` : ''}, pero te libras del chantaje.`, 'mal');
    M.subirAmenaza(perfil, of.emisor);
  } else if (of && resp === 'aceptar') {
    perfil.sobornosAceptados++;
    if (prox.internacional) perfil.sobornosInt = (perfil.sobornosInt || 0) + 1;
    perfil.ultimoEmisor = of.emisor;
    const m = res.trato?.momento;
    if (m && m.tratoCumplido) {
      perfil.dineroNegro += of.dinero;
      perfil.negroTotal = (perfil.negroTotal || 0) + of.dinero;
      add('💰', of.chantaje ? 'Has cedido al chantaje. No cobras nada… y ahora saben que pueden volver.' : `Has cumplido el trato. Recibes ${euros(of.dinero)} en dinero negro.`, 'mal');
      let inc = of.riesgoValor * (m.puntos < 0.4 ? 1 : 0.35);
      if (m.puntos < 0.4) add('🧐', 'La decisión que te pidieron era claramente errónea. Las repeticiones no ayudan.', 'mal');
      else add('🍀', 'Por suerte, la decisión pactada era defendible en el campo.', '');
      if (of.emisor === 'mafia') { inc += 10; add('📊', 'Las casas de apuestas detectan movimientos anómalos en tu partido.', 'mal'); }
      perfil.sospecha += Math.round(inc);
    } else {
      perfil.sospecha += 5;
      perfil.enemigos.push(of.emisor);
      M.subirAmenaza(perfil, of.emisor);
      add('😠', `No cumpliste lo pactado. ${of.remitente} no te pagará… y no está contento.`, 'mal');
    }
  } else if (of && resp === 'denunciar') {
    perfil.sobornosDenunciados++;
    ajustarRep(perfil, { federacion: 10, prensa: 5, aficionados: 3 });
    perfil.sospecha = Math.max(0, perfil.sospecha - 10);
    perfil.enemigos.push(of.emisor);
    if (Math.random() < 0.6) M.subirAmenaza(perfil, of.emisor);
    if (of.emisor === 'directivo') M.ajustarClub(perfil, prox.L.id, -15);
    add('🛡️', 'Denunciaste el intento de soborno. Federación +10, prensa +5, pero te has ganado enemigos.', 'bien');
    tit('denuncia');
  } else {
    if (of && resp === 'rechazar') { ajustarRep(perfil, { federacion: 2 }); add('✋', 'Rechazaste la oferta en silencio. Federación +2.', 'bien'); }
    perfil.sospecha = Math.max(0, perfil.sospecha - 3);
  }
  perfil.sospecha = clamp(perfil.sospecha, 0, 100);
  if (perfil.sospecha !== sospAntes) add('🔎', `Sospecha: ${sospAntes} → ${perfil.sospecha}.`, perfil.sospecha > sospAntes ? 'mal' : 'bien');

  // Investigación
  let final = null;
  if (perfil.sospecha >= 100) {
    final = perfil.sobornosAceptados >= 3 ? 'escandalo' : 'expulsion';
    perfil.estado = 'expulsado';
    tit(final === 'escandalo' ? 'escandalo' : 'investigacion');
    add('⛔', 'La federación tiene pruebas suficientes. Tu carrera ha terminado.', 'mal');
  } else if (perfil.sospecha >= 70 && !perfil.investigacion) {
    tit('investigacion');
    ajustarRep(perfil, { federacion: -5, prensa: -3 });
    M.abrirInvestigacion(datos, perfil);
    add('⚖️', 'La federación abre una investigación y te cita a declarar. Revisa tu móvil antes de volver a arbitrar.', 'mal');
  } else if (perfil.sospecha >= 40 && perfil.sospecha > sospAntes) {
    tit('sospecha');
    add('🗞️', 'La prensa empieza a hacer preguntas sobre tus decisiones.', 'mal');
  }

  // Fuera del campo: clubes, regalos, rueda de prensa y redes
  M.actualizarClubes(perfil, res, prox);
  if (!final) {
    const casero = M.comprobarCasero(perfil, res, prox);
    if (casero) { tit('casero', { club: casero.corto }); add('🎁', `Aceptaste regalos de ${casero.corto} y tus errores le han favorecido. Sospecha +10.`, 'mal'); }
  }
  if (res.rueda) { lineas.push(res.rueda); if (res.rueda.cat) tit(res.rueda.cat); }
  for (const l of M.generarRedes(datos, perfil, res, prox, { denuncia: of && resp === 'denunciar' && !of.chantaje })) lineas.push(l);
  perfil.sospecha = clamp(perfil.sospecha, 0, 100);

  perfil.historial.unshift({
    jornada: perfil.jornada, temporada: perfil.temporada, categoria: perfil.categoria, local: prox.L.corto, visitante: prox.V.corto,
    marcador: vars.marcador, nota: res.nota, soborno: of ? resp : null,
    perjudicados: (res.perjudicados || []).map((e) => prox[e].id),
  });
  perfil.historial = perfil.historial.slice(0, 30);
  perfil.noticias = [...tits.map((t) => ({ ...t, jornada: perfil.jornada })), ...perfil.noticias].slice(0, 12);
  perfil.jornada++;
  return { lineas, titulares: tits, final };
}
