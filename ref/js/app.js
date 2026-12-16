// Pantallas e interfaz del juego.
import { Partido, NOMBRE_TIPO, OPCIONES } from './motor.js';
import { Campo } from './campo.js';
import * as G from './guardado.js';
import { generarOferta, cerrarPartido, ICONO_EMISOR, NOMBRE_EMISOR } from './sobornos.js';
import * as K from './carrera.js';
import * as M from './mundo.js';
import * as Copa from './copa.js';
import * as Int from './internacional.js';
import * as H from './historia.js';
import * as MJ from './modoJugador.js';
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
const barraInt = (p) => (p.insignia && p.repInt != null ? `<div class="medidor"><span>🌐 Comité Continental</span>${barra(p.repInt, 'azul')}<b>${p.repInt}</b></div>` : '');
const escudo = (eq) => `<span class="escudo" style="--c1:${eq.colores[0]};--c2:${eq.colores[1]}">${esc(eq.abrev)}</span>`;

// ---------------- Arranque ----------------
async function iniciar() {
  try {
    const rutas = { carrera: 'data/carrera.json', paises: 'data/paises.json', selecciones: 'data/selecciones.json', competiciones: 'data/competiciones.json', momentos: 'data/momentos.json', sobornos: 'data/sobornos.json', prensa: 'data/prensa.json', redes: 'data/redes.json', presiones: 'data/presiones.json', historia: 'data/historia.json', jugador: 'data/jugador.json' };
    D = {};
    const leer = async (r) => {
      const res = await fetch(r, { cache: 'no-cache' });
      if (!res.ok) throw new Error(r);
      return res.json();
    };
    for (const [k, r] of Object.entries(rutas)) D[k] = await leer(r);
    D.paises = D.paises.paises;
    D.selecciones = D.selecciones.selecciones;
    D.ligas = {};
    const ids = [...new Set(D.paises.flatMap((pa) => pa.categorias.map((c) => c.liga)))];
    const ligas = await Promise.all(ids.map((id) => leer(`data/${id}.json`)));
    ids.forEach((id, k) => { D.ligas[id] = ligas[k]; });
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
  MJ.init({ pantalla, abrirModal, D, esc, pInicio, G, limpiar: (f) => limpiar.push(f) });
  pInicio();
}

// País, categoría y liga en las que está el árbitro ahora mismo.
// Cada país tiene sus propias categorías (Ibérica empieza en Regional; el resto, en Segunda).
const paisDe = (id) => D.paises.find((x) => x.id === id) || D.paises[0];
const crCache = {};
function CRde(id) {
  const pa = paisDe(id);
  return (crCache[pa.id] ??= {
    ...D.carrera, categoriaInicial: pa.categoriaInicial,
    // la categoría más baja del país no tiene descenso
    categorias: pa.categorias.map((pc, k) => ({ ...K.categoria(D.carrera, pc.id), liga: pc.liga, ...(k === 0 ? { descenso: null } : {}) })),
  });
}
const pais = () => paisDe(perfil.pais);
const CR = () => CRde(perfil.pais);
const cat = () => K.categoria(CR(), perfil.categoria);
const liga = () => D.ligas[cat().liga];
const minTxt = (x) => (/^\d/.test(String(x)) ? `${x}'` : String(x));
const NOMBRE_MITAD = { 1: '1.ª parte', 2: '2.ª parte', 3: 'prórroga' };
// Cierra la temporada y apunta el país en el historial
function cerrarTemp() {
  const r = K.cerrarTemporada(perfil, CR());
  if (perfil.temporadas[0]) perfil.temporadas[0].pais = perfil.pais;
  return r;
}

// El próximo partido se guarda en la partida (solo los identificadores de los equipos)
function guardarProx() {
  perfil.prox = prox ? { liga: prox.liga, ligaV: prox.ligaV, L: prox.L.id, V: prox.V.id, derbi: prox.derbi, factores: prox.factores, oferta: prox.oferta, respuesta: prox.respuesta, copa: prox.copa || null, sede: prox.sede || null, tieneVAR: prox.tieneVAR, internacional: !!prox.internacional, torneo: !!prox.torneo, estilo: prox.estilo || null, llamada: prox.llamada ?? null } : null;
  G.guardar(perfil);
}
// Partido especial designado esta semana: copa nacional, Copa Continental o torneo de selecciones
const designado = () => (Int.torneoActivo(perfil) ? (Int.cruceTorneo(perfil) ? 'torneo' : null) : Copa.cruceDesignado(perfil) ? 'copa' : Int.cruceDesignadoCC(perfil) ? 'cc' : null);
const tipoProx = (x) => (!x?.copa ? null : x.copa.tipo || 'copa');
function cargarProx() {
  const s = perfil.prox;
  if (!s) return null;
  if (tipoProx(s) !== designado()) return null;
  if (!s.copa && s.liga !== cat().liga) return null;
  const L = Int.buscarEquipo(D, s.liga, s.L), V = Int.buscarEquipo(D, s.ligaV || s.liga, s.V);
  return L && V ? { ...s, L, V } : null;
}
function asegurarProx() {
  if (!Int.torneoActivo(perfil)) {
    Copa.ponerAlDia(D, perfil, pais());
    Copa.ofrecerDesignacion(D, perfil);
    Int.ponerAlDiaCC(D, perfil);
    Int.ofrecerCC(D, perfil);
  }
  if (prox && tipoProx(prox) !== designado()) prox = null;
  if (!prox) prox = cargarProx();
  if (!prox) { prox = generarProximo(); if (!prox.internacional) M.generarPresion(D, perfil, prox); }
  guardarProx();
  return prox;
}
const LIGA_SELECCIONES = { id: 'selecciones', nombre: 'Selecciones', derbis: [], aforo: 'grande', tieneVAR: true };
const ligaObj = (id) => (id === 'selecciones' ? LIGA_SELECCIONES : D.ligas[id]);

// Ventana emergente dentro de la página (el entorno no permite alert/confirm)
function abrirModal(html, alPulsar, clase = '') {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="caja ${clase}">${html}</div>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b && e.target !== m) return;
    m.remove();
    if (b && alPulsar) alPulsar(b.dataset.c, b);
  });
  limpiar.push(() => m.remove());
  return m;
}

// ---------------- Portada ----------------
function prepararPerfil(p) {
  if (!p) return null;
  if ((p.version || 1) < 2) K.migrar(p, D.carrera);
  if ((p.version || 1) < 3) M.asegurarMundo(p);
  if (!p.pais) p.pais = 'iberica';
  Int.asegurar(p);
  return p;
}
const lineaPerfil = (p) => `${esc(paisDe(p.pais).nombre)} · ${esc(K.categoria(CRde(p.pais), p.categoria).nombre)} · Temporada ${p.temporada} · Jornada ${p.jornada}`;
function pInicio() {
  const pt = prepararPerfil(G.cargarDe('temporada'));
  const ph = prepararPerfil(G.cargarDe('historia'));
  const pj = MJ.partida();
  if (ph && !H.esHistoria(ph)) { ph.modo = 'historia'; ph.historia = H.crear(); }
  perfil = null;
  prox = null;
  const capH = ph && ph.historia.fase === 'carrera' ? D.historia.capitulos.find((c) => c.n === ph.historia.capitulo) : null;
  pantalla(`
  <section class="portada">
    <div class="tarjetas-deco"><span class="t-am"></span><span class="t-ro"></span></div>
    <h1>FUT<span>·</span>SIMULATOR</h1>
    <p class="lema">Vive el fútbol desde dentro</p>
    <p class="intro">Pita en campos de tierra hasta llegar a la élite… o sal del barrio con unas botas viejas y conviértete en estrella. Tres modos, decisiones que cuentan y partidos en 3D.</p>
    <div class="modos">
      <article class="modo">
        <h3>🏟️ Árbitro · temporada</h3>
        <p class="sutil peq">Elige país y haz carrera temporada a temporada: ligas, copas, presiones y sobornos.</p>
        <div class="acciones">
          ${pt ? `<button class="btn primario" data-a="continuar">Continuar · ${esc(pt.nombre)}</button>
                  <button class="btn" data-a="nueva">Nueva carrera</button>`
               : '<button class="btn primario" data-a="nueva">Empezar carrera</button>'}
        </div>
        ${pt ? `<p class="sutil peq">${lineaPerfil(pt)}</p>` : ''}
      </article>
      <article class="modo historia">
        <h3>📖 Árbitro · historia</h3>
        <p class="sutil peq">Desde la academia de árbitros hasta la final de un Mundial: un mentor, un rival, decisiones que cuentan y llamadas antes de los grandes partidos.</p>
        <div class="acciones">
          ${ph ? `<button class="btn primario" data-a="continuarH">Continuar · ${esc(ph.nombre)}</button>
                  <button class="btn" data-a="nuevaH">Nueva historia</button>`
               : '<button class="btn primario" data-a="nuevaH">Empezar historia</button>'}
        </div>
        ${ph ? `<p class="sutil peq">${ph.historia.fase === 'academia' ? '🎓 En la Academia de Árbitros' : `${capH ? `Capítulo ${capH.n}: ${esc(capH.titulo)}` : 'Historia completada'} · ${lineaPerfil(ph)}`}</p>` : ''}
      </article>
      <article class="modo jugador">
        <h3>⚽ Jugador · historia <span class="nuevo">Nuevo</span></h3>
        <p class="sutil peq">Del campo de tierra del barrio a las grandes noches. Escenas de película, decisiones con tu familia y tus amigos, y partidos en 3D en los que tú decides cada jugada.</p>
        <div class="acciones">
          ${pj ? `<button class="btn primario" data-a="continuarJ">Continuar · ${esc(pj.nombre)}</button>
                  <button class="btn" data-a="nuevaJ">Nueva historia</button>`
               : '<button class="btn primario" data-a="nuevaJ">Empezar historia</button>'}
        </div>
        ${pj ? `<p class="sutil peq">${MJ.resumenPortada(pj)}</p>` : ''}
      </article>
    </div>
    <p class="version">Entrega B2 · Capítulo 3 y partidos realistas · versión de prueba</p>
  </section>`, {
    continuar: () => {
      G.usarRanura('temporada'); perfil = pt; G.guardar(perfil);
      perfil.estado === 'expulsado' ? pFinal(perfil.sobornosAceptados >= 3 ? 'escandalo' : 'expulsion') : pDespacho();
    },
    nueva: () => {
      G.usarRanura('temporada');
      if (!pt) return pNuevo();
      abrirModal(`<h3>¿Empezar de cero?</h3><p>Se borrará la carrera de ${esc(pt.nombre)} del Modo temporada. Tu historia no se toca.</p>
        <div class="fila"><button class="btn sec" data-c="no">Cancelar</button><button class="btn peligro" data-c="si">Borrar y empezar</button></div>`,
      (c) => { if (c === 'si') pNuevo(); });
    },
    continuarJ: () => MJ.continuar(pj),
    nuevaJ: () => MJ.nueva(),
    continuarH: () => { G.usarRanura('historia'); perfil = ph; G.guardar(perfil); irHistoria(); },
    nuevaH: () => {
      G.usarRanura('historia');
      if (!ph) return pNuevaHistoria();
      abrirModal(`<h3>¿Empezar otra historia?</h3><p>Se borrará la historia de ${esc(ph.nombre)}. Tu carrera del Modo temporada no se toca.</p>
        <div class="fila"><button class="btn sec" data-c="no">Cancelar</button><button class="btn peligro" data-c="si">Borrar y empezar</button></div>`,
      (c) => { if (c === 'si') pNuevaHistoria(); });
    },
  });
}

const ESTILO_TXT = (e) => {
  const t = [];
  if ((e.tension || 0) >= 8) t.push('🔥 Ambiente muy caliente');
  else if ((e.tension || 0) <= -5) t.push('🧊 Ambiente tranquilo');
  if (e.tanganas) t.push('🥊 Tanganas frecuentes');
  if (e.ventaja) t.push('▶️ Mucha ley de la ventaja');
  if ((e.pesos?.penalti?.simulacion || 0) >= 24) t.push('🎭 Muchas simulaciones');
  if ((e.pesos?.penalti?.simulacion || 99) <= 10) t.push('💪 Pocas simulaciones');
  if ((e.pesos?.protesta?.insulto || 0) >= 55) t.push('🗣️ Protestas constantes');
  if ((e.pesos?.protesta?.insulto || 99) <= 30) t.push('🤐 Protestan poco');
  return t;
};
let paisElegido = 'iberica';
function pNuevo() {
  const tarjetas = D.paises.map((pa) => {
    const c0 = K.categoria(CRde(pa.id), pa.categoriaInicial);
    return `<button class="pais ${pa.id === paisElegido ? 'elegido' : ''}" data-a="pais" data-p="${pa.id}" style="--c1:${pa.colores[0]};--c2:${pa.colores[1]}">
      <span class="bandera"></span>
      <b>${esc(pa.nombre)}</b>
      <span class="peq">${esc(pa.desc)}</span>
      <span class="chips">${ESTILO_TXT(pa.estilo).map((t) => `<i>${t}</i>`).join('')}</span>
      <span class="sutil peq">Empiezas en ${esc(c0.nombre)} · ${esc(pa.copa.nombre)}</span>
    </button>`;
  }).join('');
  const pa = paisDe(paisElegido), c0 = K.categoria(CRde(pa.id), pa.categoriaInicial);
  pantalla(`
  <section class="tarjeta">
    <h2>Tu ficha de árbitro</h2>
    <label class="campo-texto">Nombre o apellido arbitral
      <input id="nombre" maxlength="24" placeholder="Ej.: Martínez Ruiz" autocomplete="off" value="${esc(nombreTmp)}">
    </label>
    <h3>¿En qué país quieres empezar?</h3>
    <div class="paises">${tarjetas}</div>
    <p class="sutil">Con ${esc(pa.nombre)} empiezas en ${esc(c0.nombre)} (${esc(D.ligas[c0.liga].nombre)}). ${pa.categoriaInicial === 'regional' ? 'Es el camino más largo, pero el más tranquilo para aprender.' : 'Empiezas más arriba y cobras más, pero con más presión desde el primer día.'}</p>
    <button class="btn primario ancho" data-a="crear">Firmar con la federación de ${esc(pa.nombre)}</button>
    <button class="btn sec ancho" data-a="volver">Volver</button>
  </section>`, {
    crear: () => {
      const n = document.getElementById('nombre').value.trim() || 'Árbitro';
      G.borrar();
      perfil = M.asegurarMundo(K.prepararNuevo(G.perfilNuevo(n), CRde(paisElegido)));
      perfil.pais = paisElegido;
      Int.asegurar(perfil);
      nombreTmp = '';
      G.guardar(perfil);
      prox = null;
      pestana = 'semana';
      mensaje = null;
      pDespacho();
    },
    pais: (b) => { nombreTmp = document.getElementById('nombre').value; paisElegido = b.dataset.p; const y = window.scrollY; pNuevo(); window.scrollTo(0, y); },
    volver: pInicio,
  });
  if (!nombreTmp) document.getElementById('nombre').focus();
}
let nombreTmp = '';

// ================= Modo historia =================
function irHistoria() {
  if (perfil.estado === 'expulsado') return pFinal(perfil.sobornosAceptados >= 3 ? 'escandalo' : 'expulsion');
  if (perfil.historia.fase === 'academia') return pAcademia();
  pestana = 'semana'; mensaje = null;
  pDespacho();
}
let nombreH = '';
function pNuevaHistoria() {
  const P = D.historia.personajes;
  pantalla(`
  <section class="tarjeta estrecha historia-intro">
    <div class="sutil">Modo historia</div>
    <h2>📖 Tu historia empieza aquí</h2>
    <p>Tienes veinte años, un silbato prestado y una plaza en la <b>Academia Nacional de Árbitros</b>. Allí conocerás a ${esc(P.mentor.nombre)}, el instructor que puede cambiarte la vida, y a ${esc(P.rival.nombre)}, el compañero que querrá ganarte en todo.</p>
    <p class="sutil">Supera las pruebas, elige el país donde empezar y llega, capítulo a capítulo, hasta la final de la Copa del Mundo. Lo que digas y lo que hagas tendrá consecuencias.</p>
    <label class="campo-texto">Nombre o apellido arbitral
      <input id="nombre" maxlength="24" placeholder="Ej.: Martínez Ruiz" autocomplete="off" value="${esc(nombreH)}">
    </label>
    <button class="btn primario ancho" data-a="crear">🎓 Entrar en la Academia</button>
    <button class="btn sec ancho" data-a="volver">Volver</button>
  </section>`, {
    crear: () => {
      const n = document.getElementById('nombre').value.trim() || 'Árbitro';
      G.usarRanura('historia');
      G.borrar();
      perfil = M.asegurarMundo(K.prepararNuevo(G.perfilNuevo(n), CRde('iberica')));
      perfil.pais = 'iberica';
      perfil.modo = 'historia';
      perfil.historia = H.crear();
      Int.asegurar(perfil);
      nombreH = '';
      G.guardar(perfil);
      prox = null; pestana = 'semana'; mensaje = null;
      pAcademia();
    },
    volver: pInicio,
  });
  document.getElementById('nombre').focus();
}

// Burbuja de diálogo
function burbuja(quien, txt, extra) {
  const pj = H.personaje(D, perfil, quien);
  const t = esc(H.texto(D, perfil, txt, extra));
  if (quien === 'narrador') return `<p class="narra">${t}</p>`;
  return `<div class="dialogo ${quien === 'tu' ? 'yo' : ''}" style="--pc:${pj.color}">
    <span class="avatar">${pj.icono}</span>
    <div><b>${esc(pj.nombre)}</b>${pj.rol ? ` <span class="rol">${esc(pj.rol)}</span>` : ''}<p>${t}</p></div>
  </div>`;
}
/** Escena con diálogo y, si las hay, opciones. Al terminar llama a alFin. */
function pEscena(id, extra, alFin) {
  const E = H.escena(D, id);
  if (!E) { H.terminar(perfil, id); G.guardar(perfil); return alFin(); }
  const lineas = E.lineas.map(([q, t]) => burbuja(q, t, extra)).join('');
  const ops = E.opciones || [];
  const fin = (elegida) => {
    const efectos = elegida ? H.aplicar(D, perfil, elegida.efectos) : [];
    H.terminar(perfil, id);
    G.guardar(perfil);
    const resp = elegida ? `${burbuja('tu', elegida.texto, extra)}${burbuja(elegida.respuesta[0], elegida.respuesta[1], extra)}` : '';
    const cierre = (E.cierre || []).map(([q, t]) => burbuja(q, t, extra)).join('');
    if (!resp && !cierre) return alFin();
    document.getElementById('escena-ops').innerHTML = `${resp}${cierre}
      ${efectos.length ? `<ul class="lineas efectos">${efectos.map((l) => `<li class="${l.tono}"><span>${l.icono}</span>${esc(l.texto)}</li>`).join('')}</ul>` : ''}
      <button class="btn primario ancho" data-a="seguir">Continuar</button>`;
  };
  pantalla(`
  <section class="tarjeta estrecha escena">
    <div class="sutil escena-tit">${esc(H.texto(D, perfil, E.titulo || '', extra))}</div>
    <div class="conversacion">${lineas}</div>
    <div id="escena-ops">
      ${ops.length ? `<div class="lista-hab">${ops.map((o, k) => `<button class="btn opcion" data-a="op" data-k="${k}">${esc(H.texto(D, perfil, o.texto, extra))}</button>`).join('')}</div>`
        : '<button class="btn primario ancho" data-a="nada">Continuar</button>'}
    </div>
  </section>`, {
    op: (b) => fin(ops[+b.dataset.k]),
    nada: () => fin(null),
    seguir: alFin,
  });
  window.scrollTo(0, 0);
}
// Escenas pendientes de la historia (capítulos y eventos)
function siguienteEscena(alFin) {
  const x = H.pendiente(perfil);
  if (!x) return alFin();
  pEscena(x.id, x.extra, () => siguienteEscena(alFin));
}

// ---------- Academia ----------
function pAcademia() {
  const a = perfil.historia.acad;
  const ir = (paso) => { a.paso = paso; G.guardar(perfil); pAcademia(); };
  switch (a.paso) {
    case 'llegada': return pEscena('acad_llegada', null, () => ir('fisica'));
    case 'fisica': return pPruebaFisica();
    case 'reglas': return pEscena('acad_reglas', null, () => ir('examen'));
    case 'examen': return pExamen();
    case 'practica': return pEscena('acad_practica', null, () => ir('partido'));
    case 'partido': return pPartidoPractica();
    case 'graduacion': {
      const ex = { notaAcademia: fmtNota(a.nota), notaRival: fmtNota(a.notaRival), comparaRival: H.compararRival(a) };
      return pEscena('acad_graduacion', ex, () => ir('pais'));
    }
    case 'pais': return pOfertasAcademia();
    case 'despedida': return pEscena('acad_despedida', null, () => {
      H.empezarCarrera(D, perfil);
      G.guardar(perfil);
      pestana = 'historia'; mensaje = null;
      pDespacho();
    });
    default: return pDespacho();
  }
}
function cabAcademia(paso, titulo) {
  const pasos = [['fisica', '🏃 Físico'], ['examen', '📘 Reglas'], ['partido', '🟨 Práctica']];
  const i = pasos.findIndex((x) => x[0] === paso);
  return `<header class="cabecera"><div><div class="cab-nombre">🎓 Academia de Árbitros</div><div class="sutil">${esc(titulo)}</div></div><button class="btn sec peq" data-a="inicio">Salir</button></header>
  <div class="pasos-acad">${pasos.map(([, t], k) => `<span class="${k < i ? 'hecho' : k === i ? 'actual' : ''}">${t}</span>`).join('')}</div>`;
}
function pPruebaFisica() {
  const a = perfil.historia.acad, R = D.historia.academia.fisica.rondas;
  let ronda = 0, aciertos = 0, zona = 0, ancho = 0, vel = 0, t0 = 0, raf = 0, vivo = true, esperando = false;
  pantalla(`${cabAcademia('fisica', 'Prueba 1 de 3 · Test de recuperación')}
  <section class="tarjeta estrecha">
    <h3>🏃 Test de recuperación</h3>
    <p>${esc(D.historia.personajes.mentor.nombre)} mide tu ritmo con el cronómetro. Pulsa <b>¡Ahora!</b> justo cuando el marcador esté dentro de la <b class="buena">zona verde</b>. Cada serie es más rápida y la zona, más estrecha.</p>
    <div class="test-fisico"><div class="zona" id="zona"></div><div class="marca" id="marca"></div></div>
    <p class="centro" id="fis-estado">Serie 1 de ${R}</p>
    <div class="series" id="series">${Array.from({ length: R }, () => '<i></i>').join('')}</div>
    <button class="btn primario ancho" data-a="ya" id="btnYa">¡Ahora!</button>
  </section>`, {
    inicio: pInicio,
    ya: () => {
      if (esperando) return;
      const pos = posicion(performance.now());
      const ok = Math.abs(pos - zona) <= ancho / 2;
      if (ok) aciertos++;
      document.querySelectorAll('#series i')[ronda].className = ok ? 'ok' : 'ko';
      document.getElementById('fis-estado').textContent = ok ? '✔ ¡Bien!' : '✘ Fuera de la zona';
      ronda++;
      esperando = true;
      if (ronda >= R) return setTimeout(terminar, 700);
      setTimeout(() => { esperando = false; nueva(); }, 700);
    },
  });
  const elZ = document.getElementById('zona'), elM = document.getElementById('marca');
  const posicion = (ahora) => (Math.sin((ahora - t0) / 1000 * vel) + 1) * 50;
  function nueva() {
    ancho = 30 - ronda * 3;
    zona = ancho / 2 + Math.random() * (100 - ancho);
    vel = 1.7 + ronda * 0.35;
    t0 = performance.now() - Math.random() * 3000;
    elZ.style.left = `${zona - ancho / 2}%`; elZ.style.width = `${ancho}%`;
    document.getElementById('fis-estado').textContent = `Serie ${ronda + 1} de ${R}`;
  }
  const bucle = (ahora) => { if (!vivo) return; elM.style.left = `${posicion(ahora)}%`; raf = requestAnimationFrame(bucle); };
  function terminar() {
    vivo = false; cancelAnimationFrame(raf);
    a.fisica = Math.round(Math.max(3, aciertos / R * 10) * 10) / 10;
    a.paso = 'reglas';
    G.guardar(perfil);
    const com = a.fisica >= 8 ? '«Pulmones de atleta. Así da gusto.»' : a.fisica >= 5.5 ? '«Correcto. Hay margen, pero llegas.»' : '«Te ha faltado aire. Habrá que trabajarlo.»';
    pantalla(`${cabAcademia('fisica', 'Prueba 1 de 3 · Resultado')}
    <section class="tarjeta estrecha centro">
      <h3>🏃 Test de recuperación</h3>
      <div class="nota-grande ${claseNota(a.fisica)}">${fmtNota(a.fisica)}</div>
      <p>${aciertos} de ${R} series dentro de la zona.</p>
      ${burbuja('mentor', com)}
      <button class="btn primario ancho" data-a="seguir">Continuar</button>
    </section>`, { inicio: pInicio, seguir: pAcademia });
  }
  nueva();
  raf = requestAnimationFrame(bucle);
  limpiar.push(() => { vivo = false; cancelAnimationFrame(raf); });
}
function pExamen() {
  const a = perfil.historia.acad;
  const preguntas = shuffle(D.historia.academia.examen).slice(0, 6);
  let k = 0, bien = 0;
  const mostrar = () => {
    const q = preguntas[k];
    pantalla(`${cabAcademia('examen', `Prueba 2 de 3 · Pregunta ${k + 1} de ${preguntas.length}`)}
    <section class="tarjeta estrecha examen">
      <h3>📘 Examen de reglas</h3>
      <p class="pregunta-prensa">${esc(q.texto)}</p>
      <div class="lista-hab" id="ops">${q.opciones.map((o, i) => `<button class="btn opcion" data-a="resp" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <div id="fb"></div>
    </section>`, {
      inicio: pInicio,
      resp: (b) => {
        const i = +b.dataset.i, ok = i === q.correcta;
        if (ok) bien++;
        document.querySelectorAll('#ops button').forEach((x, j) => { x.disabled = true; if (j === q.correcta) x.classList.add('correcta'); else if (j === i) x.classList.add('incorrecta'); });
        document.getElementById('fb').innerHTML = `<p class="${ok ? 'buena' : 'mala'}"><b>${ok ? '✔ Correcto.' : '✘ Incorrecto.'}</b> ${esc(q.explicacion)}</p>
          <button class="btn primario ancho" data-a="sig">${k + 1 < preguntas.length ? 'Siguiente pregunta' : 'Ver nota'}</button>`;
      },
      sig: () => { k++; if (k < preguntas.length) return mostrar(); fin(); },
    });
  };
  const fin = () => {
    a.reglas = Math.round(bien / preguntas.length * 100) / 10;
    a.paso = 'practica';
    G.guardar(perfil);
    const com = a.reglas >= 8 ? '«Te sabes el reglamento mejor que yo. Casi.»' : a.reglas >= 5 ? '«Aprobado. Repasa los fallos esta noche.»' : '«Así no se sale al campo. Tendrás que estudiar más.»';
    pantalla(`${cabAcademia('examen', 'Prueba 2 de 3 · Resultado')}
    <section class="tarjeta estrecha centro">
      <h3>📘 Examen de reglas</h3>
      <div class="nota-grande ${claseNota(a.reglas)}">${fmtNota(a.reglas)}</div>
      <p>${bien} de ${preguntas.length} respuestas correctas.</p>
      ${burbuja('mentor', com)}
      <button class="btn primario ancho" data-a="seguir">Continuar</button>
    </section>`, { inicio: pInicio, seguir: pAcademia });
  };
  mostrar();
}
function pPartidoPractica() {
  const lg = D.ligas[D.paises[0].categorias[0].liga];
  const [a, b] = shuffle(lg.equipos).slice(0, 2);
  const juvenil = (e) => ({ ...e, nombre: `Juvenil ${e.corto}`, corto: `Juv. ${e.corto}`.slice(0, 14) });
  prox = {
    practica: true, liga: lg.id, ligaV: lg.id, L: juvenil(a), V: juvenil(b), derbi: null, copa: null, sede: 'Campo de la Academia', tieneVAR: false,
    factores: { clima: 'soleado', horario: '11:00', cesped: 'regular', importancia: 'normal', aforo: 'pequeno', decisivo: false, resentido: [], copa: null },
    oferta: null, respuesta: null,
  };
  pantalla(`${cabAcademia('partido', 'Prueba 3 de 3 · Partido de prácticas')}
  <section class="tarjeta enfrentamiento">
    <div class="equipo">${escudo(prox.L)}<b>${esc(prox.L.nombre)}</b><span class="sutil">Local</span></div>
    <div class="vs">VS</div>
    <div class="equipo">${escudo(prox.V)}<b>${esc(prox.V.nombre)}</b><span class="sutil">Visitante</span></div>
  </section>
  <section class="tarjeta estrecha">
    <p>🏟️ Campo de la Academia · 🕚 11:00 · ☀️ Soleado · 🚫 Sin VAR</p>
    <p class="sutil">Es la prueba que más cuenta. Decide como en un partido de verdad: el evaluador es ${esc(D.historia.personajes.mentor.nombre)}.</p>
    <button class="btn primario ancho" data-a="jugar">Saltar al campo</button>
  </section>`, { inicio: pInicio, jugar: pPartido });
}
function terminarPractica() {
  const a = perfil.historia.acad;
  a.practica = resumen.nota;
  H.cerrarAcademia(D, perfil);
  prox = null;
  G.guardar(perfil);
  pAcademia();
}
function pOfertasAcademia() {
  const a = perfil.historia.acad;
  const tarjetas = a.ofertas.map((id) => {
    const pa = paisDe(id), c0 = K.categoria(CRde(id), pa.categoriaInicial);
    return `<button class="pais" data-a="elegir" data-p="${id}" style="--c1:${pa.colores[0]};--c2:${pa.colores[1]}">
      <span class="bandera"></span><b>${esc(pa.nombre)}</b><span class="peq">${esc(pa.desc)}</span>
      <span class="chips">${ESTILO_TXT(pa.estilo).map((t) => `<i>${t}</i>`).join('')}</span>
      <span class="sutil peq">Empiezas en ${esc(c0.nombre)}</span></button>`;
  }).join('');
  pantalla(`
  <header class="cabecera"><div><div class="cab-nombre">🎓 Graduación</div><div class="sutil">Nota final de la Academia: ${fmtNota(a.nota)}</div></div></header>
  <section class="tarjeta">
    <h3>✉️ Ofertas de trabajo</h3>
    <p>${a.ofertas.length} federaciones quieren contar contigo. ${a.nota >= 7.5 ? 'Con tu nota, te buscan algunas de las ligas más potentes.' : a.nota >= 6 ? 'Una buena nota abre buenas puertas.' : 'Tu nota ha sido justa: toca empezar donde te den una oportunidad.'}</p>
    <div class="paises">${tarjetas}</div>
    <p class="sutil peq">Lo que hiciste en la Academia te acompaña: el test físico mejora tu forma, el examen tu lectura del juego y el partido tu gestión. Tu nota decide cuánto confía en ti la federación al llegar.</p>
  </section>`, {
    elegir: (b) => {
      const pa = paisDe(b.dataset.p);
      abrirModal(`<h3>¿Empezar en ${esc(pa.nombre)}?</h3><p>${esc(pa.desc)}</p>
        <div class="fila"><button class="btn sec" data-c="no">Pensarlo</button><button class="btn primario" data-c="si">Firmar</button></div>`,
      (c) => {
        if (c !== 'si') return;
        H.aplicarAcademia(D, perfil, pa.id);
        perfil.categoria = pa.categoriaInicial;
        perfil.prox = null; prox = null;
        G.guardar(perfil);
        pAcademia();
      });
    },
  });
}

// ---------- Llamada antes de un gran partido ----------
function pLlamada(k) {
  const L = D.historia.llamadas[k], pj = H.personaje(D, perfil, L.quien);
  pantalla(`
  <section class="tarjeta estrecha llamada" style="--pc:${pj.color}">
    <div class="sonando">📞 Llamada entrante</div>
    <div class="llamante"><span class="avatar grande">${pj.icono}</span><b>${esc(pj.nombre)}</b><span class="sutil">${esc(pj.rol)}</span></div>
    <div class="conversacion">${L.lineas.map((t) => burbuja(L.quien, t)).join('')}</div>
    <div class="lista-hab">${L.opciones.map((o, i) => `<button class="btn opcion" data-a="op" data-i="${i}">${esc(H.texto(D, perfil, o.texto))}${o.objetivo ? `<span class="obj">🎯 ${esc(D.historia.objetivos[o.objetivo].texto)}</span>` : ''}</button>`).join('')}</div>
  </section>`, {
    op: (b) => { H.aceptarLlamada(D, perfil, prox, k, +b.dataset.i); guardarProx(); pPrevia(); },
  });
}

// ---------- Pestaña Historia ----------
function tabHistoria() {
  const p = perfil, h = p.historia, P = D.historia.personajes;
  const cap = H.capitulo(D, p);
  const caps = D.historia.capitulos.map((c) => {
    const est = h.completados.includes(c.n) ? 'hecho' : c.n === h.capitulo ? 'actual' : 'bloq';
    return `<li class="${est}"><span>${est === 'hecho' ? '✔' : est === 'actual' ? '▶' : '🔒'}</span><div><b>Capítulo ${c.n}: ${esc(c.titulo)}</b>${est !== 'bloq' ? `<div class="sutil peq">${esc(c.objetivo)}</div>` : ''}</div></li>`;
  }).join('');
  const rels = Object.keys(h.rel).map((k) => `<div class="relacion"><span class="avatar" style="--pc:${P[k].color}">${P[k].icono}</span>
    <div><div class="medidor"><span>${esc(P[k].nombre)}</span>${barra(h.rel[k], h.rel[k] >= 70 ? 'verde' : h.rel[k] <= 30 ? 'roja' : 'azul')}<b>${h.rel[k]}</b></div>
    <div class="sutil peq">${esc(P[k].rol)}. ${esc(D.historia.relaciones[k])}${k === 'agente' ? (h.agenteFirmado ? ' <b class="buena">Has firmado con ella.</b>' : ' Aún no has firmado con ella.') : ''}</div></div></div>`).join('');
  const obj = p.prox ? H.objetivoDe(D, p, prox) : null;
  return `
  <section class="tarjeta capitulo-actual">
    ${cap ? `<div class="sutil">Capítulo ${cap.n} de ${D.historia.capitulos.length}</div><h3>📖 ${esc(cap.titulo)}</h3><p>🎯 <b>Objetivo:</b> ${esc(cap.objetivo)}</p>`
      : '<h3>🏆 Historia completada</h3><p>Has cumplido el sueño. Puedes seguir arbitrando y agrandando tu leyenda.</p>'}
    ${obj ? `<p class="aviso-mini">📞 Objetivo pactado con ${esc(obj.quien)} para el próximo partido: <b>${esc(obj.texto)}</b>.</p>` : ''}
  </section>
  <section class="tarjeta"><h3>Capítulos</h3><ol class="capitulos">${caps}</ol></section>
  <section class="tarjeta"><h3>Relaciones</h3>${rels}</section>
  <section class="tarjeta rival-card">
    <h3>${P.rival.icono} ${esc(P.rival.nombre)}, tu rival</h3>
    <p>${h.rival ? esc(H.estadoRival(D, p)) : '—'}</p>
    ${h.rivalNoticias.length ? `<ul class="lineas">${h.rivalNoticias.map((n) => `<li><span>📰</span>Temporada ${n.temporada}: ${esc(n.texto)}</li>`).join('')}</ul>` : '<p class="sutil peq">Al final de cada temporada sabrás cómo le va.</p>'}
  </section>`;
}

// ---------------- Despacho (centro de la carrera) ----------------
let pestana = 'semana';
let mensaje = null; // resultado de la última acción de la semana
const PESTANAS = [['semana', '📅 Semana'], ['movil', '📱 Móvil'], ['ficha', '🧑‍⚖️ Ficha'], ['dinero', '💶 Dinero'], ['temporada', '🏆 Temporada']];
const NOMBRE_ACCION = { entrenar: '🏋️ Entrenar', descansar: '🛌 Descansar', estudiar: '🎞️ Estudiar vídeo', prensa: '🎙️ Rueda de prensa' };
const fisicoInicial = (p) => Math.round(100 - p.fatiga / 2);

function pDespacho() {
  if (H.revisar(D, perfil).length) G.guardar(perfil);
  if (H.pendiente(perfil)) return siguienteEscena(pDespacho);
  if (Int.torneoActivo(perfil)) return pTorneo();
  const p = perfil, C = CR(), c = cat();
  const hist = H.esHistoria(p);
  if (pestana === 'historia' && !hist) pestana = 'semana';
  const suspendido = p.suspension > 0;
  if (!suspendido) asegurarProx();
  const nPend = M.pendientes(p).length;
  const tabs = (hist ? [...PESTANAS.slice(0, 1), ['historia', '📖 Historia'], ...PESTANAS.slice(1)] : PESTANAS).map(([id, t]) => `<button class="pest ${pestana === id ? 'activa' : ''}" data-a="pest" data-p="${id}">${t}${id === 'movil' && nPend ? ` <span class="globo">${nPend}</span>` : ''}</button>`).join('');
  const contenido = { semana: tabSemana, historia: tabHistoria, movil: tabMovil, ficha: tabFicha, dinero: tabDinero, temporada: tabTemporada }[pestana]();
  const capH = hist ? H.capitulo(D, p) : null;
  const bloqueo = M.bloqueante(p);
  pantalla(`
  <header class="cabecera">
    <div><div class="cab-nombre">${esc(p.nombre)}</div><div class="sutil">${esc(pais().nombre)} · ${esc(c.nombre)} · Temporada ${p.temporada} · Jornada ${p.jornada}/${C.jornadasPorTemporada}</div>${capH ? `<div class="sutil peq cap-mini">📖 Capítulo ${capH.n}: ${esc(capH.titulo)}</div>` : ''}</div>
    <button class="btn sec peq" data-a="inicio">Salir</button>
  </header>
  <nav class="pestanas">${tabs}</nav>
  ${contenido}
  <div class="barra-accion">
    ${bloqueo ? '<button class="btn peligro ancho" data-a="irMovil">⚖️ Responde a la citación de la federación</button>'
      : suspendido
      ? `<button class="btn primario ancho" data-a="sancion">Cumplir jornada de sanción (quedan ${p.suspension})</button>`
      : `<button class="btn primario ancho" data-a="siguiente">${prox?.copa ? `${prox.internacional ? '🌍 Ir al partido internacional' : '🏆 Ir al partido de copa'} · ${esc(prox.copa.nombreRonda)}` : `Ir al partido · Jornada ${p.jornada}`}${K.accionesRestantes(p, C) > 0 ? ` <span class="sutil">(te quedan ${K.accionesRestantes(p, C)} acciones)</span>` : ''}</button>`}
  </div>`, {
    inicio: pInicio,
    pest: (b) => { pestana = b.dataset.p; mensaje = null; pDespacho(); },
    siguiente: () => {
      const quedan = K.accionesRestantes(p, C);
      if (quedan > 0) {
        abrirModal(`<h3>¿Ir ya al partido?</h3><p>Te quedan ${quedan} acciones esta semana. Si vas ahora, las pierdes.</p>
          <div class="fila"><button class="btn sec" data-c="no">Seguir en el despacho</button><button class="btn primario" data-c="si">Ir al partido</button></div>`,
        (r) => { if (r === 'si') { mensaje = null; pPrevia(); } });
      } else { mensaje = null; pPrevia(); }
    },
    sancion: () => {
      p.suspension--;
      p.noticias.unshift({ medio: pick(D.prensa.medios), texto: `${p.nombre} sigue apartado del arbitraje por sanción`, jornada: p.jornada });
      p.noticias = p.noticias.slice(0, 12);
      K.cerrarSemana(p, C, false);
      M.semana(D, p);
      p.jornada++;
      prox = null; p.prox = null;
      G.guardar(p);
      if (K.temporadaTerminada(p, C)) return irFinTemporada();
      pDespacho();
    },
    accion: (b) => hacerAccion(b.dataset.x),
    irMovil: () => { pestana = 'movil'; mensaje = null; pDespacho(); },
    msg: (b) => {
      const mm = p.movil.find((x) => x.id === b.dataset.id);
      if (mm?.tipo === 'designacion' || mm?.tipo === 'designacionCC') {
        const r = mm.tipo === 'designacion' ? Copa.responderDesignacion(p, mm, b.dataset.op) : Int.responderCC(p, mm, b.dataset.op);
        if (r.aceptada) { prox = null; p.prox = null; }
        mensaje = { texto: r.texto, tono: r.tono };
        G.guardar(p);
        return pDespacho();
      }
      const r = M.responder(D, p, b.dataset.id, b.dataset.op, prox);
      G.guardar(p);
      if (r?.final) return pFinal(r.final);
      if (r) mensaje = { texto: r.texto, tono: r.tono };
      pDespacho();
    },
    preparador: () => { p.preparador = !p.preparador; G.guardar(p); pDespacho(); },
    negro: (b) => {
      const cant = b.dataset.n === 'todo' ? p.dineroNegro : Math.min(p.dineroNegro, +b.dataset.n);
      const sosp = K.gastarNegro(p, C, cant);
      mensaje = { tono: 'mal', texto: `Has movido ${euros(cant)} de dinero negro a tu cuenta. Sospecha +${sosp}.` };
      G.guardar(p); pDespacho();
    },
  });
}

function tabSemana() {
  const p = perfil, C = CR(), pr = prox;
  const quedan = K.accionesRestantes(p, C);
  const hechas = p.semana.hechas.map((h) => `<span class="chip-accion">${NOMBRE_ACCION[h]}</span>`).join('') || '<span class="sutil peq">Aún no has hecho nada esta semana.</span>';
  const btn = (x, txt, desc, extra = '') => `<button class="btn accion-semana" data-a="accion" data-x="${x}" ${quedan <= 0 || extra === 'off' ? 'disabled' : ''}><b>${txt}</b><span>${desc}</span></button>`;
  const noticias = p.noticias.slice(0, 4).map((n) => `<li><span class="medio">${esc(n.medio)}</span>${esc(n.texto)}</li>`).join('') || '<li class="sutil">Aún no has salido en la prensa.</li>';
  const hist = p.historial.slice(0, 4).map((h) => `<li><span>${h.copa ? (h.int ? '🌍 ' : '🏆 ') : ''}T${h.temporada || 1} J${h.jornada} · ${esc(h.local)} ${h.marcador} ${esc(h.visitante)}</span><b class="nota-mini ${claseNota(h.nota)}">${fmtNota(h.nota)}</b></li>`).join('') || '<li class="sutil">Todavía no has pitado ningún partido.</li>';
  const fis = fisicoInicial(p);
  return `
  ${mensaje ? `<div class="mensaje-accion ${mensaje.tono || ''}">${esc(mensaje.texto)}</div>` : ''}
  <div class="rejilla">
    <section class="tarjeta">
      <h3>Esta semana <span class="contador-acc">quedan ${quedan} de ${C.accionesPorSemana}</span></h3>
      <div class="acciones-semana">
        ${btn('entrenar', NOMBRE_ACCION.entrenar, 'Mejora una habilidad. Cansa.')}
        ${btn('descansar', NOMBRE_ACCION.descansar, 'Recuperas fuerzas para el partido.')}
        ${btn('estudiar', NOMBRE_ACCION.estudiar, 'Verás mejor las jugadas del próximo partido.', p.semana.estudio || !pr ? 'off' : '')}
        ${btn('prensa', NOMBRE_ACCION.prensa, 'Cuida tu imagen… o arriésgala.', p.semana.prensa ? 'off' : '')}
      </div>
      <div class="hechas">${hechas}</div>
      <div class="medidor"><span>Cansancio</span>${barra(p.fatiga, 'roja')}<b>${Math.round(p.fatiga)}</b></div>
      <p class="sutil peq">Si jugaras hoy empezarías el partido con un ${fis}% de físico.${p.fatiga >= 50 ? ' <b class="mala">Te conviene descansar.</b>' : ''}</p>
    </section>
    ${pr ? `<section class="tarjeta">
      <h3>Próximo partido${pr.copa ? ` <span class="chip-copa">${pr.internacional ? '🌍' : '🏆'} ${esc(pr.copa.nombreRonda)}</span>` : ''}</h3>
      <div class="prox-mini">${escudo(pr.L)}<b>${esc(pr.L.corto)}</b><span class="sutil">vs</span><b>${esc(pr.V.corto)}</b>${escudo(pr.V)}</div>
      <p class="sutil peq centro">${pr.copa ? `${esc(pr.copa.nombre)} · ` : ''}${esc(pr.sede || pr.L.estadio)}${pr.derbi ? ` · <b class="derbi">${esc(pr.derbi)}</b>` : ''}</p>
      ${p.semana.estudio ? `<div class="informe-video">${informeVideo(pr)}</div>` : '<p class="sutil peq">Estudia el vídeo de los equipos para llegar mejor preparado.</p>'}
    </section>` : ''}
    <section class="tarjeta"><h3>Prensa</h3><ul class="noticias">${noticias}</ul></section>
    <section class="tarjeta"><h3>Últimos partidos</h3><ul class="historial">${hist}</ul></section>
  </div>`;
}

// Lo que aprendes al estudiar el vídeo de los dos equipos
function informeVideo(pr) {
  const calientes = (eq) => eq.jugadores.filter((j) => j.temperamento === 'caliente');
  const lineas = [];
  for (const eq of [pr.L, pr.V]) {
    const c = calientes(eq);
    lineas.push(c.length
      ? `<li><b>${esc(eq.corto)}</b>: vigila a ${c.slice(0, 2).map((j) => `${esc(j.nombre)} (${j.dorsal})`).join(' y ')}, suelen perder los nervios.</li>`
      : `<li><b>${esc(eq.corto)}</b>: equipo tranquilo, pocas protestas.</li>`);
  }
  return `<b>🎞️ Has estudiado el vídeo</b><ul>${lineas.join('')}</ul><span class="sutil peq">Verás las jugadas con más claridad y tendrás algo más de tiempo para decidir.</span>`;
}

function tabMovil() {
  const p = perfil;
  const pend = M.pendientes(p);
  const tarjetaMsg = (m) => `
    <article class="msg ${m.bloquea ? 'urgente' : ''} ${m.respuesta ? 'hecho' : ''}">
      <div class="msg-cab"><span class="msg-ico">${m.icono}</span><b>${esc(m.remitente)}</b><span class="sutil peq">T${m.temporada} · J${m.jornada}</span></div>
      <p>${esc(m.texto)}</p>
      ${m.opciones && !m.respuesta ? `<div class="fila-botones">${m.opciones.map(([op, t]) => `<button class="btn ${m.tipo.startsWith('designacion') ? (op === 'aceptar' ? 'primario' : 'sec') : op === 'colaborar' || op === 'declarar' || op === 'policia' ? 'bien' : op === 'negar' || op === 'aceptar' ? 'peligro' : 'sec'}" data-a="msg" data-id="${m.id}" data-op="${op}">${esc(t)}</button>`).join('')}</div>${m.aviso ? `<p class="sutil peq">${esc(m.aviso)}</p>` : ''}` : ''}
      ${m.resultado ? `<p class="msg-res">↳ ${esc(m.resultado)}</p>` : ''}
    </article>`;
  const resto = p.movil.filter((m) => !pend.includes(m)).slice(0, 8);
  const R = p.redes;
  const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} mil` : String(n));
  const feed = R ? R.posts.map((x) => `
    <article class="post ${x.tono} ${x.viral ? 'viral' : ''}">
      <div class="post-cab"><b>${esc(x.usuario)}</b>${x.viral ? '<span class="tendencia">🔥 Tendencia</span>' : ''}</div>
      <p>${esc(x.texto)}</p>
      <div class="post-pie">❤️ ${fmt(x.likes)} · 🔁 ${fmt(x.rts)}</div>
    </article>`).join('') : '<p class="sutil">Cuando pites tu primer partido, aquí verás lo que dicen de ti en redes.</p>';
  return `
  ${mensaje ? `<div class="mensaje-accion ${mensaje.tono || ''}">${esc(mensaje.texto)}</div>` : ''}
  <div class="rejilla">
    <section class="tarjeta">
      <h3>Mensajes ${pend.length ? `<span class="contador-acc">${pend.length} sin responder</span>` : ''}</h3>
      ${M.amenazaActiva(p) ? `<p class="aviso-mini">⚠️ Nivel de amenazas: ${p.amenazaNivel} de 3. Te estresan y calientan tus partidos.</p>` : ''}
      ${p.proteccion > 0 ? `<p class="sutil peq">👮 Protección policial: quedan ${p.proteccion} semanas.</p>` : ''}
      ${pend.map(tarjetaMsg).join('') || '<p class="sutil">No tienes mensajes pendientes.</p>'}
      ${resto.length ? `<details class="antiguos"><summary>Mensajes anteriores (${resto.length})</summary>${resto.map(tarjetaMsg).join('')}</details>` : ''}
    </section>
    <section class="tarjeta">
      <h3>Redes sociales</h3>
      ${R ? `<p class="sutil peq">Tras el ${esc(R.partido)}${R.viral ? ` · <b class="${R.viral === 'mal' ? 'mala' : 'buena'}">¡Eres tendencia!</b>` : ''}</p>` : ''}
      <div class="feed">${feed}</div>
    </section>
  </div>`;
}

function tabFicha() {
  const p = perfil, C = CR(), H = C.habilidades;
  const habs = Object.entries(H).map(([k, h]) => `
    <div class="habilidad">
      <div class="hab-cab"><span>${h.icono} ${esc(h.nombre)}</span><b>${p.habilidades[k]}</b></div>
      ${barra(p.habilidades[k], k === 'var' ? 'gris' : 'azul')}
      <span class="sutil peq">${esc(h.efecto)}</span>
    </div>`).join('');
  const reps = Object.entries(K.REPS).map(([k, r]) => `
    <div class="medidor" title="${esc(r.efecto)}"><span>${r.icono} ${r.nombre}</span>${barra(p.rep[k], 'verde')}<b>${p.rep[k]}</b></div>
    <p class="sutil peq rep-efecto">${esc(r.efecto)}</p>`).join('');
  return `
  <div class="rejilla">
    <section class="tarjeta"><h3>Habilidades</h3><div class="habilidades">${habs}</div>
      <p class="sutil peq">Mejoran entrenando en el despacho. Cuanto más alto el nivel, más cuesta subir.</p></section>
    <section class="tarjeta"><h3>Relación con los clubes</h3>
      <ul class="clubes">${liga().equipos.map((e) => { const v = M.relacion(p, e.id); return `<li>${escudo(e)}<span>${esc(e.corto)}</span><div class="rel"><i class="${v >= 0 ? 'pos' : 'neg'}" style="${v >= 0 ? 'left:50%' : `left:${50 + v / 2}%`};width:${Math.abs(v) / 2}%"></i></div><b class="${v > 10 ? 'buena' : v < -10 ? 'mala' : ''}">${v > 0 ? '+' : ''}${v}</b></li>`; }).join('')}</ul>
      <p class="sutil peq">Los clubes recuerdan tus errores, tus regalos y tus denuncias. Los que te tienen manía protestan más y hacen declaraciones contra ti.</p>
    </section>
    <section class="tarjeta"><h3>Reputación</h3>${p.testigo ? '<p class="aviso-mini">🕵️ Eres testigo protegido en el caso de amaños.</p>' : ''}${reps}${barraInt(p)}${p.insignia ? '<p class="sutil peq rep-efecto">Decide tus designaciones internacionales. Si baja de 25, te retiran la insignia.</p>' : ''}
      <div class="medidor"><span>🔎 Sospecha</span>${barra(p.sospecha, 'roja')}<b>${p.sospecha}</b></div>
      <div class="medidor"><span>😮‍💨 Cansancio</span>${barra(p.fatiga, 'roja')}<b>${Math.round(p.fatiga)}</b></div>
    </section>
  </div>`;
}

function tabDinero() {
  const p = perfil, c = cat();
  const gastos = c.gastosSemana + (p.preparador ? c.preparador : 0);
  const opciones = [c.sueldo, c.sueldo * 5].filter((v) => v < p.dineroNegro);
  return `
  ${mensaje ? `<div class="mensaje-accion ${mensaje.tono || ''}">${esc(mensaje.texto)}</div>` : ''}
  <div class="rejilla">
    <section class="tarjeta">
      <h3>Tus cuentas</h3>
      <div class="cifras dos">
        <div><b class="${p.dinero < 0 ? 'mala' : ''}">${euros(p.dinero)}</b><span>cuenta corriente</span></div>
        <div><b class="${p.dineroNegro ? 'negro' : ''}">${euros(p.dineroNegro)}</b><span>dinero negro</span></div>
      </div>
      <ul class="lineas-dinero">
        <li><span>Sueldo por partido (${esc(c.nombre)})</span><b class="buena">+${euros(c.sueldo)}</b></li>
        <li><span>Gastos fijos por semana</span><b class="mala">−${euros(c.gastosSemana)}</b></li>
        ${p.preparador ? `<li><span>Preparador físico</span><b class="mala">−${euros(c.preparador)}</b></li>` : ''}
        <li class="total"><span>Balance semanal</span><b>${euros(c.sueldo - gastos)}</b></li>
      </ul>
      ${p.dinero < 0 ? '<p class="aviso-mini">Estás en números rojos. Con deudas te llegarán más ofertas turbias.</p>' : ''}
    </section>
    <section class="tarjeta">
      <h3>🏃 Preparador físico</h3>
      <p>Cuesta ${euros(c.preparador)} por semana. Con él, entrenar el físico rinde un 50% más y entrenar te cansa menos.</p>
      <button class="btn ${p.preparador ? 'sec' : 'primario'} ancho" data-a="preparador">${p.preparador ? 'Despedir al preparador' : 'Contratar preparador'}</button>
    </section>
    <section class="tarjeta">
      <h3>💼 Dinero negro</h3>
      ${p.dineroNegro > 0 ? `<p>Puedes pasar dinero negro a tu cuenta para pagar gastos, pero cada movimiento llama la atención: <b>sube la sospecha</b>. Cuanto más dinero respecto a tu sueldo, más se nota.</p>
      <div class="fila-botones">
        ${opciones.map((v) => `<button class="btn sec" data-a="negro" data-n="${v}">Usar ${euros(v)}</button>`).join('')}
        <button class="btn peligro" data-a="negro" data-n="todo">Usarlo todo (${euros(p.dineroNegro)})</button>
      </div>` : '<p class="sutil">No tienes dinero negro. Y mejor que siga así.</p>'}
    </section>
  </div>`;
}

function tabTemporada() {
  const p = perfil, C = CR(), c = cat(), i = K.indiceCat(C, c.id);
  const med = K.mediaDe(p.notasTemporada);
  const escalera = [...C.categorias].reverse().map((x) => `<li class="${x.id === c.id ? 'actual' : K.indiceCat(C, x.id) < i ? 'pasada' : ''}">${x.id === c.id ? '➤ ' : ''}${esc(x.nombre)} <span class="sutil">· ${esc(D.ligas[x.liga].nombre)}</span></li>`).join('');
  const req = c.ascenso
    ? `<div class="medidor"><span>Nota media</span>${barra(med * 10, med >= c.ascenso.media ? 'verde' : 'roja')}<b>${p.notasTemporada.length ? fmtNota(med) : '–'}</b></div>
       <p class="sutil peq">Para ascender: media de ${fmtNota(c.ascenso.media)} o más y reputación en la federación de ${c.ascenso.federacion} o más (tienes ${p.rep.federacion}).</p>`
    : `<div class="medidor"><span>Nota media</span>${barra(med * 10, 'verde')}<b>${p.notasTemporada.length ? fmtNota(med) : '–'}</b></div><p class="sutil peq">Estás en la máxima categoría nacional. Con buena media y la confianza de la federación conseguirás la insignia internacional.</p>`;
  const desc = c.descenso != null ? `<p class="sutil peq">Si tu media baja de ${fmtNota(c.descenso)}, descenderás de categoría.</p>` : '';
  const temps = p.temporadas.map((t) => `<li><span>Temporada ${t.temporada} · ${t.pais && t.pais !== p.pais ? `${esc(paisDe(t.pais).nombre)} · ` : ''}${esc(K.categoria(D.carrera, t.categoria).nombre)}</span><b>${t.partidos ? fmtNota(t.media) : '–'} · ${{ ascenso: '⬆️ Ascenso', descenso: '⬇️ Descenso', permanencia: '➖ Permanencia' }[t.resultado]}</b></li>`).join('') || '<li class="sutil">Esta es tu primera temporada.</li>';
  return `
  <div class="rejilla">
    <section class="tarjeta">
      <h3>Temporada ${p.temporada} · ${esc(c.nombre)}</h3>
      <div class="cifras">
        <div><b>${p.jornada > C.jornadasPorTemporada ? C.jornadasPorTemporada : p.jornada - 1}</b><span>de ${C.jornadasPorTemporada} jornadas</span></div>
        <div><b>${p.notasTemporada.length}</b><span>partidos pitados</span></div>
        <div><b>${p.partidos}</b><span>partidos en total</span></div>
      </div>
      ${req}${desc}
    </section>
    ${tarjetaCopa()}
    ${tarjetaCC()}
    ${tarjetaInternacional()}
    <section class="tarjeta"><h3>Tu camino en ${esc(pais().nombre)}</h3><ol class="escalera">${escalera}</ol></section>
    <section class="tarjeta"><h3>Temporadas anteriores</h3><ul class="historial">${temps}</ul>
      ${(p.finales || []).length ? `<h3>🏆 Finales que has dirigido</h3><ul class="historial">${p.finales.map((x) => `<li><span>T${x.temporada} · ${esc(x.copa)} · ${esc(x.partido)}</span><b class="nota-mini ${claseNota(x.nota)}">${fmtNota(x.nota)}</b></li>`).join('')}</ul>` : ''}
    </section>
  </div>`;
}

// Cuadro genérico (copas y torneos)
function cuadroHTML(rondas, eq, extra = (r) => '') {
  return rondas.map((r) => `
    <div class="ronda-copa"><h4>${esc(r.nombre)} ${extra(r)}</h4>
      <ul>${r.cruces.map((c) => {
        const L = eq(c.L), V = eq(c.V);
        const cls = (e) => (c.ganador === e ? 'gana' : c.ganador ? 'pierde' : '');
        return `<li class="${c.arbitro ? 'tuyo' : ''}"><span class="${cls('L')}">${esc(L.corto)}</span><b>${c.marcador ? esc(c.marcador) : 'vs'}</b><span class="${cls('V')}">${esc(V.corto)}</span>${c.arbitro ? ' <i title="Lo pitaste tú">🟨</i>' : ''}</li>`;
      }).join('')}</ul></div>`).join('');
}
const eqDeRef = (ref) => Int.buscarEquipo(D, ref.liga, ref.id);

function tarjetaCC() {
  const cc = perfil.cc;
  if (!cc) return '';
  const campeon = cc.campeon ? eqDeRef(cc.campeon) : null;
  const R = D.competiciones.clubes.rondas;
  const sig = R.find((r) => r.jornada >= perfil.jornada && !cc.rondas.some((x) => x.id === r.id && x.cruces.every((c) => c.ganador)));
  return `<section class="tarjeta copa cc"><h3>🌍 ${esc(cc.nombre)}</h3>
    ${campeon ? `<p class="campeon">${escudo(campeon)} <b>${esc(campeon.nombre)}</b>, campeón continental</p>` : ''}
    ${!campeon && sig ? `<p class="sutil peq">Próxima ronda: ${esc(sig.nombre)} (${sig.id === 'final' ? 'al acabar la liga' : `jornada ${sig.jornada}`}). Para que te designen necesitas ${sig.rep} o más ante el Comité Continental${sig.media ? ` y una media de ${fmtNota(sig.media)}` : ''}. Nunca pitarás a equipos de ${esc(pais().nombre)}.</p>` : ''}
    <div class="cuadro">${cuadroHTML(cc.rondas, eqDeRef, (r) => `<span class="sutil peq">· ${r.id === 'final' ? 'fin de temporada' : `jornada ${r.jornada}`}</span>`)}</div></section>`;
}

function tarjetaInternacional() {
  const p = perfil, I = D.competiciones.insignia;
  const tor = Int.torneoDeTemporada(p.temporada);
  const proxTorneo = tor ? `Al acabar esta temporada se juega la ${D.competiciones[tor].nombre}.` : `Al acabar la próxima temporada se juega la ${D.competiciones[Int.torneoDeTemporada(p.temporada + 1)].nombre}.`;
  const lista = (p.internacionales || []).slice(0, 8).map((x) => `<li><span>T${x.temporada} · ${esc(x.comp)} · ${esc(x.ronda)} · ${esc(x.partido)}</span><b class="nota-mini ${claseNota(x.nota)}">${fmtNota(x.nota)}</b></li>`).join('');
  const torneos = (p.torneos || []).map((x) => `<li><span>T${x.temporada} · ${esc(x.nombre)} · campeón: ${esc(x.campeon)}</span><b>${x.partidos ? `${x.partidos} partido${x.partidos > 1 ? 's' : ''}${x.final ? ' · 🏆 final' : ''}` : 'no fuiste'}</b></li>`).join('');
  return `<section class="tarjeta internacional"><h3>🌍 Trayectoria internacional</h3>
    ${p.insignia ? `<p>🎖️ <b>Tienes la insignia internacional.</b></p>${barraInt(p)}` : `<p class="sutil peq">Aún no tienes la insignia internacional. Se consigue al acabar una temporada en Primera con media de ${fmtNota(I.media)} o más y ${I.federacion} o más de reputación en la federación.</p>`}
    <p class="sutil peq">${proxTorneo}</p>
    ${lista ? `<h4>Partidos internacionales</h4><ul class="historial">${lista}</ul>` : ''}
    ${torneos ? `<h4>Torneos de selecciones</h4><ul class="historial">${torneos}</ul>` : ''}
  </section>`;
}

// ---------------- Fin de temporada: final continental y cierre ----------------
function irFinTemporada() {
  const fin = Int.finalCCPendiente(D, perfil);
  if (fin) { G.guardar(perfil); return pOfertaFinalCC(fin); }
  Int.cerrarCC(D, perfil);
  pTemporada(cerrarTemp());
}

function pOfertaFinalCC(fin) {
  const L = eqDeRef(fin.c.L), V = eqDeRef(fin.c.V);
  pantalla(`
  <section class="tarjeta estrecha final-copa">
    <div class="trofeo">🌍</div>
    <h2>FINAL DE LA ${esc(perfil.cc.nombre.toUpperCase())}</h2>
    <p>Acaba la liga y llega la llamada que todo árbitro sueña: el Comité Continental te ha elegido para dirigir la final.</p>
    <div class="prox-mini">${escudo(L)}<b>${esc(L.corto)}</b><span class="sutil">vs</span><b>${esc(V.corto)}</b>${escudo(V)}</div>
    <p class="sutil peq">Estadio Olímpico Continental · Prima de ${fin.r.prima} sueldos · Todo el continente mirando.</p>
    <button class="btn primario ancho" data-a="si">Aceptar la final</button>
    <button class="btn sec ancho" data-a="no">Rechazar (el Comité no lo olvidará)</button>
  </section>`, {
    si: () => { Int.aceptarFinalCC(perfil); prox = null; perfil.prox = null; G.guardar(perfil); pPrevia(); },
    no: () => { Int.rechazarFinalCC(perfil); G.guardar(perfil); irFinTemporada(); },
  });
}

// ---------------- Torneo de selecciones (verano) ----------------
function pTorneo() {
  const p = perfil, t = p.torneo;
  if (!t) return pDespacho();
  Int.avanzarTorneo(D, p);
  G.guardar(p);
  const x = Int.cruceTorneo(p);
  const eq = (ref) => D.selecciones.find((s) => s.id === ref.id);
  const propia = D.selecciones.find((s) => s.pais === p.pais);
  let estado;
  if (x) {
    const L = eq(x.c.L), V = eq(x.c.V);
    estado = `<section class="tarjeta ${x.r.id === 'final' ? 'final-copa' : ''}">
      <h3>${x.r.id === 'final' ? '🏆 ¡Te han designado para la FINAL!' : `📋 Tu designación: ${esc(x.r.nombre)}`}</h3>
      <div class="prox-mini">${escudo(L)}<b>${esc(L.corto)}</b><span class="sutil">vs</span><b>${esc(V.corto)}</b>${escudo(V)}</div>
      <p class="sutil peq centro">${esc(x.d.estadio)} · ${esc(t.sede.nombre)}</p>
      <button class="btn primario ancho" data-a="jugar">Preparar el partido</button>
    </section>`;
  } else if (t.terminado) {
    const camp = eq(t.campeon);
    estado = `<section class="tarjeta final-copa"><div class="trofeo">🏆</div><h2>${esc(camp.nombre)}, campeona</h2>
      <p>${t.notas.length ? `Has pitado ${t.notas.length} partido${t.notas.length > 1 ? 's' : ''} con una media de ${fmtNota(K.mediaDe(t.notas))}.` : ''} ${t.rondas[t.rondas.length - 1].cruces[0].arbitro ? '¡Y dirigiste la final!' : ''}</p>
      <button class="btn primario ancho" data-a="casa">Volver a casa y empezar la temporada ${p.temporada}</button></section>`;
  } else {
    estado = `<section class="tarjeta"><h3>✈️ Tu torneo ha terminado</h3>
      <p>${t.motivoFuera === 'propio' ? `En esta ronda solo quedan partidos de ${esc(propia?.corto || 'tu país')}, y no puedes pitar a tu propia selección.` : 'El Comité Continental ha elegido a otros árbitros para la siguiente ronda: tus notas o tu reputación no han bastado.'}</p>
      <button class="btn primario ancho" data-a="resto">Ver cómo acaba el torneo</button></section>`;
  }
  pantalla(`
  <header class="cabecera"><div><div class="cab-nombre">🌍 ${esc(t.nombre)}</div><div class="sutil">Verano tras la temporada ${t.temporada} · Sede: ${esc(t.sede.nombre)}</div></div>
    <button class="btn sec peq" data-a="inicio">Salir</button></header>
  ${estado}
  <section class="tarjeta copa"><h3>Cuadro</h3>
    ${propia && t.rondas[0].cruces.some((c) => c.L.id === propia.id || c.V.id === propia.id) ? `<p class="sutil peq">Tu país (${esc(propia.corto)}) juega el torneo: nunca te designarán sus partidos.</p>` : ''}
    <div class="cuadro">${cuadroHTML(t.rondas, eq)}</div>
  </section>
  ${t.notas.length ? `<section class="tarjeta"><h3>Tus partidos</h3><p>Notas: ${t.notas.map((n) => `<b class="nota-mini ${claseNota(n)}">${fmtNota(n)}</b>`).join(' ')}</p>${barraInt(p)}</section>` : ''}`, {
    inicio: pInicio,
    jugar: () => { prox = null; perfil.prox = null; pPrevia(); },
    resto: () => { Int.avanzarTorneo(D, p); G.guardar(p); pTorneo(); },
    casa: () => { pestana = 'semana'; mensaje = { texto: `De vuelta en ${pais().nombre}. Empieza la temporada ${p.temporada}.`, tono: 'bien' }; p.torneo.convocado = false; G.guardar(p); pDespacho(); },
  });
}

// Cuadro de la copa nacional de esta temporada
function tarjetaCopa() {
  const cp = perfil.copa;
  if (!cp) return '';
  const eq = (ref) => D.ligas[ref.liga]?.equipos.find((e) => e.id === ref.id);
  const rondas = cp.rondas.map((r) => `
    <div class="ronda-copa"><h4>${esc(r.nombre)} <span class="sutil peq">· jornada ${r.jornada}</span></h4>
      <ul>${r.cruces.map((c) => {
        const L = eq(c.L), V = eq(c.V);
        const cls = (e) => (c.ganador === e ? 'gana' : c.ganador ? 'pierde' : '');
        return `<li class="${c.arbitro ? 'tuyo' : ''}"><span class="${cls('L')}">${esc(L.corto)}</span><b>${c.marcador ? esc(c.marcador) : 'vs'}</b><span class="${cls('V')}">${esc(V.corto)}</span>${c.arbitro ? ' <i title="Lo pitaste tú">🟨</i>' : ''}</li>`;
      }).join('')}</ul></div>`).join('');
  const sig = Copa.RONDAS.find((r) => r.jornada >= perfil.jornada && !cp.rondas.some((x) => x.id === r.id && x.cruces.every((c) => c.ganador)));
  const campeon = cp.campeon ? eq(cp.campeon) : null;
  return `<section class="tarjeta copa"><h3>🏆 ${esc(cp.nombre)}</h3>
    ${campeon ? `<p class="campeon">${escudo(campeon)} <b>${esc(campeon.nombre)}</b>, campeón</p>` : ''}
    ${!campeon && sig ? `<p class="sutil peq">Próxima ronda: ${esc(sig.nombre)} (jornada ${sig.jornada}). ${Copa.puedeDesignar(perfil, sig) ? 'La federación confía en ti: puede que te designe.' : `Para que te designen necesitas ${sig.soloPrimera ? 'estar en Primera y ' : 'estar en Segunda o Primera y '}una reputación en la federación de ${sig.fed} o más${sig.media ? ` y una media de ${fmtNota(sig.media)}` : ''}.`}</p>` : ''}
    <div class="cuadro">${rondas}</div></section>`;
}

function hacerAccion(x) {
  const p = perfil, C = CR();
  if (K.accionesRestantes(p, C) <= 0) return;
  const fin = (texto, tono = 'bien') => { mensaje = { texto, tono }; G.guardar(p); pDespacho(); };
  if (x === 'descansar') { K.descansar(p, C); return fin(`Has descansado. Cansancio: ${Math.round(p.fatiga)}.`); }
  if (x === 'estudiar') { K.estudiar(p); return fin('Has estudiado el vídeo de los dos equipos. Mira el informe en «Próximo partido».'); }
  if (x === 'entrenar') {
    const H = C.habilidades;
    abrirModal(`<h3>🏋️ ¿Qué quieres entrenar?</h3>
      <div class="lista-hab">${Object.entries(H).map(([k, h]) => `<button class="btn opcion" data-c="${k}"><b>${h.icono} ${esc(h.nombre)} · ${p.habilidades[k]}</b><span class="sutil peq">${esc(h.efecto)}</span></button>`).join('')}</div>
      <button class="btn sec ancho" data-c="no">Cancelar</button>`,
    (k) => {
      if (!H[k]) return;
      const r = K.entrenar(p, C, k);
      fin(`${H[k].nombre} +${r.mejora} (ahora ${p.habilidades[k]}).${r.cansado ? ' Estás muy cansado: entrenar así rinde poco.' : ''}`);
    });
  }
  if (x === 'prensa') {
    const q = K.preguntaPrensa(C);
    const TONO = { prudente: '🙂 Prudente', firme: '😐 Firme', polemico: '😏 Polémico' };
    abrirModal(`<h3>🎙️ Rueda de prensa</h3><p class="pregunta-prensa">«${esc(q.pregunta)}»</p>
      <div class="lista-hab">${q.respuestas.map((r, k) => `<button class="btn opcion" data-c="${k}"><b>${TONO[r.tono]}</b><span>${esc(r.texto)}</span></button>`).join('')}</div>
      <p class="sutil peq">Lo que digas afecta a tu reputación con la federación, los aficionados, la prensa y los jugadores.</p>`,
    (k) => {
      const r = q.respuestas[+k];
      if (!r) return;
      const c = K.responderPrensa(p, r);
      const txt = Object.entries(c).map(([kk, v]) => `${K.REPS[kk].nombre} ${v > 0 ? '+' : ''}${v}`).join(', ') || 'sin cambios';
      const malo = Object.values(c).reduce((s, v) => s + v, 0) < 0;
      fin(`Rueda de prensa: ${txt}.`, malo ? 'mal' : 'bien');
    }, 'prensa-caja');
  }
}

function generarProximo() {
  const cup = Int.datosPartidoTorneo(D, perfil) || Copa.datosPartido(D, perfil, pais()) || Int.datosPartidoCC(D, perfil);
  let lg = liga(), eqs = lg.equipos;
  let L, V, derbi = null;
  if (cup) {
    ({ L, V } = cup);
    lg = ligaObj(cup.ligaL);
    const d = [...lg.derbis, ...(ligaObj(cup.ligaV)?.derbis || [])].find((x) => x.equipos.includes(L.id) && x.equipos.includes(V.id));
    if (d) derbi = d.nombre;
  } else if (Math.random() < 0.25 && lg.derbis.length) {
    const d = pick(lg.derbis);
    const [a, b] = shuffle(d.equipos);
    L = eqs.find((e) => e.id === a); V = eqs.find((e) => e.id === b); derbi = d.nombre;
  }
  if (!L || !V) {
    [L, V] = shuffle(eqs).slice(0, 2);
    const d = lg.derbis.find((x) => x.equipos.includes(L.id) && x.equipos.includes(V.id));
    if (d) derbi = d.nombre;
  }
  const clima = pickW({ soleado: 4, nublado: 3, lluvia: 2, calor: 2 });
  const horario = clima === 'calor' ? '16:15' : pick(lg.aforo === 'pequeno' ? ['11:00', '12:00', '16:15', '18:30'] : ['12:00', '16:15', '18:30', '21:00']);
  const cesped = lg.aforo === 'pequeno' ? pickW({ bueno: 1, regular: 3, malo: 2 }) : lg.aforo === 'mediano' ? pickW({ bueno: 3, regular: 3, malo: 1 }) : pickW({ bueno: 5, regular: 2, malo: 1 });
  // equipos a los que perjudicaste en tus últimos partidos
  const quejas = new Set(perfil.historial.slice(0, 5).flatMap((h) => h.perjudicados || []));
  const resentido = ['L', 'V'].filter((e) => { const c = e === 'L' ? L : V; return quejas.has(c.id) || M.relacion(perfil, c.id) < -25; });
  const decisivo = !cup && perfil.jornada >= CR().jornadasPorTemporada - 1;
  const aforo = cup?.copa.final || cup?.internacional ? 'grande' : lg.aforo || 'grande';
  const tieneVAR = cup ? !!(cup.internacional || (D.ligas[cup.ligaL].tieneVAR && (cup.copa.final || D.ligas[cup.ligaV].tieneVAR))) : !!lg.tieneVAR;
  const p = {
    liga: lg.id, ligaV: cup?.ligaV || lg.id, L, V, derbi, copa: cup?.copa || null, sede: cup?.sede || null, tieneVAR,
    internacional: !!cup?.internacional, torneo: !!cup?.torneo, estilo: cup?.estilo || null,
    factores: { clima, horario: cup?.copa.final ? '21:00' : horario, cesped: cup?.copa.final ? 'bueno' : cesped, importancia: derbi ? 'derbi' : 'normal', aforo, decisivo, resentido, copa: cup?.copa || null },
    oferta: null, respuesta: null,
  };
  p.oferta = generarOferta(D, perfil, p);
  return p;
}

// ---------------- Previa del partido ----------------
const CLIMA = { soleado: '☀️ Soleado', nublado: '☁️ Nublado', lluvia: '🌧️ Lluvia', calor: '🥵 Calor intenso' };
const CESPED = { bueno: 'Césped perfecto', regular: 'Césped irregular', malo: 'Césped en mal estado' };
const AFORO = { pequeno: '🪑 Campo pequeño', mediano: '🏟️ Estadio mediano', grande: '🏟️ Gran estadio' };

function pPrevia() {
  const p = asegurarProx(), f = p.factores;
  const llam = H.llamada(D, perfil, p);
  if (llam) { guardarProx(); return pLlamada(llam); }
  if (H.esHistoria(perfil)) guardarProx();
  const objH = H.objetivoDe(D, perfil, p);
  const amenaza = M.amenazaActiva(perfil) ? perfil.amenazaNivel : 0;
  const pendiente = p.oferta && !p.respuesta;
  const RESP = {
    aceptar: `Has aceptado. Te pidieron: <b>${esc(p.oferta?.peticionTexto || '')}</b> Llegará una jugada en la que puedas cumplir… o no.`,
    rechazar: 'Has rechazado la oferta. Nadie sabrá nada… por ahora.',
    denunciar: 'Has denunciado el intento de soborno a la federación. Se sabrá después del partido.',
  };
  const fis = fisicoInicial(perfil);
  pantalla(`
  <header class="cabecera">
    <div><div class="cab-nombre">${p.copa ? `${p.internacional ? '🌍' : '🏆'} ${esc(p.copa.nombre)} · ${esc(p.copa.nombreRonda)}` : `Jornada ${perfil.jornada}`}</div><div class="sutil">${p.copa ? (p.internacional ? 'Partido internacional' : `${esc(pais().nombre)} · partido de copa`) : `${esc(cat().nombre)} · ${esc(liga().nombre)}`}${p.derbi ? ` · <b class="derbi">${esc(p.derbi)}</b>` : ''}</div></div>
    <button class="btn sec peq" data-a="volver">Volver</button>
  </header>
  ${p.copa?.final ? `<section class="tarjeta final-copa"><div class="trofeo">🏆</div><h2>FINAL DE LA ${esc(p.copa.nombre.toUpperCase())}</h2><p>${esc(p.sede)} · Lleno absoluto · ${p.internacional ? "Todo el continente" : "Todo el país"} mirando. Prima especial si sale bien… y portadas si sale mal.</p></section>` : ''}
  <section class="tarjeta enfrentamiento">
    <div class="equipo">${escudo(p.L)}<b>${esc(p.L.nombre)}</b><span class="sutil">Local</span></div>
    <div class="vs">VS</div>
    <div class="equipo">${escudo(p.V)}<b>${esc(p.V.nombre)}</b><span class="sutil">Visitante</span></div>
  </section>
  <section class="tarjeta">
    <ul class="factores">
      <li>🏟️ ${esc(p.sede || p.L.estadio)}</li><li>${AFORO[f.aforo] || AFORO.grande}</li><li>🕘 ${f.horario}</li><li>${CLIMA[f.clima]}</li><li>🌱 ${CESPED[f.cesped]}</li>
      <li>${p.copa ? (p.copa.final ? '🏆 Final: presión máxima' : '🏆 Eliminatoria de copa') : p.derbi ? '🔥 Derbi: máxima presión' : '⚖️ Partido de liga'}</li>
      ${p.copa && p.derbi ? '<li>🔥 Además, es un derbi</li>' : ''}
      ${p.internacional ? '<li>🌍 Partido internacional</li>' : ''}
      ${(p.tieneVAR ?? liga().tieneVAR) ? '<li>📺 Con VAR</li>' : '<li>🚫 Sin VAR</li>'}
      ${f.decisivo ? '<li>🏁 Partido decisivo</li>' : ''}
      ${(f.resentido || []).map((e) => `<li>😤 ${esc(p[e].corto)} está resentido contigo</li>`).join('')}
    </ul>
    ${p.internacional ? '<p class="aviso-mini">🌍 Partido internacional: VAR siempre, una afición que no te conoce y dos equipos con estilos distintos. El Comité Continental está mirando.</p>' : ''}
    ${p.copa ? '<p class="aviso-mini">En copa no hay empate: si el partido acaba igualado habrá prórroga (te cansarás más) y, si sigue igual, tanda de penaltis.</p>' : ''}
    ${f.decisivo ? '<p class="aviso-mini">Final de temporada: hay mucho en juego y la tensión será mayor.</p>' : ''}
    ${(f.resentido || []).length ? '<p class="aviso-mini">Hace poco les perjudicaste con un error grave: protestarán más y empezarás con menos autoridad.</p>' : ''}
    ${f.clima === 'calor' ? '<p class="aviso-mini">Con calor te cansarás antes: tu posición en el campo empeorará al final.</p>' : ''}
    ${f.clima === 'lluvia' ? '<p class="aviso-mini">La lluvia dificulta la visión de las jugadas.</p>' : ''}
  </section>
  <section class="tarjeta">
    <div class="medidor"><span>Físico al empezar</span>${barra(fis, fis < 70 ? 'roja' : 'verde')}<b>${fis}</b></div>
    ${fis < 70 ? '<p class="aviso-mini">Llegas cansado: te costará seguir las jugadas.</p>' : ''}
    ${perfil.semana.estudio ? '<p class="sutil peq">🎞️ Has estudiado el vídeo: verás mejor las jugadas y tendrás algo más de tiempo.</p>' : ''}
    ${perfil.rep.aficionados < 40 ? '<p class="aviso-mini">📣 Los aficionados no te tienen aprecio: la grada estará más caliente.</p>' : ''}
  </section>
  ${amenaza ? `<section class="tarjeta alerta"><h3>⚠️ Amenazas (nivel ${amenaza} de 3)</h3><p>Sigues recibiendo amenazas. Saltas al campo con los nervios a flor de piel: la tensión será mayor. Puedes denunciarlas a la policía desde el móvil.</p></section>` : ''}
  ${f.presion ? `<section class="tarjeta"><p>🎙️ ${esc(p[f.presion].corto)} ha metido presión esta semana. Su afición llega caliente.</p></section>` : ''}
  ${M.pendientes(perfil).filter((m) => !m.bloquea).length ? '<p class="aviso-mini centro">📱 Tienes mensajes sin responder. Si saltas al campo, los regalos se quedan aceptados y las invitaciones rechazadas.</p>' : ''}
  ${objH ? `<section class="tarjeta objetivo-h"><p>📞 Has prometido a ${esc(objH.quien)}: <b>🎯 ${esc(objH.texto)}</b>. Si lo cumples, ganarás su confianza.</p></section>` : ''}
  ${p.respuesta ? `<section class="tarjeta respuesta ${p.respuesta}"><p>${RESP[p.respuesta]}</p></section>` : ''}
  <div class="barra-accion">
    <button class="btn primario ancho" data-a="jugar" ${pendiente ? 'disabled' : ''}>Saltar al campo</button>
  </div>
  ${pendiente ? modalOferta(p.oferta) : ''}`, {
    volver: () => (p.torneo ? pTorneo() : pDespacho()),
    responder: (b) => { p.respuesta = b.dataset.r; guardarProx(); pPrevia(); },
    jugar: () => {
      M.responderPendientes(D, perfil, p);
      for (const m of M.pendientes(perfil)) {
        if (m.tipo === 'designacion') Copa.responderDesignacion(perfil, m, 'rechazar');
        if (m.tipo === 'designacionCC') Int.responderCC(perfil, m, 'rechazar');
      }
      G.guardar(perfil); pPartido();
    },
  });
}
function modalOferta(o) {
  if (o.chantaje) return `
  <div class="modal"><div class="caja oferta chantaje">
    <div class="oferta-cab"><span class="icono">🕳️</span><div><div class="sutil">Chantaje</div><b>${esc(o.remitente)}</b></div></div>
    <p class="mensaje">${esc(o.mensaje)}</p>
    <div class="peticion"><span>Lo que te exigen</span><b>${esc(o.peticionTexto)}</b></div>
    <p class="sutil peq">Si cedes, no cobras nada y seguirán volviendo. Si te niegas, pueden filtrar tus tratos a la prensa. Si confiesas, te sancionarán, pero se acabó el chantaje.</p>
    <div class="botones-oferta">
      <button class="btn peligro" data-a="responder" data-r="aceptar">Ceder</button>
      <button class="btn" data-a="responder" data-r="rechazar">Negarte</button>
      <button class="btn bien" data-a="responder" data-r="denunciar">Confesar</button>
    </div>
  </div></div>`;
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
    decidir: (b) => { partido.decidir(b.dataset.op); if (partido.estado !== 'decision') mostrarEspera(); },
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

  const factores = { ...p.factores, tensionExtra: (M.amenazaActiva(perfil) ? 6 * perfil.amenazaNivel : 0) + (p.factores.presion ? 6 : 0) };
  partido = new Partido({
    local: p.L, visitante: p.V, factores, textos: D.momentos,
    trato: p.respuesta === 'aceptar' ? p.oferta.peticion : null,
    mods: K.modsPartido(perfil, CR()),
    var: (p.tieneVAR ?? liga().tieneVAR) ? { nivel: perfil.habilidades.var } : null,
    copa: p.copa ? { ronda: p.copa.ronda, final: p.copa.final } : null,
    estilo: p.estilo || pais().estilo,
  }, {
    aviso,
    var: (m) => {
      panel.classList.add('activo');
      const et = (id) => (OPCIONES[m.tipo].find((o) => o[0] === id) || [id, id])[1];
      const tratoTxt = m.trato ? `<div class="trato">💰 Te pidieron: ${esc(p.oferta.peticionTexto)}</div>` : '';
      panel.innerHTML = `
        <div class="dec-cab var"><span class="dec-tipo">📺 Revisión en el monitor VAR</span><span class="dec-min">${minTxt(m.minuto)}</span></div>
        <div class="temporizador"><i id="tbar"></i></div>
        ${tratoTxt}
        <div class="var-caja">
          <div><span class="sutil">Tu decisión en el campo</span><b>${et(m.var.inicial)}</b></div>
          <div><span class="sutil">La sala VAR propone</span><b>${et(m.var.propuesta)}</b></div>
        </div>
        <ul class="pistas">${m.textosVar.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="sutil peq">La sala VAR también puede equivocarse. Mira la jugada con calma: cambia de cámara y usa «Ir al contacto». La decisión final es tuya.</p>
        <div class="opciones">${m.opciones.map(([id, txt]) => `<button class="btn opcion ${id === m.var.inicial ? 'actual' : ''}" data-a="decidir" data-op="${id}">${txt}${id === m.var.inicial ? ' <small>(mantener)</small>' : ''}</button>`).join('')}</div>
        <button class="btn sec ancho" data-a="repe">🔁 Ver repetición (×0,5)</button>`;
      if (visor && usar3D) { visor.usarCamara('tv'); visor.repetir(0.5); }
      if (window.innerWidth < 1000) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    decision: (m) => {
      panel.classList.add('activo');
      if (m.tipo === 'anadido') {
        panel.innerHTML = `
        <div class="dec-cab"><span class="dec-tipo">⏱️ Tiempo añadido · ${NOMBRE_MITAD[m.mitad]}</span><span class="dec-min">${minTxt(m.minuto)}</span></div>
        <div class="temporizador"><i id="tbar"></i></div>
        <p>El cuarto árbitro espera tu señal. Esto es lo que ha parado el partido en esta parte:</p>
        <ul class="pistas">${m.textos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="opciones minutos">${m.opciones.map(([id, txt]) => `<button class="btn opcion" data-a="decidir" data-op="${id}">+${txt}</button>`).join('')}</div>
        <details class="criterios" open><summary>❓ Cuánto vale cada parón</summary><ul>${D.momentos.anadido.criterios.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>`;
        if (window.innerWidth < 1000) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
      const tratoTxt = m.trato ? `<div class="trato">💰 Te pidieron: ${esc(p.oferta.peticionTexto)}</div>` : '';
      panel.innerHTML = `
        <div class="dec-cab"><span class="dec-tipo">⚑ ${esc(D.momentos[m.tipo].titulo)}</span><span class="dec-min">${minTxt(m.minuto)}</span></div>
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
        desenfoque: () => (!partido.enVar && partido.ind.fisico < 0.45 ? (0.45 - partido.ind.fisico) * 6 : 0),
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
    const en3D = visor && usar3D && EN_JUGADA.has(partido.estado) && !!partido.actual?.guion;
    if (en3D) {
      const m = partido.actual, directo = partido.estado === 'intro' || partido.estado === 'jugada';
      if (visor.m !== m) { visor.usarCamara('arbitro'); visor.cargar(m, directo ? 'vivo' : 'analisis'); }
      else if (!directo && visor.modo === 'vivo') visor.cargar(m, 'analisis');
    }
    if (visor && visor.visible !== !!en3D) { visor.mostrar(!!en3D); lz2d.style.display = en3D ? 'none' : ''; }
    if (!en3D) campo.dibujar(partido.vista());
    elMin.textContent = partido.enTanda ? `PEN ${partido.tanda.marc.L}-${partido.tanda.marc.V}` : `${partido.etiquetaMin()}'`;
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
    if (m.tipo === 'anadido') {
      const lista = m.perdido.map((x) => `${x.motivo} (${String(x.minutos).replace('.', ',')})`).join(' · ') || 'sin parones';
      return `<li class="momento ${ic[1]}">
      <div class="m-cab"><span class="m-icono">${ic[0]}</span><b>${minTxt(m.minuto)} · Tiempo añadido de la ${NOMBRE_MITAD[m.mitad]}</b>${m.tarde ? '<span class="chip-tarde">⏱️ tarde</span>' : ''}</div>
      <div class="m-dec">Tu decisión: <b>+${m.decision} min</b>${m.puntos < 0.9 ? ` · Lo correcto: <b>+${m.correcto} min</b>` : ''}</div>
      <div class="m-real">Minutos perdidos: ${esc(lista)}.</div>
    </li>`;
    }
    const T = D.momentos[m.tipo];
    const real = rellenar(pick(T.claro[m.verdad]), m.textosVars);
    const extra = m.tipo === 'fuera' ? ` Margen real: ${String(m.margen).replace('.', ',')} m. El asistente ${m.bandera === (m.verdad === 'fuera') ? 'acertó' : 'se equivocó'}.` : '';
    return `<li class="momento ${ic[1]}">
      <div class="m-cab"><span class="m-icono">${ic[0]}</span><b>${minTxt(m.minuto)} · ${NOMBRE_TIPO[m.tipo]}</b>${m.trato ? '<span class="chip-trato">💰 trato</span>' : ''}${m.tarde ? '<span class="chip-tarde">⏱️ tarde</span>' : ''}</div>
      <div class="m-dec">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b>${m.puntos < 0.9 ? ` · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>` : ''}</div>
      ${m.var ? `<div class="m-var">📺 VAR: en el campo pitaste «${etiquetaOp(m.tipo, m.var.inicial)}», la sala propuso «${etiquetaOp(m.tipo, m.var.propuesta)}» (${m.var.acertada ? 'tenía razón' : 'se equivocaba'}) y ${m.var.cambio ? 'cambiaste' : 'mantuviste'} tu decisión.${m.var.ignorado ? ' <b class="mala">Ignoraste al VAR cuando tenía razón.</b>' : m.var.resistio ? ' <b class="buena">Bien hecho: no te dejaste llevar.</b>' : ''}</div>` : ''}
      <div class="m-real">${esc(real)}${extra}</div>
      ${m.guion.contacto?.texto ? `<div class="m-clave">🎯 ${esc(m.guion.contacto.texto)}</div>` : ''}
      ${m.guion ? `<button class="btn sec peq" data-a="repe" data-i="${k}">🔁 Repetición</button>` : ''}
    </li>`;
  }).join('');
  const goles = r.goles.map((g) => `${g.min}' ${esc(g.nombre)} (${esc((g.eq === 'L' ? p.L : p.V).corto)})`).join(' · ') || 'Sin goles';
  pantalla(`
  <section class="tarjeta informe">
    <div class="sutil">Informe del evaluador · ${p.practica ? 'Academia · partido de prácticas' : p.copa ? `${esc(p.copa.nombre)} · ${esc(p.copa.nombreRonda)}` : `Jornada ${perfil.jornada}`}</div>
    <div class="final-marcador">${escudo(p.L)} <b>${esc(p.L.corto)} ${r.marcador.L} - ${r.marcador.V} ${esc(p.V.corto)}</b> ${escudo(p.V)}</div>
    ${r.penaltis ? `<div class="centro"><b>Penaltis: ${r.penaltis.L}-${r.penaltis.V}</b> · pasa ${esc(p[r.ganador].corto)}</div>` : r.prorroga ? `<div class="centro sutil">Tras la prórroga · pasa ${esc(p[r.ganador].corto)}</div>` : ''}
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
  <div class="barra-accion"><button class="btn primario ancho" data-a="seguir">${p.practica ? 'Volver a la Academia' : 'Ver consecuencias'}</button></div>`, {
    repe: (b) => abrirRepeticion(r.historial[+b.dataset.i]),
    seguir: () => {
      if (p.practica) return terminarPractica();
      const q = M.preguntaRueda(D, resumen, etiquetaOp);
      if (!q) return pConsecuencias();
      pRueda(q);
    },
  });
}

// ---------------- Rueda de prensa tras un partido polémico ----------------
function pRueda(q) {
  pantalla(`
  <section class="tarjeta estrecha rueda">
    <div class="sutil">Sala de prensa · después del partido</div>
    <h2>🎙️ Te esperan los periodistas</h2>
    <p class="pregunta-prensa">«${esc(q.texto)}»</p>
    <div class="lista-hab">${M.RESPUESTAS_RUEDA.map(([id, t]) => `<button class="btn opcion" data-a="resp" data-r="${id}">${t}</button>`).join('')}</div>
    <p class="sutil peq">Piensa si de verdad acertaste: la prensa ya ha visto las repeticiones.</p>
  </section>`, {
    resp: (b) => { resumen.rueda = M.responderRueda(perfil, q, b.dataset.r); pConsecuencias(); },
  });
}

function abrirRepeticion(m) {
  if (Visor3D && usar3D) return abrirRepeticion3D(m);
  const cont = document.createElement('div');
  cont.className = 'modal';
  cont.innerHTML = `<div class="caja repe">
    <div class="dec-cab"><span class="dec-tipo">${minTxt(m.minuto)} · ${NOMBRE_TIPO[m.tipo]}</span></div>
    <div class="lienzo"><canvas></canvas></div>
    <p class="peq">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b> · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>
    ${m.tipo.startsWith('tanda') ? '<br><span class="sutil">La línea discontinua marca la línea de gol.</span>' : m.guion.lineaFuera != null ? '<br><span class="sutil">La línea discontinua marca la posición del penúltimo defensor.</span>' : ''}</p>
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
    <div class="dec-cab"><span class="dec-tipo">${minTxt(m.minuto)} · ${NOMBRE_TIPO[m.tipo]}</span><button class="btn sec peq" data-r="cerrar">Cerrar ✕</button></div>
    <div class="repe-visor"></div>
    <p class="peq">Tu decisión: <b>${etiquetaOp(m.tipo, m.decision)}</b> · Lo correcto: <b>${etiquetaOp(m.tipo, m.correcta)}</b>
    ${m.tipo.startsWith('tanda') ? '<br><span class="sutil">La línea azul marca la línea de gol. Prueba la cámara «Portería».</span>' : m.guion.lineaFuera != null ? '<br><span class="sutil">La línea azul marca la posición del penúltimo defensor. Prueba la cámara «Asistente».</span>' : ''}</p>
    <div class="fila"><button class="btn sec" data-r="otra">Ver otra vez</button><button class="btn primario" data-r="cerrar">Cerrar</button></div>
  </div>`;
  document.body.appendChild(cont);
  let visor;
  try {
    visor = new Visor3D(cont.querySelector('.repe-visor'), {
      partido, factores: prox?.factores, conLinea: true,
      camara: m.tipo === 'fuera' ? 'asistente' : m.tipo === 'gol' || m.tipo.startsWith('tanda') ? 'porteria' : 'tv',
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
  const C = CR();
  const p = prox;
  const tipo = tipoProx(p);
  const cupRes = tipo === 'copa' ? Copa.cerrarCopa(D, perfil, resumen, p)
    : tipo === 'cc' ? Int.cerrarPartidoCC(D, perfil, resumen, p)
    : tipo === 'torneo' ? Int.cerrarPartidoTorneo(D, perfil, resumen, p) : null;
  const res = cerrarPartido(D, perfil, resumen, prox);
  const lineasH = res.final ? [] : H.trasPartido(D, perfil, p, resumen, K.categoria(D.carrera, perfil.categoria).sueldo);
  res.lineas.push(...lineasH);
  if (tipo === 'torneo') { perfil.notasTemporada.pop(); perfil.jornada--; } // el torneo es en verano: no cuenta para la liga
  if (cupRes) {
    res.lineas.unshift(...cupRes.lineas);
    res.titulares.unshift(...cupRes.titulares);
    perfil.noticias = [...cupRes.titulares.map((t) => ({ ...t, jornada: perfil.jornada })), ...perfil.noticias].slice(0, 12);
    if (perfil.historial[0]) { perfil.historial[0].copa = p.copa.nombreRonda; perfil.historial[0].int = !!p.internacional; }
  }
  prox = null;
  perfil.prox = null;
  const semana = res.final || tipo === 'torneo' ? [] : [...K.cerrarSemana(perfil, C, true), ...M.semana(D, perfil)];
  const finTemp = !res.final && tipo !== 'torneo' && K.temporadaTerminada(perfil, C);
  G.guardar(perfil);
  const lineas = [...res.lineas, ...semana].map((l) => `<li class="${l.tono}"><span>${l.icono}</span>${esc(l.texto)}</li>`).join('');
  const tits = res.titulares.map((t) => `<article class="titular ${t.cat}"><span class="medio">${esc(t.medio)}</span><h4>${esc(t.texto)}</h4></article>`).join('');
  const reps = Object.entries(K.REPS).map(([k, r]) => `<div class="medidor"><span>${r.icono} ${r.nombre}</span>${barra(perfil.rep[k], 'verde')}<b>${perfil.rep[k]}</b></div>`).join('');
  const R = perfil.redes;
  const redes = R ? R.posts.slice(0, 3).map((x) => `<article class="post ${x.tono} ${x.viral ? 'viral' : ''}"><div class="post-cab"><b>${esc(x.usuario)}</b>${x.viral ? '<span class="tendencia">🔥 Tendencia</span>' : ''}</div><p>${esc(x.texto)}</p></article>`).join('') : '';
  pantalla(`
  <header class="cabecera"><div><div class="cab-nombre">Después del partido</div><div class="sutil">${p.copa ? `${p.internacional ? '🌍' : '🏆'} ${esc(p.copa.nombreRonda)} · ` : ''}${esc(p.L.corto)} ${resumen.marcador.L}-${resumen.marcador.V} ${esc(p.V.corto)}${resumen.penaltis ? ` (${resumen.penaltis.L}-${resumen.penaltis.V} pen.)` : ''}</div></div></header>
  <section class="tarjeta"><h3>Lo que ha pasado</h3><ul class="lineas">${lineas}</ul></section>
  <section class="tarjeta"><h3>La prensa</h3><div class="titulares">${tits}</div></section>
  ${redes ? `<section class="tarjeta"><h3>En redes</h3><div class="feed">${redes}</div><p class="sutil peq">Más en la pestaña 📱 Móvil del despacho.</p></section>` : ''}
  <section class="tarjeta">
    ${reps}${barraInt(perfil)}
    <div class="medidor"><span>🔎 Sospecha</span>${barra(perfil.sospecha, 'roja')}<b>${perfil.sospecha}</b></div>
  </section>
  <div class="barra-accion">
    ${res.final ? '<button class="btn peligro ancho" data-a="final">Continuar…</button>'
      : tipo === 'torneo' ? `<button class="btn primario ancho" data-a="torneo">🌍 Volver a la ${esc(p.copa.nombre)}</button>`
      : finTemp ? '<button class="btn primario ancho" data-a="temporada">🏁 Fin de temporada: ver resultado</button>'
      : '<button class="btn primario ancho" data-a="despacho">Volver al despacho</button>'}
  </div>`, {
    despacho: () => { pestana = 'semana'; mensaje = null; pDespacho(); },
    temporada: irFinTemporada,
    torneo: pTorneo,
    final: () => pFinal(res.final),
  });
}

// ---------------- Fin de temporada ----------------
function pTemporada(r) {
  const p = perfil;
  const titulo = { ascenso: '⬆️ ¡ASCIENDES!', descenso: '⬇️ Descenso de categoría', permanencia: '➖ Sigues en tu categoría' }[r.resultado];
  const texto = {
    ascenso: `La federación te asciende a <b>${esc(r.a.nombre)}</b>. Más sueldo, estadios más grandes… y mucha más presión. Tendrás menos tiempo para decidir.`,
    descenso: `La federación te baja a <b>${esc(r.a.nombre)}</b>. Toca demostrar que mereces volver.`,
    permanencia: `La próxima temporada seguirás en <b>${esc(r.a.nombre)}</b>.`,
  }[r.resultado];
  const medio = pick(D.prensa.medios);
  const titular = { ascenso: `${p.nombre}, ascendido a ${r.a.nombre}`, descenso: `${p.nombre} baja a ${r.a.nombre} tras una temporada para olvidar`, permanencia: `${p.nombre} seguirá en ${r.a.nombre}` }[r.resultado];
  p.noticias = [{ medio, texto: titular, jornada: 0 }, ...p.noticias].slice(0, 12);
  pestana = 'temporada'; mensaje = null;
  // Si eres de la élite y te respetan, otras federaciones quieren ficharte
  const ofertas = r.de.id === 'primera' && r.a.id === 'primera' && r.jugados > 0 && r.media >= 7 && p.rep.federacion >= 70 && K.repMedia(p) >= 55
    ? shuffle(D.paises.filter((x) => x.id !== p.pais)).slice(0, 2) : [];
  // Insignia internacional y torneo de verano
  const lineasInt = Int.revisarInsignia(D, p, r);
  const torneo = Int.prepararTorneo(D, p);
  H.finTemporada(D, p);
  G.guardar(p);
  pantalla(`
  <section class="tarjeta fin-temporada ${r.resultado}">
    <div class="sutil">Fin de la temporada ${p.temporada - 1} · ${esc(r.de.nombre)}</div>
    <h2>${titulo}</h2>
    <div class="cifras">
      <div><b>${r.jugados}</b><span>partidos</span></div>
      <div><b class="${r.jugados ? claseNota(r.media) : ''}">${r.jugados ? fmtNota(r.media) : '–'}</b><span>nota media</span></div>
      <div><b>${p.rep.federacion}</b><span>federación</span></div>
    </div>
    <p>${esc(r.motivo)}</p>
    <p>${texto}</p>
    <article class="titular"><span class="medio">${esc(medio)}</span><h4>${esc(titular)}</h4></article>
    ${lineasInt.length ? `<ul class="lineas">${lineasInt.map((l) => `<li class="${l.tono}"><span>${l.icono}</span>${esc(l.texto)}</li>`).join('')}</ul>` : ''}
    ${torneo ? (torneo.convocado
      ? `<div class="convocatoria"><div class="trofeo">🌍</div><h3>¡Convocado para la ${esc(torneo.nombre)}!</h3><p>Este verano se juega en ${esc(torneo.sede.nombre)}. El Comité Continental te ha elegido entre los mejores árbitros. Cada buen partido puede acercarte a la final.</p></div>`
      : `<p class="sutil">🌍 Este verano se juega la ${esc(torneo.nombre)} en ${esc(torneo.sede.nombre)}. ${p.insignia ? 'Tu reputación ante el Comité Continental no ha bastado para que te convoquen.' : 'Sin insignia internacional no puedes ir: la verás por la tele.'} Campeón: <b>${esc(D.selecciones.find((x) => x.id === torneo.campeon.id).corto)}</b>.</p>`) : ''}
    ${ofertas.length ? `<div class="ofertas-pais"><h3>✈️ Te quieren en el extranjero</h3>
      <p>Tu temporada no ha pasado desapercibida: ${ofertas.length > 1 ? 'dos federaciones te ofrecen' : 'una federación te ofrece'} arbitrar en su Primera División. Conservas tu experiencia, tus habilidades y tu dinero, pero allí nadie te conoce: la afición, la prensa y los clubes empiezan de cero.</p>
      <div class="paises">${ofertas.map((x) => `<button class="pais" data-a="fichar" data-p="${x.id}" style="--c1:${x.colores[0]};--c2:${x.colores[1]}"><span class="bandera"></span><b>Fichar por ${esc(x.nombre)}</b><span class="peq">${esc(x.desc)}</span><span class="chips">${ESTILO_TXT(x.estilo).map((t) => `<i>${t}</i>`).join('')}</span></button>`).join('')}</div>
    </div>` : ''}
    <button class="btn primario ancho" data-a="seguir">${torneo?.convocado ? (ofertas.length ? `Quedarme en ${esc(pais().nombre)} y viajar al torneo` : `🌍 Viajar a la ${esc(torneo.nombre)}`) : `${ofertas.length ? `Quedarme en ${esc(pais().nombre)} y empezar` : 'Empezar'} la temporada ${p.temporada}`}</button>
  </section>`, {
    seguir: () => { pestana = 'semana'; pDespacho(); },
    fichar: (b) => {
      const nuevo = paisDe(b.dataset.p);
      abrirModal(`<h3>✈️ ¿Fichar por ${esc(nuevo.nombre)}?</h3><p>Arbitrarás en ${esc(D.ligas[nuevo.categorias.find((c) => c.id === 'primera').liga].nombre)}. Empiezas de cero con su afición, su prensa y sus clubes.</p>
        <div class="fila"><button class="btn sec" data-c="no">Pensarlo mejor</button><button class="btn primario" data-c="si">Firmar</button></div>`,
      (c) => {
        if (c !== 'si') return;
        const antes = pais();
        p.paisesAnteriores = [...(p.paisesAnteriores || []), p.pais];
        p.pais = nuevo.id; p.categoria = 'primera';
        p.clubes = {}; p.copa = null; p.prox = null; prox = null;
        p.rep.aficionados = 50; p.rep.prensa = 50; p.rep.federacion = 60;
        p.noticias = [{ medio: pick(D.prensa.medios), texto: `${p.nombre} deja ${antes.nombre} y ficha por la federación de ${nuevo.nombre}`, jornada: 0 }, ...p.noticias].slice(0, 12);
        G.guardar(p);
        pestana = 'semana';
        mensaje = { texto: `Bienvenido a ${nuevo.nombre}. Aquí nadie te conoce todavía: toca ganarse el respeto.`, tono: 'bien' };
        pDespacho();
      });
    },
  });
}

// ---------------- Final de carrera ----------------
function pFinal(tipo) {
  const p = perfil, C = D.carrera;
  const esc1 = tipo === 'escandalo';
  const inter = esc1 && p.sobornosInt > 0;
  const cats = [...p.temporadas.map((t) => t.categoria), p.categoria];
  const maxCat = C.categorias[Math.max(...cats.map((c) => K.indiceCat(C, c)))];
  const total = p.negroTotal || p.dineroNegro;
  const vars = { arbitro: p.nombre };
  const portadas = [
    ...D.prensa.titulares[esc1 ? 'escandalo' : 'investigacion'].map((t) => rellenar(t, vars)),
    esc1 ? `${p.sobornosAceptados} partidos amañados y ${euros(total)} en sobres: así operaba ${p.nombre}` : `${p.nombre} pierde la licencia de árbitro para siempre`,
  ];
  if (inter) portadas.unshift(`${p.nombre}, el árbitro que vendió partidos internacionales`);
  const medios = inter ? shuffle([...D.competiciones.mediosExtranjeros, ...D.prensa.medios]) : shuffle(D.prensa.medios);
  const juicio = esc1
    ? `El juez te condena por corrupción en el deporte: inhabilitación de por vida, una multa de ${euros(Math.max(total * 2, 6000))} y la devolución de todo lo cobrado. Los clubes implicados también serán juzgados.`
    : `El Comité de Integridad te retira la licencia de por vida y te obliga a devolver ${euros(total)}. No podrás volver a dirigir ningún partido oficial.`;
  pantalla(`
  <section class="tarjeta final ${tipo}">
    <div class="sello">${inter ? 'ESCÁNDALO INTERNACIONAL' : esc1 ? 'ESCÁNDALO NACIONAL' : 'EXPULSADO DE POR VIDA'}</div>
    <h2>${inter ? `El caso ${esc(p.nombre)} sacude el fútbol mundial` : esc1 ? `El caso ${esc(p.nombre)} sacude el fútbol` : 'Fin de tu carrera arbitral'}</h2>
    ${inter ? `<p>Amañaste ${p.sobornosInt} partido${p.sobornosInt > 1 ? 's' : ''} internacional${p.sobornosInt > 1 ? 'es' : ''}. La policía de varios países investiga a la red de apuestas y el Comité Continental te declara persona non grata.</p>` : ''}
    <div class="portadas">${portadas.map((t, k) => `<article class="titular portada-${k}"><span class="medio">${esc(medios[k % medios.length])}</span><h4>${esc(t)}</h4></article>`).join('')}</div>
    <p>${esc(juicio)}</p>
    <h3>Tu carrera</h3>
    <div class="cifras">
      <div><b>${p.temporadas.length + 1}</b><span>temporadas</span></div>
      <div><b>${p.partidos}</b><span>partidos</span></div>
      <div><b>${p.notas.length ? fmtNota(media(p)) : '–'}</b><span>nota media</span></div>
    </div>
    <div class="cifras">
      <div><b>${esc(maxCat.nombre)}</b><span>máxima categoría</span></div>
      <div><b>${(p.internacionales || []).length}</b><span>partidos internacionales</span></div>
      <div><b class="mala">${p.sobornosAceptados}</b><span>sobornos aceptados</span></div>
      <div><b class="negro">${euros(total)}</b><span>dinero negro</span></div>
    </div>
    <button class="btn primario ancho" data-a="nueva">${H.esHistoria(p) ? 'Empezar una nueva historia' : 'Empezar una nueva carrera'}</button>
  </section>`, {
    nueva: () => { const hist = H.esHistoria(p); G.borrar(); perfil = null; hist ? pNuevaHistoria() : pNuevo(); },
  });
}

iniciar();
