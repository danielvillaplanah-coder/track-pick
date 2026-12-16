// Partido como futbolista: el partido avanza solo y se detiene en tus jugadas clave.
// Se ve en 3D (estadio de escena3d.js); si el navegador no admite 3D, se juega con textos.
import { Escena3D, soporta3D } from './escena3d.js';
import { MotorJuego } from './simPartido.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pickW = (o) => { const t = Object.values(o).reduce((s, v) => s + v, 0); let r = Math.random() * t; for (const [k, v] of Object.entries(o)) if ((r -= v) <= 0) return k; return Object.keys(o)[0]; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escudo = (eq) => `<span class="escudo" style="--c1:${eq.colores[0]};--c2:${eq.colores[1]}">${esc(eq.abrev)}</span>`;

// 4-3-3 de mi equipo (ataca hacia la derecha, x = 105). Índices: 0 portero, 1-4 defensas, 5-7 medios, 8-10 delanteros.
const FORM = [[5, 34], [20, 10], [18, 26], [18, 42], [20, 58], [38, 18], [35, 34], [38, 50], [56, 12], [60, 34], [56, 56]];
const MI_INDICE = { delantero: 9, extremo: 10, mediapunta: 6 };
const RIVAL = (k) => 11 + k, GK_R = 11, ARB = 22;
const NOMBRE_POS = { delantero: 'Delantero centro', extremo: 'Extremo', mediapunta: 'Mediapunta' };

// Opciones de cada tipo de jugada: id, texto, explicación, habilidad que usa
const OPCIONES = {
  disparo: [['colocado', 'Disparo colocado', 'Buscas la esquina: precisión antes que fuerza', 'tiro'], ['potente', 'Disparo potente', 'Golpe seco: si sale bien, el portero no llega', 'tiro'], ['vaselina', 'Vaselina', 'Por encima del portero si sale a por ti', 'tiro'], ['pase', 'Pase al compañero', 'Tu compañero está solo en el segundo palo', 'pase']],
  regate: [['recorte', 'Recorte hacia dentro', 'Rompes la cintura al defensa y encaras la portería', 'regate'], ['velocidad', 'Velocidad por fuera', 'Te la llevas a la carrera por la banda', 'fisico'], ['amago', 'Amago y salida', 'Le engañas con el cuerpo', 'regate'], ['seguro', 'Pase atrás seguro', 'No arriesgas: mantienes la posesión', 'pase']],
  cabezazo: [['primerPalo', 'Remate al primer palo', 'Te anticipas al defensa', 'cabeza'], ['segundoPalo', 'Remate cruzado', 'Al palo largo, lejos del portero', 'cabeza'], ['bajar', 'Bajarla para un compañero', 'Asistencia de cabeza', 'pase']],
  pase: [['hueco', 'Pase al hueco', 'Arriesgado: deja al delantero solo ante el portero', 'pase'], ['banda', 'Abrir a la banda', 'Para que el extremo centre', 'pase'], ['lejano', 'Disparo lejano', 'Desde 25 metros, por sorpresa', 'tiro'], ['seguro', 'Pase seguro', 'Mantener el balón y esperar', 'pase']],
  desmarque: [['ya', 'Arrancar ya', 'Rompes la línea en el momento del pase', 'fisico'], ['esperar', 'Esperar un segundo', 'Aguantas en línea y sales después', 'fisico'], ['apoyo', 'Bajar a recibir', 'Vienes al apoyo, de espaldas', 'pase']],
  falta: [['barrera', 'Por encima de la barrera', 'Con rosca a la escuadra', 'tiro'], ['palo', 'Al palo del portero', 'Sorpresa por su lado', 'tiro'], ['raso', 'Raso por debajo', 'Cuando la barrera salte', 'tiro']],
};
const TITULO = { disparo: 'Ocasión de gol', regate: 'Uno contra uno', cabezazo: 'Centro al área', pase: 'Último pase', desmarque: 'Desmarque', falta: 'Falta al borde del área' };
const PESOS = {
  delantero: { disparo: 3, cabezazo: 2, desmarque: 2, regate: 1, falta: 0.4 },
  extremo: { regate: 3, disparo: 2, pase: 1.5, cabezazo: 0.5, falta: 0.4 },
  mediapunta: { pase: 3, disparo: 1.5, regate: 1.5, falta: 1 },
};

// ---------- Clips: trayectorias con fotogramas clave ----------
class Clip {
  constructor() { this.tr = {}; this.bola = []; this.dur = 0; }
  mov(i, t, x, y, pose) { (this.tr[i] ||= []).push({ t, x, y, pose }); this.dur = Math.max(this.dur, t); return this; }
  bal(t, x, y, z = 0) { this.bola.push({ t, x, y, z }); this.dur = Math.max(this.dur, t); return this; }
}
function muestra(kfs, t) {
  if (!kfs?.length) return null;
  let a = kfs[0], b = kfs[0];
  for (const k of kfs) { if (k.t <= t) a = k; if (k.t >= t) { b = k; break; } b = k; }
  const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  let pose = null, poseT = 0;
  for (const k of kfs) if (k.t <= t && k.pose !== undefined) { pose = k.pose; poseT = t - k.t; }
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: (a.z ?? 0) + ((b.z ?? 0) - (a.z ?? 0)) * u, pose, poseT };
}
// el balón en vuelo sigue una parábola entre fotogramas con altura
function muestraBola(kfs, t) {
  let a = kfs[0], b = kfs[0];
  for (const k of kfs) { if (k.t <= t) a = k; if (k.t >= t) { b = k; break; } b = k; }
  const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  const arco = b.arco || 0;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u + Math.sin(u * Math.PI) * arco };
}

export class PartidoJugador {
  /**
   * cfg: { local, visitante, mio: 'L'|'V', yo: { nombre, dorsal, posicion, hab, aspecto }, nivelRival, nivelPropio,
   *        momentos, duracion, minutos: [inicio, fin], factores, titulo }
   */
  constructor(cont, cfg, alTerminar) {
    this.cfg = cfg; this.cont = cont; this.alTerminar = alTerminar;
    this.mio = cfg.mio || 'L';
    this.miEq = this.mio === 'L' ? cfg.local : cfg.visitante;
    this.suEq = this.mio === 'L' ? cfg.visitante : cfg.local;
    this.yoI = MI_INDICE[cfg.yo.posicion] ?? 9;
    this.dur = cfg.duracion || 90;
    this.mitad = Math.round(this.dur / 2); // descanso a mitad de partido (45 en uno de 90)
    this.min = 0; this.vel = 1; this.extra = 0; this.parte = 1;
    this.anad = [1 + Math.floor(Math.random() * 3), 2 + Math.floor(Math.random() * 4)]; // minutos añadidos de cada parte
    this.marc = { yo: 0, el: 0 };
    this.nota = 6.0;
    this.stats = { goles: 0, asist: 0, acciones: [] };
    this.feed = [];
    this.fase = 'juego'; // juego | jugada | decision | ejecucion | resultado | fin
    this.vivo = true;
    this._kit();
    this._planificar();
    this._montar();
    this._ambienteInicial();
    this._crearMotor();
    // nota de partida (según el ánimo) y suplentes que entran con el partido empezado
    if (cfg.notaInicial != null) { this.nota = clamp(cfg.notaInicial, 4, 8); this._notaUI(); }
    const ini = cfg.minutos?.[0] || 0;
    if (ini > 0) {
      for (let m = 1; m < ini; m++) { this.min = m; this._minutoTexto(m); if (m === this.mitad) this._feed("Descanso"); }
      this.min = ini;
      if (ini >= this.mitad) this.parte = 2;
      this._feed(`${ini}' Entras al campo. ¡A por todas!`, 'yo');
      this.motor._colocarFormacion(1);
      this.motor._darBalon(pick([6, 7, 5]));
    } else {
      this._feed("0' ¡Empieza el partido!");
      this.motor.saqueCentro(0);
    }
    this._estadUI();
    let ultimo = performance.now();
    const bucle = (ahora) => {
      if (!this.vivo) return;
      const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
      this._update(dt);
      this.raf = requestAnimationFrame(bucle);
    };
    this.raf = requestAnimationFrame(bucle);
  }

  destruir() { this.vivo = false; cancelAnimationFrame(this.raf); clearInterval(this.timerOp); this.escena?.destruir(); }

  // ---------- Montaje ----------
  _kit() {
    const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const dif = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    const casa = this.miEq.colores;
    const v = this.suEq.colores;
    const ops = [v, [v[1], v[0]], ['#f4f4f2', '#1d3a8a'], ['#151515', '#f2d21b'], ['#c8202f', '#f4f4f2']];
    this.kitYo = casa;
    this.kitEl = ops.find((o) => dif(o[0], casa[0]) > 150) || ops[2];
  }
  _planificar() {
    const [ini, fin] = this.cfg.minutos || [0, this.dur];
    const n = this.cfg.momentos || 5;
    const pesos = PESOS[this.cfg.yo.posicion] || PESOS.delantero;
    const mins = [];
    const hueco = (fin - ini - 6) / n;
    for (let k = 0; k < n; k++) mins.push(Math.round(ini + 3 + hueco * k + rnd(0, hueco * 0.7)));
    this.plan = mins.map((m) => ({ min: Math.min(m, this.dur - 2), tipo: pickW(pesos), hecho: false }));
    // goles del resto del partido (sin ti): según el nivel de los equipos
    const dN = ((this.cfg.nivelPropio ?? 75) - (this.cfg.nivelRival ?? 75)) / 30;
    this.lamYo = clamp(0.9 + dN * 0.5, 0.3, 2) / this.dur;
    this.lamEl = clamp(1.0 - dN * 0.5, 0.3, 2) / this.dur;
  }
  _meta() {
    const mt = [];
    const ap = this.cfg.yo.aspecto || {};
    for (let i = 0; i < 22; i++) {
      const mio = i < 11, k = mio ? i : i - 11, kit = mio ? this.kitYo : this.kitEl;
      const gk = k === 0;
      const eq = mio ? this.miEq : this.suEq;
      const j = eq.jugadores?.[k] || {};
      mt.push({
        i, eq: mio ? 'L' : 'V', num: i === this.yoI ? this.cfg.yo.dorsal : (j.dorsal ?? k + 1),
        nombre: i === this.yoI ? String(this.cfg.yo.nombre || '').split(' ').slice(-1)[0] : String(j.nombre || '').split(' ').slice(-1)[0],
        color: gk ? (mio ? '#2bd18f' : '#f28c28') : kit[0], color2: gk ? '#111' : kit[1], medias: gk ? '#111' : kit[0],
        guantes: gk ? '#f4f4f2' : null,
        ...(i === this.yoI ? { piel: ap.piel, pelo: ap.pelo, peinado: ap.peinado3d, botas: ap.botas || '#f2d21b' } : {}),
      });
    }
    mt.push({ i: ARB, eq: 'R' });
    return mt;
  }
  _nombre(eqLado, k) {
    const eq = eqLado === 'yo' ? this.miEq : this.suEq;
    const js = (eq.jugadores || []).filter((j) => j.pos !== 'POR');
    return js.length ? pick(js).nombre.split(' ').slice(-1)[0] : 'el ' + (k || 'delantero');
  }
  _montar() {
    const c = this.cfg, L = c.local, V = c.visitante;
    this.cont.innerHTML = `
    <div class="pj">
      <div class="pj-marcador">
        <span class="eq">${escudo(L)}<b>${esc(L.corto)}</b></span>
        <span class="goles"><b data-g="L">0</b><i>-</i><b data-g="V">0</b></span>
        <span class="eq v"><b>${esc(V.corto)}</b>${escudo(V)}</span>
        <span class="min" id="pjMin">0'</span>
      </div>
      <div class="pj-estad" id="pjEstad"></div>
      <div class="pj-escena">
        <canvas class="pj-cv"></canvas>
        <div class="pj-sin3d oculto">⚽</div>
        <div class="pj-cine arriba"></div><div class="pj-cine abajo"></div>
        <div class="pj-rotulo" id="pjRotulo"></div>
        <div class="pj-panel" id="pjPanel"></div>
      </div>
      <div class="pj-info">
        <div class="pj-yo"><span class="dorsal">${c.yo.dorsal}</span><div><b>${esc(c.yo.nombre)}</b><span class="sutil peq">${NOMBRE_POS[c.yo.posicion] || ''}</span></div></div>
        <div class="pj-nota"><span class="sutil peq">Nota</span><b id="pjNota">6,0</b></div>
        <div class="pj-stats" id="pjStats"></div>
        <div class="pj-botones"><button class="btn sec peq" id="pjVel">⏩ ×1</button><button class="btn sec peq" id="pjSaltar">⏭ Saltar a mi jugada</button></div>
      </div>
      <ol class="pj-feed" id="pjFeed"><li class="sutil">${esc(c.titulo || 'Empieza el partido')}</li></ol>
    </div>`;
    this.el = {
      min: this.cont.querySelector('#pjMin'), nota: this.cont.querySelector('#pjNota'), stats: this.cont.querySelector('#pjStats'),
      feed: this.cont.querySelector('#pjFeed'), panel: this.cont.querySelector('#pjPanel'), rotulo: this.cont.querySelector('#pjRotulo'),
      estad: this.cont.querySelector('#pjEstad'), saltar: this.cont.querySelector('#pjSaltar'),
      gL: this.cont.querySelector('[data-g=L]'), gV: this.cont.querySelector('[data-g=V]'), escena: this.cont.querySelector('.pj-escena'),
    };
    this.el.saltar.addEventListener('click', () => this._saltar());
    this.cont.querySelector('#pjVel').addEventListener('click', (e) => { this.vel = this.vel === 1 ? 2 : this.vel === 2 ? 4 : 1; e.target.textContent = `⏩ ×${this.vel}`; });
    this.el.panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-op]');
      if (b) this._elegir(b.dataset.op);
      const cel = e.target.closest('[data-celda]');
      if (cel) { const [f, c] = cel.dataset.celda.split(',').map(Number); this._apuntado(f, c); }
      const zn = e.target.closest('[data-zona]');
      if (zn) this._zonaElegida(+zn.dataset.zona);
      if (e.target.closest('[data-ya]')) this._golpeo();
      if (e.target.closest('[data-fin]')) this._salir();
      if (e.target.closest('[data-seguir]')) this._segundaParte();
    });
    if (soporta3D()) {
      try {
        this.escena = new Escena3D(this.cont.querySelector('.pj-cv'), { factores: c.factores || {}, meta: this._meta() });
      } catch (err) { console.warn('Sin 3D:', err); this.escena = null; }
    }
    if (!this.escena) { this.cont.querySelector('.pj-cv').classList.add('oculto'); this.cont.querySelector('.pj-sin3d').classList.remove('oculto'); }
    this.orbita = { yaw: -Math.PI / 2, pitch: 0.32, dist: 9 };
  }

  // ---------- Juego "ambiente": circulación de balón entre momentos ----------
  _ambienteInicial() {
    this.pos = FORM.map(([x, y]) => ({ x, y })).concat(FORM.map(([x, y]) => ({ x: 105 - x, y: 68 - y })));
    this.pos.push({ x: 50, y: 40 });
    this.prev = this.pos.map((p) => ({ ...p }));
    this.bola = { x: 52.5, y: 34, z: 0 };
    this.cam = 'tv';
  }
  _formacion(i, bola) {
    const mio = i < 11, k = mio ? i : i - 11;
    let [x, y] = FORM[k];
    if (!mio) { x = 105 - x; y = 68 - y; }
    if (k === 0) return { x: mio ? clamp(4 + (bola.x - 52) * 0.05, 2, 9) : clamp(101 + (bola.x - 52) * 0.05, 96, 103), y: 34 + (bola.y - 34) * 0.2 };
    const desp = (bola.x - 52.5) * 0.45;
    return { x: clamp(x + desp, 3, 102), y: clamp(y + (bola.y - y) * 0.18, 2, 66) };
  }
  // el motor que juega el partido entre tus jugadas (simPartido.js)
  _crearMotor() {
    const dN = ((this.cfg.nivelPropio ?? 75) - (this.cfg.nivelRival ?? 75)) / 30;
    this.motor = new MotorJuego(this.pos, {
      yoI: this.yoI,
      nivel: [clamp(1 + dN * 0.6, 0.55, 1.6), clamp(1 - dN * 0.6, 0.55, 1.6)],
      nombre: (i) => this._jugador(i),
      equipo: (t) => (t === 0 ? this.miEq.corto : this.suEq.corto),
      minuto: () => this._reloj(),
      aviso: {
        feed: (t, cls = '') => this._feed(t, cls),
        rotulo: (t, cls, ms) => this._rotulo(t, cls, ms),
        gol: (t, i) => this._golVisto(t, i),
      },
    });
    this.camP = { x: 52.5, y: 34 };
  }
  _jugador(i) {
    if (i === this.yoI) return this.cfg.yo.nombre;
    const eq = i < 11 ? this.miEq : this.suEq, j = eq.jugadores?.[i % 11];
    return j ? j.nombre.split(' ').slice(-1)[0] : `el ${i % 11 === 0 ? 'portero' : 'jugador'}`;
  }
  _reloj() {
    if (this.extra > 0 && this.parte === 1) return `${this.mitad}+${Math.max(1, Math.ceil(this.extra))}'`;
    if (this.extra > 0 && this.parte === 2) return `${this.dur}+${Math.max(1, Math.ceil(this.extra))}'`;
    return `${Math.max(this.parte === 2 ? this.mitad + 1 : 1, Math.floor(this.min) + (this.parte === 2 && this.min >= this.mitad ? 1 : 0))}'`;
  }
  _golVisto(t, i) {
    const lado = t === 0 ? 'yo' : 'el';
    this.marc[lado]++;
    this._marcador();
    this._feed(`⚽ ${this._reloj()} ¡Gol de ${lado === 'yo' ? this.miEq.corto : this.suEq.corto}! Marca ${this._jugador(i)}`, lado === 'yo' ? 'bien' : 'mal');
    this._rotulo(lado === 'yo' ? '¡GOOOL!' : `Gol del ${this.suEq.corto}`, lado === 'yo' ? 'gol' : 'mal', 2600);
    this._estadUI();
  }
  _estad() {
    const E = this.motor.est, tot = E.pos[0] + E.pos[1];
    const p0 = Math.round((E.pos[0] / tot) * 100);
    // en pantalla, primero el equipo local
    const L = (a) => (this.mio === 'L' ? a : [a[1], a[0]]);
    return { pos: L([p0, 100 - p0]), tiros: L(E.tiros), puerta: L(E.puerta), corners: L(E.corners), faltas: L(E.faltas), amarillas: L(E.amarillas) };
  }
  _estadUI() {
    this._pantalla();
    const e = this._estad();
    this.el.estad.innerHTML = `<span><b>${e.pos[0]}%</b> Posesión <b>${e.pos[1]}%</b></span><span><b>${e.tiros[0]}</b> Tiros <b>${e.tiros[1]}</b></span><span><b>${e.puerta[0]}</b> A puerta <b>${e.puerta[1]}</b></span><span><b>${e.corners[0]}</b> Córners <b>${e.corners[1]}</b></span>`;
  }
  _tablaEstad() {
    const e = this._estad(), c = this.cfg;
    const fila = (n, a) => `<tr><td>${a[0]}</td><th>${n}</th><td>${a[1]}</td></tr>`;
    return `<table class="pj-tabla-est"><thead><tr><td>${esc(c.local.corto)}</td><th></th><td>${esc(c.visitante.corto)}</td></tr></thead><tbody>
      ${fila('Posesión', e.pos.map((v) => v + '%'))}${fila('Tiros', e.tiros)}${fila('A puerta', e.puerta)}${fila('Córners', e.corners)}${fila('Faltas', e.faltas)}${fila('Amarillas', e.amarillas)}</tbody></table>`;
  }
  // descanso entre las dos partes
  _descanso() {
    this.fase = 'descanso';
    this.tDesc = 0;
    this._feed(`Descanso: ${this.miEq.corto} ${this.marc.yo} - ${this.marc.el} ${this.suEq.corto}`);
    this.el.panel.innerHTML = `
      <div class="pj-dec centro">
        <div class="sutil">Descanso</div>
        <h3 class="pj-final">${esc(this.cfg.local.corto)} ${this.mio === 'L' ? this.marc.yo : this.marc.el} - ${this.mio === 'L' ? this.marc.el : this.marc.yo} ${esc(this.cfg.visitante.corto)}</h3>
        ${this._tablaEstad()}
        <button class="btn primario ancho" data-seguir="1">Segunda parte</button>
      </div>`;
    this.el.panel.classList.add('visible');
  }
  _segundaParte() {
    if (this.fase !== 'descanso') return;
    this.el.panel.classList.remove('visible'); this.el.panel.innerHTML = '';
    this.parte = 2; this.min = this.mitad; this.extra = 0;
    this.fase = 'juego';
    this._feed(`${this.mitad + 1}' Empieza la segunda parte`);
    this.motor.saqueCentro(1);
  }
  // salta hasta tu próxima jugada (lo de en medio se resume en textos)
  _saltar() {
    if (this.fase !== 'juego' || this.motor.estado !== 'juego') return;
    const sig = this.plan.find((m) => !m.hecho);
    for (const pd of this.motor.pend) if (pd.tipo === 'gol') this._golAjeno(pd.eq === 0 ? 'yo' : 'el');
    this.motor.pend = [];
    const hasta = sig ? sig.min : this.dur;
    for (let m = Math.floor(this.min) + 1; m <= hasta; m++) {
      if (this.parte === 1 && m > this.mitad) { this.parte = 2; this.extra = 0; this._feed('Descanso'); }
      this.min = m;
      if (m < hasta || !sig) this._minutoTexto(m);
    }
    this.extra = 0;
    this.min = hasta;
    if (!sig) { this.extra = this.anad[1]; return this._final(); }
    this.motor._colocarFormacion(1);
    this.motor._darBalon(6);
    this.bola = this.motor.bola;
  }

  // ---------- Bucle ----------
  _update(dt) {
    const enJuego = this.fase === 'juego';
    if (enJuego) {
      const M = this.motor;
      // el reloj se para durante la celebración y la repetición de un gol
      if (M.estado === 'juego') {
        const dm = dt * 0.5 * this.vel;
        const tope = this.parte === 1 ? this.mitad : this.dur;
        if (this.min >= tope) {
          if (this.extra === 0) { this._rotulo(`+${this.anad[this.parte - 1]}' de añadido`, '', 1800); { const n = this.anad[this.parte - 1]; this._feed(`${tope}' El cuarto árbitro: ${n} minuto${n === 1 ? '' : 's'} de añadido`); } }
          const antes = this.extra;
          this.extra += dm;
          if (Math.floor(this.extra) !== Math.floor(antes)) this._minuto(tope);
          const peligro = M.vuelo && (M.vuelo.tipo === 'tiro' || M.vuelo.tipo === 'centro');
          if (this.extra >= this.anad[this.parte - 1] && !peligro && M.parado?.tipo !== 'corner') {
            if (this.parte === 1) { this._rotulo('Descanso', '', 1600); return this._descanso(); }
            return this._final();
          }
        } else {
          const antes = this.min;
          this.min = Math.min(tope, this.min + dm);
          if (Math.floor(this.min) !== Math.floor(antes)) this._minuto(Math.floor(this.min));
        }
      }
      // la celebración y la repetición siempre a velocidad normal
      const pasos = M.estado === 'juego' ? this.vel : 1;
      for (let k = 0; k < pasos; k++) M.paso(dt);
      this.bola = M.bola;
      const sig = M.estado === 'juego' && M.vuelo?.tipo !== 'tiro' && this.plan.find((m) => !m.hecho && this.min >= m.min && this.extra === 0);
      if (sig) { sig.hecho = true; this._empezarJugada(sig.tipo); }
      this.el.min.textContent = this._reloj();
      this.tEst = (this.tEst || 0) + dt;
      if (this.tEst > 0.5) { this.tEst = 0; this._estadUI(); }
      this.el.saltar.textContent = this.plan.some((m) => !m.hecho) ? '⏭ Saltar a mi jugada' : '⏭ Saltar al final';
    } else if (this.fase === 'descanso') {
      this.tDesc += dt;
      if (this.tDesc > 8) this._segundaParte();
    } else if (this.clip && (this.fase === 'jugada' || this.fase === 'resultado')) {
      this.tc = Math.min(this.tc + dt * (this.lento ? 0.45 : 1), this.clip.dur + 0.01);
      this._aplicarClip(this.tc);
      if (this.fase === 'jugada' && this.tc >= this.clip.freeze) { this._aplicarClip(this.clip.freeze); this._decidir(); }
      else if (this.fase === 'resultado' && this.tc >= this.clip.dur) this._finResultado();
    } else if (this.fase === 'decision' || this.fase === 'ejecucion' || this.fase === 'apuntar' || this.fase === 'zona') {
      this.orbita.yaw += dt * 0.12;
      this._tiempoDecision(dt);
    }
    this._dibujar(dt);
  }
  // cada minuto de juego: ¿toca un gol o una ocasión? (se verán en el campo)
  _minuto() {
    if (Math.random() < this.lamYo) this.motor.programar(0, 'gol');
    else if (Math.random() < this.lamEl) this.motor.programar(1, 'gol');
    else if (Math.random() < this.lamYo * 5) this.motor.programar(0, 'ocasion');
    else if (Math.random() < this.lamEl * 5) this.motor.programar(1, 'ocasion');
  }
  // minutos que no se ven (suplente que entra tarde o "saltar"): solo texto
  _minutoTexto(m) {
    m = Math.max(1, m);
    if (Math.random() < this.lamYo * 1.0) this._golAjeno('yo');
    else if (Math.random() < this.lamEl) this._golAjeno('el');
    else if (Math.random() < 0.06) this._feed(`${m}' ${pick([`Buena circulación de ${this.miEq.corto}`, `${this.suEq.corto} aprieta arriba`, `Falta en el centro del campo`, `Tarjeta amarilla para ${this._nombre('el')}`, `Llegada de ${this.suEq.corto}, sin peligro`, `Córner para ${this.miEq.corto}`])}`);
  }
  _golAjeno(lado) {
    this.marc[lado]++;
    const quien = this._nombre(lado);
    this._feed(`⚽ ${Math.floor(this.min)}' Gol de ${lado === 'yo' ? this.miEq.corto : this.suEq.corto} (${quien})`, lado === 'yo' ? 'bien' : 'mal');
    this._marcador();
  }
  _feed(t, cls = '') {
    this.feed.unshift({ t, cls });
    this.el.feed.innerHTML = this.feed.slice(0, 5).map((f) => `<li class="${f.cls}">${esc(f.t)}</li>`).join('');
  }
  _marcador() {
    const gL = this.mio === 'L' ? this.marc.yo : this.marc.el, gV = this.mio === 'L' ? this.marc.el : this.marc.yo;
    // gol nuevo: el público del equipo que marca salta y la pantalla gigante lo celebra
    const prev = this._prevMarc || { yo: 0, el: 0 };
    const gol = this.marc.yo > prev.yo ? 'L' : this.marc.el > prev.el ? 'V' : null;
    this._prevMarc = { ...this.marc };
    if (gol && this.escena) { this.escena.celebrar(gol); this._golPantalla = performance.now() + 6000; }
    this.el.gL.textContent = gL; this.el.gV.textContent = gV;
    this._pantalla();
  }
  _pantalla() {
    if (!this.escena) return;
    const L = this.cfg.local, V = this.cfg.visitante;
    const gL = this.mio === 'L' ? this.marc.yo : this.marc.el, gV = this.mio === 'L' ? this.marc.el : this.marc.yo;
    const m = { l: L.abrev, v: V.abrev, gl: gL, gv: gV, min: this._reloj?.() || '', gol: (this._golPantalla || 0) > performance.now(), c1: L.colores[0], c2: V.colores[0] };
    const k = JSON.stringify(m);
    if (k !== this._pantallaK) { this._pantallaK = k; this.escena.marcador(m); }
  }
  _notaUI() {
    this.el.nota.textContent = this.nota.toFixed(1).replace('.', ',');
    this.el.nota.className = this.nota >= 7.5 ? 'buena' : this.nota >= 5.5 ? 'media' : 'mala';
    this.el.stats.innerHTML = `${'⚽'.repeat(this.stats.goles)}${'👟'.repeat(this.stats.asist)}`;
  }
  _sumar(v, motivo) { this.nota = clamp(this.nota + v, 3, 10); this._notaUI(); if (motivo) this.stats.acciones.push({ min: Math.floor(this.min), texto: motivo, v }); }

  // ---------- Jugadas ----------
  _empezarJugada(tipo, desde = null) {
    this.tipo = tipo;
    this.motor.pausar();
    for (let i = 0; i < 22; i++) if (this.pos[i].pose !== 'portero') { this.pos[i].pose = null; this.pos[i].poseHasta = null; }
    this.defensa = null;
    this.fase = 'jugada';
    this.lento = false;
    this.clip = this._clipJugada(tipo, desde);
    this.tc = 0;
    this.cam = tipo === 'falta' ? 'detras' : 'tv';
    this._rotulo(`⚡ ${TITULO[tipo]}`, 'jugada');
    this._feed(`${Math.floor(this.min)}' ${TITULO[tipo]} para ${this.cfg.yo.nombre}`, 'yo');
    this.el.escena.classList.add('en-jugada');
  }
  _rotulo(texto, cls = '', ms = 1600) {
    const r = this.el.rotulo;
    r.textContent = texto; r.className = `pj-rotulo visible ${cls}`;
    clearTimeout(this.tRot);
    this.tRot = setTimeout(() => { r.className = 'pj-rotulo'; }, ms);
  }
  // posición actual de cada jugador (para empezar la jugada donde estaba)
  _aqui(i) { return { ...this.pos[i] }; }

  _clipJugada(tipo, desde) {
    const c = new Clip(), Y = this.yoI;
    const yo = desde || this._aqui(Y);
    const cerca = (i, x, y) => { const p = this._aqui(i); c.mov(i, 0, p.x, p.y); return [x, y]; };
    const lado = yo.y < 34 ? -1 : 1;
    let freeze = 1.1;
    const comp = Y === 6 ? 7 : 6; // un medio que da el pase
    const gk = this._aqui(GK_R);
    c.mov(GK_R, 0, gk.x, gk.y, 'portero');
    if (tipo === 'disparo') {
      const y0 = desde ? yo.y : 34 + rnd(6, 11) * (Math.random() < 0.5 ? -1 : 1);
      const recibe = { x: desde ? Math.min(desde.x + 3, 92) : 88, y: desde ? yo.y : 34 + (y0 - 34) * 0.55 };
      if (!desde) {
        const pp = { x: 64, y: 34 - (y0 - 34) * 0.6 };
        c.mov(comp, 0, pp.x - 4, pp.y).mov(comp, 0.3, pp.x, pp.y, 'pase').mov(comp, 1.2, pp.x + 4, pp.y, null);
        c.bal(0, pp.x - 3.5, pp.y).bal(0.32, pp.x + 0.4, pp.y);
        c.mov(Y, 0, 79, y0).mov(Y, 1.1, recibe.x, recibe.y);
        c.bal(1.1, recibe.x + 0.5, recibe.y);
      } else {
        c.mov(Y, 0, yo.x, yo.y).mov(Y, 0.7, recibe.x, recibe.y); c.bal(0, yo.x + 0.5, yo.y).bal(0.7, recibe.x + 0.5, recibe.y); freeze = 0.75;
      }
      for (const [k, dy] of [[RIVAL(2), -3], [RIVAL(3), 3]]) { const [x, y] = cerca(k, recibe.x + 4, recibe.y + dy); c.mov(k, freeze, x, y); }
      c.mov(GK_R, freeze, 101.5, 34 + (recibe.y - 34) * 0.35, 'portero');
      c.mov(9 === Y ? 8 : 9, 0, 80, 34 - lado * 4).mov(9 === Y ? 8 : 9, freeze, 95, 34 - lado * 6); // compañero en el segundo palo
      this.compSegundo = 9 === Y ? 8 : 9;
      if (!desde) freeze = 1.15;
    } else if (tipo === 'regate') {
      const y0 = this.cfg.yo.posicion === 'extremo' ? (lado > 0 ? 56 : 12) : 34 + rnd(-6, 6);
      const def = RIVAL(lado > 0 ? 1 : 4);
      c.mov(comp, 0, 58, 34).mov(comp, 0.25, 60, 34, 'pase'); c.bal(0, 59, 34).bal(0.27, 60.4, 34).bal(0.85, 69.5, y0);
      c.mov(Y, 0, 66, y0).mov(Y, 0.85, 69, y0).mov(Y, 1.45, 74, y0); c.bal(1.45, 74.6, y0);
      c.mov(def, 0, 82, y0).mov(def, 1.45, 77, y0, 'encara');
      this.defensa = def; freeze = 1.45;
    } else if (tipo === 'cabezazo') {
      const ext = Y === 10 ? 8 : 10, ly = ext === 10 ? 62 : 6;
      c.mov(ext, 0, 88, ly).mov(ext, 0.35, 92, ly, 'pase');
      c.bal(0, 91, ly).bal(0.37, 92.5, ly);
      const dest = { x: 95, y: 34 + rnd(-3, 3) };
      c.mov(Y, 0, 86, 34 - (ly > 34 ? 6 : -6)).mov(Y, 1.2, dest.x - 0.4, dest.y);
      c.bola.push({ t: 1.25, x: dest.x, y: dest.y, z: 2.1, arco: 4 }); c.dur = 1.25;
      for (const k of [RIVAL(2), RIVAL(3)]) { const [x, y] = cerca(k, dest.x + 1, dest.y + rnd(-1.5, 1.5)); c.mov(k, 1.2, x, y); }
      c.mov(GK_R, 1.0, 102.5, 34 + (ly > 34 ? 2 : -2), 'portero');
      freeze = 0.95; this.destCab = dest;
    } else if (tipo === 'pase') {
      const base = { x: 60, y: this.cfg.yo.posicion === 'extremo' ? (lado > 0 ? 50 : 18) : 34 };
      c.mov(comp, 0, base.x - 10, base.y).mov(comp, 0.25, base.x - 8, base.y, 'pase');
      c.bal(0, base.x - 9, base.y).bal(0.27, base.x - 7.6, base.y).bal(0.8, base.x + 0.5, base.y);
      c.mov(Y, 0, base.x - 2, base.y).mov(Y, 0.8, base.x, base.y);
      c.mov(9 === Y ? 8 : 9, 0, 76, 32).mov(9 === Y ? 8 : 9, 0.9, 78, 30);
      c.mov(8, 0, 70, 10).mov(8, 0.9, 73, 9); c.mov(10, 0, 70, 58).mov(10, 0.9, 73, 59);
      for (const k of [1, 2, 3, 4]) { const p = this._aqui(RIVAL(k)); c.mov(RIVAL(k), 0, p.x, p.y).mov(RIVAL(k), 0.9, 82, [58, 42, 26, 10][k - 1]); }
      freeze = 0.85;
    } else if (tipo === 'desmarque') {
      c.mov(comp, 0, 56, 34).mov(comp, 0.7, 60, 34);
      c.bal(0, 56.6, 34).bal(0.7, 60.6, 34);
      c.mov(Y, 0, 78, 30).mov(Y, 0.7, 81, 31);
      for (const k of [1, 2, 3, 4]) { const p = this._aqui(RIVAL(k)); c.mov(RIVAL(k), 0, p.x, p.y).mov(RIVAL(k), 0.7, 82, [58, 42, 26, 10][k - 1]); }
      freeze = 0.72;
    } else if (tipo === 'falta') {
      const fy = 34 + rnd(-9, 9);
      c.mov(Y, 0, 76.5, fy - 1.5).mov(Y, 1, 77, fy - 1);
      c.bal(0, 78, fy);
      for (let k = 0; k < 4; k++) c.mov(RIVAL(5 + (k % 3) + (k > 2 ? 1 : 0)), 0, 87.2, 34 + (fy - 34) * 0.4 - 1.5 + k * 0.75, 'encara');
      c.mov(GK_R, 1, 102.8, 34 - (fy - 34) * 0.15, 'portero');
      freeze = 1;
    }
    c.freeze = freeze;
    c.dur = Math.max(c.dur, freeze);
    return c;
  }

  _aplicarClip(t) {
    const c = this.clip;
    const b = c.bola.length ? muestraBola(c.bola, t) : this.bola;
    this.bola = b;
    for (let i = 0; i < 23; i++) {
      const s = muestra(c.tr[i], t);
      const p = this.pos[i];
      if (s) { p.x = s.x; p.y = s.y; p.pose = s.pose; p.poseT = s.poseT; }
      else if (i < 22) {
        const obj = this._formacion(i, b);
        p.x += (obj.x - p.x) * 0.04; p.y += (obj.y - p.y) * 0.04;
        p.pose = i % 11 === 0 ? 'portero' : null;
      } else { p.x += (b.x - 10 - p.x) * 0.03; p.y += (b.y + 8 - p.y) * 0.03; }
    }
  }

  // ---------- Decisión ----------
  _decidir() {
    this.fase = 'decision';
    this.apunte = null; this.zonaPase = null; this.desvio = null;
    this.cam = 'libre';
    const p = this.pos[this.yoI];
    this.orbita = { yaw: -Math.PI / 2 - 0.5, pitch: 0.28, dist: 8.5 };
    const dist = Math.hypot(105 - p.x, 34 - p.y);
    let ops = OPCIONES[this.tipo];
    if (this.tipo === 'disparo' && dist > 16) ops = ops.filter((o) => o[0] !== 'vaselina');
    this.tLimite = this.tRest = 7;
    this.el.panel.innerHTML = `
      <div class="pj-dec">
        <div class="pj-dec-cab"><b>${esc(TITULO[this.tipo])}</b><span class="sutil peq">¿Qué haces?</span></div>
        <div class="pj-tiempo"><i id="pjT"></i></div>
        <div class="pj-ops">${ops.map(([id, t, ex, hab]) => `<button class="btn opcion" data-op="${id}"><b>${esc(t)}</b><span>${esc(ex)} · ${esc(this._hab(hab))}</span></button>`).join('')}</div>
      </div>`;
    this.el.panel.classList.add('visible');
  }
  _hab(h) { const v = this.cfg.yo.hab[h] ?? 50; return `${({ tiro: 'Tiro', pase: 'Pase', regate: 'Regate', fisico: 'Físico', cabeza: 'Cabeza' })[h]} ${v}`; }
  _tiempoDecision(dt) {
    if (this.fase === 'decision' || this.fase === 'apuntar' || this.fase === 'zona') {
      this.tRest -= dt;
      const t = this.el.panel.querySelector('#pjT'); if (t) t.style.width = `${clamp(this.tRest / this.tLimite, 0, 1) * 100}%`;
      if (this.tRest > 0) return;
      if (this.fase === 'decision') { this._sumar(-0.3, 'Dudaste demasiado'); this._elegir(OPCIONES[this.tipo].slice(-1)[0][0], true); }
      else if (this.fase === 'apuntar') this._apuntado(1, 1); // sin tiempo: al centro
      else this._zonaElegida(this.zonas.findIndex((z) => z.estado === 'libre' || z.estado === 'hueco'));
    } else if (this.fase === 'ejecucion') {
      const g = this.golpe;
      g.t += dt;
      // la aguja va y viene a velocidad constante (más justo que antes)
      const u = (g.t * g.vel + g.fase) % 200;
      g.pos = u <= 100 ? u : 200 - u;
      const m = this.el.panel.querySelector('#pjAguja'); if (m) m.style.left = `${g.pos}%`;
      if (g.t > 8) this._golpeo();
    }
  }
  _elegir(op, tarde = false) {
    if (this.fase !== 'decision') return;
    this.op = op;
    const def = OPCIONES[this.tipo].find((o) => o[0] === op);
    this.def = def;
    if (tarde || op === 'seguro' || op === 'apoyo') { this._resolver(tarde ? 0.2 : 0.7); return; }
    const t = this.tipo;
    const esTiro = (t === 'disparo' && op !== 'pase') || t === 'falta' || (t === 'pase' && op === 'lejano') || (t === 'cabezazo' && op !== 'bajar');
    const esPase = (t === 'pase' && (op === 'hueco' || op === 'banda')) || (t === 'disparo' && op === 'pase') || (t === 'cabezazo' && op === 'bajar');
    if (esTiro) return this._apuntar();
    if (esPase) return this._elegirZona();
    this._barra();
  }
  // Paso 1 del tiro: elegir dónde, en la portería dividida en 9 cuadrados
  _apuntar() {
    this.fase = 'apuntar';
    this.gkCol = [0, 1, 1, 2][Math.floor(Math.random() * 4)]; // hacia dónde está cerrado el portero
    this.tLimite = this.tRest = 6;
    const celdas = [];
    for (let f = 0; f < 3; f++) for (let c = 0; c < 3; c++) celdas.push(`<button class="pj-celda" data-celda="${f},${c}" aria-label="Fila ${f + 1}, columna ${c + 1}"></button>`);
    this.el.panel.innerHTML = `
      <div class="pj-dec">
        <div class="pj-dec-cab"><b>${esc(this.def[1])} · ¿Dónde?</b><span class="sutil peq">Toca un cuadrado de la portería</span></div>
        <div class="pj-tiempo"><i id="pjT"></i></div>
        <div class="pj-porteria"><div class="pj-red"></div><div class="pj-gk" style="left:${16.7 + this.gkCol * 33.3}%"></div><div class="pj-celdas">${celdas.join('')}</div></div>
        <p class="sutil peq centro">Las esquinas son difíciles de parar, pero es más fácil fallarlas. El portero está cerrado hacia ${['tu izquierda', 'el centro', 'tu derecha'][this.gkCol]}.</p>
      </div>`;
  }
  _apuntado(f, c) {
    if (this.fase !== 'apuntar') return;
    this.apunte = { f, c };
    this._barra(`${this.def[1]} · ¿Cómo?`);
  }
  // Paso 1 del pase: elegir la zona del campo
  _elegirZona() {
    this.fase = 'zona';
    this.tLimite = this.tRest = 6;
    const Y = this.yoI;
    const comps = [5, 6, 7, 8, 9, 10].filter((k) => k !== Y);
    const rivales = Array.from({ length: 10 }, (_, k) => RIVAL(k + 1));
    const dRival = (x, y) => Math.min(...rivales.map((i) => Math.hypot(this.pos[i].x - x, this.pos[i].y - y)));
    const yo = this.pos[Y];
    const prof = [[66, 85], [85, 103]], carriles = [[2, 23], [23, 45], [45, 66]];
    const zonas = [];
    for (const [x0, x1] of prof) for (const [y0, y1] of carriles) {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const dentro = comps.filter((k) => { const p = this.pos[k]; return p.x >= x0 - 2 && p.x < x1 && p.y >= y0 && p.y < y1; });
      let comp = dentro.sort((a, b) => dRival(this.pos[b].x, this.pos[b].y) - dRival(this.pos[a].x, this.pos[a].y))[0];
      let estado, x = cx, y = cy;
      if (comp != null) {
        const p = this.pos[comp]; x = p.x + 2; y = p.y;
        estado = dRival(p.x, p.y) > 4.5 ? 'libre' : 'marcado';
      } else {
        comp = comps.sort((a, b) => Math.hypot(this.pos[a].x - cx, this.pos[a].y - cy) - Math.hypot(this.pos[b].x - cx, this.pos[b].y - cy))[0];
        estado = x0 >= 85 && dRival(cx, cy) > 7 ? 'hueco' : 'vacio';
      }
      if (Math.hypot(x - yo.x, y - yo.y) < 6) estado = 'vacio'; // es donde ya estás tú
      zonas.push({ x0, x1, y0, y1, x, y, comp, estado });
    }
    if (!zonas.some((z) => z.estado === 'libre' || z.estado === 'hueco')) {
      const z = zonas.filter((z) => z.estado === 'marcado')[0] || zonas[4];
      z.estado = 'libre';
    }
    this.zonas = zonas;
    const X = (x) => ((x - 52.5) / 52.5) * 100, Yp = (y) => (y / 68) * 100;
    const puntos = [
      ...comps.map((k) => `<i class="pt comp" style="left:${X(this.pos[k].x)}%;top:${Yp(this.pos[k].y)}%;background:${this.kitYo[0]};border-color:${this.kitYo[1]}"></i>`),
      ...rivales.map((k) => `<i class="pt rival" style="left:${X(this.pos[k].x)}%;top:${Yp(this.pos[k].y)}%;background:${this.kitEl[0]};border-color:${this.kitEl[1]}"></i>`),
      `<i class="pt yo" style="left:${X(yo.x)}%;top:${Yp(yo.y)}%">${this.cfg.yo.dorsal}</i>`,
    ];
    const ETQ = { libre: 'Libre', marcado: 'Marcado', hueco: 'Espacio', vacio: 'Arriesgado' };
    this.el.panel.innerHTML = `
      <div class="pj-dec">
        <div class="pj-dec-cab"><b>${esc(this.def[1])} · ¿Adónde?</b><span class="sutil peq">Toca una zona del campo</span></div>
        <div class="pj-tiempo"><i id="pjT"></i></div>
        <div class="pj-mapa">
          <div class="pj-area"></div><div class="pj-medio"></div>
          ${zonas.map((z, k) => `<button class="pj-zona ${z.estado}" data-zona="${k}" style="left:${X(z.x0)}%;width:${X(z.x1) - X(z.x0)}%;top:${Yp(z.y0)}%;height:${Yp(z.y1) - Yp(z.y0)}%"><span>${ETQ[z.estado]}</span></button>`).join('')}
          ${puntos.join('')}
        </div>
        <p class="sutil peq centro"><span class="pt-ley" style="background:${this.kitYo[0]}"></span> tu equipo · <span class="pt-ley" style="background:${this.kitEl[0]}"></span> rival · 🟢 compañero libre · 🔵 espacio para correr · 🟠 compañero marcado · 🔴 arriesgado. Atacas hacia la derecha →</p>
      </div>`;
  }
  _zonaElegida(k) {
    if (this.fase !== 'zona' || !this.zonas[k]) return;
    this.zonaPase = this.zonas[k];
    this._barra(`${this.def[1]} · ¿Con qué fuerza?`);
  }
  // Paso 2: la barra (más lenta y con la zona verde más ancha que antes)
  _barra(titulo) {
    const def = this.def, op = this.op;
    const hab = this.cfg.yo.hab[def[3]] ?? 50;
    const s = hab / 100, r = (this.cfg.nivelRival ?? 70) / 100;
    const ancho = clamp(14 + 28 * s - 8 * r, 12, 38);
    this.golpe = { t: 0, vel: 48 + r * 26, fase: rnd(0, 200), ancho, centro: rnd(ancho / 2 + 4, 96 - ancho / 2), pos: 0 };
    this.fase = 'ejecucion';
    this.el.panel.innerHTML = `
      <div class="pj-dec">
        <div class="pj-dec-cab"><b>${esc(titulo || def[1])}</b><span class="sutil peq">Pulsa cuando la aguja esté en la zona verde</span></div>
        <div class="pj-barra"><div class="zona" style="left:${this.golpe.centro - ancho / 2}%;width:${ancho}%"><i></i></div><div class="aguja" id="pjAguja"></div></div>
        <button class="btn primario ancho" data-ya="1">${this.tipo === 'pase' || op === 'pase' || op === 'bajar' ? '¡Pasar!' : this.tipo === 'regate' ? '¡Ahora!' : this.tipo === 'desmarque' ? '¡Arrancar!' : '¡Golpear!'}</button>
      </div>`;
  }
  _golpeo() {
    if (this.fase !== 'ejecucion') return;
    const g = this.golpe;
    this.desvio = Math.abs(g.pos - g.centro) / (g.ancho / 2); // 0 = centro del verde, 1 = borde del verde
    let q = clamp(1 - this.desvio * 0.7, 0, 1); // dentro del verde siempre es un buen golpe
    if (this.desvio > 1) q = clamp(0.3 - (this.desvio - 1) * 0.3, 0, 0.3);
    // la zona elegida para el pase también cuenta
    if (this.zonaPase) q *= { libre: 1, hueco: 0.85, marcado: 0.5, vacio: 0.3 }[this.zonaPase.estado];
    this._resolver(q);
  }
  // Dónde acaba un tiro apuntado según el cuadrado elegido y lo bien que golpeas
  _tiroApuntado(q, h) {
    const hab = (this.cfg.yo.hab[h] ?? 50) / 100, r = (this.cfg.nivelRival ?? 70) / 100, op = this.op, t = this.tipo;
    let { f, c } = this.apunte;
    const d = this.desvio ?? 3;
    const cerca = d <= 2;
    if (d > 1) {
      if (cerca) { const [df, dc] = pick([[0, 1], [0, -1], [-1, 0], [1, 0]]); f += df; c += dc; } // cerca del verde: se va un cuadrado
      else { c = c === 1 ? pick([-1, 3]) : c === 0 ? -1 : 3; f = pick([-1, f]); } // lejos del verde: fuera
    }
    f = Math.min(f, 2); // por debajo no se puede: va raso
    const ty = (cc) => 34 + (cc - 1) * 2.55;
    const tzF = [2.0, 1.2, 0.35];
    if (f < 0 || c < 0 || c > 2) {
      // solo da en el palo o el larguero si se desvía poco
      if (cerca && Math.random() < 0.3) {
        if (f < 0) return { fin: 'poste', ty: ty(clamp(c, 0, 2)), tz: 2.44 };
        return { fin: 'poste', ty: 34 + (c < 0 ? -3.66 : 3.66), tz: tzF[Math.max(f, 0)] };
      }
      return { fin: 'fuera', ty: c < 0 ? 34 - rnd(4.4, 6.5) : c > 2 ? 34 + rnd(4.4, 6.5) : ty(c), tz: f < 0 ? rnd(2.8, 3.6) : tzF[f] };
    }
    const esquina = c !== 1 && f !== 1;
    let para = c === 1 ? (f === 1 ? 0.85 : 0.62) : esquina ? 0.3 : 0.45;
    if (this.gkCol === c) para += 0.3; else if (Math.abs(this.gkCol - c) === 2) para -= 0.12;
    para += r * 0.25 - hab * 0.25 - (q >= 0.92 ? 0.08 : 0);
    if (op === 'potente') para -= 0.08;
    if (op === 'vaselina') para += f === 0 ? -0.15 : 0.15;
    if (t === 'falta') para += 0.1;
    if (t === 'cabezazo') para += 0.05;
    if (op === 'lejano') para += 0.15;
    para = clamp(para, 0.05, 0.95);
    const y = ty(c) + rnd(-0.5, 0.5), z = tzF[f] + rnd(-0.2, 0.2);
    return { fin: Math.random() < para ? 'parada' : 'gol', ty: y, tz: Math.max(0.15, z) };
  }

  // ---------- Resultado de la jugada ----------
  _resolver(q) {
    this.el.panel.classList.remove('visible');
    this.el.panel.innerHTML = '';
    const tipo = this.tipo, op = this.op, Y = this.yoI;
    const hab = this.cfg.yo.hab, r = (this.cfg.nivelRival ?? 70) / 100;
    const s = (h) => (hab[h] ?? 50) / 100;
    const c = new Clip();
    const yo = { ...this.pos[Y] };
    const gk = { ...this.pos[GK_R] };
    let siguiente = null, res;
    const tiro = (base, h, desdeYo = true, quien = Y, rapido = 0.42, alto = 0, t0 = 0) => {
      const p = clamp(base * (0.3 + 0.75 * q) * (0.55 + 0.8 * s(h)) * (1.3 - 0.55 * r), 0.03, 0.9);
      const gol = Math.random() < p;
      const from = desdeYo ? yo : { ...this.pos[quien] };
      const lado = Math.random() < 0.5 ? -1 : 1;
      let ty, tz, fin;
      if (desdeYo && this.apunte) ({ fin, ty, tz } = this._tiroApuntado(q, h));
      else if (gol) { ty = 34 + lado * rnd(1.8, 3.2); tz = rnd(0.2, 2.0); fin = 'gol'; }
      else {
        const x = Math.random();
        if (q > 0.45 && x < 0.6) { ty = 34 + lado * rnd(0.6, 2.6); tz = rnd(0.3, 1.6); fin = 'parada'; }
        else if (x < 0.75) { ty = 34 + lado * 3.66; tz = rnd(0.5, 2); fin = 'poste'; }
        else { ty = 34 + lado * rnd(4.4, 7); tz = rnd(0.3, 3.4); fin = 'fuera'; }
      }
      const R2 = t0 + rapido;
      c.mov(quien, t0, from.x, from.y, 'disparo').mov(quien, t0 + 0.6, from.x + 1.2, from.y, null);
      c.bal(t0, from.x + 0.5, from.y, from.z || 0);
      c.bola.push({ t: R2, x: 105.2, y: ty, z: tz, arco: alto });
      const salta = fin === 'parada' || Math.random() < 0.7;
      const dirIzq = ty < gk.y;
      c.mov(GK_R, 0, gk.x, gk.y, 'portero');
      if (salta) c.mov(GK_R, t0 + rapido * 0.35, gk.x, gk.y, dirIzq ? 'estiradaIzq' : 'estiradaDer').mov(GK_R, R2 + 0.2, gk.x - 0.3, fin === 'parada' ? ty : gk.y + (ty - gk.y) * 0.55);
      if (fin === 'gol') { c.bal(R2 + 0.25, 106.6, ty, Math.max(0, tz - 0.6)); c.bal(R2 + 1.2, 106.8, ty, 0); }
      else if (fin === 'parada') { c.bal(R2 + 0.5, 99, ty + rnd(-6, 6), 0.4); c.bal(R2 + 1.3, 96, ty + rnd(-9, 9), 0); }
      else if (fin === 'poste') { c.bal(R2 + 0.45, 99.5, 34 + (ty - 34) * 1.3, 0.6); c.bal(R2 + 1.2, 95, 34 + (ty - 34) * 1.8, 0); }
      else { c.bal(R2 + 0.6, 112, ty + (ty - 34) * 0.4, tz); }
      return { fin, t: R2 };
    };
    const celebracion = (quien, t0) => {
      const p = this.pos[quien], esq = { x: 103.5, y: p.y < 34 ? 3 : 65 };
      c.mov(quien, t0 + 0.4, esq.x - 6, (p.y + esq.y) / 2, 'celebra').mov(quien, t0 + 2.4, esq.x, esq.y, Math.random() < 0.5 ? 'rodillas' : 'celebra');
      for (const k of [5, 6, 7, 8, 9, 10].filter((k) => k !== quien).slice(0, 3)) { const q2 = this.pos[k]; c.mov(k, t0 + 0.4, q2.x, q2.y).mov(k, t0 + 2.6, esq.x - 2 - Math.random() * 2, esq.y + (esq.y < 34 ? 2 : -2) + rnd(-1, 1), 'celebra'); }
      this.focoCelebra = quien;
    };
    const perder = (quien) => {
      const d = this.defensa ?? RIVAL(3), pd = this.pos[d];
      c.mov(d, 0, pd.x, pd.y).mov(d, 0.35, yo.x + 1, yo.y, 'entradaPie').mov(d, 1.4, yo.x - 9, yo.y + rnd(-4, 4), null);
      c.mov(quien, 0, yo.x, yo.y).mov(quien, 0.45, yo.x + 0.6, yo.y, 'lamento');
      c.bal(0, yo.x + 0.4, yo.y).bal(0.4, yo.x + 0.8, yo.y).bal(1.4, yo.x - 8.5, yo.y);
    };
    if (tipo === 'disparo' || tipo === 'falta' || (tipo === 'pase' && op === 'lejano')) {
      if (op === 'pase') {
        const z = this.zonaPase;
        const comp = z ? z.comp : this.compSegundo ?? 9, p0 = this.pos[comp], pc = z ? { x: z.x, y: z.y } : p0;
        const ok = Math.random() < clamp(0.35 + 0.55 * q + 0.2 * s('pase') - 0.2 * r, 0.1, 0.95);
        c.mov(Y, 0, yo.x, yo.y, 'pase'); c.bal(0, yo.x + 0.5, yo.y).bal(0.5, pc.x, pc.y);
        c.mov(comp, 0, p0.x, p0.y).mov(comp, 0.5, pc.x, pc.y);
        this.pos[comp] = { ...this.pos[comp], x: pc.x, y: pc.y };
        if (ok) {
          const t2 = tiro(0.75, 'tiro', false, comp, 0.4, 0, 0.55); // el compañero remata al recibir
          res = t2.fin === 'gol' ? 'asistencia' : 'paseFallado';
          if (res === 'asistencia') celebracion(comp, t2.t);
        } else { c.bola = []; perder(Y); res = 'perdida'; }
      } else {
        const base = { colocado: 0.6, potente: 0.52, vaselina: 0.5, barrera: 0.34, palo: 0.26, raso: 0.3, lejano: 0.2 }[op] || 0.4;
        const t1 = tiro(base, 'tiro', true, Y, op === 'potente' ? 0.34 : op === 'vaselina' ? 0.95 : tipo === 'falta' ? 0.75 : 0.45, op === 'vaselina' ? 3.6 : tipo === 'falta' && op === 'barrera' ? 2.4 : 0);
        res = t1.fin;
        if (res === 'gol') celebracion(Y, t1.t);
        this.cam = tipo === 'falta' ? 'detras' : 'porteria';
      }
    } else if (tipo === 'cabezazo') {
      if (op === 'bajar') {
        const z = this.zonaPase;
        const comp = z ? z.comp : Y === 9 ? 8 : 9, p0 = this.pos[comp], pc = z ? { x: z.x, y: z.y } : p0;
        c.mov(comp, 0, p0.x, p0.y).mov(comp, 0.4, pc.x, pc.y);
        c.mov(Y, 0, yo.x, yo.y, 'cabezazo'); c.bal(0, this.destCab.x, this.destCab.y, 2).bal(0.4, pc.x, pc.y, 0);
        const ok = Math.random() < clamp(0.3 + 0.5 * q + 0.2 * s('pase'), 0.1, 0.9);
        if (ok && Math.random() < 0.55) { c.mov(comp, 0.45, pc.x, pc.y, 'disparo'); c.bola.push({ t: 0.85, x: 105.5, y: 34 + rnd(-2.5, 2.5), z: 0.8 }); c.bal(1.6, 106.5, 34, 0); c.mov(GK_R, 0.6, gk.x, gk.y, 'estiradaDer'); res = 'asistencia'; celebracion(comp, 0.9); }
        else { c.bal(1.1, 96, 20, 0); res = 'paseFallado'; }
      } else {
        Object.assign(yo, { x: this.destCab.x - 0.4, y: this.destCab.y, z: 2.0 });
        const t1 = tiro(op === 'primerPalo' ? 0.5 : 0.48, 'cabeza', true, Y, 0.45);
        c.tr[Y][0].pose = 'cabezazo';
        c.bola[0].z = 2.1;
        res = t1.fin;
        if (res === 'gol') celebracion(Y, t1.t);
      }
      this.cam = 'porteria';
    } else if (tipo === 'regate') {
      if (op === 'seguro') { c.mov(Y, 0, yo.x, yo.y, 'pase'); c.bal(0, yo.x + 0.5, yo.y).bal(0.6, yo.x - 12, 34); res = 'seguro'; }
      else {
        const mod = { recorte: 0, velocidad: s('fisico') * 0.2 - 0.05, amago: 0.05 }[op] || 0;
        const ok = Math.random() < clamp(0.2 + 0.55 * q + 0.3 * s(op === 'velocidad' ? 'fisico' : 'regate') - 0.25 * r + mod, 0.08, 0.93);
        const d = this.defensa, pd = this.pos[d];
        if (ok) {
          const nuevo = op === 'velocidad' ? { x: yo.x + 10, y: yo.y } : { x: yo.x + 8, y: yo.y + (34 - yo.y) * 0.45 };
          c.mov(Y, 0, yo.x, yo.y, 'regate').mov(Y, 0.5, yo.x + 2, yo.y + (op === 'velocidad' ? 0 : (34 - yo.y) * 0.15), null).mov(Y, 1.1, nuevo.x, nuevo.y);
          c.mov(d, 0, pd.x, pd.y).mov(d, 0.4, pd.x - 0.5, pd.y + (op === 'recorte' ? 1.2 : -1), q > 0.7 ? 'tropiezo' : 'encara').mov(d, 1.1, pd.x - 1, pd.y);
          c.bal(0, yo.x + 0.5, yo.y).bal(1.1, nuevo.x + 0.6, nuevo.y);
          res = 'regateOk';
          siguiente = { tipo: nuevo.x > 82 || Math.abs(nuevo.y - 34) < 18 ? 'disparo' : 'pase', desde: nuevo };
        } else { perder(Y); res = 'perdida'; }
      }
    } else if (tipo === 'pase') {
      if (op === 'seguro') { c.mov(Y, 0, yo.x, yo.y, 'pase'); c.bal(0, yo.x + 0.5, yo.y).bal(0.6, yo.x - 12, yo.y + 6); res = 'seguro'; }
      else {
        const z = this.zonaPase;
        const dest = z ? z.comp : op === 'hueco' ? (Y === 9 ? 8 : 9) : (yo.y > 34 ? 10 : 8);
        const pd = this.pos[dest];
        const ok = Math.random() < clamp((op === 'hueco' ? 0.25 : 0.5) + 0.55 * q + 0.25 * s('pase') - 0.25 * r, 0.08, 0.95);
        const llega = z ? { x: Math.min(z.x, 100), y: z.y } : op === 'hueco' ? { x: 92, y: 34 + rnd(-4, 4) } : { x: pd.x + 8, y: pd.y };
        c.mov(Y, 0, yo.x, yo.y, 'pase'); c.mov(dest, 0, pd.x, pd.y).mov(dest, 0.9, llega.x - 0.5, llega.y);
        c.bal(0, yo.x + 0.5, yo.y); c.bola.push({ t: 0.9, x: llega.x, y: llega.y, z: 0, arco: op === 'banda' ? 2 : 0.3 });
        if (ok) {
          const conv = op === 'hueco' ? 0.5 : 0.28;
          if (Math.random() < conv) {
            c.mov(dest, 1.0, llega.x, llega.y, 'disparo'); c.bola.push({ t: 1.35, x: 105.4, y: 34 + rnd(-2.8, 2.8), z: rnd(0.3, 1.6) }); c.bal(2.1, 106.6, 34, 0);
            c.mov(GK_R, 1.1, gk.x, gk.y, Math.random() < 0.5 ? 'estiradaIzq' : 'estiradaDer');
            res = 'asistencia'; celebracion(dest, 1.4);
          } else { c.mov(dest, 1.0, llega.x, llega.y, 'disparo'); c.bola.push({ t: 1.4, x: 104, y: gk.y, z: 0.8 }); c.mov(GK_R, 1.1, gk.x, gk.y, 'estiradaDer'); c.bal(2, 98, gk.y + 8, 0); res = 'pasebueno'; }
        } else {
          const ri = RIVAL(2 + Math.floor(Math.random() * 2)), pr = this.pos[ri];
          c.mov(ri, 0, pr.x, pr.y).mov(ri, 0.6, (yo.x + llega.x) / 2, (yo.y + llega.y) / 2).mov(ri, 1.5, (yo.x + llega.x) / 2 - 8, yo.y);
          c.bola = [{ t: 0, x: yo.x + 0.5, y: yo.y, z: 0 }, { t: 0.6, x: (yo.x + llega.x) / 2, y: (yo.y + llega.y) / 2, z: 0 }, { t: 1.5, x: (yo.x + llega.x) / 2 - 7.5, y: yo.y, z: 0 }];
          res = 'perdida';
        }
      }
    } else if (tipo === 'desmarque') {
      const comp = Y === 6 ? 7 : 6, pc = this.pos[comp];
      if (op === 'apoyo') { c.mov(Y, 0, yo.x, yo.y).mov(Y, 0.8, yo.x - 8, yo.y); c.bal(0, pc.x + 0.6, pc.y).bal(0.8, yo.x - 7.5, yo.y); res = 'seguro'; }
      else {
        const ok = Math.random() < clamp(0.2 + 0.6 * q + 0.25 * s('fisico') - 0.2 * r + (op === 'esperar' ? 0.05 : 0), 0.08, 0.93);
        const fin = { x: 92, y: 34 + rnd(-6, 6) };
        c.mov(comp, 0, pc.x, pc.y, 'pase'); c.bal(0, pc.x + 0.6, pc.y); c.bola.push({ t: 1.1, x: fin.x + 0.5, y: fin.y, z: 0, arco: 1.2 });
        c.mov(Y, 0, yo.x, yo.y).mov(Y, 1.1, fin.x, fin.y);
        for (const k of [1, 2, 3, 4]) { const p = this.pos[RIVAL(k)]; c.mov(RIVAL(k), 0, p.x, p.y).mov(RIVAL(k), 1.1, p.x + 4, p.y + (fin.y - p.y) * 0.2); }
        if (ok) { res = 'desmarqueOk'; siguiente = { tipo: 'disparo', desde: fin }; }
        else { res = 'fueraJuego'; }
      }
    }
    if (this.apunte) this.cam = 'detras'; // se ve desde detrás, igual que la portería en la que apuntaste
    // valoración
    const valor = { gol: [1.1, `⚽ ¡Gol de ${this.cfg.yo.nombre}!`], asistencia: [0.75, '👟 Asistencia de gol'], parada: [0.15, 'Remate a puerta: parada del portero'], poste: [0.1, '¡Al poste!'], fuera: [-0.2, 'Remate fuera'],
      perdida: [-0.35, 'Balón perdido'], paseFallado: [0.05, 'Buen pase, pero sin gol'], pasebueno: [0.25, 'Gran pase: el portero lo evita'], regateOk: [0.35, 'Regate ganado'], desmarqueOk: [0.3, 'Desmarque perfecto'],
      fueraJuego: [-0.25, 'Fuera de juego'], seguro: [0.05, 'Juego seguro'] }[res] || [0, ''];
    if (res === 'gol') { this.stats.goles++; this.marc.yo++; this._marcador(); }
    if (res === 'asistencia') { this.stats.asist++; this.marc.yo++; this._marcador(); }
    this._sumar(valor[0], valor[1]);
    this._feed(`${Math.floor(this.min)}' ${valor[1]}`, valor[0] > 0 ? 'bien' : 'mal');
    const rot = { gol: ['¡GOOOL!', 'gol'], asistencia: ['¡GOL! · Asistencia', 'gol'], parada: ['¡Paradón!', ''], poste: ['¡Al palo!', ''], fuera: ['Fuera', 'mal'], perdida: ['Balón perdido', 'mal'], fueraJuego: ['Fuera de juego', 'mal'], regateOk: ['¡Regate!', 'bien'], desmarqueOk: ['¡Solo ante el portero!', 'bien'], pasebueno: ['¡Qué pase!', 'bien'] }[res];
    this.res = res;
    this.siguiente = siguiente;
    this.clip = c;
    c.dur = Math.max(c.dur, 1.2);
    if (res === 'gol' || res === 'asistencia') c.dur = Math.max(c.dur, 4.2);
    this.tc = 0;
    this.fase = 'resultado';
    this.lento = res === 'gol' || res === 'parada' || res === 'poste';
    if (rot) setTimeout(() => this._rotulo(rot[0], rot[1], res === 'gol' || res === 'asistencia' ? 2600 : 1500), res === 'gol' || res === 'asistencia' ? 500 : 300);
    this.tCam = 0;
  }
  _finResultado() {
    this.el.escena.classList.remove('en-jugada');
    if (this.siguiente) { const s = this.siguiente; this.siguiente = null; this._empezarJugada(s.tipo, s.desde); return; }
    this.clip = null;
    this.fase = 'juego';
    this.cam = 'tv';
    this.focoCelebra = null;
    // tras la jugada, el partido sigue desde donde quedó
    this.min = Math.min(this.parte === 1 ? this.mitad : this.dur, this.min + 1);
    this.motor.bola = { ...this.bola, z: 0 };
    this.motor.reanudar(this.res);
    this.bola = this.motor.bola;
  }

  _final() {
    this.fase = 'fin';
    const gana = this.marc.yo > this.marc.el ? 'yo' : this.marc.yo < this.marc.el ? 'el' : null;
    if (gana === 'yo') this._sumar(0.3); else if (gana === 'el') this._sumar(-0.2);
    this.nota = Math.round(this.nota * 10) / 10;
    this._notaUI();
    this._estadUI();
    this._feed(`Final del partido: ${this.miEq.corto} ${this.marc.yo} - ${this.marc.el} ${this.suEq.corto}`);
    this.el.panel.innerHTML = `
      <div class="pj-dec centro">
        <div class="sutil">Final del partido</div>
        <h3 class="pj-final">${esc(this.miEq.corto)} ${this.marc.yo} - ${this.marc.el} ${esc(this.suEq.corto)}</h3>
        <div class="nota-grande ${this.nota >= 7.5 ? 'buena' : this.nota >= 5.5 ? 'media' : 'mala'}">${this.nota.toFixed(1).replace('.', ',')}</div>
        <p>${this.stats.goles ? `⚽ ${this.stats.goles} gol${this.stats.goles > 1 ? 'es' : ''} ` : ''}${this.stats.asist ? `👟 ${this.stats.asist} asistencia${this.stats.asist > 1 ? 's' : ''}` : ''}${!this.stats.goles && !this.stats.asist ? 'Sin goles ni asistencias' : ''}</p>
        ${this._tablaEstad()}
        <button class="btn primario ancho" data-fin="1">Continuar</button>
      </div>`;
    this.el.panel.classList.add('visible');
    this.cam = 'grada';
  }
  _salir() {
    const r = { nota: this.nota, goles: this.stats.goles, asist: this.stats.asist, acciones: this.stats.acciones, marcador: { ...this.marc }, gana: this.marc.yo > this.marc.el ? 'yo' : this.marc.yo < this.marc.el ? 'el' : null };
    this.destruir();
    this.alTerminar(r);
  }

  // ---------- Dibujo ----------
  _dibujar(dt) {
    if (!this.escena) return;
    const ents = [], vel = [], rumbo = [];
    for (let i = 0; i < 23; i++) {
      const p = this.pos[i], q = this.prev[i];
      const vx = (p.x - q.x) / Math.max(dt, 0.001), vy = (p.y - q.y) / Math.max(dt, 0.001);
      vel.push([vx, vy]);
      rumbo.push(Math.hypot(vx, vy) > 0.6 && !p.pose ? Math.atan2(vx, vy) : null);
      ents.push({ x: p.x, y: p.y, eq: i === ARB ? 'R' : i < 11 ? 'L' : 'V', fuera: false, caido: 0, pose: p.pose || null, poseT: p.poseT || 0 });
      q.x = p.x; q.y = p.y;
    }
    const repe = this.fase === 'juego' && this.motor.estado === 'repe';
    this.escena.actualizar({ ents, vel, rumbo, balon: this.bola, efectos: [], t: performance.now() / 1000, resaltar: repe ? [] : [this.yoI], lineaFuera: null });
    if (this.fase === 'juego' || this.fase === 'descanso') {
      // cámara de televisión que sigue el balón con suavidad (o la que pida el motor: celebración, repetición)
      const mc = this.motor.camara();
      const b = this.bola, k = Math.min(1, dt * 2.2);
      this.camP.x += (b.x - this.camP.x) * k; this.camP.y += (b.y - this.camP.y) * k;
      if (this.fase === 'descanso') this.escena.camara('grada', { arb: this.pos[ARB], balon: { x: 52.5, y: 34 }, punto: { x: 52.5, y: 34 }, A: 'L', orbita: this.orbita, resaltar: [] });
      else if (mc.tipo === 'tv') this.escena.camara('tv', { arb: this.pos[ARB], balon: this.camP, punto: this.camP, A: 'L', orbita: this.orbita, foco: this.camP, resaltar: [], porteria: 105 });
      else this.escena.camara(mc.tipo, { arb: this.pos[ARB], balon: b, punto: b, A: mc.A || 'L', orbita: this.orbita, foco: mc.foco || b, resaltar: [], porteria: 105 });
      this.escena.dibujar();
      return;
    }
    const foco = this.focoCelebra != null && this.fase === 'resultado' && this.tc > 1.2 ? this.pos[this.focoCelebra] : this.pos[this.yoI];
    let tipo = this.cam;
    if (this.fase === 'resultado' && this.focoCelebra != null && this.tc > 1.1) tipo = 'celebra';
    else if (this.fase === 'resultado' && ((this.cam === 'porteria' && this.tc > 1.6) || (this.cam === 'detras' && this.tc > 2.4))) tipo = 'tv';
    this.escena.camara(tipo, { arb: this.pos[ARB], balon: this.bola, punto: tipo === 'libre' ? foco : this.bola, A: 'L', orbita: this.orbita, foco, resaltar: [this.yoI], porteria: 105 });
    this.escena.dibujar();
  }
}
