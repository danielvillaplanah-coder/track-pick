// Ofertas de soborno y consecuencias de cada partido en la carrera.
import { pick, rellenar, euros, clamp } from './util.js';

const EMISOR = { directivo: 'Directivo', intermediario: 'Intermediario', mafia: 'Mafia de apuestas' };
export const ICONO_EMISOR = { directivo: '🎩', intermediario: '🕴️', mafia: '🎲' };
export const NOMBRE_EMISOR = EMISOR;

export function generarOferta(datos, perfil, prox) {
  const prob = perfil.partidos === 0 ? 1 : 0.4; // el primer partido siempre trae una oferta
  if (Math.random() > prob) return null;
  const o = pick(datos.sobornos.ofertas);
  const [a, b] = o.dinero;
  const dinero = Math.round((a + Math.random() * (b - a)) / 500) * 500;
  const vars = { local: prox.L.corto, visitante: prox.V.corto, dinero: euros(dinero), arbitro: perfil.nombre };
  return {
    emisor: o.emisor,
    remitente: rellenar(o.remitente, vars),
    mensaje: rellenar(o.mensaje, vars),
    peticion: o.peticion,
    peticionTexto: rellenar(datos.sobornos.peticiones[o.peticion], vars),
    dinero,
    riesgo: o.riesgo,
    riesgoValor: datos.sobornos.riesgos[o.riesgo] ?? 25,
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
  const tit = (cat) => { const t = titular(datos, cat, vars); if (t) tits.push(t); };

  // Sueldo y reputación
  const sueldo = datos.liga.sueldoPorPartido || 3000;
  perfil.partidos++;
  perfil.notas.push(res.nota);
  perfil.dinero += sueldo;
  add('💶', `Cobras tu sueldo por el partido: ${euros(sueldo)}.`);
  const dRep = Math.round((res.nota - 6) * 2.5);
  perfil.reputacion = clamp(perfil.reputacion + dRep, 0, 100);
  add(dRep >= 0 ? '📈' : '📉', `Reputación ${dRep >= 0 ? '+' : ''}${dRep} por tu nota (${vars.nota}).`, dRep >= 0 ? 'bien' : 'mal');

  // Prensa según la actuación
  tit(res.nota >= 8 ? 'buen_arbitraje' : res.nota >= 5.5 ? 'arbitraje_normal' : 'mal_arbitraje');
  if (res.polemicaPenalti) tit('polemica_penalti');
  else if (res.polemicaGol) tit('polemica_gol');

  // Soborno
  const sospAntes = perfil.sospecha;
  const of = prox.oferta, resp = prox.respuesta;
  if (of && resp === 'aceptar') {
    perfil.sobornosAceptados++;
    const m = res.trato?.momento;
    if (m && m.tratoCumplido) {
      perfil.dineroNegro += of.dinero;
      add('💰', `Has cumplido el trato. Recibes ${euros(of.dinero)} en dinero negro.`, 'mal');
      let inc = of.riesgoValor * (m.puntos < 0.4 ? 1 : 0.35);
      if (m.puntos < 0.4) add('🧐', 'La decisión que te pidieron era claramente errónea. Las repeticiones no ayudan.', 'mal');
      else add('🍀', 'Por suerte, la decisión pactada era defendible en el campo.', '');
      if (of.emisor === 'mafia') { inc += 10; add('📊', 'Las casas de apuestas detectan movimientos anómalos en tu partido.', 'mal'); }
      perfil.sospecha += Math.round(inc);
    } else {
      perfil.sospecha += 5;
      perfil.enemigos.push(of.emisor);
      perfil.amenaza = of.emisor;
      add('😠', `No cumpliste lo pactado. ${of.remitente} no te pagará… y no está contento.`, 'mal');
    }
  } else if (of && resp === 'denunciar') {
    perfil.sobornosDenunciados++;
    perfil.reputacion = clamp(perfil.reputacion + 10, 0, 100);
    perfil.sospecha = Math.max(0, perfil.sospecha - 10);
    perfil.enemigos.push(of.emisor);
    if (Math.random() < 0.6) perfil.amenaza = of.emisor;
    add('🛡️', 'Denunciaste el intento de soborno. Reputación +10, pero te has ganado enemigos.', 'bien');
    tit('denuncia');
  } else {
    if (of && resp === 'rechazar') { perfil.reputacion = clamp(perfil.reputacion + 2, 0, 100); add('✋', 'Rechazaste la oferta en silencio. Reputación +2.', 'bien'); }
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
  } else if (perfil.sospecha >= 70) {
    tit('investigacion');
    if (Math.random() < (perfil.sospecha - 50) / 60) {
      perfil.suspension = 3;
      const confiscado = Math.round(perfil.dineroNegro / 2);
      perfil.dineroNegro -= confiscado;
      tit('suspension');
      add('🚫', `La federación te suspende 3 jornadas${confiscado ? ` y te embargan ${euros(confiscado)}` : ''}.`, 'mal');
    } else add('📁', 'La federación ha abierto una investigación. De momento, sigues pitando.', 'mal');
  } else if (perfil.sospecha >= 40 && perfil.sospecha > sospAntes) {
    tit('sospecha');
    add('🗞️', 'La prensa empieza a hacer preguntas sobre tus decisiones.', 'mal');
  }

  perfil.historial.unshift({
    jornada: perfil.jornada, local: prox.L.corto, visitante: prox.V.corto,
    marcador: vars.marcador, nota: res.nota, soborno: of ? resp : null,
  });
  perfil.historial = perfil.historial.slice(0, 30);
  perfil.noticias = [...tits.map((t) => ({ ...t, jornada: perfil.jornada })), ...perfil.noticias].slice(0, 12);
  perfil.jornada++;
  return { lineas, titulares: tits, final };
}
