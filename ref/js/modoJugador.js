// Modo historia de jugador: del campo de tierra del barrio a la cantera de un club.
// Las escenas "de película" están en data/jugador.json (personajes, diálogos y decisiones).
import { reproducirEscena, retrato } from './cine.js';
import { PartidoJugador } from './partidoJugador.js';

let X = null; // { pantalla, abrirModal, D, esc, pInicio, G, limpiar(f) }
let j = null; // partida del jugador
export function init(ctx) { X = ctx; }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = (n) => n.toFixed(1).replace('.', ',');
const miles = (n) => Math.round(n).toLocaleString('es-ES');
const esc = (s) => X.esc(s);
const escudo = (eq) => `<span class="escudo" style="--c1:${eq.colores[0]};--c2:${eq.colores[1]}">${esc(eq.abrev)}</span>`;

const PIELES = ['#f3d2b5', '#e8b98f', '#c98f62', '#9a6440', '#6b4026'];
const PELOS = ['#151010', '#3b2416', '#7a4a24', '#c99a52', '#b8442a'];
const PEINADOS = [['corto', 'Corto'], ['rapado', 'Rapado'], ['rizado', 'Rizado'], ['largo', 'Largo'], ['cresta', 'Cresta'], ['coleta', 'Coleta']];
const BARBAS = [['', 'Sin barba'], ['sombra', 'Sombra'], ['corta', 'Corta']];
const PEINADO_3D = { corto: 0, largo: 1, rizado: 2, coleta: 3, rapado: 4, calvo: 4, cresta: 0 };
const NOMBRES = ['Dani', 'Iker', 'Marcos', 'Leo', 'Adri', 'Sergio', 'Nico', 'Hugo', 'Pablo', 'Rubén', 'Óscar', 'Mario', 'Álex', 'Unai', 'Joel', 'Bruno', 'Iván', 'Saúl', 'Gael', 'Aitor'];
const APELLIDOS = ['Mora', 'Soler', 'Vidal', 'Pastor', 'Cano', 'Ríos', 'Nieto', 'Rey', 'Bravo', 'Lara', 'Gil', 'Sanz', 'Toledo', 'Ibarra', 'Campos', 'Duarte', 'Prieto', 'Roldán'];
const plantilla = () => Array.from({ length: 11 }, (_, k) => ({ dorsal: k + 1, nombre: `${pick(NOMBRES)} ${pick(APELLIDOS)}`, pos: k === 0 ? 'POR' : 'JUG' }));

const J = () => X.D.jugador;
const guardar = () => X.G.guardar(j);
const paisDe = (id) => X.D.paises.find((p) => p.id === id) || X.D.paises[0];
const primera = (pais) => { const cs = paisDe(pais).categorias; return X.D.ligas[cs[cs.length - 1].liga]; };
const segunda = (pais) => { const cs = paisDe(pais).categorias; return X.D.ligas[cs[Math.max(0, cs.length - 2)].liga]; };
const buscarClub = (ref) => (ref ? X.D.ligas[ref.liga]?.equipos.find((e) => e.id === ref.id) : null);
const ref = (liga, eq) => ({ liga: liga.id, id: eq.id });

// ---------------- Portada ----------------
export const partida = () => { const p = X.G.cargarDe('jugador'); return p && p.modo === 'jugador' ? p : null; };
export function resumenPortada(p) {
  const pos = J().posiciones[p.posicion]?.nombre || '';
  const club = buscarClub(p.clubDestino);
  return `${esc(pos)} · ${club ? esc(club.nombre) : esc(paisDe(p.pais).nombre)} · ${p.paso === 'hub' ? 'Capítulo 2' : 'Prólogo'}`;
}
export function continuar(p) { X.G.usarRanura('jugador'); j = p; avanzar(); }
export function nueva() {
  X.G.usarRanura('jugador');
  const p = partida();
  if (!p) return pCrear();
  X.abrirModal(`<h3>¿Empezar otra historia de jugador?</h3><p>Se borrará la historia de ${esc(p.nombre)}. Tus partidas de árbitro no se tocan.</p>
    <div class="fila"><button class="btn sec" data-c="no">Cancelar</button><button class="btn peligro" data-c="si">Borrar y empezar</button></div>`,
  (c) => { if (c === 'si') pCrear(); });
}

// ---------------- Creación del jugador ----------------
function pCrear() {
  const borrador = { nombre: '', pais: 'iberica', posicion: 'delantero', dorsal: 9, aspecto: { piel: PIELES[1], pelo: PELOS[0], peinado: 'corto', barba: '' } };
  const vistaRetrato = () => retrato({ ...borrador.aspecto, ropa: '#c8202f', ropa2: '#f4f4f2' }, 'sonrisa');
  const sel = (grupo, val, actual, contenido, extra = '') => `<button class="op-ap ${val === actual ? 'elegido' : ''}" data-a="ap" data-g="${grupo}" data-v="${val}" ${extra}>${contenido}</button>`;
  const pintar = () => {
    const a = borrador.aspecto;
    X.pantalla(`
    <section class="tarjeta crear-jugador">
      <p class="eyebrow">Jugador · historia</p>
      <h2>Crea a tu futbolista</h2>
      <div class="crear-grid">
        <div class="crear-retrato">${vistaRetrato()}<b id="cjNombre">${esc(borrador.nombre || 'Tu nombre')}</b><span class="sutil">#${borrador.dorsal} · ${esc(J().posiciones[borrador.posicion].nombre)}</span></div>
        <div class="crear-campos">
          <label>Nombre<input id="cjIn" maxlength="22" placeholder="Cómo te llaman en el barrio" value="${esc(borrador.nombre)}"></label>
          <label>País de origen
            <select id="cjPais">${X.D.paises.map((p) => `<option value="${p.id}" ${p.id === borrador.pais ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select>
          </label>
          <div class="grupo"><span>Posición</span><div class="posiciones">
            ${Object.entries(J().posiciones).map(([id, p]) => `<button class="pos ${id === borrador.posicion ? 'elegido' : ''}" data-a="pos" data-v="${id}"><b>${esc(p.nombre)}</b><span class="peq">${esc(p.desc)}</span></button>`).join('')}
          </div></div>
          <div class="grupo"><span>Piel</span><div class="fila-ap">${PIELES.map((c) => sel('piel', c, a.piel, '', `style="--c:${c}"`)).join('')}</div></div>
          <div class="grupo"><span>Pelo</span><div class="fila-ap">${PELOS.map((c) => sel('pelo', c, a.pelo, '', `style="--c:${c}"`)).join('')}</div></div>
          <div class="grupo"><span>Peinado</span><div class="fila-ap txt">${PEINADOS.map(([v, t]) => sel('peinado', v, a.peinado, t)).join('')}</div></div>
          <div class="grupo"><span>Barba</span><div class="fila-ap txt">${BARBAS.map(([v, t]) => sel('barba', v, a.barba, t)).join('')}</div></div>
          <label>Dorsal<input id="cjDorsal" type="number" min="1" max="99" value="${borrador.dorsal}"></label>
        </div>
      </div>
      <div class="acciones"><button class="btn sec" data-a="volver">Volver</button><button class="btn primario" data-a="empezar">Empezar la historia</button></div>
    </section>`, {
      volver: () => X.pInicio(),
      pos: (b) => { leer(); borrador.posicion = b.dataset.v; borrador.dorsal = J().posiciones[b.dataset.v].dorsal; pintar(); },
      ap: (b) => { leer(); borrador.aspecto[b.dataset.g] = b.dataset.v; pintar(); },
      empezar: () => { leer(); empezar(borrador); },
    });
    const inp = document.getElementById('cjIn');
    inp.addEventListener('input', () => { document.getElementById('cjNombre').textContent = inp.value.trim() || 'Tu nombre'; });
  };
  const leer = () => {
    borrador.nombre = document.getElementById('cjIn').value.trim();
    borrador.pais = document.getElementById('cjPais').value;
    borrador.dorsal = clamp(parseInt(document.getElementById('cjDorsal').value, 10) || borrador.dorsal, 1, 99);
  };
  pintar();
}

function empezar(b) {
  const pos = J().posiciones[b.posicion];
  const liga = primera(b.pais);
  const top = [...liga.equipos].sort((x, y) => y.nivel - x.nivel).slice(0, 3);
  j = {
    modo: 'jugador', version: 1,
    nombre: b.nombre || 'Chaval', pais: b.pais, posicion: b.posicion, dorsal: b.dorsal, aspecto: b.aspecto,
    hab: { ...pos.hab }, caracter: { humilde: 0, ambicioso: 0, rebelde: 0 },
    seguidores: 1200, rel: {}, paso: 'barrio', partidos: [],
    club: ref(liga, pick(top)), clubDestino: null, ofertas: null, decisiones: [],
  };
  guardar();
  avanzar();
}

// ---------------- Textos y efectos de las escenas ----------------
function vars() {
  const club = buscarClub(j.club), dest = buscarClub(j.clubDestino);
  const nb = j.partidos.find((p) => p.tipo === 'barrio')?.nota ?? 6;
  const np = j.partidos.find((p) => p.tipo === 'prueba')?.nota ?? 6;
  const ry = j.rel.yerai ?? 50;
  return {
    nombre: j.nombre, pais: paisDe(j.pais).nombre, club: club?.nombre || 'club', clubDestino: dest?.nombre || 'club',
    ciudadDestino: dest?.ciudad || 'la ciudad', seguidores: miles(j.seguidores),
    exprOjeador: nb >= 7 ? 'sonrisa' : nb >= 5.5 ? 'neutral' : 'serio',
    valoracionOjeador: nb >= 7.5 ? 'Lo de hoy no ha sido casualidad. Hacía años que no veía a un chaval leer así el partido.'
      : nb >= 6 ? 'No has jugado tu mejor partido, pero he visto cosas que no se enseñan: hambre y valentía.'
        : 'Hoy no te ha salido nada. Y aun así no te has escondido ni una vez. Eso es lo que he venido a ver.',
    exprVeredicto: np >= 7 ? 'feliz' : np >= 6 ? 'sonrisa' : 'serio',
    veredicto: np >= 7 ? '{nombre}: has sido el mejor de la jornada. El {club} quiere que te quedes. Hay plaza para ti en la cantera.'
      : np >= 6 ? '{nombre}: nos has convencido. No ha sido perfecto, pero hay una plaza para ti en el {club}, si la quieres.'
        : '{nombre}: hoy no ha sido tu día. El {club} no puede ofrecerte plaza esta vez.',
    exprYerai: ry >= 55 ? 'sonrisa' : 'enfadado',
    reaccionYerai: ry >= 55 ? 'Oye… lo de antes, sin rencor. Ojalá coincidamos otra vez.' : np >= 6 ? 'Suerte de principiante. Ya nos veremos.' : 'Te lo dije: esto no es tu barrio.',
  };
}
function texto(t) {
  const v = vars();
  let s = String(t ?? '');
  for (let k = 0; k < 2; k++) s = s.replace(/\{(\w+)\}/g, (m, n) => (v[n] != null ? v[n] : m));
  return s;
}
function personaje(id) {
  if (id === 'tu') {
    const club = buscarClub(j.clubDestino);
    const c = club && j.paso !== 'despedida' ? club.colores : ['#c8202f', '#f4f4f2'];
    return { nombre: j.nombre, rol: J().posiciones[j.posicion].nombre, aspecto: { ...j.aspecto, ropa: c[0], ropa2: c[1] } };
  }
  return J().personajes[id] || { nombre: id, rol: '', aspecto: {} };
}
const NOMBRE_HAB = { tiro: 'Tiro', pase: 'Pase', regate: 'Regate', fisico: 'Físico', cabeza: 'Cabeza' };
function aplicar(ef) {
  const out = [];
  if (ef.tono) j.caracter[ef.tono] = (j.caracter[ef.tono] || 0) + 1;
  for (const [id, v] of Object.entries(ef.rel || {})) {
    j.rel[id] = clamp((j.rel[id] ?? 50) + v, 0, 100);
    out.push({ icono: v >= 0 ? '💚' : '💔', texto: `${personaje(id).nombre} ${v >= 0 ? 'lo recordará' : 'no lo olvidará'}`, tono: v >= 0 ? 'bueno' : 'malo' });
  }
  if (ef.seguidores) { j.seguidores = Math.max(0, j.seguidores + ef.seguidores); out.push({ icono: '📱', texto: `${ef.seguidores > 0 ? '+' : ''}${miles(ef.seguidores)} seguidores`, tono: ef.seguidores > 0 ? 'bueno' : 'malo' }); }
  for (const [h, v] of Object.entries(ef.hab || {})) { j.hab[h] = clamp(j.hab[h] + v, 1, 99); out.push({ icono: '📈', texto: `${NOMBRE_HAB[h]} ${v > 0 ? '+' : ''}${v}`, tono: v > 0 ? 'bueno' : 'malo' }); }
  guardar();
  return out;
}
const conVars = (e) => ({
  ...e,
  lineas: e.lineas.map(([q, ex, t]) => [q, ex ? texto(ex) : ex, t]),
  colores: e.fondo === 'vestuario' ? (buscarClub(j.clubDestino) || buscarClub(j.club))?.colores : e.colores,
});
function escena(id, siguiente) {
  const e = J().escenas[id];
  X.pantalla('<section class="cine-cont"></section>', {});
  const r = reproducirEscena(document.querySelector('.cine-cont'), conVars(e), {
    personaje, texto, aplicar,
    alFin: (el) => { if (el) j.decisiones.push({ escena: id, tono: el.tono, tarde: !!el.tarde }); j.paso = siguiente; guardar(); avanzar(); },
  });
  X.limpiar(r.destruir);
}

// ---------------- Partidos ----------------
function equipoPrueba(club, sufijo, colores) {
  return { id: `${club.id}-${sufijo}`, nombre: `${club.nombre} · ${sufijo}`, corto: `${club.corto} ${sufijo}`, abrev: club.abrev, colores, jugadores: plantilla() };
}
function partido(tipo, siguiente) {
  const P = J().partidos[tipo];
  let local, visitante;
  if (tipo === 'barrio') { local = { ...P.local, jugadores: plantilla() }; visitante = { ...P.visitante, jugadores: plantilla() }; }
  else { const club = buscarClub(j.club); local = equipoPrueba(club, 'Azul', ['#1d3a8a', '#f4f4f2']); visitante = equipoPrueba(club, 'Blanco', ['#f4f4f2', '#222222']); }
  X.pantalla(`<section class="pj-cont"><div class="pj-intro"><p class="eyebrow">${esc(P.titulo)}</p><h2>${escudo(local)} ${esc(local.corto)} <span class="sutil">vs</span> ${esc(visitante.corto)} ${escudo(visitante)}</h2>
    <p>El partido avanza solo. Cuando el balón llegue a ti, se congela: elige qué hacer y acierta en la barra de precisión.</p>
    <button class="btn primario" data-a="jugar">Saltar al campo</button></div></section>`, {
    jugar: () => {
      const cont = document.querySelector('.pj-cont');
      const pj = new PartidoJugador(cont, {
        local, visitante, mio: 'L', titulo: P.titulo, duracion: P.duracion, momentos: P.momentos,
        nivelPropio: P.nivelPropio, nivelRival: P.nivelRival, factores: P.factores,
        yo: { nombre: j.nombre, dorsal: j.dorsal, posicion: j.posicion, hab: j.hab, aspecto: { piel: j.aspecto.piel, pelo: j.aspecto.pelo, peinado3d: PEINADO_3D[j.aspecto.peinado] ?? 0 } },
      }, (r) => trasPartido(tipo, r, siguiente, local, visitante));
      X.limpiar(() => pj.destruir());
    },
  });
}
function trasPartido(tipo, r, siguiente, local, visitante) {
  const nota = clamp(r.nota, 3, 10);
  r = { ...r, marcador: `${r.marcador.yo} - ${r.marcador.el}`, gana: r.gana === 'yo' };
  j.partidos.push({ tipo, nota, goles: r.goles, asist: r.asist, marcador: r.marcador, rival: visitante.corto, gana: r.gana });
  const ganSeg = Math.round(Math.max(0, (nota - 5) * 350 + r.goles * 900 + r.asist * 400 + (r.gana ? 300 : 0)));
  j.seguidores += ganSeg;
  // cada partido enseña: mejora una de las habilidades propias de tu posición
  const base = J().posiciones[j.posicion].hab;
  const mejora = pick(Object.keys(base).sort((a, b) => base[b] - base[a]).slice(0, 3));
  const sube = nota >= 7 ? 2 : 1;
  j.hab[mejora] = clamp(j.hab[mejora] + sube, 1, 99);
  j.paso = siguiente;
  guardar();
  const post = r.goles >= 2 ? `¿Esto es un partido de ${tipo === 'barrio' ? 'barrio' : 'prueba'} o una final de Champions? ${r.goles} goles de ${j.nombre} 🔥🔥`
    : r.goles === 1 ? `GOOOOL de ${j.nombre}. Lo dije y lo repito: este chaval va a llegar ⚽`
      : nota >= 6.5 ? `Sin gol, pero mandando en el campo. ${j.nombre} sigue sumando 💪`
        : `Día complicado para ${j.nombre}. Los grandes también tienen días malos. A seguir 🙌`;
  X.pantalla(`
  <section class="tarjeta tras-partido">
    <p class="eyebrow">Final del partido</p>
    <h2>${escudo(local)} ${esc(local.corto)} ${r.marcador} ${esc(visitante.corto)} ${escudo(visitante)}</h2>
    <div class="nota-grande ${nota >= 7.5 ? 'buena' : nota >= 5.5 ? 'media' : 'mala'}">${fmt(nota)}</div>
    <p class="sutil">${r.goles} gol${r.goles === 1 ? '' : 'es'} · ${r.asist} asistencia${r.asist === 1 ? '' : 's'}</p>
    <div class="post-red">
      <div class="post-cab"><span class="mini-ret">${retrato(J().personajes.quique.aspecto, 'feliz')}</span><b>@${esc(j.nombre.toLowerCase().replace(/\s+/g, ''))}_oficial</b><span class="sutil peq">publicado por Quique</span></div>
      <p>${esc(post)}</p>
      <p class="sutil peq">❤️ ${miles(ganSeg * 0.8 + 120)} · 🔁 ${miles(ganSeg * 0.15 + 20)} · +${miles(ganSeg)} seguidores</p>
    </div>
    <p class="mejora">📈 Has mejorado en <b>${NOMBRE_HAB[mejora]}</b> (+${sube})</p>
    <div class="acciones"><button class="btn primario" data-a="seguir">Continuar la historia</button></div>
  </section>`, { seguir: () => avanzar() });
}

// ---------------- Ofertas ----------------
function generarOfertas() {
  const np = j.partidos.find((p) => p.tipo === 'prueba')?.nota ?? 6;
  const club = buscarClub(j.club), ligaP = primera(j.pais);
  const out = [];
  if (np >= 6) out.push({ ...j.club, nota: 'El club de tu prueba. Cantera de élite: mucha competencia, pero el mejor escaparate.', minutos: 'Pocos al principio', nivel: 'Élite' });
  const otrosP = ligaP.equipos.filter((e) => e.id !== club.id && e.nivel < club.nivel).sort((a, b) => b.nivel - a.nivel);
  const media = otrosP[Math.floor(otrosP.length / 3)] || otrosP[0];
  if (media) out.push({ ...ref(ligaP, media), nota: 'Club de Primera con buena cantera. Más fácil hacerse un hueco.', minutos: 'Bastantes', nivel: 'Alto' });
  if (np >= 6.8 || j.seguidores >= 6000) {
    const otros = X.D.paises.filter((p) => p.id !== j.pais);
    const pa = pick(otros), liga = primera(pa.id);
    const eq = [...liga.equipos].sort((a, b) => b.nivel - a.nivel)[1 + Math.floor(Math.random() * 3)];
    out.push({ ...ref(liga, eq), nota: `Lejos de casa, en ${pa.nombre}. Otro idioma, otro fútbol… y una gran apuesta por ti.`, minutos: 'Muchos', nivel: 'Alto', fuera: true });
  }
  if (out.length < 2) {
    const s = segunda(j.pais), eq = [...s.equipos].sort((a, b) => b.nivel - a.nivel)[0];
    out.push({ ...ref(s, eq), nota: 'Club de Segunda que lleva meses siguiéndote. Jugarás desde el primer día.', minutos: 'Titular', nivel: 'Medio' });
  }
  return out;
}
function pOfertas() {
  if (!j.ofertas) { j.ofertas = generarOfertas(); guardar(); }
  X.pantalla(`
  <section class="tarjeta ofertas-jug">
    <p class="eyebrow">Capítulo 1 · Ofertas</p>
    <h2>¿Dónde empieza tu carrera?</h2>
    <p class="sutil">Elige con la cabeza, no con el escudo. Esta decisión no tiene vuelta atrás.</p>
    <div class="ofertas-lista">
      ${j.ofertas.map((o, k) => {
        const c = buscarClub(o);
        const liga = X.D.ligas[o.liga];
        return `<button class="oferta-club" data-a="elegir" data-k="${k}" style="--c1:${c.colores[0]};--c2:${c.colores[1]}">
          <span class="franja"></span>
          <span class="cab">${escudo(c)}<b>${esc(c.nombre)}</b>${o.fuera ? '<span class="chip">✈️ Extranjero</span>' : ''}</span>
          <span class="sutil peq">${esc(liga.nombre)} · ${esc(c.ciudad || '')}</span>
          <span class="txt">${esc(o.nota)}</span>
          <span class="datos"><span>⏱️ Minutos: <b>${esc(o.minutos)}</b></span><span>🏫 Cantera: <b>${esc(o.nivel)}</b></span></span>
        </button>`;
      }).join('')}
    </div>
  </section>`, {
    elegir: (b) => {
      const o = j.ofertas[+b.dataset.k], c = buscarClub(o);
      X.abrirModal(`<h3>¿Fichar por el ${esc(c.nombre)}?</h3><p>${esc(o.nota)}</p>
        <div class="fila"><button class="btn sec" data-c="no">Pensarlo</button><button class="btn primario" data-c="si">Firmar</button></div>`,
      (r) => {
        if (r !== 'si') return;
        j.clubDestino = { liga: o.liga, id: o.id }; j.fuera = !!o.fuera;
        j.seguidores += 1500; j.paso = 'despedida'; guardar(); avanzar();
      });
    },
  });
}

// ---------------- Hub del jugador ----------------
function pHub() {
  const club = buscarClub(j.clubDestino);
  const car = j.caracter, totC = car.humilde + car.ambicioso + car.rebelde || 1;
  const dom = Object.entries(car).sort((a, b) => b[1] - a[1])[0][0];
  const DOM = { humilde: '🤝 Humilde: la gente confía en ti', ambicioso: '🔥 Ambicioso: quieres comerte el mundo', rebelde: '⚡ Rebelde: nadie te dice qué hacer' };
  const relIds = ['irene', 'tomas', 'quique', 'montoro', 'lanza', 'yerai', 'ferreira'].filter((id) => j.rel[id] != null);
  const media = j.partidos.length ? j.partidos.reduce((s, p) => s + p.nota, 0) / j.partidos.length : 0;
  X.pantalla(`
  <section class="hub-jug">
    <div class="hub-cab" style="--c1:${club.colores[0]};--c2:${club.colores[1]}">
      <div class="hub-ret">${retrato(personaje('tu').aspecto, 'sonrisa')}</div>
      <div>
        <p class="eyebrow">${escudo(club)} ${esc(club.nombre)} · Juvenil</p>
        <h2>${esc(j.nombre)} <span class="dorsal">#${j.dorsal}</span></h2>
        <p class="sutil">${esc(J().posiciones[j.posicion].nombre)} · ${esc(paisDe(j.pais).nombre)}</p>
        <div class="hub-datos"><span>📱 <b>${miles(j.seguidores)}</b> seguidores</span><span>⚽ <b>${j.partidos.reduce((s, p) => s + p.goles, 0)}</b> goles</span><span>⭐ Media <b>${fmt(media)}</b></span></div>
      </div>
    </div>
    <div class="hub-grid">
      <article class="tarjeta">
        <h3>Habilidades</h3>
        ${Object.entries(j.hab).map(([h, v]) => `<div class="medidor"><span>${NOMBRE_HAB[h]}</span><div class="barra"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}
      </article>
      <article class="tarjeta">
        <h3>Carácter</h3>
        <p>${DOM[dom]}</p>
        ${Object.entries(car).map(([t, v]) => `<div class="medidor ${t}"><span>${t[0].toUpperCase() + t.slice(1)}</span><div class="barra"><i style="width:${(v / totC) * 100}%"></i></div><b>${v}</b></div>`).join('')}
      </article>
      <article class="tarjeta">
        <h3>Tu gente</h3>
        <div class="rel-lista">${relIds.map((id) => { const p = personaje(id), v = j.rel[id]; return `<div class="rel-jug"><span class="mini-ret">${retrato(p.aspecto, v >= 60 ? 'sonrisa' : v <= 40 ? 'serio' : 'neutral')}</span><span><b>${esc(p.nombre)}</b><span class="sutil peq">${esc(p.rol)}</span></span><div class="barra ${v >= 60 ? '' : v <= 40 ? 'roja' : 'azul'}"><i style="width:${v}%"></i></div></div>`; }).join('')}</div>
      </article>
      <article class="tarjeta">
        <h3>Partidos</h3>
        ${j.partidos.map((p) => `<div class="fila-partido"><span>${p.tipo === 'barrio' ? '🏘️ Final del barrio' : '🎯 Jornada de pruebas'}</span><span>${p.marcador}</span><span>${p.goles}⚽ ${p.asist}🅰️</span><b class="${p.nota >= 7.5 ? 'buena' : p.nota >= 5.5 ? 'media' : 'mala'}">${fmt(p.nota)}</b></div>`).join('')}
      </article>
    </div>
    <article class="tarjeta proximo-cap">
      <h3>Capítulo 2 · La cantera</h3>
      <p class="sutil">Entrenamientos, la confianza del míster, tus redes sociales y el salto al primer equipo llegarán en la próxima entrega.</p>
      <span class="chip">Próximamente</span>
    </article>
    <div class="acciones"><button class="btn sec" data-a="portada">Volver a la portada</button><button class="btn" data-a="repetir">Volver a ver la llegada</button></div>
  </section>`, {
    portada: () => X.pInicio(),
    repetir: () => escena('cantera', 'hub'),
  });
}

// ---------------- Recorrido del prólogo ----------------
const PASOS = {
  barrio: () => escena('barrio', 'partidoBarrio'),
  partidoBarrio: () => partido('barrio', 'ojeador'),
  ojeador: () => escena('ojeador', 'casa'),
  casa: () => escena('casa', 'pruebaLlegada'),
  pruebaLlegada: () => escena('pruebaLlegada', 'partidoPrueba'),
  partidoPrueba: () => partido('prueba', 'veredicto'),
  veredicto: () => escena('veredicto', 'ofertas'),
  ofertas: () => pOfertas(),
  despedida: () => escena('despedida', 'cantera'),
  cantera: () => escena('cantera', 'hub'),
  hub: () => pHub(),
};
function avanzar() { (PASOS[j.paso] || PASOS.hub)(); }
