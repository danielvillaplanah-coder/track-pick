// Modo historia de jugador: del campo de tierra del barrio a la cantera de un club.
// Las escenas "de película" están en data/jugador.json (personajes, diálogos y decisiones).
import { reproducirEscena, retrato, dibujoCoche, dibujoCasa } from './cine.js';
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
  return `${esc(pos)} · ${club ? esc(club.nombre) : esc(paisDe(p.pais).nombre)} · ${p.paso === 'cap8' ? `Capítulo 8 · Semana ${p.c8?.semana || 1}` : p.paso === 'cap8fin' ? 'Primera vuelta completada' : p.paso === 'cap7' ? `Capítulo 7 · Semana ${p.c7?.semana || 1}` : p.paso === 'cap7fin' ? 'Pretemporada completada' : p.paso === 'cap6' ? 'Capítulo 6 · El mercado' : p.paso === 'cap6fin' ? 'Capítulo 6 completado' : p.paso === 'cap5' ? `Capítulo 5 · Semana ${p.c5?.semana || 1}` : p.paso === 'cap5fin' ? 'Primera temporada completada' : p.paso === 'cap4' ? `Capítulo 4 · Semana ${p.c4?.semana || 1}` : p.paso === 'cap4fin' ? 'Capítulo 4 completado' : p.paso === 'cap3' ? `Capítulo 3 · Semana ${p.c3?.semana || 1}` : p.paso === 'cap3fin' ? 'Capítulo 3 completado' : p.paso === 'cap2' ? `Capítulo 2 · Semana ${p.c2?.semana || 1}` : p.paso === 'cap2fin' ? 'Capítulo 2 completado' : p.paso === 'hub' ? 'En la cantera' : 'Prólogo'}`;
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
    const a = { ...j.aspecto, ropa: c[0], ropa2: c[1] };
    const L = j.vida?.look;
    if (L) {
      const t = J().tienda, ropa = t.ropa.find((r) => r.id === L.ropa);
      if (ropa?.colores) { a.ropa = ropa.colores[0]; a.ropa2 = ropa.colores[1]; a.ropaEstilo = ropa.id; }
      const tinte = t.tintes.find((x) => x.id === L.tinte)?.color;
      if (tinte) a.pelo = tinte;
      if (L.joyas.includes('oro')) a.cadena = 'oro'; else if (L.joyas.includes('plata')) a.cadena = 'plata';
      a.gafasSol = L.joyas.includes('gafas');
      a.pendiente = L.joyas.includes('pendiente');
      a.bolso = L.joyas.includes('bolso');
      a.tatuajeCuello = L.tatuajes.includes('cuello');
    }
    return { nombre: j.nombre, rol: J().posiciones[j.posicion].nombre, aspecto: a };
  }
  if (id === 'presidente' && j.c6?.clubAnterior) return { ...J().personajes.presidente, rol: `Presidente del ${buscarClub(j.c6.clubAnterior)?.nombre || 'club'}` };
  if ((id === 'mister2' || id === 'compa2') && j.c6?.paisNuevo) {
    const nm = J().cap6.paises[j.c6.paisNuevo] || {}, club = buscarClub(j.clubDestino);
    return { ...J().personajes[id], nombre: id === 'mister2' ? nm.mister : nm.compa, rol: `${id === 'mister2' ? 'Entrenador' : 'Compañero'} del ${club?.corto || 'club'}` };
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
  if (ef.dinero && j.vida) { j.vida.dinero = Math.max(0, j.vida.dinero + ef.dinero); out.push({ icono: '💶', texto: `${ef.dinero > 0 ? '+' : ''}${miles(ef.dinero)} €`, tono: ef.dinero > 0 ? 'bueno' : 'malo' }); }
  if (ef.imagen && j.vida) { j.vida.imagenBase += ef.imagen; out.push({ icono: ef.imagen > 0 ? '💎' : '🤝', texto: `Imagen ${ef.imagen > 0 ? 'más lujosa' : 'más humilde'}`, tono: 'neutro' }); }
  const c = CK();
  if (c) {
    const MED = { confianza: ['🧠', 'Confianza del míster'], forma: ['🔋', 'Forma'], animo: ['🙂', 'Ánimo'] };
    for (const k of Object.keys(MED)) if (ef[k]) { c[k] = clamp(c[k] + ef[k], 0, 100); out.push({ icono: MED[k][0], texto: `${MED[k][1]} ${ef[k] > 0 ? '+' : ''}${ef[k]}`, tono: ef[k] > 0 ? 'bueno' : 'malo' }); }
    // la presión de los medios: subir es malo
    if (ef.presion && c.presion != null) { c.presion = clamp(c.presion + ef.presion, 0, 100); out.push({ icono: '📰', texto: `Presión mediática ${ef.presion > 0 ? '+' : ''}${ef.presion}`, tono: ef.presion > 0 ? 'malo' : 'bueno' }); }
  }
  if (ef.adaptacion && j.adaptacion != null) { j.adaptacion = clamp(j.adaptacion + ef.adaptacion, 0, 100); out.push({ icono: '🌍', texto: `Adaptación ${ef.adaptacion > 0 ? '+' : ''}${ef.adaptacion}`, tono: ef.adaptacion > 0 ? 'bueno' : 'malo' }); }
  for (const [h, v] of Object.entries(ef.hab || {})) { j.hab[h] = clamp(j.hab[h] + v, 1, 99); out.push({ icono: '📈', texto: `${NOMBRE_HAB[h]} ${v > 0 ? '+' : ''}${v}`, tono: v > 0 ? 'bueno' : 'malo' }); }
  guardar();
  return out;
}
const conVars = (e) => ({
  ...e,
  fondo: texto(e.fondo),
  lineas: e.lineas.map(([q, ex, t]) => [q, ex ? texto(ex) : ex, t]),
  colores: texto(e.fondo) === 'vestuario' ? (buscarClub(j.clubDestino) || buscarClub(j.club))?.colores : e.colores,
  nivel: texto(e.fondo) === 'micasa' ? (j.vida ? casaDe(j.vida.casa).nivel : 0) : e.nivel,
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
        yo: { nombre: j.nombre, dorsal: j.dorsal, posicion: j.posicion, hab: j.hab, aspecto: aspecto3d() },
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
  const relIds = ['irene', 'tomas', 'quique', 'montoro', 'lanza', 'yerai', 'ferreira', 'nico', 'vertice', 'aldana', 'ferro', 'olivia', 'herrero', 'presidente', 'mister2', 'compa2', 'montes'].filter((id) => j.rel[id] != null);
  const jugados = j.partidos.filter((p) => p.nota != null);
  const media = jugados.length ? jugados.reduce((s, p) => s + p.nota, 0) / jugados.length : 0;
  X.pantalla(`
  <section class="hub-jug">
    <div class="hub-cab" style="--c1:${club.colores[0]};--c2:${club.colores[1]}">
      <div class="hub-ret">${retrato(personaje('tu').aspecto, 'sonrisa')}</div>
      <div>
        <p class="eyebrow">${escudo(club)} ${esc(club.nombre)} · ${j.c3 ? 'Primer equipo' : 'Juvenil'}${j.capitan ? ' · ©️ Capitán' : ''}${j.vida?.marca === 'nimbus' ? ' · 👟 Nimbus' : j.patrocinador ? ' · 👟 Vértice' : ''}</p>
        <h2>${esc(j.nombre)} <span class="dorsal">#${j.dorsal}</span></h2>
        <p class="sutil">${esc(J().posiciones[j.posicion].nombre)} · ${esc(paisDe(j.pais).nombre)}</p>
        <div class="hub-datos"><span>📱 <b>${miles(j.seguidores)}</b> seguidores</span><span>⚽ <b>${j.partidos.reduce((s, p) => s + p.goles, 0)}</b> goles</span><span>⭐ Media <b>${fmt(media)}</b></span>${j.vida ? `<span>💶 <b>${euros(j.vida.dinero)}</b></span><span>🏦 Patrimonio <b>${euros(patrimonio())}</b></span>` : ''}</div>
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
    </article>` : j.paso === 'cap2fin' ? `<article class="tarjeta proximo-cap listo">
      <h3>Capítulo 2 completado · ${esc(FIN_TXT[j.c2.fin] || '')}</h3>
      <p><b>${esc(J().cap3.titulo)}</b></p>
      <p class="sutil">${esc(J().cap3.objetivo)} Primer contrato profesional, sueldo, primas… y la pestaña «Tu vida» para gastar e invertir.</p>
      <button class="btn primario" data-a="cap3">Empezar el capítulo 3</button>
    </article>` : j.paso === 'cap3fin' ? `<article class="tarjeta proximo-cap listo">
      <h3>Capítulo 3 completado · ${posicionTabla()}.º en la liga tras 8 jornadas</h3>
      <p><b>${esc(J().cap4.titulo)}</b></p>
      <p class="sutil">${esc(J().cap4.objetivo)}</p>
      <button class="btn primario" data-a="cap4">Empezar el capítulo 4</button>
    </article>` : j.paso === 'cap4fin' ? `<article class="tarjeta proximo-cap listo">
      <h3>Capítulo 4 completado · ${posicionTabla()}.º en la liga tras 16 jornadas</h3>
      <p><b>${esc(J().cap5.titulo)}</b></p>
      <p class="sutil">${esc(J().cap5.objetivo)}</p>
      <button class="btn primario" data-a="cap5">Empezar el capítulo 5</button>
    </article>` : j.paso === 'cap5fin' ? `<article class="tarjeta proximo-cap">
      <h3>🏁 Primera temporada completada · ${posicionTabla()}.º en la liga</h3>
      <p><b>${esc(J().cap6.titulo)}</b></p>
      <p class="sutil">${j.seleccion === 'convocado' ? '⭐ Estás en la lista de la selección. ' : ''}${esc(J().cap6.objetivo)}</p>
      <button class="btn primario" data-a="cap6">Empezar el capítulo 6</button>
    </article>` : j.paso === 'cap6fin' ? `<article class="tarjeta proximo-cap">
      <h3>${j.c6?.decision === 'casa' ? `🏠 Te quedas en el ${esc(club.nombre)}${j.capitan ? ' como capitán' : ''}` : `✈️ Nuevo club: ${esc(club.nombre)} (${esc(paisDe(j.c6?.paisNuevo).nombre)})`}</h3>
      <p class="sutil">${j.adaptacion != null && j.c6?.decision !== 'casa' ? `🌍 Adaptación: <b>${j.adaptacion}/100</b>. Subirá con las semanas; al principio rendirás un poco menos. ` : ''}Sueldo: <b>${euros(j.vida.sueldo)}/semana</b>.</p>
      <p><b>${esc(J().cap7.titulo)}</b></p>
      <p class="sutil">${esc(J().cap7.objetivo)}${j.seleccion === 'convocado' ? ' Y tu debut con la selección.' : ''}</p>
      <button class="btn primario" data-a="cap7">Empezar el capítulo 7</button>
    </article>` : j.paso === 'cap7fin' ? `<article class="tarjeta proximo-cap">
      <h3>🏁 Pretemporada completada · ${esc(club.nombre)}</h3>
      <p class="sutil">${j.internacional ? `⭐ Internacional con ${j.internacional} partido${j.internacional > 1 ? 's' : ''}. ` : ''}${seVa() && j.adaptacion != null ? `🌍 Adaptación: <b>${j.adaptacion}/100</b>. ` : ''}</p>
      <p><b>${esc(J().cap8.titulo)}</b></p>
      <p class="sutil">${esc(J().cap8.objetivo)}</p>
      <button class="btn primario" data-a="cap8">Empezar el capítulo 8</button>
    </article>` : j.paso === 'cap8fin' ? `<article class="tarjeta proximo-cap">
      <h3>❄️ Primera vuelta completada · ${esc(club.nombre)}${j.c8?.tabla?.[club.id] ? ` · ${posicionTabla()}.º en la liga` : ''}</h3>
      <p class="sutil">${j.c8?.invierno?.acepta ? `Has fichado en invierno por el ${esc(club.nombre)}. ` : ''}${j.c8?.grupo && !j.c8?.invierno?.acepta ? (j.c8.pasaGrupo ? '🌟 Clasificados para las eliminatorias de la Copa Continental. ' : 'Eliminados en la fase de grupos de la Copa Continental. ') : ''}Capítulo 9 · Todo o nada: la segunda vuelta, las eliminatorias europeas, la segunda convocatoria y la gala llegarán en la próxima entrega.</p>
      <span class="chip">Próximamente</span>
    </article>` : ''}
    <div class="acciones">${j.paso === 'cap2' || enSemanaPro() ? '<button class="btn primario" data-a="semana">Volver a la semana</button>' : ''}${j.vida ? '<button class="btn sec" data-a="vida">💰 Tu vida</button>' : ''}<button class="btn sec" data-a="portada">Volver a la portada</button></div>
  </section>`, {
    portada: () => X.pInicio(),
    semana: () => pSemana(),
    cap2: () => { iniciarC2(); avanzar(); },
    cap3: () => { iniciarC3(); avanzar(); },
    cap4: () => { iniciarC4(); avanzar(); },
    cap5: () => { iniciarC5(); avanzar(); },
    cap6: () => { iniciarC6(); avanzar(); },
    cap7: () => { iniciarC7(); avanzar(); },
    cap8: () => { iniciarC8(); avanzar(); },
    vida: () => pVida(),
  });
}

// ================= Capítulos 2 y 3 (mismo motor de semanas) =================
const enC3 = () => j.paso === 'cap3' || j.paso === 'cap3fin';
const enC4 = () => j.paso === 'cap4' || j.paso === 'cap4fin';
const enC5 = () => j.paso === 'cap5' || j.paso === 'cap5fin';
const enC6 = () => j.paso === 'cap6' || j.paso === 'cap6fin';
const enC7 = () => j.paso === 'cap7' || j.paso === 'cap7fin';
const enC8 = () => j.paso === 'cap8' || j.paso === 'cap8fin';
const conPen = (inf) => inf.tipo === 'semi' || inf.tipo === 'final';
const seVa = () => j.c6?.decision === 'fuera';
// capítulos 3, 4 y 5: primer equipo, sueldo y «Tu vida»
const pro = () => enC3() || enC4() || enC5() || enC7() || enC8();
// capítulos 4 y 5: presión mediática y lesiones
const c45 = () => enC4() || enC5() || enC7() || enC8();
const enSemanaPro = () => j.paso === 'cap3' || j.paso === 'cap4' || j.paso === 'cap5' || j.paso === 'cap7' || j.paso === 'cap8';
const CK = () => (enC8() ? j.c8 : enC7() ? j.c7 : enC6() ? j.c6 : enC5() ? j.c5 : enC4() ? j.c4 : enC3() ? j.c3 : j.c2);
// los capítulos 4 y 5 heredan acciones, charlas, quedadas, primas y muro de los anteriores
const CF = () => (enC8() ? { ...J().cap3, ...J().cap4, ...J().cap5, ...J().cap8, semanas: j.c8?.partidos8?.length || 13, mister: seVa() ? 'mister2' : J().cap3.mister, acciones: { ...J().cap3.acciones, ...(seVa() ? J().cap7.accionesFuera : {}) } } : enC7() ? { ...J().cap3, ...J().cap4, ...J().cap5, ...J().cap7, mister: seVa() ? 'mister2' : J().cap3.mister, acciones: { ...J().cap3.acciones, ...(seVa() ? J().cap7.accionesFuera : {}) } } : enC6() ? { ...J().cap3, ...J().cap4, ...J().cap5 } : enC5() ? { ...J().cap3, ...J().cap4, ...J().cap5 } : enC4() ? { ...J().cap3, ...J().cap4 } : enC3() ? J().cap3 : J().cap2);
const C2 = CF;
const FIN_TXT = { campeon: '🏆 Campeones de la Copa juvenil', final: '🥈 Subcampeones de la Copa juvenil', semi: 'Eliminados en semifinales', fuera: 'Sin clasificar para la Copa' };
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };
const poisson = (l) => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= Math.random(); } while (p > L); return k - 1; };
const nivelJ = (eq) => Math.round(50 + (eq.nivel - 60) * 0.5);
const juv = (eq) => ({ id: eq.id, nombre: `${eq.nombre} Juvenil`, corto: `${eq.corto} Juv.`, abrev: eq.abrev, colores: eq.colores, nivel: eq.nivel, jugadores: plantilla() });
const eqCap = (eq) => (pro() ? { id: eq.id, nombre: eq.nombre, corto: eq.corto, abrev: eq.abrev, colores: eq.colores, nivel: eq.nivel, jugadores: plantilla() } : juv(eq));
const nivelCap = (eq) => (pro() ? eq.nivel : nivelJ(eq));
const sufCap = () => (pro() ? '' : ' Juv.');
const clubC2 = (id) => { const c = CK(); if (c.especiales?.[id]) return c.especiales[id]; const r = c.equipos.find((e) => e.id === id) || (id === j.club.id ? j.club : null); return buscarClub(r); };
const yeraiCompa = () => j.club.id === j.clubDestino.id;
const rolDe = (conf) => (conf >= CF().titular ? 'titular' : conf >= CF().suplente ? 'suplente' : 'fuera');
// en el capítulo 3 debutas sí o sí en la semana 3
const rolSemana = () => {
  if (enC7() || enC8()) { const inf = infoSemana(); if (inf.rol && !(CK().lesion > 0)) return inf.rol; }
  if (c45() && CK().lesion > 0) return 'lesionado';
  const r = rolDe(CK().confianza); return enC3() && CK().semana === 3 && r === 'fuera' ? 'debut' : r;
};
const ROL_TXT = { titular: '🟢 Titular', suplente: '🟡 Suplente (entras en la 2.ª parte)', debut: '🟡 Convocado: debutas en los últimos minutos', fuera: '🔴 No convocado', lesionado: '🩹 Lesionado: no puedes jugar' };
const mister = () => ((enC7() || enC8()) && infoSemana().tipo === 'seleccion' ? personaje('herrero') : personaje(CF().mister || 'ferreira'));
const euros = (n) => `${miles(n)} €`;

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

function iniciarC3() {
  j.paso = 'cap3';
  const dest = buscarClub(j.clubDestino), liga = X.D.ligas[j.clubDestino.liga];
  const otros = shuffle(liga.equipos.filter((e) => e.id !== dest.id));
  const equipos = [dest, ...otros].map((e) => ({ liga: liga.id, id: e.id }));
  const tabla = {};
  for (const e of equipos) tabla[e.id] = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 };
  const F = CF();
  j.c3 = { semana: 1, confianza: F.confianzaInicial, forma: 90, animo: 65, acciones: 2, equipos, calendario: otros.slice(0, F.semanas).map((e) => e.id), tabla, vistas: [], muro: [], objetivo: null, polemica: false, marca: false, coche: false, lujo: false, fin: null, ultimoRival: '', balance: null };
  j.vida = j.vida || {
    dinero: 2500 + Math.round(j.seguidores * 0.02), sueldo: 0, sueldoOferta: Math.max(3000, Math.round(((dest.nivel - 60) * 650) / 100) * 100),
    imagenBase: 25, peinados: [], look: { ropa: 'basica', armario: ['basica'], joyas: [], tatuajes: [], tinte: 'natural' },
    coche: null, casa: 'compartido', inversiones: {}, informe: null, ayudas: [], marca: j.patrocinador ? 'vertice' : null,
  };
  guardar();
}

function iniciarC4() {
  j.paso = 'cap4';
  const dest = buscarClub(j.clubDestino), liga = X.D.ligas[j.clubDestino.liga];
  const c3 = j.c3, F = CF();
  const otros = shuffle(liga.equipos.filter((e) => e.id !== dest.id));
  // Yerai vuelve en otro club de Primera: el suyo si es de tu liga, si no uno cualquiera
  const yId = j.club.liga === j.clubDestino.liga && j.club.id !== dest.id ? j.club.id : otros[0].id;
  const resto = otros.filter((e) => e.id !== yId);
  const derbi = (resto.find((e) => e.ciudad && e.ciudad === dest.ciudad) || resto[resto.length - 1]).id;
  const cal = shuffle(resto.filter((e) => e.id !== derbi).map((e) => e.id)).slice(0, F.semanas - 1);
  cal.splice(F.semanaYerai - 1, 0, yId);
  const tabla = c3?.tabla && Object.keys(c3.tabla).length ? JSON.parse(JSON.stringify(c3.tabla)) : Object.fromEntries([dest, ...otros].map((e) => [e.id, { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }]));
  j.c4 = {
    semana: 1, jornada0: c3 ? F.semanasPrevias : 0, confianza: clamp(c3?.confianza ?? 55, 35, 85), forma: 90, animo: clamp(c3?.animo ?? 60, 40, 80), acciones: 2,
    equipos: c3?.equipos?.length ? c3.equipos : [dest, ...otros].map((e) => ({ liga: liga.id, id: e.id })), calendario: cal, tabla, vistas: [], muro: (c3?.muro || []).slice(0, 2),
    objetivo: null, polemica: false, fin: null, ultimoRival: '', balance: null,
    presion: 35, lesion: 0, forzado: false, clubYerai: yId, derbi, caprichos: [],
  };
  guardar();
}

function iniciarC5() {
  j.paso = 'cap5';
  const dest = buscarClub(j.clubDestino), liga = X.D.ligas[j.clubDestino.liga];
  const c4 = j.c4 || {};
  const otros = liga.equipos.filter((e) => e.id !== dest.id);
  const derbi = c4.derbi || otros[otros.length - 1].id;
  // última jornada: la vuelta contra el club de Yerai
  const ultimo = c4.clubYerai && c4.clubYerai !== derbi ? c4.clubYerai : otros.find((e) => e.id !== derbi).id;
  const tabla = c4.tabla ? JSON.parse(JSON.stringify(c4.tabla)) : Object.fromEntries([dest, ...otros].map((e) => [e.id, { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }]));
  j.c5 = {
    semana: 1, jornada0: 16, confianza: clamp(c4.confianza ?? 60, 35, 90), forma: 90, animo: clamp(c4.animo ?? 60, 40, 85), acciones: 2,
    equipos: c4.equipos?.length ? c4.equipos : [dest, ...otros].map((e) => ({ liga: liga.id, id: e.id })), calendario: [derbi, ultimo], tabla,
    vistas: [], muro: (c4.muro || []).slice(0, 2), objetivo: null, polemica: false, fin: null, ultimoRival: '', balance: null,
    presion: clamp(c4.presion ?? 35, 10, 90), lesion: 0, forzado: false, clubYerai: c4.clubYerai, derbi, caprichos: [],
    derbiRes: null, estudio: false, finPaso: 0, premios: null,
  };
  guardar();
}

// partidos de la temporada en Primera: las 18 últimas jornadas de liga jugadas
function temporada() {
  const liga = j.partidos.filter((p) => p.tipo === 'liga' && /^Jornada/.test(p.etiqueta || ''));
  const t = liga.slice(-18), jug = t.filter((p) => p.nota != null);
  const goles = jug.reduce((a, p) => a + p.goles, 0), asist = jug.reduce((a, p) => a + p.asist, 0);
  const media = jug.length ? jug.reduce((a, p) => a + p.nota, 0) / jug.length : 0;
  const mejor = jug.slice().sort((a, b) => b.nota - a.nota)[0] || null;
  return { pj: jug.length, total: t.length, goles, asist, media, mejor, victorias: t.filter((p) => p.gana).length };
}
// premios de la gala: 'gana' | 'finalista' | null
function calcularPremios() {
  const T = temporada(), im = imagen();
  const joven = T.media >= 6.7 && T.goles + T.asist >= 6 ? 'gana' : T.media >= 6.1 ? 'finalista' : null;
  const gol = T.goles >= 5 ? 'gana' : T.goles >= 2 ? 'finalista' : null;
  const aficion = j.seguidores >= 140000 && im <= 55 ? 'gana' : j.seguidores >= 70000 ? 'finalista' : null;
  return { joven, gol, aficion };
}

function varsC2(ry) {
  const c = CK();
  if (!c) return {};
  const dest = buscarClub(j.clubDestino), comp = yeraiCompa();
  const ult = j.partidos[j.partidos.length - 1];
  const pos = posicionTabla();
  const c2 = j.c2 || c;
  return {
    clubCorto: (dest?.corto || '').toLowerCase().replace(/\s+/g, ''), rival: c.ultimoRival, nota: ult && ult.nota != null ? fmt(ult.nota) : '',
    fondoYerai: comp ? 'vestuario' : 'ciudad',
    introYerai: comp ? 'Primer entrenamiento con todo el grupo. Un chico con cresta deja su bolsa en la taquilla de al lado. Lo conoces.'
      : 'Partido amistoso entre canteras en la ciudad deportiva. En el otro equipo, una cresta inconfundible: Yerai juega en el {club}.',
    exprYerai2: ry >= 55 ? 'sonrisa' : 'serio',
    lineaYerai: comp ? (ry >= 55 ? 'Al final coincidimos, barrio. Compañeros… y rivales por el mismo puesto.' : 'Mira quién está aquí. Que te quede clara una cosa: el puesto es mío.')
      : (ry >= 55 ? 'Al final no coincidimos. Una pena… o no: así podré ganarte en la Copa.' : 'Disfruta del {clubDestino}. Nosotros jugamos en otra liga. Literalmente.'),
    exprMister: c.confianza >= CF().titular ? 'feliz' : c.confianza >= CF().suplente ? 'neutral' : 'serio',
    charlaMister: c.confianza >= CF().titular ? 'Te he visto estas semanas. Desde hoy eres titular, y es porque te lo has ganado. Ahora no lo sueltes.'
      : c.confianza >= CF().suplente ? 'Vas por buen camino, pero todavía no eres titular. Calidad tienes; te falta constancia.'
        : 'Te voy a ser sincero: ahora mismo no cuento contigo. O cambias algo, o esto se te escapa.',
    rivalFinal: c2.final ? (j.c2 ? buscarClub(j.c2.equipos.find((e) => e.id === c2.final)) : null)?.corto : '',
    introFinal: comp ? 'Enfrente, el juvenil del {rivalFinal}. Yerai, a tu lado en la fila, te da un golpe en el hombro.' : 'Enfrente, el juvenil del {club}. En la otra fila, una cresta conocida.',
    lineaFinalYerai: comp ? 'Hoy somos uno, barrio. Hoy no hay puestos.' : ry >= 55 ? 'Que gane el mejor. Lo digo en serio.' : 'Hoy te devuelvo al autobús de La Ribera.',
    introFinSemi: c2.fin === 'fuera' ? `Última jornada de liga. Acabáis ${pos}.º: fuera de la Copa juvenil.` : 'Semifinal perdida. A un solo paso de la final.',
    ...varsC3(),
    ...varsC4(ry),
    ...varsC5(ry),
    ...varsC6(),
    ...varsC7(),
    ...varsC8(),
  };
}

function varsC3() {
  const v = j.vida, c = j.c3;
  if (!v || !c) return {};
  const im = imagen(), casa = casaDe(v.casa), rf = j.rel.ferro ?? 50;
  return {
    sueldo: miles(v.sueldoOferta), primaFirma: miles(50000), invQuique: miles(10000),
    exprIreneCasa: casa.nivel >= 2 ? 'sorpresa' : casa.nivel === 1 ? 'sonrisa' : 'feliz',
    lineaIreneCasa: casa.nivel >= 2 ? '¿Esto es tu casa? ¿Esto? {nombre}, aquí cabe todo nuestro bloque. ¿De verdad necesitas tanto?'
      : casa.nivel === 1 ? 'Qué bonito. Pequeño, pero tuyo. Estoy muy orgullosa de ti.' : 'Así que este es el piso con Nico. Huele a calcetín, pero se nota que sois felices.',
    exprFerro: rf >= 55 ? 'sonrisa' : 'serio',
    lineaFerro: im >= 60 ? 'Te voy a dar un consejo que nadie me dio a mí: los coches y las cadenas no te hacen mejor. Te hacen más visible. Y cuando falles, te van a ver más.'
      : rf >= 55 ? 'Te estoy viendo trabajar, chaval. Sigue así. Este vestuario necesita gente como tú cuando yo me vaya.'
        : 'Has entrado con mucho ruido. Aquí el ruido se acaba rápido. Lo que queda es lo que haces en el campo.',
    preguntaPrensa: im >= 60 ? 'Se habla más de sus coches y de su ropa que de sus goles. ¿Le preocupa?'
      : im <= 30 ? 'Dicen que sigue viviendo como en el barrio. ¿Cómo se mantiene con los pies en el suelo?' : '¿Cómo está viviendo su llegada a la élite?',
    exprAldanaFin: c.confianza >= CF().titular ? 'sonrisa' : c.confianza >= CF().suplente ? 'neutral' : 'serio',
    balanceAldana: c.confianza >= CF().titular ? 'Llegaste el último y acabas siendo de los primeros en mi pizarra. Sigue así y esta temporada va a ser tuya.'
      : c.confianza >= CF().suplente ? 'Has dado pasos. Todavía no eres indiscutible, pero ya no eres el chaval nuevo.'
        : 'Ha sido un comienzo difícil. Primera no espera a nadie. Piensa bien qué estás haciendo dentro y fuera del campo.',
    cocheNombre: cocheDe(v.coche)?.nombre?.toLowerCase() || 'coche',
  };
}

function varsC4(ry) {
  const v = j.vida, c = j.c4;
  if (!v || !c) return {};
  const rf = j.rel.ferro ?? 50, ag = !!v.agente, cy = clubC2(c.clubYerai);
  return {
    clubYerai: cy?.nombre || 'otro club', clubDerbi: clubC2(c.derbi)?.nombre || 'el vecino',
    lineaRenov: ag ? 'Olivia, a tu lado, te susurra: «No firmes nada que no te haya enseñado yo. Y sonríe: hoy ganas tú.»' : 'Esta vez estás solo delante de la mesa. Nadie negocia por ti.',
    ofertaRenov: ag ? 'Lanza desliza un papel: el doble de sueldo y una prima de renovación. Olivia ni lo mira. «Empezamos a hablar a partir de aquí.»'
      : 'Lanza desliza un papel: un 25 % más de sueldo y una prima de renovación. «Es una buena oferta. No la mejores pidiendo demasiado.»',
    preguntaPresion: c.presion >= 60 ? 'Tres tertulias piden que vuelva al banquillo. ¿Siente que el club le ha dado demasiado y demasiado pronto?'
      : imagen() >= 60 ? 'Se le ve más en las revistas que en el área. ¿Tiene la cabeza en el fútbol?' : 'Todo el mundo habla de usted. ¿Cómo lleva la presión de ser la gran promesa?',
    exprYerai4: ry >= 55 ? 'sonrisa' : 'enfadado',
    lineaYerai4: ry >= 55 ? 'Al final los dos en Primera, barrio. Quién nos lo iba a decir en el autobús de la prueba. Hoy, sin amistad durante noventa minutos.'
      : 'Me fichó el {clubYerai} y aquí estoy. Hoy vas a ver lo que es jugar contra alguien que de verdad lo quiere.',
    exprFerro4: rf >= 60 ? 'sonrisa' : 'enfadado',
    exprAldanaFin4: c.confianza >= CF().titular ? 'sonrisa' : c.confianza >= CF().suplente ? 'neutral' : 'serio',
    balanceAldana4: c.presion >= 70 ? 'Has tenido encima más focos que nadie de esta plantilla. No todos lo aguantan. Ahora tienes que aprender a jugar con ese ruido.'
      : c.confianza >= CF().titular ? 'Con toda la presión que has tenido, has respondido. Eso es lo que separa a los buenos de los que se quedan por el camino.'
        : c.confianza >= CF().suplente ? 'Altibajos. Normal a tu edad. Pero en el derbi no quiero altibajos.' : 'Te has perdido entre tanto ruido. El derbi puede ser tu redención… o tu banquillo.',
  };
}

function varsC5(ry) {
  const v = j.vida, c = j.c5;
  if (!v || !c) return {};
  const rf = j.rel.ferro ?? 50, im = imagen(), pos = posicionTabla(), rq = j.rel.quique ?? 50;
  const rol = rolDe(c.confianza), clubD = clubC2(c.derbi), cy = clubC2(c.calendario[1]);
  const P = c.premios || {}, T = temporada();
  const PREM = [['joven', 'Mejor jugador joven'], ['gol', 'Gol de la temporada'], ['aficion', 'Favorito de la afición']];
  const ganados = PREM.filter(([k]) => P[k] === 'gana').map(([, n]) => n), finales = PREM.filter(([k]) => P[k] === 'finalista').map(([, n]) => n);
  const lista = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}` : a[0] || '');
  const sel = j.seleccion;
  return {
    clubDerbi5: clubD?.nombre || 'el vecino', clubUltimo: cy?.nombre || 'el rival',
    lineaMural: im >= 65 ? 'Han hecho una pintada en el muro de El Hoyo: «{nombre}, te has olvidado de dónde vienes». La gente está dolida.'
      : rq >= 55 || im <= 40 ? 'Los chavales de la escuela han pintado un mural enorme contigo en El Hoyo. Con tu dorsal y todo. El barrio entero ha salido a verlo.'
        : 'En El Hoyo hay división: unos han pintado tu cara en el muro y otros la han tachado. Así de grande es este derbi.',
    exprQuiqueMural: im >= 65 ? 'triste' : 'feliz',
    planAldana: rol === 'titular' ? 'Sales de inicio. Quiero que te pegues a su central lento y le hagas correr hasta que no pueda más. Este derbi lo vas a decidir tú.'
      : rol === 'suplente' ? 'Empiezas en el banquillo. En la segunda parte, cuando estén cansados, entras tú. Esos minutos pueden ser los más importantes del año.'
        : 'Ahora mismo no entras en mis planes para el sábado. Pero en un derbi pasa de todo. Entrena como si fueras a jugar.',
    exprAldanaPlan: rol === 'titular' ? 'sonrisa' : rol === 'suplente' ? 'neutral' : 'serio',
    lineaDerbi: c.derbiRes === 'gana' ? '¡Ganasteis el derbi! La ciudad es vuestra. Hasta el autobús del equipo se para cada dos calles porque la gente no deja pasar.'
      : c.derbiRes === 'empate' ? 'Empate en el derbi. Nadie celebra, nadie llora. La ciudad se queda con ganas de más.'
        : 'Derbi perdido. Las portadas no perdonan y la grada pide explicaciones. Duele más que cualquier otra derrota.',
    exprDerbi: c.derbiRes === 'gana' ? 'feliz' : c.derbiRes === 'empate' ? 'neutral' : 'triste',
    lineaUltima: pos === 1 ? 'Llegáis líderes a la última jornada. Si ganáis, sois campeones de liga.'
      : pos <= 3 ? `Vais ${pos}.º. Una victoria os asegura jugar en Europa la temporada que viene.`
        : pos >= 9 ? `Vais ${pos}.º. Hay que ganar para no bajar a Segunda.`
          : `Vais ${pos}.º. No os jugáis nada en la tabla… salvo el orgullo. Y Yerai está enfrente.`,
    lineaFinLiga: pos === 1 ? '🏆 ¡Campeones de liga! Nadie lo esperaba al empezar la temporada.' : pos <= 3 ? `Terminais ${pos}.º: la temporada que viene, Europa.` : pos >= 9 ? `Terminais ${pos}.º. Un final amargo.` : `Terminais ${pos}.º, en mitad de la tabla.`,
    exprFerro5: rf >= 60 ? 'sonrisa' : 'serio',
    lineaGala: ganados.length ? `El presentador abre un sobre… y dice tu nombre. Ganas: ${lista(ganados)}.${finales.length ? ` Además, finalista a ${lista(finales)}.` : ''}`
      : finales.length ? `Eres finalista a ${lista(finales)}, pero esta noche el premio se lo llevan otros. Aplaudes con una sonrisa que te cuesta.` : 'Esta vez no estás nominado a nada. Vas como invitado, en la tercera fila, y te prometes que el año que viene estarás arriba.',
    queDices: ganados.length ? 'Te dan el micrófono. Todo el país te está viendo.' : 'A la salida, los periodistas te rodean en la alfombra roja.',
    lookGala: im >= 65 ? 'Llegas en tu coche más caro, con gafas de sol de noche y joyas que brillan más que los focos.' : im <= 30 ? 'Llegas con un traje sencillo que te ha ayudado a elegir Irene. Algunos se ríen. La mayoría lo aplaude.' : 'Llegas con un traje elegante, sin pasarte.',
    lineaSeleccion: sel === 'convocado' ? 'Te he visto todo el año. En la próxima lista vas a estar tú. Prepárate, porque la camiseta de la selección pesa.'
      : sel === 'seguimiento' ? 'Te estoy siguiendo de cerca. Todavía no es tu momento, pero vas por el buen camino. Sigue así y nos veremos pronto.'
        : 'He venido a ver a otros chicos, no te voy a engañar. Pero me quedo con tu nombre. Demuéstrame algo la temporada que viene.',
    exprSeleccion: sel === 'convocado' ? 'feliz' : sel === 'seguimiento' ? 'sonrisa' : 'serio',
    ofertasTxt: (j.interes || []).map((r) => buscarClub(r)?.nombre).filter(Boolean).join(', ') || 'varios clubes grandes',
    temporadaTxt: `${T.pj} partidos, ${T.goles} goles y ${T.asist} asistencias`,
  };
}

function posicionTabla() {
  const c = CK();
  if (!c?.tabla) return 0;
  return ordenTabla().findIndex(([id]) => id === j.clubDestino.id) + 1;
}
function ordenTabla() {
  return Object.entries(CK().tabla).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc) || b[1].gf - a[1].gf);
}
function sumar(id, gf, gc) {
  const t = CK().tabla[id];
  t.pj++; t.gf += gf; t.gc += gc;
  if (gf > gc) { t.g++; t.pts += 3; } else if (gf === gc) { t.e++; t.pts++; } else t.p++;
}
// el resto de partidos de la jornada
function simularJornada(rivalId) {
  const ids = shuffle(Object.keys(CK().tabla).filter((id) => id !== j.clubDestino.id && id !== rivalId));
  for (let k = 0; k + 1 < ids.length; k += 2) {
    const a = clubC2(ids[k]), b = clubC2(ids[k + 1]);
    const ga = poisson(clamp(1.35 + (a.nivel - b.nivel) / 40, 0.4, 2.6)), gb = poisson(clamp(1.2 + (b.nivel - a.nivel) / 40, 0.4, 2.6));
    sumar(a.id, ga, gb); sumar(b.id, gb, ga);
  }
}
function infoSemana() {
  const c = CK();
  if (enC8()) {
    const P = c.partidos8[c.semana - 1], liga = X.D.ligas[j.clubDestino.liga];
    if (P.tipo === 'liga') return { comp: `${liga.nombre} · Jornada ${P.jn}`, corto: `Jornada ${P.jn}`, rival: P.rival, tipo: 'liga' };
    if (P.tipo === 'europa') return { comp: `Copa Continental · Fase de grupos · Jornada ${P.ronda}`, corto: `Copa Continental · J${P.ronda}`, rival: P.rival, tipo: 'europa', ronda: P.ronda };
    if (!c.selConvocado) return { comp: 'Parón de selecciones', corto: 'Parón', rival: P.rival, tipo: 'paron' };
    return { comp: 'Selección · Clasificación', corto: 'Selección', rival: P.rival, tipo: 'seleccion', local: c.especiales[c.selPropia], rol: (j.internacional || 0) >= 1 && mediaTemp8() >= 6.8 ? 'titular' : 'suplente' };
  }
  if (enC7()) {
    const P = c.partidos7[c.semana - 1];
    return { ...P, rival: c.calendario[c.semana - 1], local: P.tipo === 'seleccion' ? c.especiales[c.selPropia] : null };
  }
  if (pro()) {
    const liga = X.D.ligas[j.clubDestino.liga], jn = c.semana + (c.jornada0 || 0);
    const derbi = enC5() && c.semana === 1, ultima = enC5() && c.semana === 2;
    return { comp: `${liga.nombre} · Jornada ${jn}${derbi ? ' · DERBI' : ultima ? ' · Última jornada' : ''}`, corto: `Jornada ${jn}${derbi ? ' (derbi)' : ''}`, rival: c.calendario[c.semana - 1], tipo: 'liga', derbi };
  }
  if (c.semana <= 7) return { comp: `Liga juvenil · Jornada ${c.semana}`, corto: `Jornada ${c.semana}`, rival: c.calendario[c.semana - 1], tipo: 'liga' };
  if (c.semana === 8) return { comp: 'Copa juvenil · Semifinal', corto: 'Copa · Semifinal', rival: c.semi, tipo: 'semi' };
  return { comp: 'Copa juvenil · Final', corto: 'Copa · Final', rival: c.final, tipo: 'final' };
}
// escenas que tocan esta semana (cada una se ve una sola vez)
function escenaPendiente() {
  const c = CK();
  const visto = (k) => { if (c.vistas.includes(k)) return true; c.vistas.push(k); guardar(); return false; };
  if (c.fin) return null;
  let fija = (c.escenas8 || CF().escenasFijas)[c.semana];
  // una semana puede tener varias escenas seguidas (capítulo 5: de lunes a viernes)
  if (Array.isArray(fija)) fija = fija.find((f) => !c.vistas.includes(`${c.semana}:${f}`));
  if (fija && !visto(`${c.semana}:${fija}`)) {
    if (fija === 'c8_semana4') return seVa() ? 'c8_anoranza' : 'c8_vestuario';
    if (fija === 'c8_lista') { c.selConvocado = convocaHerrero(); guardar(); return c.selConvocado ? 'c8_lista_si' : 'c8_lista_no'; }
    if (fija === 'c8_rival2') return (j.rel.montes ?? 50) >= 55 ? 'c8_rival_amigo' : 'c8_rival_choque';
    if (fija === 'c7_inicio') return seVa() ? 'c7_llegada' : 'c7_casa';
    if (fija === 'c7_semana2') return j.seleccion === 'convocado' ? 'c7_seleccion' : 'c7_trofeo';
    if (fija === 'c5_ferro') return (j.rel.ferro ?? 50) >= 60 ? 'c5_ferro_brazalete' : 'c5_ferro_adios';
    if (fija === 'c4_golpe') return c.forma < 60 || Math.random() < 0.55 ? 'c4_lesion' : 'c4_racha';
    if (fija === 'c4_yerai' && c.lesion > 0) return 'c4_yerai_grada';
    if (fija === 'c4_ferro' && c.lesion > 0) return null;
    if (fija === 'c4_ferro') return (j.rel.ferro ?? 50) >= 60 && c.confianza >= CF().suplente ? 'c4_brazalete' : 'c4_bronca';
    if (fija === 'c4_irene') return j.vida.ayudas.includes('casaIrene') ? 'c4_irene_casa' : 'c4_irene';
    return fija;
  }
  if (enC8() && c.clubYerai && c.calendario[c.semana - 1] === c.clubYerai && !visto('yerai8')) return 'c8_yerai';
  if (c.polemica) { c.polemica = false; guardar(); return pro() ? 'c3_polemica' : 'c2_polemica'; }
  if (c45()) {
    if (!c.presionAlta && c.presion >= 80) { c.presionAlta = true; guardar(); return 'c4_presion'; }
  } else if (enC3()) {
    const v = j.vida;
    if (!c.coche && (cocheDe(v.coche)?.nivel || 0) >= 4) { c.coche = true; guardar(); return 'c3_coche'; }
    if (!c.lujo && imagen() >= 70) { c.lujo = true; guardar(); return 'c3_lujo'; }
    if (!c.marca && v.marca === 'vertice' && j.seguidores >= (imagen() >= 50 ? 70000 : 100000)) { c.marca = true; guardar(); return 'c3_marca'; }
  } else if (!c.patrocinio && j.seguidores >= 20000) { c.patrocinio = true; guardar(); return 'c2_patrocinio'; }
  if (c.semana === 7 && !visto('7:ev')) return pick(CF().eventos);
  if (c.semana === 3 && !visto('3:ev') && Math.random() < 0.5) return pick(CF().eventos);
  return null;
}

// lo que pasa con el dinero después de algunas decisiones de las escenas
function trasEscena(id, el) {
  const t = el?.tono, v = j.vida;
  if (id === 'c2_patrocinio' && el && t !== 'rebelde') j.patrocinador = true;
  if (!v) return;
  if (id === 'c3_contrato') {
    v.sueldo = Math.round((v.sueldoOferta * (t === 'ambicioso' ? 1.25 : t === 'rebelde' ? 1.4 : 1)) / 100) * 100;
    v.dinero += 50000;
    return { html: `<h3>✍️ Contrato firmado</h3><p>Sueldo: <b>${euros(v.sueldo)} a la semana</b>. Prima de fichaje: <b>${euros(50000)}</b>.</p><p class="sutil">Desde hoy puedes gastar e invertir en <b>💰 Tu vida</b>. Lo que hagas con el dinero también se verá… y se comentará.</p>` };
  }
  if (id === 'c3_quique' && (t === 'humilde' || t === 'ambicioso')) {
    const q = Math.min(10000, v.dinero);
    if (q > 0) { v.dinero -= q; v.inversiones.quique = (v.inversiones.quique || 0) + q; }
    return { html: q > 0 ? `<h3>⚽ Escuela de El Hoyo</h3><p>Has invertido <b>${euros(q)}</b> en el negocio de Quique. Verás cómo va en tu informe mensual (pestaña Inversiones).</p>` : '<h3>Sin dinero</h3><p>Querías ayudar, pero no te queda dinero. Quique lo entiende… más o menos.</p>' };
  }
  if (id === 'c3_irene' && t === 'humilde' && !v.ayudas.includes('alquiler')) {
    const a = J().tienda.ayudas.find((x) => x.id === 'alquiler');
    if (v.dinero >= a.precio) { v.dinero -= a.precio; v.ayudas.push('alquiler'); v.imagenBase += a.imagen; return { html: `<h3>🏠 Alquiler pagado</h3><p>Has pagado un año de alquiler a Irene: <b>−${euros(a.precio)}</b>.</p>` }; }
  }
  const c4 = j.c4, c5 = j.c5;
  if (id === 'c5_viernes' && t === 'ambicioso') { c5.estudio = true; return { html: '<h3>📺 Deberes hechos</h3><p>Te sabes de memoria cómo defiende el rival. Empezarás el derbi con algo más de confianza.</p>' }; }
  if (id === 'c5_ferro_brazalete' && t !== 'rebelde') { j.capitan = true; j.capitanProximo = true; return { html: '<h3>©️ El brazalete es tuyo</h3><p>La temporada que viene serás el capitán del equipo.</p>' }; }
  if (id === 'c4_olivia') {
    v.agente = t !== 'humilde'; v.comision = t === 'rebelde' ? 0.08 : 0.1;
    return v.agente ? { html: `<h3>🤝 Olivia Brandt es tu agente</h3><p>Se queda con el <b>${Math.round(v.comision * 100)} %</b> de tu sueldo y tus patrocinios cada semana. A cambio, negociará por ti.</p>` }
      : { html: '<h3>Sin agente</h3><p>Negociarás tú solo. No pagas comisión… pero tampoco tienes a nadie peleando por ti.</p>' };
  }
  if (id === 'c4_renovacion') {
    const ag = !!v.agente;
    const mult = ag ? { humilde: 1.7, ambicioso: 2.1, rebelde: 2.5 }[t] : { humilde: 1.25, ambicioso: 1.45, rebelde: 1.6 }[t];
    const antes = v.sueldo;
    v.sueldo = Math.round((antes * mult) / 100) * 100;
    const prima = ag ? 150000 : 80000, com = ag ? Math.round(prima * v.comision) : 0;
    v.dinero += prima - com;
    return { html: `<h3>✍️ Renovación firmada</h3><p>Sueldo: <b>${euros(antes)}</b> → <b>${euros(v.sueldo)} a la semana</b>.</p><p>Prima de renovación: <b>${euros(prima)}</b>${com ? ` (Olivia se queda ${euros(com)})` : ''}.</p>` };
  }
  if (id === 'c4_lesion') {
    if (t === 'humilde') { c4.lesion = 1; return { html: '<h3>🩹 Recuperación completa</h3><p>Te pierdes <b>este partido</b>. Volverás al cien por cien.</p>' }; }
    if (t === 'ambicioso') { c4.lesion = 0; c4.forzado = 'leve'; return { html: '<h3>🩹 Recuperación exprés</h3><p>Fisio privado mañana y tarde. Llegas justo al sábado, aunque con <b>un pequeño riesgo de recaída</b>.</p>' }; }
    c4.lesion = 0; c4.forzado = true;
    return { html: '<h3>💉 Fuerzas la vuelta</h3><p>Juegas este sábado, pero no estás al cien por cien. <b>Si la pierna no aguanta, la recaída será peor.</b></p>' };
  }
  if (id === 'c4_irene' && t === 'humilde') {
    const a = J().tienda.ayudas.find((x) => x.id === 'casaIrene');
    if (v.dinero >= a.precio) { v.dinero -= a.precio; v.ayudas.push('casaIrene'); v.imagenBase += a.imagen; return { html: `<h3>🏡 Una casa para Irene</h3><p>Le compras a Irene una casa en el barrio: <b>−${euros(a.precio)}</b>.</p>` }; }
    const r = Math.min(30000, v.dinero); v.dinero -= r;
    return { html: `<h3>Sin dinero suficiente</h3><p>La casa cuesta ${euros(a.precio)} y no te llega. Le pagas la entrada de un piso de alquiler: <b>−${euros(r)}</b>.</p>` };
  }
  if (id === 'c4_irene' && t === 'ambicioso') { const r = Math.min(30000, v.dinero); v.dinero -= r; return { html: `<h3>🏠 Un piso nuevo</h3><p>Le pagas a Irene un año de alquiler en un piso mejor: <b>−${euros(r)}</b>.</p>` }; }
  if (id === 'c4_brazalete' && t !== 'rebelde') { j.capitan = true; j.capitanHoy = true; return { html: '<h3>©️ Capitán por un día</h3><p>Este sábado sales con el brazalete. Juegas un momento más en el partido.</p>' }; }
  if (id === 'c3_marca' && t !== 'humilde') { v.marca = 'nimbus'; return { html: `<h3>✔️ Nimbus</h3><p>Nuevo patrocinio: <b>${euros(J().cap3.patrocinios.nimbus)} a la semana</b>.</p>` }; }
}

function medidorC2(nombre, v, clase = '') { return `<div class="medidor"><span>${nombre}</span><div class="barra ${clase}"><i style="width:${v}%"></i></div><b>${Math.round(v)}</b></div>`; }

function pSemana() {
  if (!CK()) { if (enC8()) iniciarC8(); else if (enC7()) iniciarC7(); else if (enC5()) iniciarC5(); else if (enC4()) iniciarC4(); else if (enC3()) iniciarC3(); else iniciarC2(); }
  const C = CK();
  if (C.fin) {
    if (enC8()) return finalC8();
    if (enC7()) return escena('c7_fin', 'cap7fin');
    if (enC5()) return finalC5();
    if (enC4()) return escena('c4_fin', 'cap4fin');
    if (enC3()) return escena('c3_fin', 'cap3fin');
    const id = { campeon: 'c2_fin_campeon', final: 'c2_fin_final', semi: 'c2_fin_semi', fuera: 'c2_fin_semi' }[C.fin];
    return escena(id, 'cap2fin');
  }
  const pend = escenaPendiente();
  if (pend) return escena(pend, (el) => {
    const r = trasEscena(pend, el);
    guardar();
    if (r) aviso(r.html, pSemana); else pSemana();
  });
  const inf = infoSemana(), dest = buscarClub(j.clubDestino), rival = clubC2(inf.rival);
  const rol = rolSemana();
  const A = CF().acciones;
  const orden = enC7() ? [] : ordenTabla();
  const paron = inf.tipo === 'paron';
  const loc = inf.local || dest;
  const c3 = pro(), v = j.vida, lesion = rol === 'lesionado';
  X.pantalla(`
  <section class="semana-jug">
    <div class="semana-cab" style="--c1:${dest.colores[0]};--c2:${dest.colores[1]}">
      <div>
        <p class="eyebrow">${esc(CF().titulo || 'Capítulo 2 · La cantera')}</p>
        <h2>Semana ${C.semana} <span class="sutil">de ${CF().semanas || 9}</span></h2>
        <p class="sutil peq">🎯 ${esc(CF().objetivo)}</p>
      </div>
      <div class="semana-ret">${retrato(personaje('tu').aspecto, C.animo >= 60 ? 'sonrisa' : C.animo <= 35 ? 'triste' : 'neutral')}</div>
    </div>
    ${c3 ? `<div class="dinero-barra">
      <span>💶 <b>${euros(v.dinero)}</b></span><span class="sutil">Sueldo ${euros(v.sueldo)}/sem.${v.agente ? ` · Olivia ${Math.round(v.comision * 100)} %` : ''}</span>
      <span class="imagen-mini" title="Imagen">🤝 <i style="--v:${imagen()}%"></i> 💎</span>
      <button class="btn primario" data-a="vida">💰 Tu vida</button>
    </div>${C.balance ? `<p class="balance-sem sutil peq">${esc(C.balance)}</p>` : ''}` : ''}
    <div class="semana-grid">
      <article class="tarjeta">
        <h3>Tu estado</h3>
        ${medidorC2('🧠 Confianza', C.confianza, rol === 'titular' ? 'verde' : rol === 'fuera' ? 'roja' : '')}
        <p class="rol-txt">${ROL_TXT[rol]}</p>
        ${medidorC2('🔋 Forma', C.forma, 'azul')}
        ${medidorC2('🙂 Ánimo', C.animo)}
        ${(enC7() || enC8()) && seVa() && j.adaptacion != null ? medidorC2('🌍 Adaptación', j.adaptacion, j.adaptacion < 50 ? 'roja' : 'verde') : ''}
        ${C.presion != null ? medidorC2('📰 Presión', C.presion, C.presion >= 70 ? 'roja' : '') : ''}
        <p class="sutil peq">${C.presion != null ? 'La presión de los medios sube con los partidos malos y la vida de lujo; si pasa de 70, te baja el ánimo cada semana. ' : ''}La forma baja con los partidos y los entrenos y afecta a tus habilidades en el campo. El ánimo cambia tu nota de partida.</p>
      </article>
      <article class="tarjeta proximo-jug">
        <h3>Próximo partido</h3>
        <p class="eyebrow">${esc(inf.comp)}</p>
        ${paron ? '' : `<div class="vs">${escudo(loc)}<b>${esc(loc.corto)}${sufCap()}</b><span class="sutil">vs</span><b>${esc(rival.corto)}${sufCap()}</b>${escudo(rival)}</div>
        <p>${ROL_TXT[rol]}</p>`}
        ${C.clubYerai === inf.rival ? '<p class="sutil peq">⚡ Juega Yerai.</p>' : ''}
        ${paron ? '<p class="sutil">Esta semana juegan las selecciones y Herrero no te ha llamado. Sin partido: aprovecha para entrenar.</p>' : ''}
        <button class="btn primario ancho" data-a="partido">${paron ? 'Terminar la semana' : lesion ? 'Ver el partido' : C.acciones > 0 ? `Ir al partido (te quedan ${C.acciones} acciones)` : 'Ir al partido'}</button>
      </article>
    </div>
    <article class="tarjeta">
      <h3>Esta semana <span class="sutil peq">· te quedan ${C.acciones} de 2 acciones</span></h3>
      <div class="acciones-jug">
        ${Object.entries(A).map(([id, a]) => `<button class="accion-jug" data-a="accion" data-v="${id}" ${C.acciones <= 0 || (lesion && a.hab) ? 'disabled' : ''}><span class="ico">${a.icono}</span><b>${esc(a.nombre)}</b><span class="sutil peq">${esc(a.desc)}${a.hab ? ` · ${NOMBRE_HAB[a.hab]} ${j.hab[a.hab]}` : ''}</span></button>`).join('')}
      </div>
      ${lesion ? '<p class="sutil peq">🩹 Lesionado: no puedes entrenar con el grupo.</p>' : ''}${c3 ? '<p class="sutil peq">Ir de compras o invertir en «Tu vida» no gasta acciones.</p>' : ''}
    </article>
    <div class="semana-grid">
      <article class="tarjeta">
        <h3>📱 Redes <span class="sutil peq">· ${miles(j.seguidores)} seguidores</span></h3>
        ${C.muro.length ? C.muro.slice(0, 4).map((m) => `<div class="post-muro ${m.tipo}"><b>${esc(m.quien)}</b><p>${esc(m.texto)}</p></div>`).join('') : `<p class="sutil">${c3 ? 'En Primera todos te miran. El sábado empezarán a hablar.' : 'Todavía nadie habla de ti. Eso cambiará el sábado.'}</p>`}
      </article>
      ${enC7() ? `<article class="tarjeta">
        <h3>🗓️ Pretemporada</h3>
        ${C.partidos7.map((P, k) => { const r = clubC2(C.calendario[k]), l = P.tipo === 'seleccion' ? C.especiales[C.selPropia] : dest; return `<div class="fila-partido ${k === C.semana - 1 ? 'mio' : ''}"><span>${esc(P.comp)}</span><span>${escudo(l)} vs ${escudo(r)} ${esc(r.corto)}</span></div>`; }).join('')}
        <p class="sutil peq">${seVa() ? 'Los amistosos no cuentan para la liga, pero tu nuevo míster está mirando. Cada semana te adaptas un poco más.' : 'Los amistosos no cuentan para la liga, pero sirven para ganarse el sitio.'}</p>
      </article>` : `<article class="tarjeta">
        <h3>${c3 ? esc(X.D.ligas[j.clubDestino.liga].nombre) : 'Liga juvenil'}</h3>
        <table class="tabla-jug"><thead><tr><th></th><th>Equipo</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>
          ${orden.map(([id, t], k) => { const e = clubC2(id); return `<tr class="${id === dest.id ? 'mio' : ''} ${k === 3 && !c3 ? 'corte' : ''}"><td>${k + 1}</td><td>${esc(e.corto)}</td><td>${t.pj}</td><td>${t.gf - t.gc}</td><td><b>${t.pts}</b></td></tr>`; }).join('')}
        </tbody></table>
        ${C.grupo ? `<h3>🌟 Copa Continental · Grupo</h3><table class="tabla-jug"><thead><tr><th></th><th>Equipo</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>
          ${ordenGrupo().map(([id, t], k) => { const e = clubC2(id); return `<tr class="${id === dest.id ? 'mio' : ''} ${k === 1 ? 'corte' : ''}"><td>${k + 1}</td><td>${esc(e.corto)}</td><td>${t.pj}</td><td>${t.gf - t.gc}</td><td><b>${t.pts}</b></td></tr>`; }).join('')}
        </tbody></table>` : ''}
        <p class="sutil peq">${enC8() ? `Primera vuelta de la segunda temporada.${C.grupo ? ' Los 2 primeros del grupo pasan a las eliminatorias.' : ''}` : enC5() ? 'Las dos últimas jornadas de la temporada.' : enC4() ? 'Tras estas 8 jornadas llega el derbi.' : c3 ? 'La liga sigue en el próximo capítulo.' : 'Los 4 primeros juegan la Copa juvenil.'}</p>
      </article>`}
    </div>
    <div class="acciones"><button class="btn sec" data-a="ficha">Ficha del jugador</button><button class="btn sec" data-a="portada">Portada</button></div>
  </section>`, {
    accion: (b) => hacerAccion(b.dataset.v),
    partido: () => charlaPrevia(),
    vida: () => pVida(),
    ficha: () => pHub(),
    portada: () => X.pInicio(),
  });
}

// ---------- Final de temporada (capítulo 5) ----------
const PASOS_FIN5 = ['c5_fiesta', 'gala', 'resumen', 'c5_seleccion', 'c5_verano', 'c5_fin'];
function finalC5() {
  const C = j.c5, paso = PASOS_FIN5[C.finPaso || 0];
  const sigue = () => { C.finPaso = (C.finPaso || 0) + 1; guardar(); finalC5(); };
  if (paso === 'gala') {
    if (!C.premios) {
      C.premios = calcularPremios();
      const n = Object.values(C.premios).filter((x) => x === 'gana').length;
      if (n) { j.vida.dinero += n * 25000; j.seguidores += n * 15000; }
      guardar();
    }
    return escena('c5_gala', () => {
      const n = Object.values(C.premios).filter((x) => x === 'gana').length;
      if (n) aviso(`<h3>🏆 ${n === 1 ? 'Premio' : `${n} premios`}</h3><p>Cada premio trae <b>${euros(25000)}</b> de prima del club y <b>15.000 seguidores</b> nuevos.</p>`, sigue);
      else sigue();
    });
  }
  if (paso === 'resumen') return pResumen(sigue);
  if (paso === 'c5_seleccion') {
    if (j.seleccion === undefined) {
      const T = temporada();
      j.seleccion = T.media >= 6.7 && C.confianza >= CF().titular && C.presion < 75 ? 'convocado' : T.media >= 6.1 ? 'seguimiento' : null;
      // otros clubes preguntan por ti: los más fuertes de otras ligas
      const otros = shuffle(X.D.paises.filter((pa) => pa.id !== j.pais));
      j.interes = otros.slice(0, 3).map((pa) => { const lg = primera(pa.id); const e = [...lg.equipos].sort((a, b) => b.nivel - a.nivel)[Math.floor(Math.random() * 3)]; return ref(lg, e); });
      guardar();
    }
    return escena('c5_seleccion', sigue);
  }
  if (paso === 'c5_fin') return escena('c5_fin', 'cap5fin');
  if (paso) return escena(paso, sigue);
  j.paso = 'cap5fin'; guardar(); avanzar();
}

function pResumen(despues) {
  const T = temporada(), v = j.vida, C = j.c5, P = C.premios || {};
  const car = j.caracter, dom = Object.entries(car).sort((a, b) => b[1] - a[1])[0][0];
  const DOM = { humilde: '🤝 Humilde: has sido uno más, dentro y fuera del campo.', ambicioso: '🔥 Ambicioso: siempre has querido más.', rebelde: '⚡ Rebelde: has hecho las cosas a tu manera.' };
  const PREM = [['joven', 'Mejor jugador joven'], ['gol', 'Gol de la temporada'], ['aficion', 'Favorito de la afición']];
  const ids = ['irene', 'tomas', 'quique', 'aldana', 'ferro', 'olivia', 'yerai', 'lanza', 'carla'].filter((id) => j.rel[id] != null);
  const dest = buscarClub(j.clubDestino);
  X.pantalla(`
  <section class="resumen-temp">
    <div class="semana-cab" style="--c1:${dest.colores[0]};--c2:${dest.colores[1]}">
      <div>
        <p class="eyebrow">Capítulo 5 · Fin de temporada</p>
        <h2>Tu temporada en números</h2>
        <p class="sutil peq">${esc(dest.nombre)} · ${posicionTabla()}.º en la liga</p>
      </div>
      <div class="semana-ret">${retrato(personaje('tu').aspecto, 'sonrisa')}</div>
    </div>
    <div class="resumen-cifras">
      <div><b>${T.pj}</b><span>partidos</span></div>
      <div><b>${T.goles}</b><span>goles</span></div>
      <div><b>${T.asist}</b><span>asistencias</span></div>
      <div><b>${fmt(T.media)}</b><span>nota media</span></div>
      <div><b>${T.victorias}</b><span>victorias del equipo</span></div>
      <div><b>${miles(j.seguidores)}</b><span>seguidores</span></div>
    </div>
    <div class="semana-grid">
      <article class="tarjeta">
        <h3>Lo mejor</h3>
        ${T.mejor ? `<p>⭐ Tu mejor partido: <b>${esc(T.mejor.etiqueta)}</b> (${T.mejor.marcador}) con un <b>${fmt(T.mejor.nota)}</b>.</p>` : ''}
        <p>${C.derbiRes === 'gana' ? '🔥 Ganaste el derbi.' : C.derbiRes === 'empate' ? '🤝 Empataste el derbi.' : '💔 Perdiste el derbi.'}</p>
        <ul class="lista-ef">${PREM.map(([k, n]) => `<li class="${P[k] === 'gana' ? 'bueno' : 'neutro'}">${P[k] === 'gana' ? '🏆' : P[k] === 'finalista' ? '🥈' : '·'} ${esc(n)}: ${P[k] === 'gana' ? 'ganador' : P[k] === 'finalista' ? 'finalista' : 'sin nominación'}</li>`).join('')}</ul>
        <p class="sutil">${DOM[dom]}</p>
      </article>
      <article class="tarjeta">
        <h3>💶 Dinero</h3>
        <p>En la cuenta: <b>${euros(v.dinero)}</b></p>
        <p>Patrimonio total: <b>${euros(patrimonio())}</b></p>
        <p>Sueldo: <b>${euros(v.sueldo)}/semana</b>${v.agente ? ` · Olivia se lleva un ${Math.round(v.comision * 100)} %` : ''}</p>
        <p class="sutil peq">Coche: ${esc(cocheDe(v.coche)?.nombre || 'ninguno')} · Casa: ${esc(casaDe(v.casa).nombre)}${yateDe(v.yate) ? ` · ${esc(yateDe(v.yate).nombre)}` : ''}</p>
      </article>
    </div>
    <article class="tarjeta">
      <h3>Tu gente al final del año</h3>
      <div class="rel-lista">${ids.map((id) => { const pp = personaje(id), r = j.rel[id]; return `<div class="rel-jug"><span class="mini-ret">${retrato(pp.aspecto, r >= 60 ? 'sonrisa' : r <= 40 ? 'serio' : 'neutral')}</span><span><b>${esc(pp.nombre)}</b><span class="sutil peq">${esc(pp.rol)}</span></span><div class="barra ${r >= 60 ? '' : r <= 40 ? 'roja' : 'azul'}"><i style="width:${r}%"></i></div></div>`; }).join('')}</div>
    </article>
    <div class="acciones"><button class="btn primario" data-a="seguir">Continuar</button></div>
  </section>`, { seguir: () => despues() });
}

// ================= Capítulo 8 · Segunda temporada (primera vuelta) =================
function iniciarC8() {
  j.paso = 'cap8';
  const c7 = j.c7 || {}, dest = buscarClub(j.clubDestino), liga = X.D.ligas[j.clubDestino.liga];
  const otros = shuffle(liga.equipos.filter((e) => e.id !== dest.id));
  const equipos = liga.equipos.map((e) => ref(liga, e));
  const tabla = Object.fromEntries(liga.equipos.map((e) => [e.id, { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }]));
  // ¿jugamos en Europa? Si te quedaste, por la posición final; si te fuiste, si el club es de los fuertes de su liga
  const rank = [...liga.equipos].sort((a, b) => b.nivel - a.nivel).findIndex((e) => e.id === dest.id);
  const posAnt = j.c5?.tabla ? Object.entries(j.c5.tabla).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc)).findIndex(([id]) => id === dest.id) + 1 : 0;
  const europa = seVa() ? rank <= 2 : (posAnt > 0 ? posAnt <= 3 : rank <= 2);
  let grupo = null; const rivalesE = [];
  if (europa) {
    const paisD = paisDeLiga(j.clubDestino.liga).id;
    for (const pa of shuffle(X.D.paises.filter((x) => x.id !== paisD)).slice(0, 3)) {
      const lg = primera(pa.id), eq = [...lg.equipos].sort((a, b) => Math.abs(a.nivel - dest.nivel) - Math.abs(b.nivel - dest.nivel))[Math.floor(Math.random() * 3)];
      equipos.push(ref(lg, eq)); rivalesE.push(eq.id);
    }
    grupo = Object.fromEntries([dest.id, ...rivalesE].map((id) => [id, { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }]));
  }
  // selección: rival de clasificación
  const sels = X.D.selecciones, mia = sels.find((x) => x.pais === j.pais) || sels[0];
  const rivalS = pick(sels.filter((x) => x.id !== mia.id));
  const ob = (x) => ({ id: x.id, nombre: x.nombre, corto: x.corto, abrev: x.abrev, colores: x.colores, nivel: x.nivel });
  const especiales = { [mia.id]: ob(mia), [rivalS.id]: ob(rivalS) };
  // calendario: 9 jornadas + 3 de Europa + 1 ventana de selecciones
  const L = otros.slice(0, 9).map((e, k) => ({ tipo: 'liga', jn: k + 1, rival: e.id }));
  const S = { tipo: 'seleccion', rival: rivalS.id };
  const E = rivalesE.map((id, k) => ({ tipo: 'europa', ronda: k + 1, rival: id }));
  const partidos8 = europa ? [L[0], L[1], E[0], L[2], L[3], S, E[1], L[4], L[5], E[2], L[6], L[7], L[8]] : [L[0], L[1], L[2], L[3], S, L[4], L[5], L[6], L[7], L[8]];
  const sem = (f) => partidos8.findIndex(f) + 1;
  const escenas8 = {};
  const pon = (k, id) => { (escenas8[k] = escenas8[k] || []).push(id); };
  pon(1, 'c8_inicio'); pon(2, 'c8_rival'); if (europa) pon(sem((x) => x.tipo === 'europa'), 'c8_europa');
  pon(4, 'c8_semana4'); pon(sem((x) => x.tipo === 'seleccion'), 'c8_lista'); pon(partidos8.length - 2, 'c8_rival2');
  // Yerai: ¿juega en tu liga?
  const yRef = j.yerai7 || (j.c4?.clubYerai ? { liga: j.c5?.equipos?.[0]?.liga || j.clubDestino.liga, id: j.c4.clubYerai } : null);
  const clubYerai = yRef && yRef.liga === liga.id && yRef.id !== dest.id ? yRef.id : null;
  j.c8 = {
    semana: 1, jornada0: 0, confianza: clamp(c7.confianza ?? 60, 40, 90), forma: 90, animo: clamp(c7.animo ?? 65, 40, 90), acciones: 2,
    equipos, calendario: partidos8.map((x) => x.rival), partidos8, escenas8, especiales, selPropia: mia.id, selConvocado: null, tabla, grupo,
    vistas: [], muro: [], objetivo: null, polemica: false, fin: null, ultimoRival: '', balance: null,
    presion: clamp(c7.presion ?? 30, 0, 100), lesion: 0, forzado: false, caprichos: [], clubYerai, inicio: j.partidos.length, invierno: null, finPaso: 0,
  };
  j.rel.montes = j.rel.montes ?? 50;
  guardar();
}
function mediaTemp8() {
  const c = j.c8; if (!c) return 0;
  const js = j.partidos.slice(c.inicio).filter((p) => p.nota != null && p.tipo !== 'seleccion');
  return js.length ? js.reduce((a, p) => a + p.nota, 0) / js.length : 6.3;
}
function convocaHerrero() {
  const m = mediaTemp8(), pr = j.c8.presion;
  if (j.seleccion === 'convocado') return m >= 6.1 && pr < 80;
  return m >= 6.6 && pr < 75;
}
const ordenGrupo = () => Object.entries(CK().grupo).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc) || b[1].gf - a[1].gf);
function jornadaGrupo(inf, gf, gc) {
  const G = CK().grupo, sumG = (id, a, b) => { const t = G[id]; t.pj++; t.gf += a; t.gc += b; if (a > b) { t.g++; t.pts += 3; } else if (a === b) { t.e++; t.pts++; } else t.p++; };
  sumG(j.clubDestino.id, gf, gc); sumG(inf.rival, gc, gf);
  const resto = Object.keys(G).filter((id) => id !== j.clubDestino.id && id !== inf.rival);
  if (resto.length === 2) {
    const a = clubC2(resto[0]), b = clubC2(resto[1]);
    const ga = poisson(clamp(1.3 + (a.nivel - b.nivel) / 40, 0.4, 2.6)), gb = poisson(clamp(1.2 + (b.nivel - a.nivel) / 40, 0.4, 2.6));
    sumG(a.id, ga, gb); sumG(b.id, gb, ga);
  }
}
// mercado de invierno: una oferta inesperada al final de la primera vuelta
function ofertaInvierno() {
  const dest = buscarClub(j.clubDestino), v = j.vida, m = mediaTemp8();
  const ant = j.c6?.clubAnterior && j.c6.clubAnterior.id !== dest.id ? j.c6.clubAnterior : null;
  if (seVa() && ant && (j.adaptacion ?? 100) < 55) {
    return { ...ant, vuelta: true, sueldo: Math.round((v.sueldo * 1.05) / 500) * 500, prima: Math.round((v.sueldo * 4) / 5000) * 5000 };
  }
  const paisD = paisDeLiga(j.clubDestino.liga).id;
  const cands = X.D.paises.filter((pa) => pa.id !== paisD && pa.id !== j.pais).map((pa) => { const lg = primera(pa.id); const top = [...lg.equipos].sort((a, b) => b.nivel - a.nivel)[0]; return { lg, top }; })
    .filter((x) => x.top.nivel > dest.nivel).sort((a, b) => b.top.nivel - a.top.nivel);
  const c = cands.length ? cands[Math.floor(Math.random() * Math.min(3, cands.length))] : null;
  if (!c) return null;
  const fac = clamp(1.6 + (m - 6.5) * 0.6 + Math.random() * 0.4, 1.3, 2.5);
  return { ...ref(c.lg, c.top), sueldo: Math.round((v.sueldo * fac) / 500) * 500, prima: Math.round((v.sueldo * fac * 12) / 5000) * 5000, papel: m >= 7 ? 'titular' : 'rotacion' };
}
const PASOS_FIN8 = ['c8_invierno', 'decision', 'c8_fin'];
function finalC8() {
  const C = j.c8, paso = PASOS_FIN8[C.finPaso || 0];
  const sigue = () => { C.finPaso = (C.finPaso || 0) + 1; guardar(); finalC8(); };
  if (C.grupo && C.pasaGrupo == null) { C.pasaGrupo = ordenGrupo().findIndex(([id]) => id === j.clubDestino.id) <= 1; guardar(); }
  if (C.invierno == null) { C.invierno = ofertaInvierno() || false; guardar(); }
  if (paso === 'c8_invierno') return C.invierno ? escena(C.invierno.vuelta ? 'c8_invierno_vuelta' : 'c8_invierno', sigue) : sigue();
  if (paso === 'decision') return C.invierno ? pInvierno(sigue) : sigue();
  if (paso === 'c8_fin') return escena('c8_fin', 'cap8fin');
  j.paso = 'cap8fin'; guardar(); avanzar();
}
function pInvierno(despues) {
  const C = j.c8, o = C.invierno, c = buscarClub(o), liga = X.D.ligas[o.liga], v = j.vida, P = J().cap6.paises[paisDeLiga(o.liga).id] || {};
  X.pantalla(`
  <section class="tarjeta mercado-jug">
    <p class="eyebrow">Capítulo 8 · Mercado de invierno</p>
    <h2>${o.vuelta ? '¿Vuelves a casa?' : 'Una oferta que nadie esperaba'}</h2>
    <p class="sutil">Ahora cobras <b>${euros(v.sueldo)}/semana</b>. Tienes hasta mañana para decidir.</p>
    <div class="ofertas-lista">
      <div class="oferta-club oferta-merc" style="--c1:${c.colores[0]};--c2:${c.colores[1]}">
        <span class="franja"></span>
        <span class="cab">${escudo(c)}<b>${esc(c.nombre)}</b><span class="chip">${o.vuelta ? '🏠 Tu antiguo club' : '✈️ Extranjero'}</span></span>
        <span class="sutil peq">${esc(liga.nombre)} · ${esc(c.ciudad || '')} · nivel ${c.nivel}</span>
        <span class="datos"><span>💶 Sueldo: <b>${euros(o.sueldo)}/sem.</b></span><span>✍️ Prima: <b>${euros(o.prima)}</b></span></span>
        ${o.vuelta ? '<span class="txt">Vuelves con tu gente. Tu adaptación deja de importar.</span>' : `<span class="txt">⚽ ${esc(PAPEL[o.papel] || '')}</span><span class="sutil peq">🗣️ Idioma: ${esc(P.idioma || '—')} · ${esc(P.ambiente || '')}</span>`}
        ${C.grupo && !o.vuelta ? '<span class="sutil peq">Ojo: con tu nuevo club no podrás jugar la Copa Continental esta temporada.</span>' : ''}
      </div>
    </div>
    <div class="acciones"><button class="btn sec" data-a="no">Me quedo</button><button class="btn primario" data-a="si">${o.vuelta ? 'Vuelvo' : 'Acepto'}</button></div>
  </section>`, {
    no: () => { o.acepta = false; aplicar({ confianza: 6, rel: { mister2: seVa() ? 4 : 0, aldana: seVa() ? 0 : 4 } }); guardar(); aviso('<h3>Te quedas</h3><p>El vestuario se entera de que has dicho que no. Eso se valora.</p>', despues); },
    si: () => {
      o.acepta = true;
      const com = v.agente ? Math.round(o.prima * v.comision) : 0, antes = v.sueldo;
      v.sueldo = o.sueldo; v.dinero += o.prima - com;
      j.clubDestino = { liga: o.liga, id: o.id }; j.capitan = false;
      if (o.vuelta) { j.c6.decision = 'casa'; j.c6.paisNuevo = null; j.fuera = false; j.adaptacion = null; aplicar({ rel: { quique: 8, irene: 6 }, seguidores: 15000 }); }
      else { j.c6.decision = 'fuera'; j.c6.paisNuevo = paisDeLiga(o.liga).id; j.fuera = true; j.adaptacion = 30; j.rel.mister2 = 50; j.rel.compa2 = 50; aplicar({ seguidores: 30000, rel: { quique: -4 } }); }
      guardar();
      aviso(`<h3>✍️ Fichaje de invierno</h3><p>Sueldo: <b>${euros(antes)}</b> → <b>${euros(v.sueldo)}/semana</b>. Prima: <b>${euros(o.prima)}</b>${com ? ` (Olivia se queda ${euros(com)})` : ''}.</p>${o.vuelta ? '' : '<p>🌍 Adaptación: vuelves a empezar en 30/100.</p>'}`, despues);
    },
  });
}
function varsC8() {
  const c = j.c8;
  if (!c) return {};
  const club = buscarClub(j.clubDestino), o = c.invierno, oc = o ? buscarClub(o) : null;
  const eu = c.partidos8.find((x) => x.tipo === 'europa'), rivalE = eu ? clubC2(eu.rival) : null;
  const pos = c.tabla?.[j.clubDestino.id] ? posicionTabla() : 0, m = mediaTemp8();
  return {
    lineaInicio8: seVa() ? `Primera jornada de liga con el ${club?.nombre}. En la grada hay una pancarta en ${J().cap6.paises[j.c6?.paisNuevo]?.idioma || 'otro idioma'} con tu nombre mal escrito.` : `Primera jornada de tu segunda temporada en el ${club?.nombre}. Ya no eres la sorpresa: ahora todos te esperan.`,
    rivalEuropa: rivalE?.nombre || 'el rival', europaTxt: c.grupo ? 'Además, este año jugáis la Copa Continental.' : 'Este año no hay Europa: todo está en la liga.',
    lineaHerrero8: c.selConvocado ? (j.internacional ? 'Vuelves a estar en la lista. Esta vez es un partido de clasificación: aquí ya no hay amistosos.' : 'Te he estado siguiendo. Estás en la lista para la clasificación. Es tu oportunidad.')
      : (j.seleccion === 'convocado' ? 'Esta vez no vas. Tu nivel ha bajado y con esa presión encima no te quiero aquí. Vuelve a ser tú.' : 'Todavía no. Te sigo, pero necesito ver más.'),
    exprHerrero8: c.selConvocado ? 'sonrisa' : 'serio',
    mediaTemp: fmt(m), posLiga: pos ? `${pos}.º` : '',
    lineaFin8: `Acaba la primera vuelta${pos ? ` y vais ${pos}.º` : ''}.${c.grupo && !(o && o.acepta) ? (c.pasaGrupo ? ' En Europa, pasáis a las eliminatorias.' : ' En Europa, eliminados en la fase de grupos.') : ''} Tu nota media: ${fmt(m)}.`,
    clubInvierno: oc?.nombre || '', sueldoInvierno: o ? euros(o.sueldo) : '',
    lineaDecisionInv: o ? (o.acepta ? `Ahora juegas en el ${club?.nombre}. Nueva ciudad a mitad de temporada.` : `Has dicho que no al ${oc?.nombre}. Sigues en el ${club?.nombre}.`) : 'En invierno no ha llegado ninguna oferta. Mejor: así solo piensas en jugar.',
  };
}

// ================= Capítulo 7 · La pretemporada =================
function iniciarC7() {
  j.paso = 'cap7';
  const c6 = j.c6 || {}, dest = buscarClub(j.clubDestino), ligaD = X.D.ligas[j.clubDestino.liga];
  const paisD = paisDeLiga(j.clubDestino.liga).id;
  // amistoso de gira: un grande de un tercer país
  const otroP = pick(X.D.paises.filter((pa) => pa.id !== paisD && pa.id !== j.pais));
  const lgG = primera(otroP.id), gira = [...lgG.equipos].sort((a, b) => b.nivel - a.nivel)[Math.floor(Math.random() * 2)];
  const equipos = [{ liga: ligaD.id, id: dest.id }, ref(lgG, gira)];
  const calendario = [gira.id], partidos7 = [{ tipo: 'amistoso', gira: true, comp: `Gira de verano · ${lgG.ciudad || gira.ciudad || otroP.nombre}`, corto: 'Gira de verano' }];
  const especiales = {};
  let selPropia = null;
  if (j.seleccion === 'convocado') {
    const sels = X.D.selecciones, mia = sels.find((x) => x.pais === j.pais) || sels[0];
    const rivalS = pick(sels.filter((x) => x.id !== mia.id).sort((a, b) => Math.abs(a.nivel - mia.nivel) - Math.abs(b.nivel - mia.nivel)).slice(0, 4));
    const ob = (x) => ({ id: x.id, nombre: x.nombre, corto: x.corto, abrev: x.abrev, colores: x.colores, nivel: x.nivel });
    especiales[mia.id] = ob(mia); especiales[rivalS.id] = ob(rivalS); selPropia = mia.id;
    calendario.push(rivalS.id);
    partidos7.push({ tipo: 'seleccion', comp: `Selección · Amistoso internacional`, corto: 'Selección', rol: (temporada().media >= 7 ? 'titular' : 'suplente') });
  } else {
    const t = pick(ligaD.equipos.filter((e) => e.id !== dest.id));
    equipos.push(ref(ligaD, t)); calendario.push(t.id);
    partidos7.push({ tipo: 'amistoso', comp: `Trofeo de verano · ${dest.ciudad || dest.nombre}`, corto: 'Trofeo de verano' });
  }
  // ¿Yerai cambia de equipo este verano?
  const yeraiSeVa = Math.random() < 0.5;
  j.yerai7 = yeraiSeVa ? (() => { const pa = pick(X.D.paises.filter((x) => x.id !== j.pais)); const lg = primera(pa.id); return ref(lg, pick(lg.equipos)); })() : null;
  j.c7 = {
    semana: 1, jornada0: 0, confianza: seVa() ? 50 : clamp(c6.confianza ?? 60, 40, 90), forma: 85, animo: clamp(c6.animo ?? 65, 40, 90), acciones: 2,
    equipos, calendario, partidos7, especiales, selPropia, tabla: {}, vistas: [], muro: [], objetivo: null, polemica: false, fin: null, ultimoRival: '', balance: null,
    presion: clamp((c6.presion ?? 30) - 10, 0, 100), lesion: 0, forzado: false, caprichos: [],
  };
  guardar();
}
function varsC7() {
  const c = j.c7;
  if (!c) return {};
  const P = J().cap6.paises[j.c6?.paisNuevo] || {}, sel = c.selPropia ? c.especiales[c.selPropia] : null, riv = c.partidos7[1]?.tipo === 'seleccion' ? c.especiales[c.calendario[1]] : null;
  const gira = clubC2(c.calendario[0]), yc = j.yerai7 ? buscarClub(j.yerai7) : null, yAntes = buscarClub(j.c4?.clubYerai ? { liga: j.clubDestino.liga, id: j.c4.clubYerai } : null);
  const jug = j.partidos.filter((x) => x.tipo === 'amistoso' && x.nota != null), ult = jug[jug.length - 1];
  return {
    clubGira: gira?.nombre || 'un grande', ciudadGira: gira?.ciudad || 'la gira', idiomaNuevo: P.idioma || 'el idioma',
    seleccionPropia: sel?.nombre || 'la selección', rivalSeleccion: riv?.nombre || 'el rival',
    lineaYerai7: yc ? `Me voy a ${paisDe(paisDeLiga(j.yerai7.liga).id).nombre}, barrio. Al ${yc.nombre}. ${seVa() ? 'Ahora los dos somos de fuera.' : 'Tú te quedas en casa y yo me voy. Quién lo iba a decir.'}`
      : `Me quedo donde estoy${yAntes ? ', en el ' + yAntes.nombre : ''}. ${seVa() ? 'Tú te has ido y yo sigo aquí. Cuídate allí fuera.' : 'Este año nos vemos otra vez en el campo. Prepárate.'}`,
    exprYerai7: (j.rel.yerai ?? 50) >= 55 ? 'sonrisa' : 'neutral',
    lineaAdapt: j.adaptacion == null || !seVa() ? '' : j.adaptacion >= 60 ? 'Ya te mueves por la ciudad como uno más y el vestuario te ha adoptado.' : j.adaptacion >= 40 ? 'Todavía te pierdes en el metro, pero en el vestuario ya te ríes de los chistes.' : 'Aún te cuesta: comes solo muchas noches y en el campo no siempre entiendes lo que te piden.',
    lineaCasa7: j.capitan ? 'Primer día con el brazalete. Todo el vestuario se calla cuando entras.' : 'Primer día de pretemporada. El vestuario te recibe como a uno de los suyos.',
    lineaFin7: seVa() ? `Empieza tu segunda temporada en el ${buscarClub(j.clubDestino)?.nombre}, lejos de casa.` : `Empieza tu segunda temporada en el ${buscarClub(j.clubDestino)?.nombre}${j.capitan ? ', con el brazalete' : ''}.`,
    lineaAmistoso: ult ? `En el último amistoso sacaste un ${fmt(ult.nota)}.` : '',
    lineaSel7: j.internacional ? `Ya eres internacional: ${j.internacional} partido${j.internacional > 1 ? 's' : ''} con ${sel?.nombre || 'la selección'}.` : '',
  };
}

// ================= Capítulo 6 · El mercado (verano) =================
const PAPEL = { titular: 'Titular desde el primer día', rotacion: 'Rotación: tendrás que ganarte el sitio', promesa: 'Promesa: minutos poco a poco', capitan: 'Capitán y titular' };
const paisDeLiga = (liga) => X.D.paises.find((pa) => pa.categorias.some((c) => c.liga === liga)) || paisDe(j.pais);
function iniciarC6() {
  j.paso = 'cap6';
  const c5 = j.c5 || {};
  // hereda los datos del capítulo 5 (tabla, equipos, derbi…) para que los textos de los capítulos anteriores sigan funcionando
  j.c6 = { ...JSON.parse(JSON.stringify(c5)), fase: 0, decision: null, ofertas: null, forma: 90, confianza: c5.confianza ?? 60, animo: c5.animo ?? 65, presion: c5.presion ?? 30, muro: [], clubAnterior: { ...j.clubDestino }, paisNuevo: null, mudanza: null, fin: null };
  guardar();
}
function generarMercado() {
  const v = j.vida, T = temporada(), base = v.sueldo || 8000, dest = buscarClub(j.clubDestino);
  let refs = (j.interes || []).filter((r) => r.id !== j.clubDestino.id && buscarClub(r));
  if (!refs.length) {
    refs = shuffle(X.D.paises.filter((pa) => pa.id !== j.pais && pa.id !== paisDeLiga(j.clubDestino.liga).id)).slice(0, 3)
      .map((pa) => { const lg = primera(pa.id); return ref(lg, [...lg.equipos].sort((a, b) => b.nivel - a.nivel)[Math.floor(Math.random() * 3)]); });
  }
  // con una temporada floja llegan menos ofertas
  const n = T.media >= 6.6 ? 3 : T.media >= 6.2 ? 2 : 1;
  const red = (x, m) => Math.round(x / m) * m;
  const of = refs.slice(0, n).map((r) => {
    const eq = buscarClub(r), lg = X.D.ligas[r.liga], rank = [...lg.equipos].sort((a, b) => b.nivel - a.nivel).findIndex((e) => e.id === eq.id);
    const fac = clamp(1.35 + (eq.nivel - dest.nivel) * 0.03 + (T.media - 6.5) * 0.4 + Math.random() * 0.25, 1.1, 2.6);
    const sueldo = red(base * fac, 500);
    const papel = T.media >= 7 ? 'titular' : T.media < 6.3 ? 'promesa' : rank === 0 ? 'rotacion' : 'titular';
    return { ...r, pais: paisDeLiga(r.liga).id, sueldo, prima: red(sueldo * (10 + Math.random() * 6), 5000), papel, rondas: 0, estado: 'abierta' };
  });
  const cap = !!j.capitanProximo;
  of.unshift({ ...j.clubDestino, casa: true, pais: paisDeLiga(j.clubDestino.liga).id, sueldo: red(base * (cap ? 1.3 : 1.2), 500), prima: red(base * 6, 5000), papel: cap ? 'capitan' : 'titular', rondas: 0, estado: 'abierta' });
  return of;
}
const FASES6 = ['inicio', 'mercado', 'c6_familia', 'c6_barrio', 'c6_despacho', 'decision'];
const FASES6_CASA = ['c6_quedarse'];
const FASES6_FUERA = ['c6_despedida', 'c6_adios_hoyo', 'mudanza', 'dorsal', 'c6_presentacion', 'c6_vestuario'];
function pCap6() {
  const C = j.c6;
  if (!C.ofertas) { C.ofertas = generarMercado(); guardar(); }
  const lista = [...FASES6, ...(C.decision === 'casa' ? FASES6_CASA : C.decision === 'fuera' ? FASES6_FUERA : [])];
  const fase = lista[C.fase];
  const sigue = () => { C.fase++; guardar(); pCap6(); };
  if (!fase) { j.paso = 'cap6fin'; guardar(); return avanzar(); }
  if (fase === 'inicio') return escena(j.vida.agente ? 'c6_inicio' : 'c6_inicio_solo', sigue);
  if (fase === 'mercado') return pMercado(false, sigue);
  if (fase === 'decision') return pMercado(true, sigue);
  if (fase === 'mudanza') return pMudanza(sigue);
  if (fase === 'dorsal') return pDorsal(sigue);
  const ultima = C.fase === lista.length - 1;
  return escena(fase, ultima ? 'cap6fin' : sigue);
}
function ofertaHtml(o, k, decidir) {
  const c = buscarClub(o), liga = X.D.ligas[o.liga], P = J().cap6.paises[o.pais] || {};
  const fuera = o.estado !== 'abierta';
  return `<div class="oferta-club oferta-merc ${fuera ? 'apagada' : ''}" style="--c1:${c.colores[0]};--c2:${c.colores[1]}">
    <span class="franja"></span>
    <span class="cab">${escudo(c)}<b>${esc(c.nombre)}</b>${o.casa ? '<span class="chip">🏠 Tu club</span>' : '<span class="chip">✈️ Extranjero</span>'}</span>
    <span class="sutil peq">${esc(liga.nombre)} · ${esc(c.ciudad || '')} · nivel ${c.nivel}</span>
    <span class="datos"><span>💶 Sueldo: <b>${euros(o.sueldo)}/sem.</b></span><span>✍️ Prima: <b>${euros(o.prima)}</b></span></span>
    <span class="txt">⚽ ${esc(PAPEL[o.papel])}</span>
    ${o.casa ? `<span class="sutil peq">${j.capitanProximo ? 'El brazalete de Ferro te espera. ' : ''}Sigues con tu gente, en tu ciudad.</span>` : `<span class="sutil peq">🗣️ Idioma: ${esc(P.idioma || '—')} · ${esc(P.ambiente || '')}</span>`}
    ${o.estado === 'retirada' ? '<span class="chip rojo">❌ Han retirado la oferta</span>' : o.estado === 'rechazada' ? '<span class="chip">Rechazada</span>' : decidir
    ? `<button class="btn primario" data-a="firmar" data-k="${k}">${o.casa ? 'Quedarme' : 'Fichar'}</button>`
    : `<div class="fila">${o.rondas >= (o.casa ? 1 : 3) ? '<span class="sutil peq">Es su última oferta.</span>' : `<button class="btn primario" data-a="mas" data-k="${k}">Pedir más</button>`}${o.casa ? '' : `<button class="btn sec" data-a="rechazar" data-k="${k}">Rechazar</button>`}</div>`}
  </div>`;
}
function muroMercado() {
  const C = j.c6, M = J().cap6.muro;
  if (!C.muro.length) {
    const quedate = (j.rel.quique ?? 50) >= 50 || imagen() <= 45;
    C.muro = [...shuffle(quedate ? M.quedate : M.vete).slice(0, 2), pick(M.prensa)].map(([tipo, quien, t]) => ({ tipo, quien: texto(quien), texto: texto(t) }));
    guardar();
  }
  return C.muro.map((m) => `<div class="post-muro ${m.tipo}"><b>${esc(m.quien)}</b><p>${esc(m.texto)}</p></div>`).join('');
}
function pMercado(decidir, despues) {
  const C = j.c6, v = j.vida, ag = !!v.agente;
  X.pantalla(`
  <section class="tarjeta mercado-jug">
    <p class="eyebrow">Capítulo 6 · ${decidir ? 'La decisión' : 'El mercado'}</p>
    <h2>${decidir ? '¿Te quedas o te vas?' : 'Las ofertas sobre la mesa'}</h2>
    <p class="sutil">${decidir ? 'Ya has escuchado a todos. Ahora decides tú. No hay vuelta atrás.'
      : ag ? `Negocia Olivia. Si aprieta, el club puede cansarse y retirar la oferta. Se queda el ${Math.round(v.comision * 100)} % de la prima al firmar.`
        : 'Negocias tú, sin agente: no pagas comisión, pero es más fácil que un club se canse y se retire.'}</p>
    <p class="sutil peq">Ahora cobras <b>${euros(v.sueldo)}/semana</b>.</p>
    <div class="ofertas-lista">${C.ofertas.map((o, k) => ofertaHtml(o, k, decidir)).join('')}</div>
    ${decidir ? `<h3>Lo que dicen las redes</h3><div class="muro-merc">${muroMercado()}</div>` : ''}
    ${decidir ? '' : '<div class="acciones"><button class="btn primario" data-a="seguir">Hablar con tu gente antes de decidir</button></div>'}
  </section>`, {
    seguir: () => despues(),
    mas: (b) => {
      const o = C.ofertas[+b.dataset.k];
      if (o.casa) {
        o.rondas++; o.sueldo = Math.round((o.sueldo * 1.06) / 500) * 500;
        guardar();
        return X.abrirModal(`<h3>El club sube un poco</h3><p>«Es lo máximo que podemos hacer, ${esc(j.nombre)}»: <b>${euros(o.sueldo)}/semana</b>.</p><div class="fila"><button class="btn primario" data-c="ok">Vale</button></div>`, () => pMercado(false, despues));
      }
      const riesgo = (ag ? 0.1 : 0.22) + o.rondas * (ag ? 0.08 : 0.12);
      o.rondas++;
      let html;
      if (Math.random() < riesgo) {
        o.estado = 'retirada';
        html = `<h3>❌ Se han cansado</h3><p>${ag ? 'Olivia ha apretado demasiado.' : 'Has apretado demasiado.'} El ${esc(buscarClub(o).nombre)} retira la oferta.</p>`;
      } else {
        o.sueldo = Math.round((o.sueldo * (ag ? 1.12 : 1.1)) / 500) * 500; o.prima = Math.round((o.prima * 1.15) / 5000) * 5000;
        html = `<h3>✅ Suben la oferta</h3><p>${ag ? 'Olivia lo ha conseguido.' : 'Lo has conseguido tú solo.'} Ahora: <b>${euros(o.sueldo)}/semana</b> y <b>${euros(o.prima)}</b> de prima.</p>${o.rondas >= 3 ? '<p class="sutil">Dicen que es su última oferta.</p>' : ''}`;
      }
      guardar();
      X.abrirModal(`${html}<div class="fila"><button class="btn primario" data-c="ok">Continuar</button></div>`, () => pMercado(false, despues));
    },
    rechazar: (b) => { C.ofertas[+b.dataset.k].estado = 'rechazada'; guardar(); pMercado(false, despues); },
    firmar: (b) => {
      const o = C.ofertas[+b.dataset.k], c = buscarClub(o);
      X.abrirModal(`<h3>${o.casa ? `¿Quedarte en el ${esc(c.nombre)}?` : `¿Fichar por el ${esc(c.nombre)}?`}</h3><p>${euros(o.sueldo)}/semana · ${euros(o.prima)} de prima · ${esc(PAPEL[o.papel])}.</p>
        <div class="fila"><button class="btn sec" data-c="no">Pensarlo</button><button class="btn primario" data-c="si">${o.casa ? 'Quedarme' : 'Firmar'}</button></div>`,
      (r) => { if (r === 'si') firmarC6(o, despues); });
    },
  });
}
function firmarC6(o, despues) {
  const C = j.c6, v = j.vida, antes = v.sueldo, teniaBrazalete = !!j.capitanProximo;
  const com = v.agente ? Math.round(o.prima * v.comision) : 0;
  v.sueldo = o.sueldo; v.dinero += o.prima - com;
  C.firmado = { ...o };
  let extra = '';
  if (o.casa) {
    C.decision = 'casa';
    if (j.capitanProximo) { j.capitan = true; extra = '<p>©️ Desde hoy eres el <b>capitán</b>.</p>'; }
    aplicar({ rel: { quique: 8, aldana: 6, irene: 4 }, seguidores: 8000 });
  } else {
    C.decision = 'fuera'; C.paisNuevo = o.pais;
    j.clubDestino = { liga: o.liga, id: o.id }; j.fuera = true; j.capitan = false; j.capitanProximo = false;
    j.adaptacion = 30;
    aplicar({ rel: { quique: -6, aldana: -8, olivia: v.agente ? 6 : 0 }, seguidores: 25000 });
    extra = `<p>🌍 Empiezas con una <b>adaptación de 30/100</b>: idioma, ciudad y vestuario nuevos. Irá subiendo.</p>${teniaBrazalete ? '<p class="sutil">El brazalete de Ferro se queda en casa.</p>' : ''}`;
  }
  guardar();
  aviso(`<h3>✍️ ${o.casa ? 'Renovación firmada' : 'Fichaje firmado'}</h3><p>Sueldo: <b>${euros(antes)}</b> → <b>${euros(v.sueldo)}/semana</b>.</p><p>Prima: <b>${euros(o.prima)}</b>${com ? ` (Olivia se queda ${euros(com)})` : ''}.</p>${extra}`, despues);
}
function pMudanza(despues) {
  const C = j.c6, v = j.vida, club = buscarClub(j.clubDestino), act = casaDe(v.casa), coche = cocheDe(v.coche);
  const sel = { casa: act.precio ? 'vender' : 'nada', coche: coche ? 'llevar' : 'nada', nueva: 'apartamento' };
  const opcionesCasa = T().casas.filter((x) => x.id !== 'compartido');
  const pintar = () => {
    const ingreso = (sel.casa === 'vender' ? act.precio * 0.9 : 0) + (sel.coche === 'vender' ? coche.precio * 0.5 : 0);
    const coste = sel.nueva === 'apartamento' ? 0 : casaDe(sel.nueva).precio;
    const ok = v.dinero + ingreso >= coste;
    X.pantalla(`
    <section class="tarjeta mudanza-jug">
      <p class="eyebrow">Capítulo 6 · La mudanza</p>
      <h2>Rumbo a ${esc(club.ciudad || club.nombre)}</h2>
      <p class="sutil">Tienes <b>${euros(v.dinero)}</b>. Decide qué haces con lo que tienes aquí y dónde vas a vivir.</p>
      ${act.precio ? `<h3>🏠 Tu casa: ${esc(act.nombre)}</h3><div class="fila elegir">
        <button class="btn ${sel.casa === 'vender' ? 'primario' : 'sec'}" data-a="casa" data-v="vender">Venderla (+${euros(act.precio * 0.9)})</button>
        <button class="btn ${sel.casa === 'familia' ? 'primario' : 'sec'}" data-a="casa" data-v="familia">Dejársela a Irene y Tomás</button></div>` : ''}
      ${coche ? `<h3>🚗 Tu coche: ${esc(coche.nombre)}</h3><div class="fila elegir">
        <button class="btn ${sel.coche === 'llevar' ? 'primario' : 'sec'}" data-a="coche" data-v="llevar">Llevármelo</button>
        <button class="btn ${sel.coche === 'vender' ? 'primario' : 'sec'}" data-a="coche" data-v="vender">Venderlo (+${euros(coche.precio * 0.5)})</button></div>` : ''}
      <h3>🔑 Dónde vives en ${esc(club.ciudad || 'tu nueva ciudad')}</h3>
      <div class="vida-cartas">${opcionesCasa.map((x) => `<button class="vida-carta ${sel.nueva === x.id ? 'mio' : ''}" data-a="nueva" data-v="${x.id}">${dibujoCasa(x.id)}<b>${esc(x.nombre)}</b><span class="sutil peq">${x.id === 'apartamento' ? 'Lo paga el club el primer año' : euros(x.precio)}</span></button>`).join('')}</div>
      <p class="${ok ? 'sutil' : 'malo'}">${ok ? `Después de la mudanza te quedarán <b>${euros(v.dinero + ingreso - coste)}</b>.` : 'No te llega el dinero para esa casa.'}</p>
      <div class="acciones"><button class="btn primario" data-a="ok" ${ok ? '' : 'disabled'}>Hacer la mudanza</button></div>
    </section>`, {
      casa: (b) => { sel.casa = b.dataset.v; pintar(); },
      coche: (b) => { sel.coche = b.dataset.v; pintar(); },
      nueva: (b) => { sel.nueva = b.dataset.v; pintar(); },
      ok: () => {
        v.dinero += ingreso - coste;
        if (sel.casa === 'familia') { v.casaFamilia = act.id; aplicar({ rel: { irene: 10, tomas: 8 }, imagen: -4 }); }
        if (sel.coche === 'vender') v.coche = null;
        v.casa = sel.nueva;
        C.mudanza = { ...sel };
        guardar(); despues();
      },
    });
  };
  pintar();
}
function pDorsal(despues) {
  const club = buscarClub(j.clubDestino), compa = personaje('compa2');
  const ocupado = Math.random() < 0.5 ? j.dorsal : null;
  const libres = [...new Set([j.dorsal, 7, 9, 10, 11, 14, 17, 19, 21, 23, 99])].filter((n) => n !== ocupado);
  X.pantalla(`
  <section class="tarjeta dorsal-jug" style="--c1:${club.colores[0]};--c2:${club.colores[1]}">
    <p class="eyebrow">Capítulo 6 · Tu nuevo dorsal</p>
    <h2>${escudo(club)} ¿Qué número llevarás en el ${esc(club.nombre)}?</h2>
    <p class="sutil">${ocupado ? `Tu ${ocupado} lo lleva ${esc(compa.nombre)}. Elige otro.` : `Tu ${j.dorsal} está libre. ¿Lo mantienes?`}</p>
    <div class="dorsales">${libres.map((n) => `<button class="dorsal-op" data-a="d" data-v="${n}">${n}</button>`).join('')}</div>
  </section>`, {
    d: (b) => { j.dorsal = +b.dataset.v; j.c6.dorsalOcupado = ocupado; guardar(); despues(); },
  });
}
function varsC6() {
  const C = j.c6;
  if (!C || !j.vida) return {};
  const abiertas = (C.ofertas || []).filter((o) => !o.casa && o.estado === 'abierta').sort((a, b) => b.sueldo - a.sueldo);
  const mejor = C.firmado && !C.firmado.casa ? C.firmado : abiertas[0];
  const cm = mejor ? buscarClub(mejor) : null, P = mejor ? J().cap6.paises[mejor.pais] || {} : {};
  const casa = (C.ofertas || []).find((o) => o.casa);
  const ant = buscarClub(C.clubAnterior), ri = j.rel.irene ?? 50, rt = j.rel.tomas ?? 50, rq = j.rel.quique ?? 50;
  const club = buscarClub(j.clubDestino);
  return {
    mejorClub: cm?.nombre || 'un club de fuera', mejorPais: mejor ? paisDe(mejor.pais).nombre : 'el extranjero', mejorSueldo: mejor ? euros(mejor.sueldo) : '',
    clubAnterior: ant?.nombre || 'tu club', clubNuevo: club?.nombre || 'el club', ciudadNueva: club?.ciudad || 'la ciudad', idiomaNuevo: P.idioma || 'otro idioma',
    sueldoCasa: casa ? euros(casa.sueldo) : '',
    numOfertas: String(abiertas.length),
    lineaInicio: abiertas.length >= 2 ? `Tengo ${abiertas.length} clubes de fuera encima de la mesa y tu club también quiere renovarte.`
      : abiertas.length ? `Hay un club de fuera que va en serio: el ${cm?.nombre}. Y tu club quiere renovarte.` : 'Al final solo tu club ha puesto algo sobre la mesa. Ha sido un año irregular.',
    exprIrene6: ri >= 60 ? 'sonrisa' : 'preocupado',
    lineaIrene6: ri >= 60 ? `Si te vas a ${mejor ? paisDe(mejor.pais).nombre : 'fuera'}, te voy a echar muchísimo de menos. Pero no quiero ser yo la que te frene. Haz lo que te haga feliz.`
      : 'Últimamente casi no te veo. Si encima te vas a otro país… dime al menos que lo has pensado de verdad.',
    exprTomas6: rt >= 55 ? 'sonrisa' : 'serio',
    lineaTomas6: rt >= 55 ? 'Yo me fui una vez a jugar fuera y fue lo mejor que me pasó. Y también lo más duro. El idioma, la soledad… prepárate para eso.'
      : 'El dinero no te va a hacer mejor jugador, chaval. Mira dónde vas a jugar, no lo que vas a cobrar.',
    exprQuique6: rq >= 55 ? 'triste' : 'serio',
    lineaQuique6: rq >= 55 ? 'En El Hoyo no se habla de otra cosa. Los chavales de la escuela han hecho una pancarta: «Quédate». No te digo nada… pero mírala.'
      : 'El barrio está dividido. Unos dicen que te lo has ganado. Otros, que ya te habías ido hace tiempo, aunque sigas aquí.',
    lineaPresi: j.capitanProximo ? `Te ofrezco ${casa ? euros(casa.sueldo) : 'más'} a la semana y el brazalete. Quiero que seas la cara de este club durante diez años.`
      : `Te ofrezco ${casa ? euros(casa.sueldo) : 'más'} a la semana. Aquí eres importante. Fuera serás uno más.`,
    lineaPapelNuevo: C.firmado ? { titular: 'Te he pedido yo. Vas a jugar desde el primer día.', rotacion: 'Aquí nadie tiene el sitio regalado. Tendrás minutos, pero el puesto te lo ganas tú.', promesa: 'Vienes a crecer. Tendrás minutos poco a poco, sin prisa.' }[C.firmado.papel] || '' : '',
    lineaDorsal: C.dorsalOcupado ? `Tu número de siempre ya lo tenía ${J().cap6.paises[C.paisNuevo]?.compa || 'un compañero'}, así que estrenas el ${j.dorsal}.` : `Mantienes el ${j.dorsal} en la espalda.`,
    lineaCasaFamilia: C.mudanza?.casa === 'familia' ? 'Irene y Tomás se quedan en tu casa. Te prometen cuidarla.' : 'Has vendido tu casa. Ya no queda nada tuyo en la ciudad… salvo tu gente.',
  };
}

// primero se pinta la pantalla siguiente y encima se muestra el aviso
function aviso(html, despues) {
  if (despues) despues();
  X.abrirModal(`${html}<div class="fila"><button class="btn primario" data-c="ok">Continuar</button></div>`);
}
const lineaEfectos = (ef) => ef.map((e) => `<li class="${e.tono}">${e.icono} ${esc(e.texto)}</li>`).join('');

function hacerAccion(id) {
  const C = CK(), a = CF().acciones[id];
  if (C.acciones <= 0) return;
  if (a.hab) return pEntreno(id, a.hab);
  if (id === 'idioma') {
    C.acciones--;
    const ef = aplicar({ adaptacion: 8, animo: -1 });
    return aviso(`<h3>🗣️ Clase de ${esc(J().cap6.paises[j.c6.paisNuevo]?.idioma || 'idioma')}</h3><p>${esc(pick(['Una hora de verbos con una profesora muy paciente.', 'Aprendes a pedir un café sin señalar.', 'Ya entiendes las bromas del vestuario… o casi.']))}</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  }
  if (id === 'descanso') {
    C.acciones--;
    const ef = aplicar({ forma: 25, animo: 5 });
    return aviso(`<h3>😴 Descanso</h3><p>Siesta, serie y cena temprano. El cuerpo lo agradece.</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  }
  if (id === 'video') {
    C.acciones--;
    const g = Math.round(500 + Math.random() * 700 + j.seguidores * 0.04);
    const ef = aplicar({ seguidores: g, animo: 3, confianza: -1 });
    return aviso(`<h3>📱 Vídeo con Quique</h3><p>${esc(pick(pro() ? ['Un tour por tu casa.', 'Un reto de chilenas en la ciudad deportiva.', 'Abrís juntos las cajas de regalos de las marcas.'] : ['Un reto de toques en la residencia.', 'Un «un día conmigo en la cantera».', 'Reaccionáis a tus goles del barrio.']))} Quique lo sube con música épica.</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  }
  if (id === 'quedar') {
    const Q = CF().quedadas;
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
  const r = entreno(document.querySelector('.ent-cont'), tipo, j.hab[hab] * (0.85 + 0.15 * CK().forma / 100), (q) => {
    const C = CK();
    C.acciones--;
    const sube = q >= 0.75 ? 2 : q >= 0.4 ? 1 : 0;
    const ef = aplicar({ hab: sube ? { [hab]: sube } : {}, confianza: Math.round(q * 8 - 2) || 0, forma: -8 });
    const txt = q >= 0.75 ? 'El míster apunta algo en su libreta y asiente.' : q >= 0.4 ? 'Correcto. Ni bien ni mal.' : `No ha sido tu día. ${mister().nombre.split(' ')[0]} te mira de reojo.`;
    aviso(`<h3>${nombreEntreno(tipo)}</h3><div class="nota-grande ${q >= 0.75 ? 'buena' : q >= 0.4 ? 'media' : 'mala'}">${Math.round(q * 100)}%</div><p>${txt}</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, pSemana);
  });
  X.limpiar(r.destruir);
}

function charlaPrevia() {
  const C = CK(), inf = infoSemana(), rol = C.forzado || j.capitanHoy ? 'titular' : rolSemana();
  if (inf.tipo === 'paron') { cerrarSemana(inf, 0, 0, false); guardar(); return aviso('<h3>🗓️ Parón de selecciones</h3><p>Ves a la selección por la tele. Te prometes que la próxima vez estarás ahí.</p>', pSemana); }
  const fer = mister();
  if (rol === 'lesionado') {
    return X.abrirModal(`<div class="charla"><span class="mini-ret grande">${retrato(fer.aspecto, 'neutral')}</span><div><b>${esc(fer.nombre)}</b><p>«Primero, curarte. El equipo te necesita entero, no a medias.»</p></div></div>
      <p class="sutil">Ves el partido desde el palco, con la pierna vendada.</p><div class="fila"><button class="btn primario" data-c="ok">Ver el resultado</button></div>`, () => sinJugar(true));
  }
  if (rol === 'fuera') {
    return X.abrirModal(`<div class="charla"><span class="mini-ret grande">${retrato(fer.aspecto, 'serio')}</span><div><b>${esc(fer.nombre)}</b><p>«Esta semana no vas convocado. Entrena, demuéstramelo y volverás.»</p></div></div>
      <p class="sutil">Ves el partido desde la grada.</p><div class="fila"><button class="btn primario" data-c="ok">Ver el resultado</button></div>`, () => sinJugar());
  }
  C.objetivo = pick(CF().charlas);
  guardar();
  const intro = C.forzado ? '«Los médicos no lo ven claro, pero tú dices que estás. Sales de inicio: no me falles.' : j.capitanHoy ? '«Hoy llevas el brazalete. Sales de inicio.' : rol === 'titular' ? '«Sales de inicio.' : rol === 'debut' ? '«Hoy debutas. Saldrás en los últimos minutos.' : '«Empiezas en el banquillo; entrarás en la segunda parte.';
  X.abrirModal(`<p class="eyebrow">${esc(inf.comp)}</p><div class="charla"><span class="mini-ret grande">${retrato(fer.aspecto, rol === 'titular' ? 'sonrisa' : 'neutral')}</span><div><b>${esc(fer.nombre)}</b>
    <p>${intro} ${esc(C.objetivo.texto)}»</p></div></div>
    <p class="sutil peq">🎯 Si cumples lo que te pide el míster, su confianza sube.</p>
    <div class="fila"><button class="btn primario" data-c="ok">Al campo</button></div>`, () => partidoC2());
}

function rivalNivel(id) { return nivelCap(clubC2(id)); }
function partidoC2() {
  const C = CK(), inf = infoSemana(), rol = C.forzado || j.capitanHoy ? 'titular' : rolSemana();
  const dest = inf.local || buscarClub(j.clubDestino);
  const local = eqCap(dest), visitante = eqCap(clubC2(inf.rival));
  // al llegar a otro país, la adaptación pesa en tus habilidades (no con la selección)
  const adapt = seVa() && j.adaptacion != null && inf.tipo !== 'seleccion' ? 0.88 + 0.12 * j.adaptacion / 100 : 1;
  const k = C.forma / 100;
  const forz = C.forzado === true ? 0.85 : C.forzado ? 0.93 : 1;
  const hab = Object.fromEntries(Object.entries(j.hab).map(([h, v]) => [h, Math.round(v * (0.82 + 0.18 * k) * forz * adapt)]));
  const factores = inf.tipo === 'europa' ? {
    horario: '21:00', clima: pick(['soleado', 'nublado', 'lluvia']), cesped: 'bueno', aforo: 'grande',
  } : inf.tipo === 'seleccion' ? {
    horario: '21:00', clima: 'soleado', cesped: 'bueno', aforo: 'grande',
  } : inf.tipo === 'amistoso' ? {
    horario: pick(['19:00', '21:00']), clima: pick(['soleado', 'nublado']), cesped: 'bueno', aforo: inf.gira ? 'mediano' : 'grande',
  } : inf.derbi ? {
    horario: '21:00', clima: pick(['soleado', 'nublado']), cesped: 'bueno', aforo: 'grande', tifo: true,
  } : pro() ? {
    horario: pick(['16:15', '18:30', '21:00']), clima: pick(['soleado', 'nublado', 'nublado', 'lluvia']), cesped: 'bueno', aforo: 'grande',
  } : {
    horario: inf.tipo === 'final' ? '20:45' : pick(['11:00', '12:00', '17:00']),
    clima: pick(['soleado', 'soleado', 'nublado', 'lluvia']),
    cesped: 'bueno', aforo: inf.tipo === 'final' ? 'grande' : inf.tipo === 'semi' ? 'mediano' : 'pequeno',
  };
  X.pantalla('<section class="pj-cont"></section>', {});
  const pj = new PartidoJugador(document.querySelector('.pj-cont'), {
    local, visitante, mio: 'L', titulo: inf.comp, duracion: 90,
    momentos: (rol === 'titular' ? (inf.tipo === 'liga' ? 4 : 5) : 2) + (j.capitanHoy ? 1 : 0) + (inf.derbi || inf.tipo === 'europa' ? 1 : 0), minutos: rol === 'titular' ? [0, 90] : rol === 'debut' ? [75, 90] : [60, 90],
    nivelPropio: nivelCap(dest) + 2, nivelRival: rivalNivel(inf.rival), factores, notaInicial: 6 + (C.animo - 50) / 100 + (inf.derbi && C.estudio ? 0.3 : 0),
    yo: { nombre: j.nombre, dorsal: j.dorsal, posicion: j.posicion, hab, aspecto: aspecto3d() },
  }, (r) => trasPartidoC2(r, inf, local, visitante, rol));
  X.limpiar(() => pj.destruir());
}

// resultado de la Copa con empate: penaltis
function penaltis(nota) { return Math.random() < clamp(0.45 + (nota - 6) * 0.05, 0.3, 0.7); }

function cerrarSemana(inf, gf, gc, ganaPen) {
  const C = CK();
  if (pro()) {
    if (inf.tipo === 'liga') { sumar(j.clubDestino.id, gf, gc); sumar(inf.rival, gc, gf); simularJornada(inf.rival); }
    if (inf.tipo === 'europa') jornadaGrupo(inf, gf, gc);
    if (enC8() && seVa() && j.adaptacion != null) j.adaptacion = clamp(j.adaptacion + 6, 0, 100);
    if (enC7() && seVa() && j.adaptacion != null) j.adaptacion = clamp(j.adaptacion + 10, 0, 100);
    if (inf.tipo === 'seleccion') j.internacional = (j.internacional || 0) + 1;
    semanaDinero();
    if (c45()) {
      if (C.lesion > 0) C.lesion--;
      C.presion = clamp(C.presion + (imagen() >= 65 ? 3 : 0) - 2, 0, 100);
      if (C.presion >= 70) C.animo = clamp(C.animo - 5, 0, 100);
      j.capitanHoy = false;
    }
    if (C.semana >= CF().semanas) C.fin = 'ok';
  } else if (inf.tipo === 'liga') {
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
  const C = CK(), M = CF().muro;
  const cat = nota >= 7 ? 'bueno' : nota >= 5.8 ? 'normal' : 'malo';
  const v = { ...vars(), nota: fmt(nota), rival: rivalCorto };
  const r = (x) => x.replace(/\{(\w+)\}/g, (m, n) => (v[n] != null ? v[n] : m));
  const ya = new Set(C.muro.slice(0, 4).map((m) => m.texto));
  const tpl = shuffle(M[cat]).filter(([, , t]) => !ya.has(r(t))).slice(0, 2);
  for (const [tipo, quien, t] of tpl) C.muro.unshift({ tipo, quien: r(quien), texto: r(t) });
  // con mucha imagen de lujo, la prensa habla más de tu vida que de tu fútbol
  if (pro() && imagen() >= 65 && Math.random() < 0.6) C.muro.unshift({ tipo: 'prensa', quien: 'Corazón y Balón', texto: `${j.nombre}, visto de compras de lujo dos días antes del partido. ¿Está centrado?` });
  if (pro() && imagen() <= 30 && Math.random() < 0.5) C.muro.unshift({ tipo: 'aficionado', quien: '@orgullo_de_barrio', texto: `${j.nombre} sigue viniendo a El Hoyo cada domingo. Así se hace 💙` });
  if (c45() && C.presion >= 65 && Math.random() < 0.6) C.muro.unshift({ tipo: 'prensa', quien: 'El Tertuliano', texto: pick([`¿Es ${j.nombre} el fichaje más sobrevalorado del año? Debate abierto.`, `Fuentes del vestuario: «${j.nombre} está desbordado».`, `${j.nombre}, señalado por la grada tras otro partido gris.`]) });
  C.muro = C.muro.slice(0, 8);
}

function sinJugar(lesionado = false) {
  const C = CK(), inf = infoSemana();
  const rival = clubC2(inf.rival);
  const gf = poisson(1.3), gc = poisson(clamp(1.1 + (rival.nivel - buscarClub(j.clubDestino).nivel) / 40, 0.4, 2.4));
  const ganaPen = gf === gc && Math.random() < 0.5;
  C.ultimoRival = rival.corto;
  if (inf.derbi) C.derbiRes = gf > gc ? 'gana' : gf < gc ? 'pierde' : 'empate';
  aplicar(lesionado ? { animo: -4, forma: 10 } : { animo: -8, confianza: 4 });
  j.partidos.push({ tipo: inf.tipo, etiqueta: `${inf.corto} · ${lesionado ? 'lesionado' : 'no convocado'}`, nota: null, goles: 0, asist: 0, marcador: `${gf} - ${gc}`, rival: rival.corto, gana: gf > gc });
  cerrarSemana(inf, gf, gc, ganaPen);
  guardar();
  aviso(`<h3>Desde la grada</h3><p>${esc(buscarClub(j.clubDestino).corto)}${sufCap()} ${gf} - ${gc} ${esc(rival.corto)}${sufCap()}${gf === gc && conPen(inf) ? (ganaPen ? ' (ganáis en los penaltis)' : ' (perdéis en los penaltis)') : ''}</p>
    <p class="sutil">${lesionado ? `Rehabilitación, hielo y paciencia. ${CK().lesion > 0 ? 'Te queda una semana más de baja.' : 'La semana que viene ya puedes jugar.'}` : 'Mirar desde fuera duele. Pero el míster ha visto que no has faltado a ningún entreno.'}</p>`, pSemana);
}

function trasPartidoC2(r, inf, local, visitante, rol) {
  const C = CK();
  const nota = clamp(r.nota, 3, 10);
  const gf = r.marcador.yo, gc = r.marcador.el;
  const ganaPen = gf === gc && conPen(inf) ? penaltis(nota) : false;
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
  const mult = inf.tipo === 'seleccion' ? 4 : inf.tipo === 'europa' ? 3.2 : pro() ? 2.5 : inf.tipo === 'liga' ? 1 : 1.8;
  const ganSeg = Math.round(Math.max(0, (nota - 5) * 400 + r.goles * 1100 + r.asist * 500 + (gana ? 300 : 0)) * mult * (inf.derbi ? 1.6 : 1));
  j.seguidores += ganSeg;
  // primas del contrato profesional
  let primas = 0;
  if (pro() && (inf.tipo === 'liga' || inf.tipo === 'europa')) {
    const P = CF().primas, xE = inf.tipo === 'europa' ? 2 : 1;
    primas = (r.goles * P.gol + r.asist * P.asistencia + (gana ? P.victoria : 0)) * xE;
    j.vida.dinero += primas;
  }
  // capítulo 4: presión de los medios y riesgo de recaída si forzaste
  let recaida = false, dPres = 0;
  if (inf.derbi) C.derbiRes = gf > gc ? 'gana' : gf < gc ? 'pierde' : 'empate';
  if (c45()) {
    // un mal partido pesa más que uno bueno: la prensa olvida rápido lo bueno
    dPres = Math.round(nota < 6.4 ? (6.4 - nota) * 10 : -((nota - 6.4) * 4 + r.goles * 2));
    C.presion = clamp(C.presion + dPres, 0, 100);
    if (C.forzado) { const riesgo = C.forzado === 'leve' ? 0.15 : 0.45; C.forzado = false; if (Math.random() < riesgo) { recaida = true; C.lesion = 4; } } // lesion 4: al cerrar la semana quedan 3 partidos de baja
  }
  j.partidos.push({ tipo: inf.tipo, etiqueta: `${inf.corto} · ${visitante.corto}`, nota, goles: r.goles, asist: r.asist, marcador: `${gf} - ${gc}`, rival: visitante.corto, gana });
  generarMuro(nota, inf.tipo === 'seleccion' ? `combinado de ${visitante.corto}` : visitante.corto);
  cerrarSemana(inf, gf, gc, ganaPen);
  guardar();
  const pen = gf === gc && conPen(inf) ? `<p class="penaltis">${ganaPen ? '✅ ¡Ganáis en la tanda de penaltis!' : '❌ Perdéis en la tanda de penaltis'}</p>` : '';
  X.pantalla(`
  <section class="tarjeta tras-partido">
    <p class="eyebrow">${esc(inf.comp)} · ${rol === 'titular' ? 'Titular' : rol === 'debut' ? 'Debut' : 'Suplente'}</p>
    ${inf.tipo === 'seleccion' ? `<p class="sutil">⭐ Tu partido n.º ${j.internacional || 1} con la selección.</p>` : ''}
    <h2>${escudo(local)} ${esc(local.corto)} ${gf} - ${gc} ${esc(visitante.corto)} ${escudo(visitante)}</h2>
    ${pen}
    <div class="nota-grande ${nota >= 7.5 ? 'buena' : nota >= 5.5 ? 'media' : 'mala'}">${fmt(nota)}</div>
    <p class="sutil">${r.goles} gol${r.goles === 1 ? '' : 'es'} · ${r.asist} asistencia${r.asist === 1 ? '' : 's'} · +${miles(ganSeg)} seguidores</p>
    ${recaida ? '<p class="mal">🩹 Al final del partido notas un pinchazo. Recaída: <b>tres semanas de baja</b>.</p>' : ''}
    ${dPres ? `<p class="sutil peq">📰 Presión mediática ${dPres > 0 ? '+' : ''}${dPres}</p>` : ''}
    ${pro() && (inf.tipo === 'liga' || inf.tipo === 'europa') ? `<p class="primas">💶 Primas: <b>${euros(primas)}</b>${primas ? ` <span class="sutil peq">(${[r.goles ? `${r.goles} gol` : '', r.asist ? `${r.asist} asist.` : '', gana ? 'victoria' : ''].filter(Boolean).join(' · ')})</span>` : ''}</p>` : ''}
    <p class="objetivo ${cumple ? 'bien' : 'mal'}">${cumple ? '✅' : '❌'} Objetivo del míster: ${esc(C.objetivo?.texto || '')}</p>
    <ul class="lista-ef">${lineaEfectos(ef)}${sube ? `<li class="bueno">📈 ${NOMBRE_HAB[mejora]} +${sube}</li>` : ''}</ul>
    <div class="publicar">
      <h3>📱 ¿Publicas algo?</h3>
      <div class="pub-ops">
        <button class="cine-op humilde" data-a="pub" data-v="humilde"><span class="tono">🤝 Humilde</span>${esc(gana ? 'Gran trabajo de equipo. ¡A seguir!' : 'Toca levantarse. Gracias por el apoyo.')}</button>
        <button class="cine-op ambicioso" data-a="pub" data-v="ambicioso"><span class="tono">🔥 Ambicioso</span>${esc(gana ? 'Esto es solo el principio. Voy a por todo.' : 'Nadie quiere ganar más que yo. Volveremos.')}</button>
        <button class="cine-op rebelde" data-a="pub" data-v="rebelde"><span class="tono">⚡ Rebelde</span>${esc(rol !== 'titular' ? 'Pocos minutos. Imaginad con 90… 👀' : gana ? 'Para los que no creían. 🤫' : 'Hay cosas que no dependen de mí… 🤐')}</button>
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

// ================= Dinero y «Tu vida» =================
const T = () => J().tienda;
const cocheDe = (id) => T().coches.find((c) => c.id === id) || null;
const casaDe = (id) => T().casas.find((c) => c.id === id) || T().casas[0];
const yateDe = (id) => (T().yates || []).find((c) => c.id === id) || null;
// la imagen (0 humilde … 100 lujo) sale de lo que llevas y tienes, más tus decisiones
function imagen() {
  const v = j.vida;
  if (!v) return 25;
  const L = v.look, t = T();
  let s = v.imagenBase;
  s += t.ropa.find((r) => r.id === L.ropa)?.imagen || 0;
  for (const id of L.joyas) s += t.joyas.find((x) => x.id === id)?.imagen || 0;
  for (const id of L.tatuajes) s += t.tatuajes.find((x) => x.id === id)?.imagen || 0;
  s += t.tintes.find((x) => x.id === L.tinte)?.imagen || 0;
  s += cocheDe(v.coche)?.imagen || 0;
  s += casaDe(v.casa).imagen || 0;
  s += yateDe(v.yate)?.imagen || 0;
  return clamp(Math.round(s), 0, 100);
}
function patrimonio() {
  const v = j.vida;
  const inv = Object.values(v.inversiones).reduce((a, b) => a + b, 0);
  return v.dinero + inv + (cocheDe(v.coche)?.precio || 0) * 0.5 + casaDe(v.casa).precio * 0.9 + (v.casaFamilia ? casaDe(v.casaFamilia).precio * 0.9 : 0) + (yateDe(v.yate)?.precio || 0) * 0.6;
}
function semanaDinero() {
  const v = j.vida, C = CK();
  const P = CF().patrocinios;
  const pat = v.marca === 'nimbus' ? P.nimbus : v.marca === 'vertice' ? P.vertice : 0;
  v.dinero += v.sueldo + pat;
  const partes = [`+${euros(v.sueldo)} de sueldo`];
  if (pat) partes.push(`+${euros(pat)} de ${v.marca === 'nimbus' ? 'Nimbus' : 'Vértice'}`);
  if (v.agente) { const com = Math.round((v.sueldo + pat) * v.comision); v.dinero = Math.max(0, v.dinero - com); partes.push(`−${euros(com)} de comisión para Olivia`); }
  const yate = yateDe(v.yate);
  if (yate) { v.dinero = Math.max(0, v.dinero - yate.mant); partes.push(`−${euros(yate.mant)} de amarre y tripulación del barco`); }
  const im = imagen();
  if (im >= 65) {
    const g = Math.round(j.seguidores * 0.03);
    j.seguidores += g;
    for (const id of ['irene', 'tomas']) j.rel[id] = clamp((j.rel[id] ?? 50) - 1, 0, 100);
    C.confianza = clamp(C.confianza - 1, 0, 100);
    partes.push(`+${miles(g)} seguidores por tu vida de lujo, pero Irene y Tomás te notan lejos`);
  } else if (im <= 30) {
    for (const id of ['irene', 'tomas']) j.rel[id] = clamp((j.rel[id] ?? 50) + 1, 0, 100);
    partes.push('tu gente te siente cerca');
  }
  // informe de inversiones cada cuatro semanas (un mes)
  if (C.semana % 4 === 0 && Object.keys(v.inversiones).length) {
    const lineas = [];
    for (const [id, cant] of Object.entries(v.inversiones)) {
      const it = T().inversiones.find((x) => x.id === id);
      const pct = it.rango[0] + Math.random() * (it.rango[1] - it.rango[0]);
      const nuevo = Math.max(0, Math.round(cant * (1 + pct / 100)));
      lineas.push({ id, nombre: it.nombre, pct: Math.round(pct * 10) / 10, dif: nuevo - cant });
      v.inversiones[id] = nuevo;
    }
    v.informe = { semana: C.semana, lineas };
    const tot = lineas.reduce((a, l) => a + l.dif, 0);
    partes.push(`informe de inversiones: ${tot >= 0 ? '+' : ''}${euros(tot)}`);
  }
  C.balance = `Semana ${C.semana}: ${partes.join(' · ')}.`;
}

function pVida(tab = 'aspecto') {
  const v = j.vida, t = T(), L = v.look;
  const im = imagen();
  const TABS = [['aspecto', '💈 Aspecto'], ['ropa', '👔 Ropa y joyas'], ['coches', '🚗 Coches'], ['casa', '🏠 Casa'], ['caprichos', '🛥️ Caprichos'], ['inv', '📈 Inversiones'], ['ayudar', '💙 Ayudar']];
  const btn = (accion, id, txt, precio, dis = false, clase = 'primario') => `<button class="btn ${clase}" data-a="${accion}" data-v="${id}" ${dis || (precio > v.dinero) ? 'disabled' : ''}>${txt}${precio ? ` · ${euros(precio)}` : ''}</button>`;
  const item = (ico, nombre, sub, acciones, extra = '') => `<div class="vida-item ${extra}"><span class="ico">${ico}</span><span class="txt"><b>${esc(nombre)}</b><span class="sutil peq">${sub}</span></span><span class="ops">${acciones}</span></div>`;
  const imTxt = (n) => (n > 0 ? `💎 Imagen +${n}` : n < 0 ? `🤝 Imagen ${n}` : 'Imagen =');
  let cuerpo = '';
  if (tab === 'aspecto') {
    cuerpo = `<h3>Barbería</h3><p class="sutil peq">Cambiar de peinado: ${euros(t.peinados.precio)}.</p>
      <div class="fila-ap txt">${t.peinados.lista.map(([id, n]) => `<button class="op-ap ${j.aspecto.peinado === id ? 'elegido' : ''}" data-a="peinado" data-v="${id}" ${j.aspecto.peinado === id || v.dinero < t.peinados.precio ? 'disabled' : ''}>${esc(n)}</button>`).join('')}</div>
      <div class="fila-ap txt">${BARBAS.map(([id, n]) => `<button class="op-ap ${j.aspecto.barba === id ? 'elegido' : ''}" data-a="barba" data-v="${id}" ${j.aspecto.barba === id || v.dinero < t.peinados.precio ? 'disabled' : ''}>${esc(n)}</button>`).join('')}</div>
      <h3>Tinte</h3>
      ${t.tintes.map((x) => item(`<i class="mues" style="--c:${x.color || j.aspecto.pelo}"></i>`, x.nombre, imTxt(x.imagen || 0), L.tinte === x.id ? '<span class="chip">Llevas este</span>' : btn('tinte', x.id, 'Teñirme', x.precio))).join('')}
      <h3>Tatuajes</h3><p class="sutil peq">Para siempre: no se pueden quitar.</p>
      ${t.tatuajes.map((x) => item(x.icono, x.nombre, imTxt(x.imagen), L.tatuajes.includes(x.id) ? '<span class="chip">Hecho</span>' : btn('tatu', x.id, 'Tatuarme', x.precio))).join('')}`;
  } else if (tab === 'ropa') {
    cuerpo = `<h3>Estilo de ropa</h3>
      ${t.ropa.map((x) => item(x.icono, x.nombre, imTxt(x.imagen), L.ropa === x.id ? '<span class="chip">Lo llevas</span>' : L.armario.includes(x.id) ? btn('ponerRopa', x.id, 'Ponérmelo', 0, false, 'sec') : btn('ropa', x.id, 'Comprar', x.precio))).join('')}
      <h3>Joyas y complementos</h3><p class="sutil peq">Si vendes algo, recuperas el 40 %.</p>
      ${t.joyas.map((x) => item(x.icono, x.nombre, imTxt(x.imagen), L.joyas.includes(x.id) ? btn('venderJoya', x.id, `Vender (+${euros(x.precio * 0.4)})`, 0, false, 'sec') : btn('joya', x.id, 'Comprar', x.precio))).join('')}`;
  } else if (tab === 'coches') {
    const actual = cocheDe(v.coche);
    cuerpo = `<p class="sutil">${actual ? `Tienes un <b>${esc(actual.nombre)}</b>. Si compras otro, lo entregas y recuperas el 50 %.` : 'Ahora vas a entrenar en el autobús. O en la moto de Quique.'}</p>
      <div class="vida-cartas">${t.coches.map((x) => {
        const cuesta = x.precio - (actual ? actual.precio * 0.5 : 0);
        return `<div class="vida-carta ${v.coche === x.id ? 'mio' : ''}">${dibujoCoche(x.color, x.tipo)}<b>${esc(x.nombre)}</b><span class="sutil peq">${euros(x.precio)} · ${imTxt(x.imagen)}</span>
          ${v.coche === x.id ? `<button class="btn sec" data-a="venderCoche" data-v="${x.id}">Vender (+${euros(x.precio * 0.5)})</button>` : `<button class="btn primario" data-a="coche" data-v="${x.id}" ${cuesta > v.dinero ? 'disabled' : ''}>Comprar${actual ? ` · pagas ${euros(cuesta)}` : ''}</button>`}</div>`;
      }).join('')}</div>`;
  } else if (tab === 'casa') {
    const actual = casaDe(v.casa);
    cuerpo = `<p class="sutil">Vives en: <b>${esc(actual.nombre)}</b>. Al mudarte vendes la casa anterior y recuperas el 90 %.</p>
      <div class="vida-cartas">${t.casas.map((x) => {
        const cuesta = x.precio - actual.precio * 0.9;
        return `<div class="vida-carta ${v.casa === x.id ? 'mio' : ''}">${dibujoCasa(x.id)}<b>${esc(x.nombre)}</b><span class="sutil peq">${x.precio ? euros(x.precio) : 'Gratis'} · ${imTxt(x.imagen)}</span>
          ${v.casa === x.id ? '<span class="chip">Vives aquí</span>' : `<button class="btn ${x.precio < actual.precio ? 'sec' : 'primario'}" data-a="casa" data-v="${x.id}" ${cuesta > v.dinero ? 'disabled' : ''}>${cuesta > 0 ? `Mudarme · pagas ${euros(cuesta)}` : `Mudarme · recibes ${euros(-cuesta)}`}</button>`}</div>`;
      }).join('')}</div>`;
  } else if (tab === 'caprichos') {
    const C = enSemanaPro() ? CK() : null, hechos = C?.caprichos || [], yAct = yateDe(v.yate);
    cuerpo = `<h3>Vacaciones y fiestas</h3><p class="sutil peq">${C ? 'Cada una, una vez por capítulo. No gasta acciones, pero cambia tu forma, tu ánimo y lo que se dice de ti.' : 'Solo durante las semanas de un capítulo.'}</p>
      ${t.caprichos.map((x) => item(x.icono, x.nombre, `${imTxt(x.imagen)} · ${esc(x.desc)}`, hechos.includes(x.id) ? '<span class="chip">Hecho</span>' : btn('capricho', x.id, 'Hacerlo', x.precio, !C))).join('')}
      <h3>Barcos</h3><p class="sutil peq">${yAct ? `Tienes un <b>${esc(yAct.nombre)}</b>. Cuesta ${euros(yAct.mant)} a la semana. Si lo vendes, recuperas el 60 %.` : 'Un barco pide amarre y tripulación cada semana.'}</p>
      ${t.yates.map((x) => item(x.icono, x.nombre, `${euros(x.precio)} · ${imTxt(x.imagen)} · ${euros(x.mant)}/semana`, v.yate === x.id ? btn('venderYate', x.id, `Vender (+${euros(x.precio * 0.6)})`, 0, false, 'sec') : btn('yate', x.id, yAct ? `Cambiar · pagas ${euros(x.precio - yAct.precio * 0.6)}` : 'Comprar', 0, x.precio - (yAct ? yAct.precio * 0.6 : 0) > v.dinero))).join('')}`;
  } else if (tab === 'inv') {
    const inf = v.informe;
    cuerpo = `<p class="sutil">Cada 4 semanas recibes un informe con lo que ha ganado o perdido cada inversión. Puedes retirar el dinero cuando quieras.</p>
      ${t.inversiones.map((x) => { const c = v.inversiones[x.id] || 0; return item(x.icono, x.nombre, `${esc(x.desc)} Riesgo: <b>${esc(x.riesgo)}</b> · mínimo ${euros(x.min)}${c ? ` · <b>tienes ${euros(c)}</b>` : ''}`,
        `${btn('invertir', x.id, `Invertir ${euros(x.min)}`, 0, x.min > v.dinero)}${c ? btn('retirar', x.id, 'Retirar todo', 0, false, 'sec') : ''}`); }).join('')}
      ${inf ? `<h3>Último informe (semana ${inf.semana})</h3><ul class="lista-ef">${inf.lineas.map((l) => `<li class="${l.dif >= 0 ? 'bueno' : 'malo'}">${esc(l.nombre)}: ${l.pct >= 0 ? '+' : ''}${fmt(l.pct)} % (${l.dif >= 0 ? '+' : ''}${euros(l.dif)})</li>`).join('')}</ul>` : ''}`;
  } else {
    cuerpo = `<p class="sutil">Ayudar a tu gente baja tu imagen de lujo y te acerca a ellos.</p>
      ${t.ayudas.map((x) => item(x.icono, x.nombre, imTxt(x.imagen), v.ayudas.includes(x.id) ? '<span class="chip">Hecho 💙</span>' : btn('ayuda', x.id, 'Hacerlo', x.precio))).join('')}`;
  }
  const comprar = (precio, f) => { if (precio > v.dinero) return; v.dinero -= precio; f(); guardar(); pVida(tab); };
  X.pantalla(`
  <section class="vida-jug">
    <div class="vida-cab">
      <div class="vida-ret">${retrato(personaje('tu').aspecto, 'sonrisa')}</div>
      <div class="vida-datos">
        <p class="eyebrow">💰 Tu vida</p>
        <h2>${euros(v.dinero)}</h2>
        <p class="sutil">Sueldo ${euros(v.sueldo)}/semana${v.marca ? ` · Patrocinio ${v.marca === 'nimbus' ? 'Nimbus' : 'Vértice'}` : ''}${v.agente ? ` · Agente: Olivia (${Math.round(v.comision * 100)} %)` : ''} · Patrimonio ${euros(patrimonio())}</p>
        <div class="imagen-medidor"><span>🤝 Humilde</span><div class="barra-imagen"><i style="left:${im}%"></i></div><span>Lujo 💎</span></div>
        <p class="sutil peq">${im >= 65 ? 'Imagen de lujo: más seguidores y marcas, pero la prensa te critica y tu gente te nota lejos.' : im <= 30 ? 'Imagen humilde: la gente te adora, aunque las grandes marcas tardan más en llegar.' : 'Imagen equilibrada.'}</p>
      </div>
    </div>
    <div class="vida-tabs">${TABS.map(([id, n]) => `<button class="${tab === id ? 'activa' : ''}" data-a="tab" data-v="${id}">${n}</button>`).join('')}</div>
    <article class="tarjeta vida-cuerpo">${cuerpo}</article>
    <div class="acciones"><button class="btn primario" data-a="volver">Volver a la semana</button></div>
  </section>`, {
    tab: (b) => pVida(b.dataset.v),
    volver: () => (enSemanaPro() ? pSemana() : pHub()),
    capricho: (b) => {
      const x = t.caprichos.find((y) => y.id === b.dataset.v), C = CK();
      if (!enSemanaPro() || x.precio > v.dinero || C.caprichos?.includes(x.id)) return;
      v.dinero -= x.precio; v.imagenBase += x.imagen; (C.caprichos ||= []).push(x.id);
      const ef = aplicar(x.efectos);
      aviso(`<h3>${x.icono} ${esc(x.nombre)}</h3><p>${esc(x.texto)}</p><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, () => pVida(tab));
    },
    yate: (b) => { const x = yateDe(b.dataset.v), act = yateDe(v.yate); comprar(Math.round(x.precio - (act ? act.precio * 0.6 : 0)), () => { v.yate = x.id; }); },
    venderYate: () => comprar(0, () => { v.dinero += Math.round(yateDe(v.yate).precio * 0.6); v.yate = null; }),
    peinado: (b) => comprar(t.peinados.precio, () => { j.aspecto.peinado = b.dataset.v; }),
    barba: (b) => comprar(t.peinados.precio, () => { j.aspecto.barba = b.dataset.v; }),
    tinte: (b) => { const x = t.tintes.find((y) => y.id === b.dataset.v); comprar(x.precio, () => { L.tinte = x.id; }); },
    tatu: (b) => { const x = t.tatuajes.find((y) => y.id === b.dataset.v); comprar(x.precio, () => { L.tatuajes.push(x.id); }); },
    ropa: (b) => { const x = t.ropa.find((y) => y.id === b.dataset.v); comprar(x.precio, () => { L.armario.push(x.id); L.ropa = x.id; }); },
    ponerRopa: (b) => comprar(0, () => { L.ropa = b.dataset.v; }),
    joya: (b) => { const x = t.joyas.find((y) => y.id === b.dataset.v); comprar(x.precio, () => { L.joyas.push(x.id); }); },
    venderJoya: (b) => { const x = t.joyas.find((y) => y.id === b.dataset.v); comprar(0, () => { L.joyas = L.joyas.filter((k) => k !== x.id); v.dinero += Math.round(x.precio * 0.4); }); },
    coche: (b) => {
      const x = cocheDe(b.dataset.v), act = cocheDe(v.coche);
      comprar(x.precio - (act ? act.precio * 0.5 : 0), () => { v.coche = x.id; });
    },
    venderCoche: () => comprar(0, () => { v.dinero += Math.round(cocheDe(v.coche).precio * 0.5); v.coche = null; }),
    casa: (b) => {
      const x = casaDe(b.dataset.v), act = casaDe(v.casa);
      const cuesta = Math.round(x.precio - act.precio * 0.9);
      if (cuesta > v.dinero) return;
      v.dinero -= cuesta; v.casa = x.id; guardar(); pVida(tab);
    },
    invertir: (b) => {
      const x = t.inversiones.find((y) => y.id === b.dataset.v);
      comprar(x.min, () => {
        if (x.id === 'quique' && !v.inversiones.quique) j.rel.quique = clamp((j.rel.quique ?? 50) + 10, 0, 100);
        v.inversiones[x.id] = (v.inversiones[x.id] || 0) + x.min;
      });
    },
    retirar: (b) => comprar(0, () => { v.dinero += v.inversiones[b.dataset.v] || 0; delete v.inversiones[b.dataset.v]; }),
    ayuda: (b) => {
      const x = t.ayudas.find((y) => y.id === b.dataset.v);
      if (x.precio > v.dinero) return;
      v.dinero -= x.precio; v.ayudas.push(x.id); v.imagenBase += x.imagen;
      const ef = aplicar({ rel: x.rel || {}, seguidores: x.seguidores || 0, ...(enSemanaPro() ? { animo: x.animo || 0 } : {}) });
      aviso(`<h3>${x.icono} ${esc(x.nombre)}</h3><ul class="lista-ef">${lineaEfectos(ef)}</ul>`, () => pVida(tab));
    },
  });
}

// aspecto en 3D (pelo teñido, peinado y botas)
function aspecto3d() {
  const L = j.vida?.look;
  const tinte = L && T().tintes.find((x) => x.id === L.tinte)?.color;
  return { piel: j.aspecto.piel, pelo: tinte || j.aspecto.pelo, peinado3d: PEINADO_3D[j.aspecto.peinado] ?? 0, botas: L?.joyas.includes('botasOro') ? '#d9b13b' : undefined };
}

// ---------------- Recorrido del prólogo y capítulos ----------------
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
  cap3: () => pSemana(),
  cap3fin: () => pHub(),
  cap4: () => pSemana(),
  cap4fin: () => pHub(),
  cap5: () => pSemana(),
  cap5fin: () => pHub(),
  cap6: () => pCap6(),
  cap6fin: () => pHub(),
  cap7: () => pSemana(),
  cap7fin: () => pHub(),
  cap8: () => pSemana(),
  cap8fin: () => pHub(),
};
function avanzar() { (PASOS[j.paso] || PASOS.hub)(); }
