// Pantallas e interfaz del juego.
import { Partido, NOMBRE_TIPO, OPCIONES } from './motor.js';
import { Campo } from './campo.js';
import * as G from './guardado.js';
import { generarOferta, cerrarPartido, ICONO_EMISOR, NOMBRE_EMISOR } from './sobornos.js';
import { pick, pickW, shuffle, esc, euros, rellenar } from './util.js';

const app = document.getElementById('app');
let D = null;          // datos JSON
let perfil = null;     // partida guardada
let prox = null;       // próximo partido
let partido = null;    // partido en curso / recién terminado
let resumen = null;
let acciones = {};
let limpiar = [];      // funciones a ejecutar al cambiar de pantalla
let Visor3D = null;    // se carga aparte: si falla, el juego sigue en 2D
const CLAVE_3D = 'ref-vista-3d';
const leer3D = () => { try { return localStorage.getItem(CLAVE_3D) !== 'no'; } catch { return true; } };
const guardar3D = (v) => { try { localStorage.setItem(CLAVE_3D, v ? 'si' : 'no'); } catch { /* nada */ } };
let usar3D = leer3D();

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const f = acciones[b.dataset.a];
  if (f) f(b, e);
});

function pantalla(html, acc) {
  for (const f of limpiar) f();
  limpiar = [];
  acciones = acc || {};
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

const media = (p) => (p.notas.length ? p.notas.reduce((s, n) => s + n, 0) / p.notas.length : 0);
const fmtNota = (n) => n.toFixed(1).replace('.', ',');
const claseNota = (n) => (n >= 7.5 ? 'buena' : n >= 5.5 ? 'media' : 'mala');
const barra = (valor, clase = '') => `<div class="barra ${clase}"><i style="width:${Math.max(0, Math.min(100, valor))}%"></i></div>`;
const escudo = (eq) => `<span class="escudo" style="--c1:${eq.colores[0]};--c2:${eq.colores[1]}">${esc(eq.abrev)}</span>`;

// ---------------- Arranque ----------------
async function iniciar() {
  try {
    const rutas = { liga: 'data/liga-iberica.json', momentos: 'data/momentos.json', sobornos: 'data/sobornos.json', prensa: 'data/prensa.json' };
    D = {};
    for (const [k, r] of Object.entries(rutas)) {
      const res = await fetch(r, { cache: 'no-cache' });
      if (!res.ok) throw new Error(r);
      D[k] = await res.json();
    }
  } catch (err) {
    pantalla(`<section class="tarjeta error"><h2>No se han podido cargar los datos</h2>
      <p>El juego necesita abrirse desde una dirección web (por ejemplo, GitHub Pages o un servidor local), no con doble clic sobre el archivo.</p>
      <p class="sutil">Detalle: ${esc(err.message)}</p></section>`);
    return;
  }
  try {
    const [{ soporta3D }, mod] = await Promise.all([import('./escena3d.js'), import('./visor3d.js')]);
    if (soporta3D()) Visor3D = mod.Visor3D;
  } catch (err) { console.warn('Vista 3D no disponible:', err); }
  pInicio();
}

// ---------------- Portada ----------------
function pInicio() {
  perfil = G.cargar();
  pantalla(`
  <section class="portada">
    <div class="tarjetas-deco"><span class="t-am"></span><span class="t-ro"></span></div>
    <h1>REF<span>.</span></h1>
    <p class="lema">Simulador de Árbitro</p>
    <p class="intro">Pita, decide en segundos y aguanta la presión de jugadores, grada y prensa. ¿Llegarás a la cima… o acabarás en los titulares por un escándalo?</p>
    <div class="acciones">
      ${perfil ? `<button class="btn primario" data-a="continuar">Continuar · ${esc(perfil.nombre)}</button>
                  <button class="btn" data-a="nueva">Nueva carrera</button>`
               : `<button class="btn primario" data-a="nueva">Empezar carrera</button>`}
    </div>
    <p class="version">Fase 1 · versión de prueba · ${esc(D.liga.nombre)}</p>
  </section>`, {
    continuar: () => (perfil.estado === 'expulsado' ? pFinal(perfil.sobornosAceptados >= 3 ? 'escandalo' : 'expulsion') : pDespacho()),
    nueva: () => {
      if (!perfil) return pNuevo();
      const m = document.createElement('div');
      m.className = 'modal';
      m.innerHTML = `<div class="caja"><h3>¿Empezar de cero?</h3><p>Se borrará la carrera de ${esc(perfil.nombre)}.</p>
        <div class="fila"><button class="btn sec" data-c="no">Cancelar</button><button class="btn peligro" data-c="si">Borrar y empezar</button></div></div>`;
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        const b = e.target.closest('[data-c]');
        if (!b && e.target !== m) return;
        m.remove();
        if (b && b.dataset.c === 'si') pNuevo();
      });
    },
  });
}

function pNuevo() {
  pantalla(`
  <section class="tarjeta estrecha">
    <h2>Tu ficha de árbitro</h2>
    <p class="sutil">Empiezas tu primera temporada en la ${esc(D.liga.division)} de la ${esc(D.liga.nombre)}.</p>
    <label class="campo-texto">Nombre o apellido arbitral
      <input id="nombre" maxlength="24" placeholder="Ej.: Martínez Ruiz" autocomplete="off">
    </label>
    <button class="btn primario ancho" data-a="crear">Firmar con la federación</button>
    <button class="btn sec ancho" data-a="volver">Volver</button>
  </section>`, {
    crear: () => {
      const n = document.getElementById('nombre').value.trim() || 'Árbitro';
      G.borrar();
      perfil = G.perfilNuevo(n);
      G.guardar(perfil);
      prox = null;
      pDespacho();
    },
    volver: pInicio,
  });
  document.getElementById('nombre').focus();
}

// ---------------- Despacho (centro de la carrera) ----------------
function pDespacho() {
  const p = perfil;
  const ult = p.historial[0];
  const noticias = p.noticias.slice(0, 5).map((n) => `<li><span class="medio">${esc(n.medio)}</span>${esc(n.texto)}</li>`).join('') || '<li class="sutil">Aún no has salido en la prensa.</li>';
  const hist = p.historial.slice(0, 5).map((h) => `<li><span>J${h.jornada} · ${esc(h.local)} ${h.marcador} ${esc(h.visitante)}</span><b class="nota-mini ${claseNota(h.nota)}">${fmtNota(h.nota)}</b></li>`).join('') || '<li class="sutil">Todavía no has pitado ningún partido.</li>';
  const suspendido = p.suspension > 0;
  pantalla(`
  <header class="cabecera">
    <div><div class="cab-nombre">${esc(p.nombre)}</div><div class="sutil">${esc(D.liga.division)} · ${esc(D.liga.nombre)} · Jornada ${p.jornada}</div></div>
    <button class="btn sec peq" data-a="inicio">Salir</button>
  </header>
  <div class="rejilla">
    <section class="tarjeta">
      <h3>Tu carrera</h3>
      <div class="cifras">
        <div><b>${p.partidos}</b><span>partidos</span></div>
        <div><b class="${p.notas.length ? claseNota(media(p)) : ''}">${p.notas.length ? fmtNota(media(p)) : '–'}</b><span>nota media</span></div>
        <div><b>${ult ? fmtNota(ult.nota) : '–'}</b><span>última nota</span></div>
      </div>
      <div class="medidor"><span>Reputación</span>${barra(p.reputacion, 'verde')}<b>${p.reputacion}</b></div>
      <div class="medidor"><span>Sospecha</span>${barra(p.sospecha, 'roja')}<b>${p.sospecha}</b></div>
    </section>
    <section class="tarjeta">
      <h3>Dinero</h3>
      <div class="cifras dos">
        <div><b>${euros(p.dinero)}</b><span>cuenta corriente</span></div>
        <div><b class="${p.dineroNegro ? 'negro' : ''}">${euros(p.dineroNegro)}</b><span>dinero negro</span></div>
      </div>
      <p class="sutil peq">El dinero negro no se puede gastar todavía sin levantar sospechas (llegará en la fase de carrera).</p>
    </section>
    <section class="tarjeta">
      <h3>Prensa</h3>
      <ul class="noticias">${noticias}</ul>
    </section>
    <section class="tarjeta">
      <h3>Últimos partidos</h3>
      <ul class="historial">${hist}</ul>
    </section>
  </div>
  <div class="barra-accion">
    ${suspendido
      ? `<button class="btn primario ancho" data-a="sancion">Cumplir jornada de sanción (quedan ${p.suspension})</button>`
      : `<button class="btn primario ancho" data-a="siguiente">Siguiente partido · Jornada ${p.jornada}</button>`}
  </div>`, {
    inicio: pInicio,
    siguiente: () => { if (!prox) prox = generarProximo(); pPrevia(); },
    sancion: () => {
      p.suspension--; p.jornada++;
      p.noticias.unshift({ medio: pick(D.prensa.medios), texto: `${p.nombre} sigue apartado del arbitraje por sanción`, jornada: p.jornada - 1 });
      G.guardar(p); pDespacho();
    },
  });
}

function generarProximo() {
  const eqs = D.liga.equipos;
  let L, V, derbi = null;
  if (Math.random() < 0.25 && D.liga.derbis.length) {
    const d = pick(D.liga.derbis);
    const [a, b] = shuffle(d.equipos);
    L = eqs.find((e) => e.id === a); V = eqs.find((e) => e.id === b); derbi = d.nombre;
  }
  if (!L || !V) {
    [L, V] = shuffle(eqs).slice(0, 2);
    const d = D.liga.derbis.find((x) => x.equipos.includes(L.id) && x.equipos.includes(V.id));
    if (d) derbi = d.nombre;
  }
  const clima = pickW({ soleado: 4, nublado: 3, lluvia: 2, calor: 2 });
  const horario = clima === 'calor' ? '16:15' : pick(['12:00', '16:15', '18:30', '21:00']);
  const cesped = pickW({ bueno: 5, regular: 2, malo: 1 });
  const p = { L, V, derbi, factores: { clima, horario, cesped, importancia: derbi ? 'derbi' : 'normal' }, oferta: null, respuesta: null };
  p.oferta = generarOferta(D, perfil, p);
  return p;
}

// ---------------- Previa del partido ----------------
const CLIMA = { soleado: '☀️ Soleado', nublado: '☁️ Nublado', lluvia: '🌧️ Lluvia', calor: '🥵 Calor intenso' };
const CESPED = { bueno: 'Césped perfecto', regular: 'Césped irregular', malo: 'Césped en mal estado' };

function pPrevia() {
  const p = prox, f = p.factores;
  const amenaza = perfil.amenaza;
  const pendiente = p.oferta && !p.respuesta;
  const RESP = {
    aceptar: `Has aceptado. Te pidieron: <b>${esc(p.oferta?.peticionTexto || '')}</b> Llegará una jugada en la que puedas cumplir… o no.`,
    rechazar: 'Has rechazado la oferta. Nadie sabrá nada… por ahora.',
    denunciar: 'Has denunciado el intento de soborno a la federación. Se sabrá después del partido.',
  };
  pantalla(`
  <header class="cabecera">
    <div><div class="cab-nombre">Jornada ${perfil.jornada}</div><div class="sutil">${esc(D.liga.nombre)}${p.derbi ? ` · <b class="derbi">${esc(p.derbi)}</b>` : ''}</div></div>
    <button class="btn sec peq" data-a="volver">Volver</button>
  </header>
  <section class="tarjeta enfrentamiento">
    <div class="equipo">${escudo(p.L)}<b>${esc(p.L.nombre)}</b><span class="sutil">Local</span></div>
    <div class="vs">VS</div>
    <div class="equipo">${escudo(p.V)}<b>${esc(p.V.nombre)}</b><span class="sutil">Visitante</span></div>
  </section>
  <section class="tarjeta">
    <ul class="factores">
      <li>🏟️ ${esc(p.L.estadio)}</li><li>🕘 ${f.horario}</li><li>${CLIMA[f.clima]}</li><li>🌱 ${CESPED[f.cesped]}</li>
      <li>${p.derbi ? '🔥 Derbi: máxima presión' : '⚖️ Partido de liga'}</li>
    </ul>
    ${f.clima === 'calor' ? '<p class="aviso-mini">Con calor te cansarás antes: tu posición en el campo empeorará al final.</p>' : ''}
    ${f.clima === 'lluvia' ? '<p class="aviso-mini">La lluvia dificulta la visión de las jugadas.</p>' : ''}
  </section>
  ${amenaza ? `<section class="tarjeta alerta"><h3>⚠️ Amenazas</h3><p>Tras tu último partido has recibido mensajes intimidatorios (${esc(NOMBRE_EMISOR[amenaza] || amenaza)}). El ambiente estará más tenso.</p></section>` : ''}
  ${p.respuesta ? `<section class="tarjeta respuesta ${p.respuesta}"><p>${RESP[p.respuesta]}</p></section>` : ''}
  <div class="barra-accion">
    <button class="btn primario ancho" data-a="jugar" ${pendiente ? 'disabled' : ''}>Saltar al campo</button>
  </div>
  ${pendiente ? modalOferta(p.oferta) : ''}`, {
    volver: pDespacho,
    responder: (b) => { p.respuesta = b.dataset.r; pPrevia(); },
    jugar: () => pPartido(),
  });
}

function modalOferta(o) {
  const riesgo = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' }[o.riesgo];
  return `
  <div class="modal"><div class="caja oferta">
    <div class="oferta-cab"><span class="icono">${ICONO_EMISOR[o.emisor]}</span>
      <div><div class="sutil">${esc(NOMBRE_EMISOR[o.emisor])}</div><b>${esc(o.remitente)}</b></div></div>
    <p class="mensaje">${esc(o.mensaje)}</p>
    <div class="peticion"><span>Lo que te piden</span><b>${esc(o.peticionTexto)}</b></div>
    <div class="oferta-datos"><span class="dinero">${euros(o.dinero)}</span><span class="riesgo ${o.riesgo}">${riesgo}</span></div>
    <p class="sutil peq">Si aceptas, ganarás dinero negro, pero subirá tu nivel de sospecha. Si denuncias, ganarás reputación… y enemigos.</p>
    <div class="botones-oferta">
      <button class="btn peligro" data-a="responder" data-r="aceptar">Aceptar</button>
      <button class="btn" data-a="responder" data-r="rechazar">Rechazar</button>
      <button class="btn bien" data-a="responder" data-r="denunciar">Denunciar</button>
    </div>
  </div></div>`;
}

// ---------------- Partido ----------------
function pPartido() {
  const p = prox;
  let vel = 1;
  pantalla(`
  <div class="partido">
    <div class="marcador">
      <span class="eq l">${escudo(p.L)}<span class="nom">${esc(p.L.corto)}</span></span>
      <span class="goles"><b id="gl">0</b><i>-</i><b id="gv">0</b></span>
      <span class="eq v"><span class="nom">${esc(p.V.corto)}</span>${escudo(p.V)}</span>
      <span class="min" id="min">0'</span>
    </div>
    <div class="zona-juego">
      <div class="col-campo">
        <div class="escenario">
          <div class="lienzo" id="lz2d"><canvas id="cv"></canvas></div>
          <div id="v3" class="oculto"></div>
          <div class="avisos" id="avisos"></div>
        </div>
        <div class="indicadores">
          <div class="ind"><span>Autoridad</span>${barra(70, 'azul')}</div>
          <div class="ind"><span>Físico</span>${barra(100, 'verde')}</div>
          <div class="ind"><span>Tensión</span>${barra(35, 'roja')}</div>
        </div>
      </div>
      <aside class="panel" id="panel">
        <div class="panel-espera">
          <p><b>Observa el partido.</b> El juego se detendrá en los momentos clave para que decidas.</p>
          <p class="sutil peq">Si tu físico baja, te colocarás peor y verás peor las jugadas. Si tu autoridad cae, los jugadores protestarán más.</p>
          <div class="fila-botones">
            <button class="btn sec peq" data-a="vel" id="btnVel">⏩ Velocidad ×1</button>
            ${Visor3D ? `<button class="btn sec peq" data-a="modo3d" id="btn3d">🎥 Jugadas en 3D: ${usar3D ? 'sí' : 'no'}</button>` : ''}
          </div>
          ${Visor3D ? '<p class="sutil peq">En las jugadas clave verás la acción en 3D. Cambia de cámara, pausa, avanza imagen a imagen o arrastra para girar la vista.</p>' : ''}
        </div>
      </aside>
    </div>
  </div>`, {
    vel: (b) => { vel = vel === 1 ? 2 : vel === 2 ? 3 : 1; b.textContent = `⏩ Velocidad ×${vel}`; },
    decidir: (b) => { partido.decidir(b.dataset.op); mostrarEspera(); },
    repe: () => (visor && usar3D ? visor.repetir(0.5) : partido.verRepeticion()),
    modo3d: (b) => { usar3D = !usar3D; guardar3D(usar3D); b.textContent = `🎥 Jugadas en 3D: ${usar3D ? 'sí' : 'no'}`; },
  });

  const panel = document.getElementById('panel');
  const panelEspera = panel.innerHTML;
  const mostrarEspera = () => {
    panel.innerHTML = panelEspera;
    panel.classList.remove('activo');
    const bv = document.getElementById('btnVel'); if (bv) bv.textContent = `⏩ Velocidad ×${vel}`;
    const b3 = document.getElementById('btn3d'); if (b3) b3.textContent = `🎥 Jugadas en 3D: ${usar3D ? 'sí' : 'no'}`;
  };
  const avisos = document.getElementById('avisos');
  const aviso = (texto, tipo) => {
    const d = document.createElement('div');
    d.className = 'aviso ' + (tipo || '');
    d.textContent = texto;
    avisos.appendChild(d);
    while (avisos.children.length > 3) avisos.firstChild.remove();
    setTimeout(() => d.classList.add('sale'), 3000);
    setTimeout(() => d.remove(), 3500);
  };

  const factores = { ...p.factores, tensionExtra: perfil.amenaza ? 15 : 0 };
  if (perfil.amenaza) { perfil.amenaza = null; G.guardar(perfil); }
  partido = new Partido({
    local: p.L, visitante: p.V, factores, textos: D.momentos,
    trato: p.respuesta === 'aceptar' ? p.oferta.peticion : null,
  }, {
    aviso,
    decision: (m) => {
      panel.classList.add('activo');
      const tratoTxt = m.trato ? `<div class="trato">💰 Te pidieron: ${esc(p.oferta.peticionTexto)}</div>` : '';
      panel.innerHTML = `
        <div class="dec-cab"><span class="dec-tipo">⚑ ${esc(D.momentos[m.tipo].titulo)}</span><span class="dec-min">${m.minuto}'</span></div>
        <div class="temporizador"><i id="tbar"></i></div>
        ${tratoTxt}
        <ul class="pistas">${m.textos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="vision ${m.vistoClaro ? 'ok' : 'ko'}">${m.vistoClaro ? '👁️ Buena visión' : '🙈 Visión dudosa'} · estás a ${m.distancia} m de la jugada</div>
        <div class="opciones">${m.opciones.map(([id, txt]) => `<button class="btn opcion" data-a="decidir" data-op="${id}">${txt}</button>`).join('')}</div>
        ${D.momentos[m.tipo].criterios ? `<details class="criterios"><summary>❓ Criterios del reglamento</summary><ul>${D.momentos[m.tipo].criterios.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
        <button class="btn sec ancho" data-a="repe">🔁 Ver repetición (×0,5)</button>`;
      if (window.innerWidth < 1000) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    fin: (res) => {
      resumen = res;
      aviso('🏁 Final del partido', 'info');
      setTimeout(() => pInforme(), 1400);
    },
  });

  const campo = new Campo(document.getElementById('cv'));
  const lz2d = document.getElementById('lz2d');
  let visor = null;
  if (Visor3D) {
    try {
      visor = new Visor3D(document.getElementById('v3'), {
        partido, factores,
        desenfoque: () => (partido.ind.fisico < 0.45 ? (0.45 - partido.ind.fisico) * 6 : 0),
      });
      visor.mostrar(false);
    } catch (err) { console.warn('No se pudo crear la vista 3D:', err); visor = null; }
  }
  const EN_JUGADA = new Set(['intro', 'jugada', 'decision', 'repeticion']);
  const elMin = document.getElementById('min'), elGL = document.getElementById('gl'), elGV = document.getElementById('gv');
  const bars = document.querySelectorAll('.indicadores .barra i');
  let ultimo = performance.now(), raf = 0, vivo = true;
  const bucle = (ahora) => {
    if (!vivo) return;
    const dt = (ahora - ultimo) / 1000; ultimo = ahora;
    const pasos = partido.estado === 'juego' ? vel : 1;
    for (let k = 0; k < pasos; k++) partido.update(dt);
    const en3D = visor && usar3D && EN_JUGADA.has(partido.estado);
    if (en3D) {
      const m = partido.actual, directo = partido.estado === 'intro' || partido.estado === 'jugada';
      if (visor.m !== m) { visor.usarCamara('arbitro'); visor.cargar(m, directo ? 'vivo' : 'analisis'); }
      else if (!directo && visor.modo === 'vivo') visor.cargar(m, 'analisis');
    }
    if (visor && visor.visible !== !!en3D) { visor.mostrar(!!en3D); lz2d.style.display = en3D ? 'none' : ''; }
    if (!en3D) campo.dibujar(partido.vista());
    const mm = Math.floor(partido.min);
    elMin.textContent = mm >= 90 ? `90+${Math.min(partido.anadido, mm - 89)}'` : `${mm + 1}'`;
    elGL.textContent = partido.marcador.L; elGV.textContent = partido.marcador.V;
    bars[0].style.width = partido.ind.autoridad + '%';
    bars[1].style.width = partido.ind.fisico * 100 + '%';
    bars[2].style.width = partido.ind.tension + '%';
    const tb = document.getElementById('tbar');
    if (tb && partido.tiempoTotal) tb.style.width = Math.max(0, partido.restante / partido.tiempoTotal * 100) + '%';
    // si se agotó el tiempo de decisión, retirar el panel de opciones
    if (panel.classList.contains('activo') && partido.estado !== 'decision' && partido.estado !== 'repeticion') mostrarEspera();
    if (partido.estado !== 'fin') raf = requestAnimationFrame(bucle);
  };
  raf = requestAnimationFrame(bucle);
  limpiar.push(() => { vivo = false; cancelAnimationFrame(raf); campo.destruir(); if (visor) visor.destruir(); });
}

// ---------------- Informe ----------------
function comentario(n) {
  if (n >= 9) return 'Actuación de élite. Has leído el partido a la perfección.';
  if (n >= 7.5) return 'Muy buen arbitraje. Pocas dudas y buen control del partido.';
  if (n >= 6) return 'Arbitraje correcto, con algunos errores puntuales.';
  if (n >= 4) return 'Partido flojo. Has cometido errores que han influido en el juego.';
  return 'Actuación muy deficiente. La federación tomará nota.';
}
const etiquetaOp = (tipo, id) => (OPCIONES[tipo].find((o) => o[0] === id) || [id, id])[1];

function pInforme() {
  const r = resumen, p = prox;
  const items = r.historial.map((m, k) => {
    const ic = m.puntos >= 0.9 ? ['✔', 'ok'] : m.puntos >= 0.4 ? ['≈', 'medio'] : ['✘', 'ko'];
    const T = D.momentos[m.tipo];
    const real = rellenar(pick(T.claro[m.verdad]), m.textosVars);
    const extra = m.tipo === 'fuera' ? ` Margen real: ${String(m.margen).replace('.', ',')} m. El asistente ${m.bandera === (m.verdad === 'fuera') ? 'acertó' : 'se equivocó'}.` : '';
    return `<li class="momento ${ic[1]}">
      <div class="m-cab"><span class="m-icono">${ic[0]}</span><b>${m.minuto}' · ${NOMBRE_TIPO[m.tipo]}</b>${m.trato ? '<span class="chip-trato">💰 trato</span>' : ''}${m.tarde ? '<span class="chip-tarde">⏱️ tarde</span>' : ''}</div>
      <div class="m-dec">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b>${m.puntos < 0.9 ? ` · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>` : ''}</div>
      <div class="m-real">${esc(real)}${extra}</div>
      ${m.guion.contacto?.texto ? `<div class="m-clave">🎯 ${esc(m.guion.contacto.texto)}</div>` : ''}
      <button class="btn sec peq" data-a="repe" data-i="${k}">🔁 Repetición</button>
    </li>`;
  }).join('');
  const goles = r.goles.map((g) => `${g.min}' ${esc(g.nombre)} (${esc((g.eq === 'L' ? p.L : p.V).corto)})`).join(' · ') || 'Sin goles';
  pantalla(`
  <section class="tarjeta informe">
    <div class="sutil">Informe del evaluador · Jornada ${perfil.jornada}</div>
    <div class="final-marcador">${escudo(p.L)} <b>${esc(p.L.corto)} ${r.marcador.L} - ${r.marcador.V} ${esc(p.V.corto)}</b> ${escudo(p.V)}</div>
    <div class="sutil peq centro">${goles}</div>
    <div class="nota-grande ${claseNota(r.nota)}">${fmtNota(r.nota)}</div>
    <p class="centro">${comentario(r.nota)}</p>
    <div class="cifras cuatro">
      <div><b class="buena">${r.aciertos}</b><span>aciertos</span></div>
      <div><b class="media">${r.parciales}</b><span>dudosas</span></div>
      <div><b class="mala">${r.errores}</b><span>errores</span></div>
      <div><b class="tarjetas-num">${r.tarjetas.amarillas}<i class="tj am"></i> ${r.tarjetas.rojas}<i class="tj ro"></i></b><span>tarjetas</span></div>
    </div>
    <div class="medidor"><span>Autoridad final</span>${barra(r.ind.autoridad, 'azul')}<b>${Math.round(r.ind.autoridad)}</b></div>
    <div class="medidor"><span>Físico final</span>${barra(r.ind.fisico * 100, 'verde')}<b>${Math.round(r.ind.fisico * 100)}</b></div>
  </section>
  <section class="tarjeta">
    <h3>Jugada a jugada</h3>
    <ol class="momentos">${items}</ol>
  </section>
  <div class="barra-accion"><button class="btn primario ancho" data-a="seguir">Ver consecuencias</button></div>`, {
    repe: (b) => abrirRepeticion(r.historial[+b.dataset.i]),
    seguir: pConsecuencias,
  });
}

function abrirRepeticion(m) {
  if (Visor3D && usar3D) return abrirRepeticion3D(m);
  const cont = document.createElement('div');
  cont.className = 'modal';
  cont.innerHTML = `<div class="caja repe">
    <div class="dec-cab"><span class="dec-tipo">${m.minuto}' · ${NOMBRE_TIPO[m.tipo]}</span></div>
    <div class="lienzo"><canvas></canvas></div>
    <p class="peq">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b> · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>
    ${m.guion.lineaFuera != null ? '<br><span class="sutil">La línea discontinua marca la posición del penúltimo defensor.</span>' : ''}</p>
    <div class="fila"><button class="btn sec" data-r="otra">Ver otra vez</button><button class="btn primario" data-r="cerrar">Cerrar</button></div>
  </div>`;
  document.body.appendChild(cont);
  const campo = new Campo(cont.querySelector('canvas'));
  const dur = m.guion.dur, fT = m.guion.freezeT, pausa = 0.7;
  let inicio = performance.now(), raf = 0;
  const paso = (ahora) => {
    const pt = (ahora - inicio) / 1000 * 0.5;
    let t = pt;
    if (fT != null && pt > fT) t = pt <= fT + pausa ? fT : pt - pausa;
    campo.dibujar(partido.vistaInforme(m, Math.min(t, dur)));
    if (t < dur) raf = requestAnimationFrame(paso);
  };
  raf = requestAnimationFrame(paso);
  cont.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b && e.target !== cont) return;
    if (b && b.dataset.r === 'otra') { cancelAnimationFrame(raf); inicio = performance.now(); raf = requestAnimationFrame(paso); return; }
    cancelAnimationFrame(raf); campo.destruir(); cont.remove();
  });
}

function abrirRepeticion3D(m) {
  const cont = document.createElement('div');
  cont.className = 'modal';
  cont.innerHTML = `<div class="caja repe">
    <div class="dec-cab"><span class="dec-tipo">${m.minuto}' · ${NOMBRE_TIPO[m.tipo]}</span><button class="btn sec peq" data-r="cerrar">Cerrar ✕</button></div>
    <div class="repe-visor"></div>
    <p class="peq">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b> · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>
    ${m.guion.lineaFuera != null ? '<br><span class="sutil">La línea azul marca la posición del penúltimo defensor. Prueba la cámara «Asistente».</span>' : ''}</p>
    <div class="fila"><button class="btn sec" data-r="otra">Ver otra vez</button><button class="btn primario" data-r="cerrar">Cerrar</button></div>
  </div>`;
  document.body.appendChild(cont);
  let visor;
  try {
    visor = new Visor3D(cont.querySelector('.repe-visor'), {
      partido, factores: prox?.factores, conLinea: true,
      camara: m.tipo === 'fuera' ? 'asistente' : m.tipo === 'gol' ? 'porteria' : 'tv',
    });
  } catch (err) { cont.remove(); usar3D = false; return abrirRepeticion(m); }
  visor.cargar(m, 'analisis', 0);
  visor.repetir(0.5);
  cont.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b && e.target !== cont) return;
    if (b && b.dataset.r === 'otra') { visor.repetir(0.5); return; }
    visor.destruir(); cont.remove();
  });
}

// ---------------- Consecuencias ----------------
function pConsecuencias() {
  const res = cerrarPartido(D, perfil, resumen, prox);
  G.guardar(perfil);
  const p = prox;
  prox = null;
  const lineas = res.lineas.map((l) => `<li class="${l.tono}"><span>${l.icono}</span>${esc(l.texto)}</li>`).join('');
  const tits = res.titulares.map((t) => `<article class="titular ${t.cat}"><span class="medio">${esc(t.medio)}</span><h4>${esc(t.texto)}</h4></article>`).join('');
  pantalla(`
  <header class="cabecera"><div><div class="cab-nombre">Después del partido</div><div class="sutil">${esc(p.L.corto)} ${resumen.marcador.L}-${resumen.marcador.V} ${esc(p.V.corto)}</div></div></header>
  <section class="tarjeta"><h3>Lo que ha pasado</h3><ul class="lineas">${lineas}</ul></section>
  <section class="tarjeta"><h3>La prensa</h3><div class="titulares">${tits}</div></section>
  <section class="tarjeta">
    <div class="medidor"><span>Reputación</span>${barra(perfil.reputacion, 'verde')}<b>${perfil.reputacion}</b></div>
    <div class="medidor"><span>Sospecha</span>${barra(perfil.sospecha, 'roja')}<b>${perfil.sospecha}</b></div>
  </section>
  <div class="barra-accion">
    ${res.final ? `<button class="btn peligro ancho" data-a="final">Continuar…</button>` : `<button class="btn primario ancho" data-a="despacho">Volver al despacho</button>`}
  </div>`, {
    despacho: pDespacho,
    final: () => pFinal(res.final),
  });
}

// ---------------- Final de carrera ----------------
function pFinal(tipo) {
  const p = perfil;
  const esc1 = tipo === 'escandalo';
  pantalla(`
  <section class="tarjeta final ${tipo}">
    <div class="sello">${esc1 ? 'ESCÁNDALO NACIONAL' : 'EXPULSADO DE POR VIDA'}</div>
    <h2>${esc1 ? `El caso ${esc(p.nombre)} sacude el fútbol` : 'Fin de tu carrera arbitral'}</h2>
    <p>${esc1
      ? 'Las investigaciones destapan una red de amaños con tu nombre en el centro. Abres todos los informativos y la federación te expulsa de por vida. Te esperan los tribunales.'
      : 'La federación reúne pruebas suficientes de tus tratos. Te retira la licencia de árbitro para siempre.'}</p>
    <div class="cifras">
      <div><b>${p.partidos}</b><span>partidos</span></div>
      <div><b>${p.notas.length ? fmtNota(media(p)) : '–'}</b><span>nota media</span></div>
      <div><b class="negro">${euros(p.dineroNegro)}</b><span>dinero negro</span></div>
    </div>
    <button class="btn primario ancho" data-a="nueva">Empezar una nueva carrera</button>
  </section>`, {
    nueva: () => { G.borrar(); perfil = null; pNuevo(); },
  });
}

iniciar();
