// Modo historia de jugador: del campo de tierra del barrio a la cantera de un club.
// Las escenas "de película" están en data/jugador.json (personajes, diálogos y decisiones).
import { reproducirEscena, retrato } from './cine.js';
import { PartidoJugador } from './partidoJugador.js';
import { entreno, nombreEntreno } from './entrenos.js';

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
  return `${esc(pos)} · ${club ? esc(club.nombre) : esc(paisDe(p.pais).nombre)} · ${p.paso === 'cap2' ? `Capítulo 2 · Semana ${p.c2?.semana || 1}` : p.paso === 'cap2fin' ? 'Capítulo 2 completado' : p.paso === 'hub' ? 'En la cantera' : 'Prólogo'}`;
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
    ...varsC2(ry),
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
  const c = j.c2;
  if (c) {
    const MED = { confianza: ['🧠', 'Confianza del míster'], forma: ['🔋', 'Forma'], animo: ['🙂', 'Ánimo'] };
    for (const k of Object.keys(MED)) if (ef[k]) { c[k] = clamp(c[k] + ef[k], 0, 100); out.push({ icono: MED[k][0], texto: `${MED[k][1]} ${ef[k] > 0 ? '+' : ''}${ef[k]}`, tono: ef[k] > 0 ? 'bueno' : 'malo' }); }
  }
  for (const [h, v] of Object.entries(ef.hab || {})) { j.hab[h] = clamp(j.hab[h] + v, 1, 99); out.push({ icono: '📈', texto: `${NOMBRE_HAB[h]} ${v > 0 ? '+' : ''}${v}`, tono: v > 0 ? 'bueno' : 'malo' }); }
  guardar();
  return out;
}
const conVars = (e) => ({
  ...e,
  fondo: texto(e.fondo),
  lineas: e.lineas.map(([q, ex, t]) => [q, ex ? texto(ex) : ex, t]),
  colores: texto(e.fondo) === 'vestuario' ? (buscarClub(j.clubDestino) || buscarClub(j.club))?.colores : e.colores,
});
function escena(id, siguiente) {
  const e = J().escenas[id];
  X.pantalla('<section class="cine-cont"></section>', {});
  const r = reproducirEscena(document.querySelector('.cine-cont'), conVars(e), {
    personaje, texto, aplicar,
    alFin: (el) => {
      if (el) j.decisiones.push({ escena: id, tono: el.tono, tarde: !!el.tarde });
      if (typeof siguiente === 'function') { guardar(); return siguiente(el); }
      j.paso = siguiente; guardar(); avanzar();
    },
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
  const relIds = ['irene', 'tomas', 'quique', 'montoro', 'lanza', 'yerai', 'ferreira', 'nico', 'vertice'].filter((id) => j.rel[id] != null);
  const jugados = j.partidos.filter((p) => p.nota != null);
  const media = jugados.length ? jugados.reduce((s, p) => s + p.nota, 0) / jugados.length : 0;
  X.pantalla(`
  <section class="hub-jug">
    <div class="hub-cab" style="--c1:${club.colores[0]};--c2:${club.colores[1]}">
      <div class="hub-ret">${retrato(personaje('tu').aspecto, 'sonrisa')}</div>
      <div>
        <p class="eyebrow">${escudo(club)} ${esc(club.nombre)} · Juvenil${j.patrocinador ? ' · 👟 Vértice' : ''}</p>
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
        ${j.partidos.slice().reverse().map((p) => `<div class="fila-partido"><span>${p.etiqueta ? esc(p.etiqueta) : p.tipo === 'barrio' ? '🏘️ Final del barrio' : '🎯 Jornada de pruebas'}</span><span>${p.marcador}</span><span>${p.goles}⚽ ${p.asist}🅰️</span><b class="${p.nota == null ? 'sutil' : p.nota >= 7.5 ? 'buena' : p.nota >= 5.5 ? 'media' : 'mala'}">${p.nota == null ? '—' : fmt(p.nota)}</b></div>`).join('')}
      </article>
    </div>
    ${j.paso === 'hub' ? `<article class="tarjeta proximo-cap listo">
      <h3>Capítulo 2 · La cantera</h3>
      <p class="sutil">${esc(J().cap2.objetivo)}</p>
      <button class="btn primario" data-a="cap2">Empezar el capítulo 2</button>
    </article>` : j.paso === 'cap2fin' ? `<article class="tarjeta proximo-cap">
      <h3>Capítulo 2 completado · ${esc(FIN_TXT[j.c2.fin] || '')}</h3>
      <p class="sutil">Capítulo 3 · El salto al primer equipo: la estrella veterana, la agente, tu debut en Primera y el derbi final llegarán en la próxima entrega.</p>
      <span class="chip">Próximamente</span>
    </article>` : ''}
    <div class="acciones">${j.paso === 'cap2' ? '<button class="btn primario" data-a="semana">Volver a la semana</button>' : ''}<button class="btn sec" data-a="portada">Volver a la portada</button></div>
  </section>`, {
    portada: () => X.pInicio(),
    semana: () => pSemana(),
    cap2: () => { iniciarC2(); avanzar(); },
  });
}

// ================= Capítulo 2 · La cantera =================
const C2 = () => J().cap2;
const FIN_TXT = { campeon: '🏆 Campeones de la Copa juvenil', final: '🥈 Subcampeones de la Copa juvenil', semi: 'Eliminados en semifinales', fuera: 'Sin clasificar para la Copa' };
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };
const poisson = (l) => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= Math.random(); } while (p > L); return k - 1; };
const nivelJ = (eq) => Math.round(50 + (eq.nivel - 60) * 0.5);
const juv = (eq) => ({ id: eq.id, nombre: `${eq.nombre} Juvenil`, corto: `${eq.corto} Juv.`, abrev: eq.abrev, colores: eq.colores, nivel: eq.nivel, jugadores: plantilla() });
const clubC2 = (id) => { const c = j.c2; const r = c.equipos.find((e) => e.id === id) || (id === j.club.id ? j.club : null); return buscarClub(r); };
const yeraiCompa = () => j.club.id === j.clubDestino.id;
const rolDe = (conf) => (conf >= C2().titular ? 'titular' : conf >= C2().suplente ? 'suplente' : 'fuera');
const ROL_TXT = { titular: '🟢 Titular', suplente: '🟡 Suplente (entras en la 2.ª parte)', fuera: '🔴 No convocado' };

function iniciarC2() {
  const dest = buscarClub(j.clubDestino), liga = X.D.ligas[j.clubDestino.liga];
  let otros = shuffle(liga.equipos.filter((e) => e.id !== dest.id && e.id !== j.club.id));
  // si Yerai juega en otro club de tu misma liga, ese club también está en la liga juvenil
  if (!yeraiCompa() && j.club.liga === j.clubDestino.liga) otros = [buscarClub(j.club), ...otros];
  otros = otros.slice(0, 7);
  const equipos = [dest, ...otros].map((e) => ({ liga: liga.id, id: e.id }));
  const tabla = {};
  for (const e of equipos) tabla[e.id] = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 };
  j.c2 = { semana: 1, confianza: 45, forma: 85, animo: 60, acciones: 2, equipos, calendario: otros.map((e) => e.id), tabla, vistas: [], muro: [], objetivo: null, polemica: false, patrocinio: false, semi: null, final: null, fin: null, ultimoRival: '' };
  j.paso = 'cap2';
  guardar();
}

function varsC2(ry) {
  const c = j.c2;
  if (!c) return {};
  const dest = buscarClub(j.clubDestino), comp = yeraiCompa();
  const ult = j.partidos[j.partidos.length - 1];
  const pos = posicionTabla();
  return {
    clubCorto: (dest?.corto || '').toLowerCase().replace(/\s+/g, ''), rival: c.ultimoRival, nota: ult ? fmt(ult.nota) : '',
    fondoYerai: comp ? 'vestuario' : 'ciudad',
    introYerai: comp ? 'Primer entrenamiento con todo el grupo. Un chico con cresta deja su bolsa en la taquilla de al lado. Lo conoces.'
      : 'Partido amistoso entre canteras en la ciudad deportiva. En el otro equipo, una cresta inconfundible: Yerai juega en el {club}.',
    exprYerai2: ry >= 55 ? 'sonrisa' : 'serio',
    lineaYerai: comp ? (ry >= 55 ? 'Al final coincidimos, barrio. Compañeros… y rivales por el mismo puesto.' : 'Mira quién está aquí. Que te quede clara una cosa: el puesto es mío.')
      : (ry >= 55 ? 'Al final no coincidimos. Una pena… o no: así podré ganarte en la Copa.' : 'Disfruta del {clubDestino}. Nosotros jugamos en otra liga. Literalmente.'),
    exprMister: c.confianza >= C2().titular ? 'feliz' : c.confianza >= C2().suplente ? 'neutral' : 'serio',
    charlaMister: c.confianza >= C2().titular ? 'Te he visto estas semanas. Desde hoy eres titular, y es porque te lo has ganado. Ahora no lo sueltes.'
      : c.confianza >= C2().suplente ? 'Vas por buen camino, pero todavía no eres titular. Calidad tienes; te falta constancia.'
        : 'Te voy a ser sincero: ahora mismo no cuento contigo. O cambias algo, o esto se te escapa.',
    rivalFinal: c.final ? clubC2(c.final)?.corto : '',
    introFinal: comp ? 'Enfrente, el juvenil del {rivalFinal}. Yerai, a tu lado en la fila, te da un golpe en el hombro.' : 'Enfrente, el juvenil del {club}. En la otra fila, una cresta conocida.',
    lineaFinalYerai: comp ? 'Hoy somos uno, barrio. Hoy no hay puestos.' : ry >= 55 ? 'Que gane el mejor. Lo digo en serio.' : 'Hoy te devuelvo al autobús de La Ribera.',
    introFinSemi: c.fin === 'fuera' ? `Última jornada de liga. Acabáis ${pos}.º: fuera de la Copa juvenil.` : 'Semifinal perdida. A un solo paso de la final.',
  };
}

function posicionTabla() {
  const c = j.c2;
  if (!c) return 0;
  const orden = Object.entries(c.tabla).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc) || b[1].gf - a[1].gf);
  return orden.findIndex(([id]) => id === j.clubDestino.id) + 1;
}
function ordenTabla() {
  return Object.entries(j.c2.tabla).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc) || b[1].gf - a[1].gf);
}
function sumar(id, gf, gc) {
  const t = j.c2.tabla[id];
  t.pj++; t.gf += gf; t.gc += gc;
  if (gf > gc) { t.g++; t.pts += 3; } else if (gf === gc) { t.e++; t.pts++; } else t.p++;
}
// el resto de partidos de la jornada
function simularJornada(rivalId) {
  const ids = shuffle(Object.keys(j.c2.tabla).filter((id) => id !== j.clubDestino.id && id !== rivalId));
  for (let k = 0; k + 1 < ids.length; k += 2) {
    const a = clubC2(ids[k]), b = clubC2(ids[k + 1]);
    const ga = poisson(clamp(1.35 + (a.nivel - b.nivel) / 40, 0.4, 2.6)), gb = poisson(clamp(1.2 + (b.nivel - a.nivel) / 40, 0.4, 2.6));
    sumar(a.id, ga, gb); sumar(b.id, gb, ga);
  }
}
function infoSemana() {
  const c = j.c2;
  if (c.semana <= 7) return { comp: `Liga juvenil · Jornada ${c.semana}`, rival: c.calendario[c.semana - 1], tipo: 'liga' };
  if (c.semana === 8) return { comp: 'Copa juvenil · Semifinal', rival: c.semi, tipo: 'semi' };
  return { comp: 'Copa juvenil · Final', rival: c.final, tipo: 'final' };
}
// escenas que tocan esta semana (cada una se ve una sola vez)
function escenaPendiente() {
  const c = j.c2;
  const visto = (k) => { if (c.vistas.includes(k)) return true; c.vistas.push(k); guardar(); return false; };
  if (c.fin) return null;
  const fija = C2().escenasFijas[c.semana];
  if (fija && !visto(`${c.semana}:${fija}`)) return fija;
  if (c.polemica) { c.polemica = false; guardar(); return 'c2_polemica'; }
  if (!c.patrocinio && j.seguidores >= 12000) { c.patrocinio = true; guardar(); return 'c2_patrocinio'; }
  if (c.semana === 7 && !visto('7:ev')) return pick(C2().eventos);
  if (c.semana === 3 && !visto('3:ev') && Math.random() < 0.5) return pick(C2().eventos);
  return null;
}

function medidorC2(nombre, v, clase = '') { return `<div class="medidor"><span>${nombre}</span><div class="barra ${clase}"><i style="width:${v}%"></i></div><b>${Math.round(v)}</b></div>`; }

function pSemana() {
  const c = j.c2;
  if (!c) { iniciarC2(); }
  if (j.c2.fin) {
    const id = { campeon: 'c2_fin_campeon', final: 'c2_fin_final', semi: 'c2_fin_semi', fuera: 'c2_fin_semi' }[j.c2.fin];
    return escena(id, 'cap2fin');
  }
  const pend = escenaPendiente();
  if (pend) return escena(pend, (el) => {
    if (pend === 'c2_patrocinio' && el && el.tono !== 'rebelde') j.patrocinador = true;
    guardar(); pSemana();
  });
  const C = j.c2, inf = infoSemana(), dest = buscarClub(j.clubDestino), rival = clubC2(inf.rival);
  const rol = rolDe(C.confianza);
  const A = C2().acciones;
  const orden = ordenTabla();
  X.pantalla(`
  <section class="semana-jug">
    <div class="semana-cab" style="--c1:${dest.colores[0]};--c2:${dest.colores[1]}">
      <div>
        <p class="eyebrow">Capítulo 2 · La cantera</p>
        <h2>Semana ${C.semana} <span class="sutil">de 9</span></h2>
        <p class="sutil peq">🎯 ${esc(C2().objetivo)}</p>
      </div>
      <div class="semana-ret">${retrato(personaje('tu').aspecto, C.animo >= 60 ? 'sonrisa' : C.animo <= 35 ? 'triste' : 'neutral')}</div>
    </div>
    <div class="semana-grid">
      <article class="tarjeta">
        <h3>Tu estado</h3>
        ${medidorC2('🧠 Confianza del míster', C.confianza, rol === 'titular' ? 'verde' : rol === 'fuera' ? 'roja' : '')}
        <p class="rol-txt">${ROL_TXT[rol]}</p>
        ${medidorC2('🔋 Forma', C.forma, 'azul')}
        ${medidorC2('🙂 Ánimo', C.animo)}
        <p class="sutil peq">La forma baja con los partidos y los entrenos y afecta a tus habilidades en el campo. El ánimo cambia tu nota de partida.</p>
      </article>
      <article class="tarjeta proximo-jug">
        <h3>Próximo partido</h3>
        <p class="eyebrow">${esc(inf.comp)}</p>
        <div class="vs">${escudo(dest)}<b>${esc(dest.corto)} Juv.</b><span class="sutil">vs</span><b>${esc(rival.corto)} Juv.</b>${escudo(rival)}</div>
        <p>${ROL_TXT[rol]}</p>
        <button class="btn primario ancho" data-a="partido">${C.acciones > 0 ? `Ir al partido (te quedan ${C.acciones} acciones)` : 'Ir al partido'}</button>
      </article>
    </div>
    <article class="tarjeta">
      <h3>Esta semana <span class="sutil peq">· te quedan ${C.acciones} de 2 acciones</span></h3>
      <div class="acciones-jug">
        ${Object.entries(A).map(([id, a]) => `<button class="accion-jug" data-a="accion" data-v="${id}" ${C.acciones <= 0 ? 'disabled' : ''}><span class="ico">${a.icono}</span><b>${esc(a.nombre)}</b><span class="sutil peq">${esc(a.desc)}${a.hab ? ` · ${NOMBRE_HAB[a.hab]} ${j.hab[a.hab]}` : ''}</span></button>`).join('')}
      </div>
    </article>
    <div class="semana-grid">
      <article class="tarjeta">
        <h3>📱 Redes <span class="sutil peq">· ${miles(j.seguidores)} seguidores</span></h3>
        ${C.muro.length ? C.muro.slice(0, 4).map((m) => `<div class="post-muro ${m.tipo}"><b>${esc(m.quien)}</b><p>${esc(m.texto)}</p></div>`).join('') : '<p class="sutil">Todavía nadie habla de ti. Eso cambiará el sábado.</p>'}
      </article>
      <article class="tarjeta">
        <h3>Liga juvenil</h3>
        <table class="tabla-jug"><thead><tr><th></th><th>Equipo</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>
          ${orden.map(([id, t], k) => { const e = clubC2(id); return `<tr class="${id === dest.id ? 'mio' : ''} ${k === 3 ? 'corte' : ''}"><td>${k + 1}</td><td>${esc(e.corto)}</td><td>${t.pj}</td><td>${t.gf - t.gc}</td><td><b>${t.pts}</b></td></tr>`; }).join('')}
        </tbody></table>
        <p class="sutil peq">Los 4 primeros juegan la Copa juvenil.</p>
      </article>
    </div>
    <div class="acciones"><button class="btn sec" data-a="ficha">Ficha del jugador</button><button class="btn sec" data-a="portada">Portada</button></div>
  </section>`, {
    accion: (b) => hacerAccion(b.dataset.v),
    partido: () => charlaPrevia(),
    ficha: () => pHub(),
    portada: () => X.pInicio(),
  });
}

// primero se pinta la pantalla siguiente y encima se muestra el aviso
function aviso(html, despues) {
  if (despues) despues();
  X.abrirModal(`${html}<div class="fila"><button class="btn primario" data-c="ok">Continuar</button></div>`);
}
const lineaEfectos = (ef) => ef.map((e) => `<li class="${e.tono}">${e.icono} ${esc(e.texto)}</li>`).join('');

function hacerAccion(id) {
  const C = j.c2, a = C2().acciones[id];
  if (C.acciones <= 0) return;
  if (a.hab) return pEntreno(id, a.hab);
  if (id === 'descanso') {
    C.acciones--;
    const ef = aplicar({ forma: 25, animo: 5 });
    return aviso(`<h3>😴 Descanso</h3><p>Siesta, serie y cena temprano. El cuerpo lo agradece.</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  }
  if (id === 'video') {
    C.acciones--;
    const g = Math.round(500 + Math.random() * 700 + j.seguidores * 0.04);
    const ef = aplicar({ seguidores: g, animo: 3, confianza: -1 });
    return aviso(`<h3>📱 Vídeo con Quique</h3><p>${esc(pick(['Un reto de toques en la residencia.', 'Un «un día conmigo en la cantera».', 'Reaccionáis a tus goles del barrio.']))} Quique lo sube con música épica.</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  }
  if (id === 'quedar') {
    const Q = C2().quedadas;
    X.abrirModal(`<h3>☕ ¿Con quién quedas?</h3><div class="quedadas">${Object.entries(Q).map(([pid, q]) => `<button class="btn quedada" data-c="${pid}"><span class="mini-ret">${retrato(personaje(pid).aspecto, 'sonrisa')}</span><span><b>${esc(q[0])}</b><span class="sutil peq">Relación ${j.rel[pid] ?? 50}</span></span></button>`).join('')}</div>
      <div class="fila"><button class="btn sec" data-c="no">Cancelar</button></div>`, (pid) => {
      if (!Q[pid]) return;
      C.acciones--;
      const ef = aplicar({ rel: { [pid]: 6 }, animo: 8 });
      aviso(`<h3>${esc(Q[pid][0])}</h3><p>${esc(Q[pid][1])}</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
    });
  }
}

function pEntreno(tipo, hab) {
  X.pantalla('<section class="ent-cont"></section>', {});
  const r = entreno(document.querySelector('.ent-cont'), tipo, j.hab[hab] * (0.85 + 0.15 * j.c2.forma / 100), (q) => {
    const C = j.c2;
    C.acciones--;
    const sube = q >= 0.75 ? 2 : q >= 0.4 ? 1 : 0;
    const ef = aplicar({ hab: sube ? { [hab]: sube } : {}, confianza: Math.round(q * 8 - 2) || 0, forma: -8 });
    const txt = q >= 0.75 ? 'El míster apunta algo en su libreta y asiente.' : q >= 0.4 ? 'Correcto. Ni bien ni mal.' : 'No ha sido tu día. Ferreira te mira de reojo.';
    aviso(`<h3>${nombreEntreno(tipo)}</h3><div class="nota-grande ${q >= 0.75 ? 'buena' : q >= 0.4 ? 'media' : 'mala'}">${Math.round(q * 100)}%</div><p>${txt}</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  });
  X.limpiar(r.destruir);
}

function charlaPrevia() {
  const C = j.c2, inf = infoSemana(), rol = rolDe(C.confianza);
  const fer = personaje('ferreira');
  if (rol === 'fuera') {
    return X.abrirModal(`<div class="charla"><span class="mini-ret grande">${retrato(fer.aspecto, 'serio')}</span><div><b>${esc(fer.nombre)}</b><p>«Esta semana no vas convocado. Entrena, demuéstramelo y volverás.»</p></div></div>
      <p class="sutil">Ves el partido desde la grada.</p><div class="fila"><button class="btn primario" data-c="ok">Ver el resultado</button></div>`, () => sinJugar());
  }
  C.objetivo = pick(C2().charlas);
  guardar();
  X.abrirModal(`<p class="eyebrow">${esc(inf.comp)}</p><div class="charla"><span class="mini-ret grande">${retrato(fer.aspecto, rol === 'titular' ? 'sonrisa' : 'neutral')}</span><div><b>${esc(fer.nombre)}</b>
    <p>${rol === 'titular' ? '«Sales de inicio.' : '«Empiezas en el banquillo; entrarás en la segunda parte.'} ${esc(C.objetivo.texto)}»</p></div></div>
    <p class="sutil peq">🎯 Si cumples lo que te pide el míster, su confianza sube.</p>
    <div class="fila"><button class="btn primario" data-c="ok">Al campo</button></div>`, () => partidoC2());
}

function rivalNivel(id) { return nivelJ(clubC2(id)); }
function partidoC2() {
  const C = j.c2, inf = infoSemana(), rol = rolDe(C.confianza);
  const dest = buscarClub(j.clubDestino);
  const local = juv(dest), visitante = juv(clubC2(inf.rival));
  const k = C.forma / 100;
  const hab = Object.fromEntries(Object.entries(j.hab).map(([h, v]) => [h, Math.round(v * (0.82 + 0.18 * k))]));
  const factores = {
    horario: inf.tipo === 'final' ? '20:45' : pick(['11:00', '12:00', '17:00']),
    clima: pick(['soleado', 'soleado', 'nublado', 'lluvia']),
    cesped: 'bueno', aforo: inf.tipo === 'final' ? 'grande' : inf.tipo === 'semi' ? 'mediano' : 'pequeno',
  };
  X.pantalla('<section class="pj-cont"></section>', {});
  const pj = new PartidoJugador(document.querySelector('.pj-cont'), {
    local, visitante, mio: 'L', titulo: inf.comp, duracion: 90,
    momentos: rol === 'titular' ? (inf.tipo === 'liga' ? 4 : 5) : 2, minutos: rol === 'titular' ? [0, 90] : [60, 90],
    nivelPropio: nivelJ(dest) + 2, nivelRival: rivalNivel(inf.rival), factores, notaInicial: 6 + (C.animo - 50) / 100,
    yo: { nombre: j.nombre, dorsal: j.dorsal, posicion: j.posicion, hab, aspecto: { piel: j.aspecto.piel, pelo: j.aspecto.pelo, peinado3d: PEINADO_3D[j.aspecto.peinado] ?? 0 } },
  }, (r) => trasPartidoC2(r, inf, local, visitante, rol));
  X.limpiar(() => pj.destruir());
}

// resultado de la Copa con empate: penaltis
function penaltis(nota) { return Math.random() < clamp(0.45 + (nota - 6) * 0.05, 0.3, 0.7); }

function cerrarSemana(inf, gf, gc, ganaPen) {
  const C = j.c2;
  if (inf.tipo === 'liga') {
    sumar(j.clubDestino.id, gf, gc); sumar(inf.rival, gc, gf); simularJornada(inf.rival);
    if (C.semana === 7) {
      const orden = ordenTabla().map(([id]) => id);
      const pos = orden.indexOf(j.clubDestino.id);
      if (pos > 3) C.fin = 'fuera';
      else {
        const otros = orden.slice(0, 4).filter((id) => id !== j.clubDestino.id);
        // si Yerai juega en otro club, la final será contra su equipo
        const finalYerai = !yeraiCompa() ? j.club.id : null;
        C.semi = otros.find((id) => id !== finalYerai) || otros[0];
        C.final = finalYerai || otros.find((id) => id !== C.semi);
      }
    }
  } else {
    const gana = gf > gc || (gf === gc && ganaPen);
    if (inf.tipo === 'semi' && !gana) C.fin = 'semi';
    if (inf.tipo === 'final') C.fin = gana ? 'campeon' : 'final';
  }
  C.semana++;
  C.acciones = 2;
  C.forma = clamp(C.forma + 10, 0, 100);
}

function generarMuro(nota, rivalCorto) {
  const C = j.c2, M = C2().muro;
  const cat = nota >= 7 ? 'bueno' : nota >= 5.8 ? 'normal' : 'malo';
  const v = { ...vars(), nota: fmt(nota), rival: rivalCorto };
  const tpl = shuffle(M[cat]).slice(0, 2);
  for (const [tipo, quien, t] of tpl) {
    const r = (x) => x.replace(/\{(\w+)\}/g, (m, n) => (v[n] != null ? v[n] : m));
    C.muro.unshift({ tipo, quien: r(quien), texto: r(t) });
  }
  C.muro = C.muro.slice(0, 8);
}

function sinJugar() {
  const C = j.c2, inf = infoSemana();
  const rival = clubC2(inf.rival);
  const gf = poisson(1.3), gc = poisson(clamp(1.1 + (rival.nivel - buscarClub(j.clubDestino).nivel) / 40, 0.4, 2.4));
  const ganaPen = gf === gc && Math.random() < 0.5;
  C.ultimoRival = rival.corto;
  aplicar({ animo: -8, confianza: 4 });
  j.partidos.push({ tipo: inf.tipo, etiqueta: `${inf.comp.replace('Liga juvenil · ', '')} · no convocado`, nota: null, goles: 0, asist: 0, marcador: `${gf} - ${gc}`, rival: rival.corto, gana: gf > gc });
  cerrarSemana(inf, gf, gc, ganaPen);
  guardar();
  aviso(`<h3>Desde la grada</h3><p>${esc(buscarClub(j.clubDestino).corto)} Juv. ${gf} - ${gc} ${esc(rival.corto)} Juv.${gf === gc && inf.tipo !== 'liga' ? (ganaPen ? ' (ganáis en los penaltis)' : ' (perdéis en los penaltis)') : ''}</p>
    <p class="sutil">Mirar desde fuera duele. Pero el míster ha visto que no has faltado a ningún entreno.</p>`, pSemana);
}

function trasPartidoC2(r, inf, local, visitante, rol) {
  const C = j.c2;
  const nota = clamp(r.nota, 3, 10);
  const gf = r.marcador.yo, gc = r.marcador.el;
  const ganaPen = gf === gc && inf.tipo !== 'liga' ? penaltis(nota) : false;
  const gana = gf > gc || ganaPen;
  C.ultimoRival = visitante.corto;
  // objetivo del míster
  const o = C.objetivo?.id;
  const cumple = o === 'marcar' ? r.goles > 0 : o === 'asistencia' ? r.asist > 0 : o === 'nota7' ? nota >= 7 : nota >= 6.5;
  const dConf = Math.round((nota - 6) * 5 + (cumple ? 6 : -2));
  const ef = aplicar({ confianza: dConf, forma: -15, animo: gana ? 6 : gf < gc ? -6 : 0 });
  const base = J().posiciones[j.posicion].hab;
  const mejora = pick(Object.keys(base).sort((a, b) => base[b] - base[a]).slice(0, 3));
  const sube = nota >= 7.5 ? 2 : nota >= 6 ? 1 : 0;
  if (sube) j.hab[mejora] = clamp(j.hab[mejora] + sube, 1, 99);
  const ganSeg = Math.round(Math.max(0, (nota - 5) * 400 + r.goles * 1100 + r.asist * 500 + (gana ? 300 : 0)) * (inf.tipo === 'liga' ? 1 : 1.8));
  j.seguidores += ganSeg;
  j.partidos.push({ tipo: inf.tipo, etiqueta: `${inf.comp.replace('Liga juvenil · ', '')} · ${visitante.corto}`, nota, goles: r.goles, asist: r.asist, marcador: `${gf} - ${gc}`, rival: visitante.corto, gana });
  generarMuro(nota, visitante.corto);
  cerrarSemana(inf, gf, gc, ganaPen);
  guardar();
  const pen = gf === gc && inf.tipo !== 'liga' ? `<p class="penaltis">${ganaPen ? '✅ ¡Ganáis en la tanda de penaltis!' : '❌ Perdéis en la tanda de penaltis'}</p>` : '';
  X.pantalla(`
  <section class="tarjeta tras-partido">
    <p class="eyebrow">${esc(inf.comp)} · ${rol === 'titular' ? 'Titular' : 'Suplente'}</p>
    <h2>${escudo(local)} ${esc(local.corto)} ${gf} - ${gc} ${esc(visitante.corto)} ${escudo(visitante)}</h2>
    ${pen}
    <div class="nota-grande ${nota >= 7.5 ? 'buena' : nota >= 5.5 ? 'media' : 'mala'}">${fmt(nota)}</div>
    <p class="sutil">${r.goles} gol${r.goles === 1 ? '' : 'es'} · ${r.asist} asistencia${r.asist === 1 ? '' : 's'} · +${miles(ganSeg)} seguidores</p>
    <p class="objetivo ${cumple ? 'bien' : 'mal'}">${cumple ? '✅' : '❌'} Objetivo del míster: ${esc(C.objetivo?.texto || '')}</p>
    <ul class="lista-ef">${lineaEfectos(ef)}${sube ? `<li class="bueno">📈 ${NOMBRE_HAB[mejora]} +${sube}</li>` : ''}</ul>
    <div class="publicar">
      <h3>📱 ¿Publicas algo?</h3>
      <div class="pub-ops">
        <button class="cine-op humilde" data-a="pub" data-v="humilde"><span class="tono">🤝 Humilde</span>${esc(gana ? 'Gran trabajo de equipo. ¡A seguir!' : 'Toca levantarse. Gracias por el apoyo.')}</button>
        <button class="cine-op ambicioso" data-a="pub" data-v="ambicioso"><span class="tono">🔥 Ambicioso</span>${esc(gana ? 'Esto es solo el principio. Voy a por todo.' : 'Nadie quiere ganar más que yo. Volveremos.')}</button>
        <button class="cine-op rebelde" data-a="pub" data-v="rebelde"><span class="tono">⚡ Rebelde</span>${esc(rol === 'suplente' ? '30 minutos. Imaginad con 90… 👀' : gana ? 'Para los que no creían. 🤫' : 'Hay cosas que no dependen de mí… 🤐')}</button>
      </div>
      <button class="btn sec" data-a="seguir">No publicar nada</button>
    </div>
  </section>`, {
    pub: (b) => {
      const t = b.dataset.v;
      const g = Math.round(300 + ganSeg * (t === 'humilde' ? 0.4 : t === 'ambicioso' ? 0.8 : 1.5));
      const efs = { humilde: { seguidores: g, confianza: 1, tono: 'humilde' }, ambicioso: { seguidores: g, rel: { yerai: -2 }, tono: 'ambicioso' }, rebelde: { seguidores: g, tono: 'rebelde' } }[t];
      const ef2 = aplicar(efs);
      let extra = '';
      if (t === 'rebelde' && Math.random() < 0.45) { C.polemica = true; guardar(); extra = '<p class="mal">⚠️ La publicación empieza a hacer ruido… y no del bueno.</p>'; }
      aviso(`<h3>Publicado</h3><ul class="lista-ef">${lineaEfectos(ef2)}</ul>${extra}`, pSemana);
    },
    seguir: () => pSemana(),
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
  cap2: () => pSemana(),
  cap2fin: () => pHub(),
};
function avanzar() { (PASOS[j.paso] || PASOS.hub)(); }
