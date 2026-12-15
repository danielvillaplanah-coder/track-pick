// Motor del partido: simulación sencilla, momentos clave, decisiones y nota.
import { rnd, rint, pick, pickW, clamp, lerp, dist, shuffle, rellenar } from './util.js';

const FORMACION = [
  [5, 34, 'POR'], [20, 10, 'DEF'], [18, 26, 'DEF'], [18, 42, 'DEF'], [20, 58, 'DEF'],
  [38, 10, 'MED'], [36, 26, 'MED'], [36, 42, 'MED'], [38, 58, 'MED'], [52, 26, 'DEL'], [52, 42, 'DEL'],
];
const IDX_ARB = 22, IDX_A1 = 23, IDX_A2 = 24;
const kf = (t, x, y, c = 0, a) => (a === undefined ? { t, x, y, c } : { t, x, y, c, a });
// Postura activa (animación) en el instante t: la última definida en los fotogramas clave
function poseEn(kfs, t) {
  let a = null, t0 = 0;
  for (const k of kfs) { if (k.t > t) break; if (k.a !== undefined) { a = k.a || null; t0 = k.t; } }
  return [a, t - t0];
}
// Añade una postura en el instante t sin cambiar la trayectoria
function conPose(kfs, t, a) {
  const p = interp(kfs, t);
  kfs.push({ t, x: p.x, y: p.y, c: p.c, a });
  kfs.sort((m, n) => m.t - n.t);
  return kfs;
}
const bk = (t, x, y, z = 0) => ({ t, x, y, c: 0, z });
// Trayectoria parabólica del balón entre dos puntos (h = altura máxima añadida)
function arco(t0, t1, x0, y0, x1, y1, z0, z1, h, n = 8) {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    out.push(bk(lerp(t0, t1, f), lerp(x0, x1, f), lerp(y0, y1, f), lerp(z0, z1, f) + 4 * h * f * (1 - f)));
  }
  return out;
}

export const OPCIONES = {
  falta: [['nada', 'Seguir (nada)'], ['ventaja', 'Ley de la ventaja'], ['falta', 'Falta'], ['amarilla', 'Falta + 🟨'], ['roja', 'Falta + 🟥']],
  penalti: [['penalti', 'Penalti'], ['nada', 'No es nada, siga'], ['simulacion', 'Simulación (🟨 al atacante)']],
  fuera: [['fuera', 'Fuera de juego'], ['legal', 'Jugada legal, siga']],
  gol: [['valido', 'Gol válido'], ['anular', 'Anular gol']],
  tangana: [['calmar', 'Calmar sin tarjetas'], ['amarillas', '🟨 a los implicados'], ['roja', '🟥 al agresor']],
  protesta: [['ignorar', 'Dejarlo pasar'], ['amarilla', '🟨 por protestar']],
  lesion: [['seguir', 'Que siga el juego'], ['parar', 'Parar el juego un momento'], ['asistencias', 'Parar y llamar a las asistencias'], ['amarilla', '🟨 por perder tiempo']],
  anadido: Array.from({ length: 10 }, (_, n) => [String(n), `${n} min`]),
  tandaRep: [['valido', 'Parada válida'], ['repetir', 'Repetir el penalti']],
  tandaLinea: [['gol', '¡Gol! Ha entrado'], ['nogol', 'No ha entrado']],
};
const POR_DEFECTO = { falta: 'nada', penalti: 'nada', fuera: 'legal', gol: 'valido', tangana: 'calmar', protesta: 'ignorar', lesion: 'parar', anadido: '3', tandaRep: 'valido', tandaLinea: 'nogol' };
export const NOMBRE_TIPO = { falta: 'Entrada', penalti: 'Jugada en el área', fuera: 'Fuera de juego', gol: 'Gol', tangana: 'Tangana', protesta: 'Protestas', lesion: 'Lesión', anadido: 'Tiempo añadido', tandaRep: 'Penalti de la tanda', tandaLinea: 'Balón en la línea' };
// Minutos que se pierden según lo que pasa (sirven para calcular el tiempo añadido correcto)
export const PERDIDA = { gol: 0.5, penalti: 0.5, tangana: 1, var: 1.5, parar: 1, asistencias: 2, amarilla: 0.5, hidratacion: 1, cambios: 1.5, perdidaTiempo: 1 };

// Qué equipo sale beneficiado por cada decisión: A = atacante, D = defensor.
const FAVORECE = {
  falta: { nada: 'D', ventaja: 'A', falta: 'A', amarilla: 'A', roja: 'A' },
  penalti: { penalti: 'A', nada: 'D', simulacion: 'D' },
  fuera: { fuera: 'D', legal: 'A' },
  gol: { valido: 'A', anular: 'D' },
  tangana: {}, protesta: {}, lesion: {}, anadido: {},
  tandaRep: { repetir: 'A', valido: 'D' }, tandaLinea: { gol: 'A', nogol: 'D' },
};

// Puntuación de cada decisión (0 a 1) según lo que pasó de verdad.
function tablaPuntos(m) {
  const v = m.verdad;
  switch (m.tipo) {
    case 'falta': {
      const vp = m.ventajaPosible;
      const T = {
        nada: { nada: 1, ventaja: 0.5, falta: 0, amarilla: 0, roja: 0 },
        falta: vp ? { ventaja: 1, falta: 0.6, nada: 0.1, amarilla: 0.3, roja: 0 } : { falta: 1, ventaja: 0.4, nada: 0.1, amarilla: 0.4, roja: 0 },
        amarilla: vp ? { amarilla: 1, ventaja: 0.6, falta: 0.4, roja: 0.2, nada: 0 } : { amarilla: 1, falta: 0.3, ventaja: 0.2, roja: 0.2, nada: 0 },
        roja: { roja: 1, amarilla: 0.3, falta: 0.1, ventaja: 0, nada: 0 },
      };
      return T[v];
    }
    case 'penalti': return {
      penalti: { penalti: 1, nada: 0, simulacion: 0 },
      nada: { nada: 1, simulacion: 0.3, penalti: 0 },
      simulacion: { simulacion: 1, nada: 0.6, penalti: 0 },
    }[v];
    case 'fuera': return v === 'fuera' ? { fuera: 1, legal: 0 } : { legal: 1, fuera: 0 };
    case 'gol': return v === 'valido' ? { valido: 1, anular: 0 } : { anular: 1, valido: 0 };
    case 'tangana': return {
      leve: { calmar: 1, amarillas: 0.5, roja: 0 },
      amarillas: { amarillas: 1, calmar: 0.2, roja: 0.2 },
      agresion: { roja: 1, amarillas: 0.3, calmar: 0 },
    }[v];
    case 'protesta': return v === 'insulto' ? { amarilla: 1, ignorar: 0.1 } : { ignorar: 1, amarilla: 0.4 };
    case 'lesion': return {
      cabeza: { asistencias: 1, parar: 0.5, seguir: 0, amarilla: 0 },
      grave: { asistencias: 1, parar: 0.6, seguir: 0, amarilla: 0 },
      leve: { parar: 1, asistencias: 0.6, seguir: 0.4, amarilla: 0 },
      teatro: { amarilla: 1, seguir: 0.8, parar: 0.2, asistencias: 0.1 },
    }[v];
    case 'tandaRep': return v === 'repetir' ? { repetir: 1, valido: 0 } : { valido: 1, repetir: 0 };
    case 'tandaLinea': return v === 'gol' ? { gol: 1, nogol: 0 } : { nogol: 1, gol: 0 };
    case 'anadido': {
      const T = {};
      for (const [id] of OPCIONES.anadido) { const d = Math.abs(+id - m.correcto); T[id] = d === 0 ? 1 : d === 1 ? 0.6 : d === 2 ? 0.25 : 0; }
      return T;
    }
  }
}

const TRATOS = {
  penalti_local: { tipo: 'penalti', A: 'L', decision: 'penalti', verdad: () => pickW({ nada: 5, simulacion: 3, penalti: 2 }) },
  roja_visitante: { tipo: 'falta', A: 'L', decision: 'roja', verdad: () => pickW({ falta: 5, amarilla: 4, roja: 1 }) },
  anular_gol_visitante: { tipo: 'gol', A: 'V', decision: 'anular', verdad: () => pickW({ valido: 8, mano: 1, falta_ataque: 1 }) },
  gol_local: { tipo: 'gol', A: 'L', decision: 'valido', verdad: () => pickW({ mano: 3, falta_ataque: 3, fuera_previo: 3, valido: 1 }) },
  fuera_visitante: { tipo: 'fuera', A: 'V', decision: 'fuera', verdad: () => pickW({ legal: 4, fuera: 1 }) },
};

export class Partido {
  /**
   * cfg: { local, visitante (equipos del JSON), factores: { clima, importancia, cesped, horario }, textos (momentos.json), trato (peticion | null), arbitro }
   */
  constructor(cfg, eventos = {}) {
    this.cfg = cfg;
    this.on = { aviso: () => {}, decision: () => {}, fin: () => {}, ...eventos };
    this.equipos = { L: cfg.local, V: cfg.visitante };
    this.min = 0;
    this.reloj = 0;
    this.velMin = 90 / 80; // 90 minutos en ~80 segundos de juego
    this.anadido = null;   // tiempo añadido de la 2.ª parte (lo decide el árbitro)
    this.anadido1 = null;  // tiempo añadido de la 1.ª parte
    this.anadido3 = null;  // tiempo añadido de la prórroga (solo en copa)
    this.parte = 1;        // 1 y 2 = partes; 3 = prórroga
    this.perdido = { 1: [], 2: [], 3: [] };
    this.copa = cfg.copa || null;        // { ronda, final }: con empate hay prórroga y penaltis
    this.estilo = cfg.estilo || {};      // forma de jugar del país
    this.enTanda = false;
    this.tanda = null;
    this.hitos = {};
    this.enVar = false;
    this.var = cfg.var ? { nivel: cfg.var.nivel ?? 30 } : null;
    this.marcador = { L: 0, V: 0 };
    this.goles = [];
    const cf = cfg.factores || {};
    this.climaF = { soleado: 1, nublado: 0.9, lluvia: 1.1, calor: 1.35 }[cf.clima] || 1;
    // Modificadores de la carrera (habilidades, cansancio, reputación, categoría)
    this.mods = { autoridad: 70, fisico: 1, drenaje: 1, claridad: 0, tiempo: 0, perdida: 1, tensionMult: 1, tension: 0, menosTanganas: 0, ...(cfg.mods || {}) };
    const M = this.mods;
    this.resentido = cf.resentido || []; // equipos que creen que les perjudicaste
    const extraCopa = this.copa ? (this.copa.final ? 20 : 6) : 0;
    this.tensionBase = clamp((cf.importancia === 'derbi' ? 55 : 35) + M.tension + (cf.decisivo ? 10 : 0) + this.resentido.length * 6 + (this.estilo.tension || 0) + extraCopa, 10, 92);
    if (this.resentido.length) M.autoridad -= 5 * this.resentido.length;
    this.ind = { autoridad: clamp(M.autoridad, 20, 100), fisico: clamp(M.fisico, 0.3, 1), tension: clamp(this.tensionBase + (cf.tensionExtra || 0), 0, 100) };
    this.estado = 'juego';
    this.historial = [];
    this.efectos = [];
    this.avisos = [];
    this.trato = cfg.trato ? { ...TRATOS[cfg.trato], peticion: cfg.trato } : null;
    this._crearEntidades();
    this._planificar();
    this.posesion = 'L';
    this.balon = { x: 52.5, y: 34, dueno: this.ents[10].i, vuelo: null, timer: 1 };
  }

  // ---------- Montaje ----------
  // Si las camisetas se parecen, el visitante usa una segunda equipación
  _equipaciones() {
    const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const dif = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    const luz = (h) => rgb(h).reduce((s, v) => s + v, 0) / 3;
    const casa = this.equipos.L.colores[0];
    const vale = (c) => dif(c, casa) > 140 && luz(c) > 55; // distinto del local y no negro como el árbitro
    const v = this.equipos.V.colores;
    const opciones = [v, [v[1], v[0]], ['#f28c28', '#151515'], ['#19b3a6', '#f4f4f2'], ['#6c3fd1', '#f4f4f2']];
    this.kit = { L: this.equipos.L.colores, V: opciones.find((o) => vale(o[0])) || opciones[2] };
  }

  _crearEntidades() {
    this.ents = [];
    this._equipaciones();
    for (const eq of ['L', 'V']) {
      const equipo = this.equipos[eq];
      const usados = new Set();
      for (const [fx, fy, pos] of FORMACION) {
        const j = equipo.jugadores.find((p) => p.pos === pos && !usados.has(p)) || equipo.jugadores.find((p) => !usados.has(p));
        usados.add(j);
        const bx = eq === 'L' ? fx : 105 - fx, by = eq === 'L' ? fy : 68 - fy;
        this.ents.push({
          i: this.ents.length, eq, jug: j, num: j.dorsal, pos, bx, by, x: bx, y: by,
          caido: 0, fuera: false, amarillas: 0, bandera: 0,
          color: this.kit[eq][0], color2: this.kit[eq][1],
        });
      }
    }
    this.ents.push({ i: IDX_ARB, eq: 'R', x: 45, y: 40, caido: 0, fuera: false });
    this.ents.push({ i: IDX_A1, eq: 'A', x: 70, y: -1.6, caido: 0, fuera: false, bandera: 0 });
    this.ents.push({ i: IDX_A2, eq: 'A', x: 35, y: 69.6, caido: 0, fuera: false, bandera: 0 });
    this.meta = this.ents.map((e) => ({ i: e.i, eq: e.eq, num: e.num, color: e.color, color2: e.color2 }));
  }

  _planificar() {
    const lluvia = this.cfg.factores?.clima === 'lluvia';
    const base = ['falta', 'falta', 'falta', 'penalti', 'fuera', 'fuera', 'gol', 'lesion', Math.random() < this.mods.menosTanganas ? 'falta' : 'tangana', lluvia ? 'falta' : pick(['falta', 'penalti', 'gol', 'fuera'])];
    // en países de ambiente caliente hay alguna tangana más
    if (this.estilo.tanganas && Math.random() < this.estilo.tanganas * (1 - this.mods.menosTanganas * 0.6)) base.push('tangana');
    const tipos = shuffle(base);
    if (this.trato && !tipos.includes(this.trato.tipo)) tipos[0] = this.trato.tipo;
    const n = tipos.length, w = (86 - 4) / n;
    const nivL = this.equipos.L.nivel || 75, nivV = this.equipos.V.nivel || 75;
    const pL = clamp(0.55 + (nivL - nivV) / 100, 0.3, 0.8);
    this.pL = pL;
    this.cola = tipos.map((tipo, k) => {
      const A = Math.random() < pL ? 'L' : 'V';
      return this._nuevoMomento(tipo, A, 4 + k * w + rnd(0, w - 3));
    });
    // el teatro para perder tiempo llega al final
    for (const m of this.cola) if (m.tipo === 'lesion' && m.verdad === 'teatro') m.min = Math.max(m.min, rnd(74, 84));
    this.cola.sort((a, b) => a.min - b.min);
    if (this.trato) {
      const cand = this.cola.filter((m) => m.tipo === this.trato.tipo);
      const m = pick(cand.filter((c) => c.min > 15)) || cand[0];
      m.A = this.trato.A; m.D = m.A === 'L' ? 'V' : 'L';
      m.verdad = this.trato.verdad();
      if (m.tipo === 'falta') m.ventajaPosible = false;
      m.trato = true;
    }
    // Goles "limpios" que no requieren decisión
    this.golesLibres = [];
    const nl = pickW({ 0: 3, 1: 4, 2: 2 }) | 0;
    for (let k = 0; k < nl; k++) this.golesLibres.push({ min: rnd(8, 85), eq: Math.random() < pL ? 'L' : 'V' });
  }

  _nuevoMomento(tipo, A, min) {
    const m = { id: Math.random().toString(36).slice(2, 8), tipo, A, D: A === 'L' ? 'V' : 'L', min, trato: false };
    const PESOS = {
      falta: { nada: 25, falta: 35, amarilla: 28, roja: 12 },
      penalti: { penalti: 45, nada: 35, simulacion: 20 },
      fuera: { fuera: 1, legal: 1 },
      gol: { valido: 50, mano: 15, falta_ataque: 15, fuera_previo: 20 },
      tangana: { leve: 40, amarillas: 40, agresion: 20 },
      protesta: { queja: 50, insulto: 50 },
      lesion: { cabeza: 20, grave: 20, leve: 30, teatro: 30 },
      tandaRep: { valido: 55, repetir: 45 },
      tandaLinea: { gol: 50, nogol: 50 },
    };
    // cada país cambia la frecuencia de lo que pasa de verdad (más simulaciones, más protestas…)
    const pesos = { ...PESOS[tipo], ...(this.estilo.pesos?.[tipo] || {}) };
    if (tipo === 'falta' && this.cfg.factores?.clima === 'lluvia') pesos.nada += 10; // con lluvia, más resbalones sin falta
    m.verdad = pickW(pesos);
    m.ventajaPosible = tipo === 'falta' && (m.verdad === 'falta' || m.verdad === 'amarilla') && Math.random() < (this.estilo.ventaja ?? 0.45);
    return m;
  }

  // ---------- Utilidades de posición ----------
  X(eq, u) { return eq === 'L' ? u : 105 - u; } // u = metros hacia la portería que ataca eq
  U(eq, x) { return eq === 'L' ? x : 105 - x; }
  jugadores(eq) { return this.ents.filter((e) => e.eq === eq && !e.fuera); }
  portero(eq) { return this.ents.find((e) => e.eq === eq && e.pos === 'POR'); }
  _elegir(eq, posiciones, excluir = []) {
    const ex = new Set(excluir);
    let c = this.jugadores(eq).filter((e) => posiciones.includes(e.pos) && !ex.has(e.i));
    if (!c.length) c = this.jugadores(eq).filter((e) => e.pos !== 'POR' && !ex.has(e.i));
    return pick(c).i;
  }
  nombreJ(i) {
    const e = this.ents[i];
    const ap = e.jug.nombre.split(' ').slice(-1)[0];
    return `${ap} (${this.equipos[e.eq].corto}, ${e.num})`;
  }
  segundoUltimo(eqDef) {
    // eqDef defiende la portería del lado contrario al que ataca
    const atac = eqDef === 'L' ? 'V' : 'L';
    const d = this.jugadores(eqDef).map((e) => this.U(atac, e.x)).sort((a, b) => b - a);
    return this.X(atac, d[1] ?? d[0] ?? 52.5);
  }

  // ---------- Bucle ----------
  update(dt) {
    dt = Math.min(dt, 0.05);
    for (const ef of this.efectos) ef.edad += dt;
    this.efectos = this.efectos.filter((ef) => ef.edad < ef.dur);
    switch (this.estado) {
      case 'juego': return this._updJuego(dt);
      case 'intro':
        this.tIntro -= dt;
        if (this.tIntro <= 0) this.estado = 'jugada';
        return;
      case 'jugada': return this._updJugada(dt);
      case 'decision':
        this.restante -= dt;
        if (this.restante <= 0) this.decidir(null);
        return;
      case 'repeticion':
        this.rt += dt * 0.55;
        this.restante -= dt;
        if (this.rt >= this.actual.guion.dur) this.estado = 'decision';
        if (this.restante <= 0) this.decidir(null);
        return;
      case 'pausa':
        this.tPausa -= dt;
        if (this.tPausa <= 0) this._reanudar();
        return;
    }
  }

  _updJuego(dt) {
    this.reloj += dt;
    const antes = this.min;
    this.min += dt * this.velMin;
    const dm = this.min - antes;
    this.ind.fisico = clamp(this.ind.fisico - dm * 0.0055 * this.climaF * this.mods.drenaje * (this.parte === 3 ? 1.5 : 1), 0, 1);
    // la tensión tiende a su nivel base; sube si hay poca autoridad
    const objetivo = this.tensionBase + (this.ind.autoridad < 35 ? 20 : 0) + this.min * 0.1;
    this.ind.tension = clamp(this.ind.tension + (objetivo - this.ind.tension) * dm * 0.03, 0, 100);
    this._jugarLibre(dt);
    this._moverTodos(dt, null);
    if (this._sucesos()) return;
    if (this.parte === 1 && this.min >= 45) {
      if (this.anadido1 == null) { this._abrirAnadido(1); return; }
      if (this.min >= 45 + this.anadido1) {
        this.parte = 2; this.min = 45;
        this.ind.fisico = clamp(this.ind.fisico + 0.12, 0, 1);
        this.on.aviso('Descanso. Recuperas algo de aire en el vestuario.', 'info');
        this.tPausa = 1.6; this.estado = 'pausa';
        return;
      }
    }
    if (this.parte === 2 && this.min >= 90 && this.anadido == null) { this._abrirAnadido(2); return; }
    const gl = this.golesLibres.find((g) => !g.hecho && this.min >= g.min);
    if (gl) {
      gl.hecho = true;
      this._marcarGol(gl.eq, null, 'jugada limpia');
    }
    const prox = this.cola[0];
    if (prox && this.min >= prox.min) {
      this.cola.shift();
      this._iniciarJugada(prox);
      return;
    }
    if (this.parte === 2 && this.anadido != null && this.min >= 90 + this.anadido && !this.cola.length) {
      if (this.copa && this.marcador.L === this.marcador.V) return this._empezarProrroga();
      return this._terminar();
    }
    if (this.parte === 3) {
      if (this.min >= 120 && this.anadido3 == null) { this._abrirAnadido(3); return; }
      if (this.anadido3 != null && this.min >= 120 + this.anadido3 && !this.cola.length) {
        if (this.marcador.L === this.marcador.V) return this._empezarTanda();
        return this._terminar();
      }
    }
  }

  _terminar() {
    this.estado = 'fin';
    this.on.fin(this.resumen());
  }

  // ---------- Copa: prórroga y tanda de penaltis ----------
  _empezarProrroga() {
    this.parte = 3; this.min = 90; this.prorroga = true;
    this.ind.fisico = clamp(this.ind.fisico + 0.05, 0, 1);
    this.ind.tension = clamp(this.ind.tension + 8, 0, 100);
    const tipos = ['falta', pick(['falta', 'penalti', 'tangana', 'gol', 'fuera'])];
    tipos.forEach((t, k) => this.cola.push(this._nuevoMomento(t, Math.random() < this.pL ? 'L' : 'V', 93 + k * 13 + rnd(0, 9))));
    if (Math.random() < 0.35) this.golesLibres.push({ min: rnd(95, 117), eq: Math.random() < this.pL ? 'L' : 'V' });
    this.on.aviso('⏱️ ¡Empate! Hay prórroga: 30 minutos más con las piernas cansadas.', 'info');
    this.tPausa = 1.8; this.estado = 'pausa';
  }

  _empezarTanda() {
    this.enTanda = true;
    const primero = Math.random() < 0.5 ? 'L' : 'V';
    // dos de los primeros lanzamientos traerán una decisión polémica
    this.tanda = { primero, tiros: [], marc: { L: 0, V: 0 }, dec: new Set(shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 2)) };
    // los jugadores esperan en el círculo central; los porteros, en la portería
    for (const e of this.ents) {
      if (e.eq !== 'L' && e.eq !== 'V' || e.fuera) continue;
      if (e.pos === 'POR') { e.x = e.eq === 'L' ? 96 : 100; e.y = e.eq === 'L' ? 20 : 48; continue; }
      const a = (e.i / 22) * Math.PI * 2;
      e.x = 52.5 + Math.cos(a) * 7; e.y = 34 + Math.sin(a) * 7;
    }
    this.balon.dueno = null; this.balon.vuelo = null; this.balon.x = 94; this.balon.y = 34;
    this.on.aviso(`🥅 ¡Tanda de penaltis! Empieza tirando ${this.equipos[primero].corto}.`, 'info');
    this.tPausa = 2; this.estado = 'pausa';
  }

  _tandaDecidida() {
    const T = this.tanda, n = (eq) => T.tiros.filter((t) => t.eq === eq).length;
    const kL = n('L'), kV = n('V');
    if (kL <= 5 && kV <= 5 && T.tiros.length <= 10) {
      if (T.marc.L + (5 - kL) < T.marc.V || T.marc.V + (5 - kV) < T.marc.L) return true;
      if (T.tiros.length < 10) return false;
    }
    return kL === kV && T.marc.L !== T.marc.V;
  }

  _siguienteTiro() {
    const T = this.tanda;
    if (this._tandaDecidida()) {
      const g = T.marc.L > T.marc.V ? 'L' : 'V';
      this.on.aviso(`🏆 ¡${this.equipos[g].corto} gana en los penaltis (${T.marc.L}-${T.marc.V})!`, 'gol');
      return this._terminar();
    }
    const k = T.tiros.length, eq = k % 2 === 0 ? T.primero : (T.primero === 'L' ? 'V' : 'L');
    if (T.dec.has(k)) {
      const m = this._nuevoMomento(Math.random() < 0.5 ? 'tandaRep' : 'tandaLinea', eq, this.min);
      this._iniciarJugada(m);
      return;
    }
    const tirador = pick(this.jugadores(eq).filter((e) => e.pos !== 'POR')) || this.ents[eq === 'L' ? 10 : 21];
    this._tiro(eq, Math.random() < 0.75, tirador.i);
    this.tPausa = 1.1; this.estado = 'pausa';
  }

  _tiro(eq, gol, autor, nota = '') {
    const T = this.tanda;
    T.tiros.push({ eq, gol });
    if (gol) T.marc[eq]++;
    const nom = autor != null ? this.ents[autor].jug.nombre.split(' ').slice(-1)[0] : this.equipos[eq].corto;
    this.on.aviso(`🥅 ${nom} (${this.equipos[eq].corto}): ${gol ? '¡gol!' : '¡falla!'}${nota} · Penaltis ${T.marc.L}-${T.marc.V}`, gol ? 'gol' : 'info');
  }

  // Minuto que marca el reloj (con el añadido: 45+2, 90+3…)
  etiquetaMin() {
    const mm = Math.floor(this.min);
    const extra = (base, a) => { const k = Math.min(a ?? 0, mm - base + 1); return k > 0 ? `${base}+${k}` : String(base); };
    if (this.parte === 1 && mm >= 45) return extra(45, this.anadido1);
    if (this.parte === 2 && mm >= 90) return extra(90, this.anadido);
    if (this.parte === 3 && mm >= 120) return extra(120, this.anadido3);
    return String(mm + 1);
  }

  _perder(motivo, minutos) { this.perdido[this.parte].push({ motivo, minutos }); }

  // Pausas que paran el reloj: hidratación, cambios, pérdidas de tiempo
  _sucesos() {
    const H = this.hitos, calor = this.cfg.factores?.clima === 'calor';
    if (calor && !H.hid1 && this.parte === 1 && this.min >= 25) { H.hid1 = true; return this._pausaHid(); }
    if (calor && !H.hid2 && this.parte === 2 && this.min >= 70) { H.hid2 = true; return this._pausaHid(); }
    if (!H.cambios && this.parte === 2 && this.min >= 63) {
      H.cambios = true; this._perder('Cambios de jugadores', PERDIDA.cambios);
      this.on.aviso('🔁 Cambios en los dos equipos.', 'info');
    }
    if (!H.pierde && this.parte === 2 && this.min >= 80 && this.marcador.L !== this.marcador.V) {
      H.pierde = true;
      const gana = this.marcador.L > this.marcador.V ? 'L' : 'V';
      this._perder(`Pérdidas de tiempo de ${this.equipos[gana].corto}`, PERDIDA.perdidaTiempo);
      this.on.aviso(`⏳ ${this.equipos[gana].corto} tarda una eternidad en cada saque.`, 'info');
    }
    return false;
  }
  _pausaHid() {
    this._perder('Pausa de hidratación', PERDIDA.hidratacion);
    this.ind.fisico = clamp(this.ind.fisico + 0.05, 0, 1);
    this.on.aviso('💧 Pausa de hidratación por el calor.', 'info');
    this.tPausa = 1.2; this.estado = 'pausa';
    return true;
  }

  _jugarLibre(dt) {
    const b = this.balon;
    b.z = 0;
    if (b.vuelo) {
      const d = Math.hypot(b.vuelo.x - b.x, b.vuelo.y - b.y), paso = 22 * dt;
      if (d <= paso) {
        b.x = b.vuelo.x; b.y = b.vuelo.y;
        b.dueno = b.vuelo.receptor; b.vuelo = null; b.timer = rnd(0.7, 2);
        this.posesion = this.ents[b.dueno].eq;
      } else {
        b.x += (b.vuelo.x - b.x) / d * paso; b.y += (b.vuelo.y - b.y) / d * paso;
      }
    } else {
      let o = this.ents[b.dueno];
      if (!o || o.fuera) { o = pick(this.jugadores(this.posesion)); b.dueno = o.i; }
      const dir = o.eq === 'L' ? 1 : -1;
      o.x = clamp(o.x + dir * 2.4 * dt, 1, 104);
      b.x = o.x + dir * 0.9; b.y = o.y;
      b.timer -= dt;
      if (b.timer <= 0) this._pasar(o);
    }
  }

  _pasar(o) {
    const b = this.balon, rival = o.eq === 'L' ? 'V' : 'L';
    let rec;
    if (this.U(o.eq, o.x) > 86) rec = this.portero(rival); // tiro: lo atrapa el portero
    else {
      const comp = this.jugadores(o.eq).filter((e) => e.i !== o.i && e.pos !== 'POR');
      const pesos = comp.map((e) => {
        const d = dist(e, o);
        if (d < 5 || d > 36) return 0.05;
        return 1 + Math.max(0, this.U(o.eq, e.x) - this.U(o.eq, o.x)) / 8;
      });
      let r = Math.random() * pesos.reduce((s, v) => s + v, 0);
      rec = comp[comp.length - 1];
      for (let k = 0; k < comp.length; k++) { if ((r -= pesos[k]) <= 0) { rec = comp[k]; break; } }
      if (Math.random() < 0.2) {
        const mx = (o.x + rec.x) / 2, my = (o.y + rec.y) / 2;
        rec = this.jugadores(rival).filter((e) => e.pos !== 'POR').sort((a, c) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(c.x - mx, c.y - my))[0];
      }
    }
    b.vuelo = { x: rec.x, y: rec.y, receptor: rec.i };
    b.dueno = null;
  }

  _objetivo(e) {
    const b = this.balon, dir = e.eq === 'L' ? 1 : -1;
    let sx = (b.x - 52.5) * 0.6 + (e.eq === this.posesion ? 6 : -4) * dir;
    if (e.pos === 'POR') sx = clamp((b.x - 52.5) * 0.06, -3, 3);
    let x = e.bx + sx + Math.sin(this.reloj * 0.7 + e.i) * 1.4;
    let y = e.by + (b.y - 34) * (e.pos === 'POR' ? 0.08 : 0.3) + Math.cos(this.reloj * 0.5 + e.i * 1.7) * 1.4;
    return [clamp(x, 1, 104), clamp(y, 1, 67)];
  }

  _mover(e, tx, ty, vmax, dt) {
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    const v = Math.min(vmax, d * 1.8) * dt;
    e.x += dx / d * Math.min(v, d); e.y += dy / d * Math.min(v, d);
  }

  _moverTodos(dt, actores) {
    const b = this.balon;
    let presion = null;
    if (!actores && b.dueno != null) {
      const rival = this.posesion === 'L' ? 'V' : 'L';
      presion = this.jugadores(rival).filter((e) => e.pos !== 'POR').sort((a, c) => dist(a, b) - dist(c, b))[0];
    }
    for (const e of this.ents) {
      if (e.fuera || e.eq === 'R' || e.eq === 'A') continue;
      if (actores && actores.has(e.i)) continue;
      if (actores && this.actual?.guion?.quietos) continue;
      if (!actores && (e.i === b.dueno)) continue;
      if (!actores && b.vuelo && e.i === b.vuelo.receptor) { this._mover(e, b.vuelo.x, b.vuelo.y, 6, dt); continue; }
      if (presion && e.i === presion.i) { this._mover(e, b.x, b.y, 5, dt); continue; }
      const [tx, ty] = this._objetivo(e);
      this._mover(e, tx, ty, 4.5, dt);
    }
    if (!actores) {
      // árbitro: diagonal respecto al balón; corre peor si está cansado
      const r = this.ents[IDX_ARB], dir = this.posesion === 'L' ? 1 : -1;
      const tx = clamp(b.x - dir * 9, 3, 102), ty = clamp(b.y + (b.y < 34 ? 11 : -11), 4, 64);
      this._mover(r, tx, ty, 2 + 5 * this.ind.fisico, dt);
    }
    this._colocarAsistentes();
  }

  _colocarAsistentes() {
    const a1 = this.ents[IDX_A1], a2 = this.ents[IDX_A2];
    a1.x = clamp(Math.max(this.segundoUltimo('V'), this.balon.x), 52.5, 104); a1.y = -1.6;
    a2.x = clamp(Math.min(this.segundoUltimo('L'), this.balon.x), 1, 52.5); a2.y = 69.6;
  }
  asistenteDe(A) { return A === 'L' ? IDX_A1 : IDX_A2; }

  // ---------- Momentos clave ----------
  _iniciarJugada(m) {
    this.actual = m;
    const g = this['_g_' + m.tipo](m);
    m.guion = g;
    m.frames = [];
    m.minuto = this.enTanda ? 'Penaltis' : this.etiquetaMin();
    // Recolocar la escena
    for (const e of this.ents) { e.caido = 0; e.bandera = 0; e.pose = null; e.poseT = 0; }
    this.balon.vuelo = null; this.balon.dueno = null;
    this.balon.x = g.balon[0].x; this.balon.y = g.balon[0].y;
    this.posesion = m.A;
    for (const e of this.ents) {
      if (e.fuera || e.eq === 'R' || e.eq === 'A') continue;
      if (g.actores.has(e.i)) { const k = g.actores.get(e.i)[0]; e.x = k.x; e.y = k.y; }
      else if (g.quietos) { /* se quedan donde están (tanda de penaltis) */ }
      else { const [tx, ty] = this._objetivo(e); e.x = tx; e.y = ty; }
    }
    this._restringir(g, 0);
    // Árbitro: más lejos cuanto peor está físicamente
    const r = this.ents[IDX_ARB];
    const dRef = 7 + (1 - this.ind.fisico) * 22 + rnd(0, 6);
    if (m.tipo !== 'protesta') {
      const ang = Math.atan2(34 - g.punto.y, 52.5 - g.punto.x) + rnd(-0.7, 0.7);
      r.x = clamp(g.punto.x + Math.cos(ang) * dRef, 2, 103);
      r.y = clamp(g.punto.y + Math.sin(ang) * dRef, 2, 66);
    }
    const dReal = Math.hypot(r.x - g.punto.x, r.y - g.punto.y);
    const lluvia = this.cfg.factores?.clima === 'lluvia';
    m.claridad = clamp(0.25 + 0.45 * this.ind.fisico + 0.3 * clamp(1 - (dReal - 8) / 30, 0, 1) - (lluvia ? 0.1 : 0) + this.mods.claridad, 0.1, 0.97);
    m.distancia = Math.round(dReal);
    this._colocarAsistentes();
    this.tj = 0;
    this.evIdx = 0;
    this.estado = 'intro';
    this.tIntro = 0.9;
  }

  _restringir(g, t) {
    const R = g.restringir;
    if (!R || t > R.hasta) return;
    const A = this.actual.A, D = this.actual.D;
    for (const e of this.ents) {
      if (e.fuera || g.actores.has(e.i) || e.pos === 'POR') continue;
      if (e.eq === D && this.U(A, e.x) > R.uMaxD) e.x = this.X(A, R.uMaxD - rnd(0, 2));
      if (e.eq === A && this.U(A, e.x) > R.uMaxA) e.x = this.X(A, R.uMaxA - rnd(0, 2));
    }
  }

  _updJugada(dt) {
    const m = this.actual, g = m.guion;
    this.tj += dt;
    const t = this.tj;
    for (const [i, kfs] of g.actores) {
      const p = interp(kfs, t); const e = this.ents[i];
      e.x = p.x; e.y = p.y; e.caido = p.c;
      [e.pose, e.poseT] = poseEn(kfs, t);
    }
    const bp = interp(g.balon, t);
    this.balon.x = bp.x; this.balon.y = bp.y; this.balon.z = bp.z || 0;
    while (this.evIdx < g.eventos.length && g.eventos[this.evIdx].t <= t) {
      const ev = g.eventos[this.evIdx++];
      if (ev.tipo === 'bandera') this.ents[ev.asis].bandera = ev.valor ? 1 : 0;
      else this.efectos.push({ edad: 0, dur: ev.dur || 0.9, ...ev });
    }
    this._moverTodos(dt, g.actores);
    this._restringir(g, t);
    m.frames.push(this._capturar(t));
    if (t >= g.dur) this._abrirDecision();
  }

  _capturar(t) {
    return {
      t,
      p: this.ents.map((e) => [e.x, e.y, e.caido ? 1 : 0, e.fuera ? 1 : 0, e.bandera ? 1 : 0, e.pose || null, e.poseT || 0]),
      b: [this.balon.x, this.balon.y, this.balon.z || 0],
      ef: this.efectos.map((ef) => ({ ...ef })),
    };
  }

  _abrirDecision() {
    const m = this.actual, T = this.cfg.textos[m.tipo];
    const vars = {
      atk: m.guion.inv.atk != null ? this.nombreJ(m.guion.inv.atk) : '',
      def: m.guion.inv.def != null ? this.nombreJ(m.guion.inv.def) : '',
      agresor: m.guion.inv.agresor != null ? this.nombreJ(m.guion.inv.agresor) : '',
      victima: m.guion.inv.victima != null ? this.nombreJ(m.guion.inv.victima) : '',
    };
    const claro = Math.random() < m.claridad;
    m.vistoClaro = claro;
    const lista = claro ? T.claro[m.verdad] : T.dudoso;
    m.textos = [rellenar(pick(lista), vars)];
    if (m.tipo === 'falta' && m.ventajaPosible) m.textos.push(rellenar(T.ventaja, vars));
    if (m.tipo === 'fuera') m.textos.push(T.pista);
    if (m.bandera != null) m.textos.push(m.bandera ? '🚩 El asistente levanta la bandera.' : 'El asistente no señala nada.');
    m.textosVars = vars;
    m.opciones = OPCIONES[m.tipo];
    const tiempo = clamp(24 - this.ind.tension * 0.1 + this.mods.tiempo, 9, 30);
    this.restante = tiempo; this.tiempoTotal = tiempo;
    this.estado = 'decision';
    this.on.decision(m);
  }

  verRepeticion() {
    if (this.estado !== 'decision' || !this.actual.guion) return;
    this.rt = 0; this.estado = 'repeticion';
  }

  decidir(op) {
    if (this.estado !== 'decision' && this.estado !== 'repeticion') return;
    const m = this.actual;
    if (this.enVar) return this._cerrarVar(op);
    const tarde = op == null;
    if (tarde) op = POR_DEFECTO[m.tipo];
    m.tarde = tarde;
    if (m.tipo === 'anadido') return this._cerrarAnadido(m, op);
    // ¿Te llama el VAR? Solo en goles, penaltis, fueras de juego y rojas
    if (this.var && this._revisable(m, op)) {
      const error = (tablaPuntos(m)[op] ?? 0) < 0.4, n = this.var.nivel;
      if (Math.random() < (error ? 0.6 + n * 0.003 : 0.08 - n * 0.0006)) return this._abrirVar(m, op, error);
    }
    this._resolver(m, op);
  }

  _revisable(m, op) {
    if (m.tipo === 'falta') return op === 'roja' || m.verdad === 'roja';
    return ['penalti', 'gol', 'fuera', 'tandaRep', 'tandaLinea'].includes(m.tipo);
  }

  _abrirVar(m, op, acertada) {
    const tabla = tablaPuntos(m);
    const orden = Object.entries(tabla).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    // si el VAR acierta propone lo correcto; si se equivoca, propone algo erróneo
    const propuesta = acertada ? orden[0] : pick(orden.filter((o) => o !== op && tabla[o] < 0.4)) || orden[orden.length - 1];
    m.var = { inicial: op, acertada, propuesta };
    const T = this.cfg.textos[m.tipo];
    const claro = Math.random() < 0.55 + this.var.nivel / 250;
    m.textosVar = [claro ? rellenar(pick(T.claro[m.verdad]), m.textosVars || {}) : 'Las cámaras no dan una imagen concluyente desde ningún ángulo. Tendrás que juzgar tú.'];
    this._perder('Revisión del VAR', PERDIDA.var);
    this.enVar = true;
    this.restante = this.tiempoTotal = 18 + this.var.nivel / 10;
    this.estado = 'decision';
    this.on.aviso('📺 El VAR te llama al monitor.', 'info');
    this.on.var(m);
  }

  _cerrarVar(op) {
    const m = this.actual;
    this.enVar = false;
    if (op == null) op = m.var.inicial;
    this._resolver(m, op);
  }

  _resolver(m, op) {
    const tarde = m.tarde;
    const tabla = tablaPuntos(m);
    m.decision = op;
    m.puntos = tabla[op] ?? 0;
    m.correcta = Object.entries(tabla).sort((a, b) => b[1] - a[1])[0][0];
    if (m.var) {
      const ini = tabla[m.var.inicial] ?? 0;
      m.var.final = op;
      m.var.cambio = op !== m.var.inicial;
      if (ini < 0.4 && m.puntos >= 0.9) m.puntos = 0.8; // corregido gracias al VAR
      m.var.ignorado = m.var.acertada && m.puntos < 0.4;
      m.var.resistio = !m.var.acertada && m.puntos >= 0.9;
    }
    // indicadores
    const fav = FAVORECE[m.tipo][op];
    const favEq = fav ? (fav === 'A' ? m.A : m.D) : null;
    const I = this.ind;
    const P = this.mods.perdida, T = this.mods.tensionMult; // gestión y presión amortiguan
    if (m.puntos >= 0.9) { I.autoridad += 4; I.tension -= 3; }
    else if (m.puntos >= 0.4) { I.autoridad -= 2 * P; I.tension += 2 * T; }
    else { I.autoridad -= 9 * P; I.tension += (favEq === 'V' ? 12 : 6) * T; }
    if (favEq === 'V' && m.puntos >= 0.4) I.tension += 2 * T;
    if (tarde) I.autoridad -= 6 * P;
    if (m.var?.ignorado) { I.autoridad -= 8 * P; I.tension += 8 * T; }
    if (m.var?.resistio) I.autoridad += 5;
    I.autoridad = clamp(I.autoridad, 0, 100); I.tension = clamp(I.tension, 0, 100);
    m.autoridadDespues = I.autoridad;
    if (m.trato) m.tratoCumplido = op === this.trato.decision;
    const msgs = this._aplicar(m, op);
    if (tarde) msgs.unshift('⏱️ Tardas demasiado en decidir: los jugadores te rodean.');
    if (m.var) msgs.unshift(m.var.cambio ? '📺 Tras revisar en el monitor, cambias tu decisión.' : '📺 Tras revisar en el monitor, mantienes tu decisión.');
    this.historial.push(m);
    // Protestas si la autoridad es baja
    if (m.tipo !== 'protesta' && I.autoridad < 45 && Math.random() < 0.55 && this.historial.filter((h) => h.tipo === 'protesta').length < 2 && this.min < 85) {
      const perjudicado = favEq ? (favEq === 'L' ? 'V' : 'L') : (Math.random() < 0.5 ? 'L' : 'V');
      const p = this._nuevoMomento('protesta', perjudicado, this.min + 0.6);
      p.verdad = Math.random() < (I.autoridad < 30 ? 0.7 : 0.45) ? 'insulto' : 'queja';
      this.cola.unshift(p);
    }
    for (const t of msgs) this.on.aviso(t, 'jugada');
    this.tPausa = 1.8;
    this.estado = 'pausa';
    this.siguientePosesion = favEq || m.D;
  }

  _abrirAnadido(mitad) {
    const items = this.perdido[mitad];
    const total = items.reduce((s, x) => s + x.minutos, 0);
    const [lo, hi] = mitad === 1 ? [0, 5] : mitad === 3 ? [0, 4] : [1, 9];
    const correcto = clamp(Math.round(total), lo, hi);
    const agrup = {};
    for (const x of items) agrup[x.motivo] = (agrup[x.motivo] || 0) + 1;
    const m = {
      id: Math.random().toString(36).slice(2, 8), tipo: 'anadido', mitad, A: 'L', D: 'V', trato: false,
      verdad: String(correcto), correcto, perdido: items, guion: null, frames: [],
      minuto: { 1: '45', 2: '90', 3: '120' }[mitad], vistoClaro: true, distancia: 0,
    };
    m.textos = Object.keys(agrup).length
      ? Object.entries(agrup).map(([k, n]) => `${k}${n > 1 ? ` ×${n}` : ''}`)
      : ['No ha habido interrupciones importantes en esta parte.'];
    m.textosVars = {};
    m.opciones = OPCIONES.anadido.filter(([id]) => +id >= lo && +id <= hi);
    this.actual = m;
    this.restante = this.tiempoTotal = 20;
    this.estado = 'decision';
    this.on.decision(m);
  }

  _cerrarAnadido(m, op) {
    const tabla = tablaPuntos(m);
    m.decision = op; m.puntos = tabla[op] ?? 0; m.correcta = String(m.correcto);
    const n = +op, dif = n - m.correcto, I = this.ind;
    const msgs = [`🟩 El cuarto árbitro levanta el cartel: +${n} min.`];
    const gana = this.marcador.L > this.marcador.V ? 'L' : this.marcador.V > this.marcador.L ? 'V' : null;
    if (m.puntos >= 0.9) I.autoridad += 2;
    else if (dif < 0) {
      I.tension += 4 * -dif * this.mods.tensionMult; I.autoridad -= 2 * -dif * this.mods.perdida;
      msgs.push(gana ? `${this.equipos[gana === 'L' ? 'V' : 'L'].corto} protesta: «¡Eso es muy poco!»` : 'Los dos banquillos piden más tiempo.');
    } else {
      I.tension += 3 * dif * this.mods.tensionMult; I.autoridad -= 2 * dif * this.mods.perdida;
      msgs.push(gana ? `El banquillo de ${this.equipos[gana].corto} se desespera: «¡¿Tanto?!»` : 'Los jugadores se miran extrañados: es mucho tiempo.');
    }
    if (m.tarde) I.autoridad -= 4;
    I.autoridad = clamp(I.autoridad, 0, 100); I.tension = clamp(I.tension, 0, 100);
    if (m.mitad === 1) this.anadido1 = n; else if (m.mitad === 3) this.anadido3 = n; else this.anadido = n;
    this.historial.push(m);
    for (const t of msgs) this.on.aviso(t, 'jugada');
    this.tPausa = 1.2;
    this.estado = 'pausa';
    this.siguientePosesion = this.posesion;
  }

  _tarjeta(i, color, motivo = '') {
    const e = this.ents[i];
    if (!e || e.fuera) return '';
    const nom = this.nombreJ(i);
    if (color === 'amarilla') {
      e.amarillas++;
      if (e.amarillas >= 2) { e.fuera = true; return `🟨🟥 Segunda amarilla para ${nom}: ¡expulsado!`; }
      return `🟨 Amarilla para ${nom}${motivo}.`;
    }
    e.fuera = true;
    return `🟥 Roja directa para ${nom}${motivo}.`;
  }

  _marcarGol(eq, autor, nota) {
    this.marcador[eq]++;
    const goleador = autor != null ? this.ents[autor] : pick(this.jugadores(eq).filter((e) => e.pos !== 'POR'));
    this.goles.push({ eq, min: this.etiquetaMin(), nombre: goleador.jug.nombre });
    this._perder('Gol y celebración', PERDIDA.gol);
    this.ind.tension = clamp(this.ind.tension + 6, 0, 100);
    this.on.aviso(`⚽ ¡GOL de ${this.equipos[eq].corto}! ${goleador.jug.nombre}${nota ? ' (' + nota + ')' : ''}. ${this.equipos.L.corto} ${this.marcador.L} - ${this.marcador.V} ${this.equipos.V.corto}`, 'gol');
  }

  _aplicar(m, op) {
    const inv = m.guion.inv, A = this.equipos[m.A].corto, D = this.equipos[m.D].corto;
    const out = [];
    switch (m.tipo) {
      case 'falta':
        if (op === 'nada') out.push('Indicas que siga el juego.');
        if (op === 'ventaja') out.push('¡Siga, siga! Aplicas la ley de la ventaja.');
        if (op === 'falta') out.push(`Falta a favor de ${A}.`);
        if (op === 'amarilla') out.push(this._tarjeta(inv.def, 'amarilla'));
        if (op === 'roja') out.push(this._tarjeta(inv.def, 'roja'));
        break;
      case 'penalti':
        if (op === 'penalti') {
          this._perder('Penalti', PERDIDA.penalti);
          out.push(`¡Penalti a favor de ${A}!`);
          if (Math.random() < 0.76) this._marcarGol(m.A, null, 'de penalti');
          else out.push('¡El portero lo para!');
        }
        if (op === 'nada') out.push('No hay nada. Siga.');
        if (op === 'simulacion') out.push(this._tarjeta(inv.atk, 'amarilla', ' por simular'));
        break;
      case 'fuera':
        if (op === 'fuera') out.push(`Fuera de juego. Saque para ${D}.`);
        else if (Math.random() < 0.35) this._marcarGol(m.A, inv.atk, 'tras la jugada');
        else out.push('Juego legal. El remate se marcha fuera.');
        break;
      case 'gol':
        if (op === 'valido') this._marcarGol(m.A, inv.atk, null);
        else out.push(`Gol anulado a ${A}.`);
        break;
      case 'tangana':
        this._perder('Tangana', PERDIDA.tangana);
        if (op === 'calmar') out.push('Hablas con los capitanes y la cosa se calma.');
        if (op === 'amarillas') { out.push(this._tarjeta(inv.agresor, 'amarilla')); out.push(this._tarjeta(inv.victima, 'amarilla')); }
        if (op === 'roja') out.push(this._tarjeta(inv.agresor, 'roja', ' por agresión'));
        break;
      case 'lesion': {
        const nom = this.nombreJ(inv.victima), seria = m.verdad === 'cabeza' || m.verdad === 'grave';
        if (op === 'seguir') out.push(seria ? `Dejas seguir… mientras ${nom} sigue en el suelo. Los jugadores te piden a gritos que pares.` : 'Indicas que siga el juego.');
        if (op === 'parar') { this._perder('Atención a un lesionado', PERDIDA.parar); out.push(`Paras el juego para que atiendan a ${nom}.`); }
        if (op === 'asistencias') {
          this._perder('Asistencias en el campo', PERDIDA.asistencias);
          out.push(`Paras el juego y entran las asistencias a atender a ${nom}.`);
          if (seria) out.push(`${nom} no puede seguir y es sustituido.`);
        }
        if (op === 'amarilla') { this._perder('Pérdida de tiempo', PERDIDA.amarilla); out.push(this._tarjeta(inv.victima, 'amarilla', ' por perder tiempo')); }
        if (seria && op === 'seguir') this.ind.tension = clamp(this.ind.tension + 8, 0, 100);
        break;
      }
      case 'protesta':
        if (op === 'amarilla') out.push(this._tarjeta(inv.atk, 'amarilla', ' por protestar'));
        else out.push('Dejas pasar las protestas.');
        break;
      case 'tandaRep':
        if (op === 'repetir') {
          out.push('Ordenas repetir: el portero se había adelantado.');
          this._tiro(m.A, Math.random() < 0.75, inv.atk, ' (repetido)');
        } else { out.push('Das por buena la parada.'); this._tiro(m.A, false, inv.atk); }
        break;
      case 'tandaLinea':
        if (op === 'gol') { out.push('Señalas el centro del campo: el balón entró.'); this._tiro(m.A, true, inv.atk); }
        else { out.push('Indicas que el balón no llegó a entrar.'); this._tiro(m.A, false, inv.atk); }
        break;
    }
    return out.filter(Boolean);
  }

  _reanudar() {
    for (const e of this.ents) { e.caido = 0; e.bandera = 0; e.pose = null; }
    this.efectos = [];
    if (this.enTanda) return this._siguienteTiro();
    const eq = this.siguientePosesion || this.posesion;
    this.siguientePosesion = null;
    const b = this.balon;
    const cand = this.jugadores(eq).filter((e) => e.pos !== 'POR').sort((a, c) => dist(a, b) - dist(c, b));
    this.posesion = eq;
    b.vuelo = null; b.dueno = cand[0].i; b.timer = 1.2;
    this.estado = 'juego';
  }

  // ---------- Vista para el dibujo ----------
  frameAVista(frame, extra = {}) {
    return {
      ents: this.meta.map((mt, k) => ({ ...mt, x: frame.p[k][0], y: frame.p[k][1], caido: frame.p[k][2], fuera: frame.p[k][3], bandera: frame.p[k][4], pose: frame.p[k][5] || null, poseT: frame.p[k][6] || 0 })),
      balon: { x: frame.b[0], y: frame.b[1], z: frame.b[2] || 0 },
      efectos: frame.ef,
      ...extra,
    };
  }

  frameEn(m, t) {
    const f = m.frames;
    let lo = 0, hi = f.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (f[mid].t <= t) lo = mid; else hi = mid - 1; }
    return f[lo];
  }

  vista() {
    const fact = this.cfg.factores || {};
    const base = { lluvia: fact.clima === 'lluvia', cesped: fact.cesped };
    const desenf = this.ind.fisico < 0.45 ? (0.45 - this.ind.fisico) * 8 : 0;
    const m = this.actual;
    if (m && !m.guion && (this.estado === 'decision' || this.estado === 'repeticion')) {
      return { ents: this.ents, balon: this.balon, efectos: [], ...base, etiqueta: '⏱️ TIEMPO AÑADIDO' };
    }
    if (this.estado === 'repeticion') {
      return this.frameAVista(this.frameEn(m, this.rt), { ...base, desenfoque: desenf, etiqueta: 'REPETICIÓN ×0,5', resaltar: m.guion.resaltar });
    }
    if (this.estado === 'decision') {
      const congelado = m.guion.freezeT != null;
      const f = congelado ? this.frameEn(m, m.guion.freezeT) : m.frames[m.frames.length - 1];
      return this.frameAVista(f, { ...base, desenfoque: desenf, etiqueta: congelado ? (m.guion.etiqueta || 'INSTANTE DEL PASE') : 'IMAGEN CONGELADA', resaltar: m.guion.resaltar });
    }
    return {
      ents: this.ents, balon: this.balon, efectos: this.efectos, ...base,
      desenfoque: this.estado === 'jugada' || this.estado === 'intro' ? desenf : 0,
      etiqueta: this.estado === 'intro' ? '⚑ JUGADA CLAVE' : null,
    };
  }

  // Vista de repetición para el informe final (sin desenfoque y con ayudas)
  vistaInforme(m, t) {
    const f = this.frameEn(m, t);
    return this.frameAVista(f, { lineaFuera: m.guion.lineaFuera ?? null, resaltar: m.guion.resaltar, etiqueta: 'REPETICIÓN DEL EVALUADOR', cesped: this.cfg.factores?.cesped });
  }

  // ---------- Resultado ----------
  resumen() {
    const h = this.historial;
    const media = h.length ? h.reduce((s, m) => s + m.puntos, 0) / h.length : 0;
    let nota = media * 10;
    if (this.ind.autoridad < 30) nota -= 0.7;
    if (this.ind.autoridad > 80) nota += 0.3;
    nota = Math.round(clamp(nota, 0, 10) * 10) / 10;
    const graves = h.filter((m) => m.puntos < 0.4);
    // equipos perjudicados por errores graves (se acordarán de ti)
    const perjudicados = [...new Set(graves.map((m) => {
      const fav = FAVORECE[m.tipo]?.[m.decision];
      return fav ? (fav === 'A' ? m.D : m.A) : null;
    }).filter(Boolean))];
    return {
      nota, marcador: { ...this.marcador }, goles: this.goles, historial: h,
      aciertos: h.filter((m) => m.puntos >= 0.9).length,
      parciales: h.filter((m) => m.puntos >= 0.4 && m.puntos < 0.9).length,
      errores: graves.length,
      polemicaPenalti: graves.some((m) => m.tipo === 'penalti'),
      polemicaGol: graves.some((m) => m.tipo === 'gol' || m.tipo === 'fuera'),
      tarjetas: {
        amarillas: this.ents.reduce((s, e) => s + (e.amarillas || 0), 0),
        rojas: this.ents.filter((e) => e.fuera && e.eq !== 'R').length,
      },
      ind: { ...this.ind },
      perjudicados,
      revisionesVar: h.filter((m) => m.var).length,
      ignoroVar: h.some((m) => m.var?.ignorado),
      anadidos: h.filter((m) => m.tipo === 'anadido'),
      prorroga: !!this.prorroga,
      penaltis: this.tanda ? { ...this.tanda.marc } : null,
      ganador: this.marcador.L !== this.marcador.V ? (this.marcador.L > this.marcador.V ? 'L' : 'V') : this.tanda ? (this.tanda.marc.L > this.tanda.marc.V ? 'L' : 'V') : null,
      trato: this.trato ? { ...this.trato, momento: h.find((m) => m.trato) || null } : null,
    };
  }

  // =========================================================
  // Guiones de cada tipo de jugada. Devuelven las trayectorias
  // de los jugadores implicados y del balón durante ~2,5 s.
  // =========================================================
  _g_falta(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u);
    const atk = this._elegir(A, ['MED', 'DEL']), def = this._elegir(D, ['DEF', 'MED']);
    const u = rnd(45, 74), y0 = rnd(14, 54), ys = y0 > 34 ? -1 : 1, tc = 1.3;
    const v = m.verdad, vp = m.ventajaPosible;
    const act = new Map(), ev = [];
    const C = { x: X(u + 6.2), y: y0 + ys * 1.1 };
    let kAtk, kDef, contacto;
    const golpe = (t, int) => ev.push({ t, tipo: 'contacto', x: C.x, y: C.y, int });
    if (v === 'roja') {
      // plancha con las dos piernas, desde atrás y a toda velocidad
      kDef = [kf(0, X(u - 9), y0 - ys * 2.5), kf(tc - 0.4, X(u + 2.4), y0 + ys * 0.3, 0, 'plancha2'), kf(tc, X(u + 5.6), y0 + ys * 0.8, 1), kf(tc + 0.45, X(u + 8.3), y0 + ys * 1.1, 1), kf(tc + 1.4, X(u + 8.4), y0 + ys * 1.1, 0, '')];
      kAtk = [kf(0, X(u), y0), kf(tc, X(u + 6), y0 + ys, 0, 'vuelo'), kf(tc + 0.55, X(u + 9.2), y0 + ys * 1.9, 1)];
      contacto = { t: tc, parte: 'Tacos al tobillo', texto: 'Plancha con las dos piernas y los tacos por delante, a la altura del tobillo. Llega desde atrás y a gran velocidad: juego brusco grave.' };
      golpe(tc, 3);
    } else if (v === 'amarilla') {
      // entrada lanzada con una pierna, tarde, cuando el balón ya se ha ido
      kDef = [kf(0, X(u + 9), y0 + ys * 7), kf(tc - 0.32, X(u + 6.6), y0 + ys * 3.2, 0, 'plancha1'), kf(tc, X(u + 6.3), y0 + ys * 1.6, 1), kf(tc + 0.4, X(u + 6.8), y0 + ys * 0.6, 1), kf(tc + 1.3, X(u + 7), y0 + ys * 0.6, 0, '')];
      kAtk = [kf(0, X(u), y0), kf(tc, X(u + 6), y0 + ys, 0, 'caidaFuerte'), kf(tc + 0.5, X(u + 8), y0 + ys * 1.2, 1)];
      contacto = { t: tc, parte: 'Pierna en la espinilla', texto: 'Llega tarde y lanzado, con la pierna estirada, y golpea la espinilla cuando el balón ya se ha ido: entrada imprudente.' };
      golpe(tc, 2);
    } else if (v === 'falta') {
      // llega un poco tarde, de pie, y engancha el pie
      kDef = [kf(0, X(u + 11), y0 + ys * 3), kf(tc - 0.18, X(u + 7.1), y0 + ys * 1.4, 0, 'entradaPie'), kf(tc + 0.4, X(u + 7.2), y0 + ys * 1.3), kf(tc + 0.9, X(u + 7.2), y0 + ys * 1.3, 0, '')];
      kAtk = [kf(0, X(u), y0), kf(tc, X(u + 6), y0 + ys, 0, 'tropiezo'), kf(tc + 0.6, X(u + 7.4), y0 + ys * 1.3, 1)];
      contacto = { t: tc, parte: 'Enganche en el pie', texto: 'Llega un poco tarde y engancha el pie del atacante. Contacto leve, sin violencia: es falta, sin tarjeta.' };
      golpe(tc, 1);
    } else {
      // limpia: toca primero el balón
      kDef = [kf(0, X(u + 11), y0 + ys * 4), kf(tc - 0.45, X(u + 6.7), y0 + ys * 1.7, 0, 'entradaPie'), kf(tc - 0.25, X(u + 6.4), y0 + ys * 1.5), kf(tc + 0.5, X(u + 5), y0 + ys * 3.5, 0, '')];
      const cae = Math.random() < 0.6;
      kAtk = [kf(0, X(u), y0), kf(tc, X(u + 6), y0 + ys)];
      if (cae) kAtk.push(kf(tc + 0.08, X(u + 6.2), y0 + ys, 0, 'piscinazo'), kf(tc + 0.5, X(u + 7.6), y0 + ys * 1.3, 1));
      else kAtk.push(kf(tc + 0.5, X(u + 8), y0 + ys * 1.6));
      contacto = { t: tc - 0.25, parte: 'Toca el balón', texto: cae ? 'El defensor toca primero el balón. El atacante se deja caer después, sin golpe: no hay falta.' : 'El defensor toca primero el balón: entrada limpia.' };
    }
    const kB = [kf(0, X(u + 0.9), y0), kf(tc - 0.25, X(u + 5.4), y0 + ys * 0.9)];
    let dur = 2.3;
    if (v === 'nada') kB.push(...arco(tc - 0.25, tc + 0.6, X(u + 5.4), y0 + ys * 0.9, X(u + 1), y0 + ys * 9, 0, 0, 0.5, 5));
    else if (vp) {
      const atk2 = this._elegir(A, ['MED', 'DEL'], [atk]);
      kB.push(kf(tc + 0.05, X(u + 6.9), y0 + ys), ...arco(tc + 0.05, tc + 0.75, X(u + 6.9), y0 + ys, X(u + 17), y0 + ys * 6, 0, 0, 0.6, 5), kf(2.7, X(u + 23.8), y0 + ys * 7));
      act.set(atk2, [kf(0, X(u + 6), y0 + ys * 11), kf(tc + 0.75, X(u + 16.4), y0 + ys * 6.3), kf(2.7, X(u + 23), y0 + ys * 7)]);
      dur = 2.7;
    } else kB.push(kf(tc + 0.05, X(u + 6.9), y0 + ys), kf(tc + 0.6, X(u + 9.5), y0 + ys * 2.6));
    act.set(atk, kAtk); act.set(def, kDef);
    return { dur, actores: act, balon: kB, eventos: ev, punto: { x: X(u + 6), y: y0 + ys }, contacto: { ...C, ...contacto }, clave: { t: contacto.t, nombre: 'Ir al contacto' }, inv: { atk, def }, resaltar: [atk, def] };
  }

  _g_penalti(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u);
    const atk = this._elegir(A, ['DEL', 'MED']), def = this._elegir(D, ['DEF']), gk = this.portero(D).i;
    const y0 = rnd(22, 46), ys = y0 > 34 ? -1 : 1, tc = 1.2, v = m.verdad;
    const act = new Map(), ev = [];
    const C = { x: X(91.3), y: y0 + ys * 2.4 };
    let kAtk, kDef, contacto, kB = [kf(0, X(81), y0)];
    if (v === 'penalti') {
      kDef = [kf(0, X(96), y0 + ys * 6), kf(tc - 0.22, X(91.9), y0 + ys * 3.1, 0, 'entradaPie'), kf(tc, X(91.6), y0 + ys * 2.9), kf(tc + 0.8, X(91.8), y0 + ys * 2.9, 0, '')];
      kAtk = [kf(0, X(80), y0), kf(tc, X(91), y0 + ys * 2, 0, 'caidaFuerte'), kf(tc + 0.45, X(92.8), y0 + ys * 2.2, 1)];
      kB.push(kf(tc - 0.05, X(91.6), y0 + ys * 2), kf(tc + 0.6, X(95.5), y0 + ys * 3.2));
      contacto = { t: tc, parte: 'Zancadilla', texto: 'El defensor no toca el balón: su pierna golpea el pie del atacante, que cae justo después. Es penalti.' };
      ev.push({ t: tc, tipo: 'contacto', x: C.x, y: C.y, int: 2 });
    } else if (v === 'nada') {
      kDef = [kf(0, X(96), y0 + ys * 6), kf(tc - 0.45, X(91.2), y0 + ys * 3, 0, 'entradaPie'), kf(tc - 0.2, X(90.8), y0 + ys * 2.6), kf(tc + 0.6, X(90), y0 + ys * 3, 0, '')];
      kB.push(kf(tc - 0.2, X(90.4), y0 + ys * 2.1), ...arco(tc - 0.2, tc + 0.7, X(90.4), y0 + ys * 2.1, X(104), y0 + ys * 12, 0, 0, 1.2, 6));
      kAtk = [kf(0, X(80), y0), kf(tc, X(91), y0 + ys * 2)];
      if (Math.random() < 0.55) kAtk.push(kf(tc + 0.02, X(91.1), y0 + ys * 2, 0, 'tropiezo'), kf(tc + 0.5, X(91.8), y0 + ys * 2.2, 1));
      else kAtk.push(kf(tc + 0.5, X(93), y0 + ys * 2.5));
      contacto = { t: tc - 0.2, parte: 'Toca el balón', texto: 'El defensor toca primero el balón, que sale desviado. El choque llega después: no es penalti.' };
    } else {
      kDef = [kf(0, X(96), y0 + ys * 6), kf(tc - 0.3, X(93.8), y0 + ys * 4.8, 0, 'retira'), kf(tc + 0.6, X(94.2), y0 + ys * 5.2), kf(tc + 1, X(94.2), y0 + ys * 5.2, 0, '')];
      kAtk = [kf(0, X(80), y0), kf(tc, X(91), y0 + ys * 2, 0, 'piscinazo'), kf(tc + 0.5, X(92.6), y0 + ys * 2.3, 1)];
      kB.push(kf(tc, X(91.8), y0 + ys * 2), kf(tc + 0.7, X(97), y0 + ys * 2.5));
      const hueco = Math.hypot(this.X(A, 93.9) - X(91), ys * 3).toFixed(1).replace('.', ',');
      contacto = { t: tc + 0.05, parte: 'Sin contacto', texto: `No hay contacto: el defensor aparta la pierna y está a ${hueco} m cuando el atacante se tira. Simulación.` };
    }
    act.set(atk, kAtk); act.set(def, kDef);
    act.set(gk, [kf(0, X(103), 34), kf(2.2, X(101.5), 34 + (y0 - 34) * 0.3)]);
    return { dur: 2.3, actores: act, balon: kB, eventos: ev, punto: { x: X(91), y: y0 + ys * 2 }, contacto: { ...C, ...contacto }, clave: { t: contacto.t, nombre: 'Ir al contacto' }, inv: { atk, def }, resaltar: [atk, def] };
  }

  _g_fuera(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u);
    const pas = this._elegir(A, ['MED']), run = this._elegir(A, ['DEL']), lin = this._elegir(D, ['DEF']);
    const uL = rnd(72, 84), yr = rnd(18, 50), yp = clamp(yr + rnd(-14, 14), 8, 60), ys = yr > 34 ? -1 : 1;
    const mag = rnd(0.6, 3), margen = m.verdad === 'fuera' ? mag : -mag, tp = 1.0;
    const act = new Map();
    act.set(pas, [kf(0, X(uL - 22), yp), kf(tp, X(uL - 18), yp), kf(2.6, X(uL - 15), yp)]);
    act.set(run, [kf(0, X(uL + margen - 2.5), yr), kf(tp, X(uL + margen), yr), kf(tp + 0.9, X(uL + 10.6), yr + ys * 2), kf(2.6, X(uL + 15), yr + ys * 3)]);
    const yl = clamp(yr + ys * rnd(3, 7), 4, 64);
    act.set(lin, [kf(0, X(uL + 1.2), yl), kf(tp, X(uL), yl), kf(2.6, X(uL + 9), yl + ys * 2)]);
    const kB = [kf(0, X(uL - 21), yp), kf(tp, X(uL - 17.1), yp), ...arco(tp, tp + 0.9, X(uL - 17.1), yp, X(uL + 11.4), yr + ys * 2, 0, 0, 2.2), kf(2.6, X(uL + 15.9), yr + ys * 3)];
    const acierto = Math.random() < (mag < 1.2 ? 0.68 : 0.85);
    m.bandera = acierto ? m.verdad === 'fuera' : m.verdad !== 'fuera';
    m.margen = Math.round(mag * 10) / 10;
    const ev = [{ t: tp + 0.55, tipo: 'bandera', asis: this.asistenteDe(A), valor: m.bandera }];
    return {
      dur: 2.6, actores: act, balon: kB, eventos: ev, freezeT: tp, lineaFuera: X(uL), clave: { t: tp, nombre: 'Instante del pase' },
      restringir: { hasta: tp, uMaxD: uL - 1.5, uMaxA: uL - 3 },
      punto: { x: X(uL), y: yr }, inv: { atk: run, def: lin }, resaltar: [run, lin, pas],
    };
  }

  _g_gol(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u), v = m.verdad;
    const w = this._elegir(A, ['MED', 'DEL']), st = this._elegir(A, ['DEL'], [w]), dm = this._elegir(D, ['DEF']), gk = this.portero(D).i;
    const yw = Math.random() < 0.5 ? 7 : 61, yS = 34 + rnd(-3, 3), lado = yw < 34 ? 1 : -1;
    const uLinea = 93;
    const uSt0 = v === 'fuera_previo' ? uLinea + rnd(1, 2.5) : uLinea - rnd(1, 3);
    const act = new Map(), ev = [];
    act.set(w, [kf(0, X(80), yw), kf(0.8, X(90), yw), kf(2.8, X(92), yw + lado * 2)]);
    const kSt = [kf(0, X(uSt0 - 3), yS - lado * 4), kf(0.8, X(uSt0), yS - lado * 3), kf(1.6, X(97.6), yS), kf(2.8, X(99.5), yS - lado)];
    if (v === 'falta_ataque') { conPose(kSt, 1.32, 'empujon'); conPose(kSt, 1.75, ''); }
    if (v === 'mano') { conPose(kSt, 1.45, 'mano'); conPose(kSt, 1.9, ''); }
    act.set(st, kSt);
    const kDm = [kf(0, X(uLinea + 1), yS - lado * 1), kf(0.8, X(uLinea), yS - lado * 0.5), kf(1.5, X(97.9), yS + 1.3)];
    let contacto = null;
    if (v === 'falta_ataque') {
      kDm.push(kf(1.5, X(97.95), yS + 1.4, 0, 'caidaFuerte'), kf(1.95, X(98.3), yS + 2.4, 1));
      ev.push({ t: 1.5, tipo: 'contacto', x: X(97.9), y: yS + 0.8, int: 1.5 });
      contacto = { t: 1.5, x: X(97.9), y: yS + 0.8, parte: 'Empujón', texto: 'El delantero empuja con las dos manos al defensor para ganar la posición antes de rematar.' };
    } else kDm.push(kf(2.8, X(98.6), yS + 1.6));
    act.set(dm, kDm);
    const yFin = clamp(34 + rnd(-2.8, 2.8), 31, 37);
    act.set(gk, [kf(0, X(103), 34 - lado * 2), kf(1.6, X(103), 34 + lado), kf(2.15, X(103.4), yFin + (yFin > 34 ? -2.5 : 2.5), 1)]);
    const kB = [kf(0, X(80.8), yw), kf(0.8, X(90.8), yw), ...arco(0.8, 1.6, X(90.8), yw, X(98.2), yS, 0, 1.75, 4.5, 10), bk(2.15, X(105.6), yFin, 1.1)];
    if (v === 'mano') {
      ev.push({ t: 1.6, tipo: 'mano', x: X(97.6), y: yS - 1.5, dur: 0.9, tam: 2.2 });
      contacto = { t: 1.6, x: X(97.9), y: yS, parte: 'Mano', texto: 'El balón golpea en el brazo levantado del delantero justo antes del remate.' };
    }
    ev.push({ t: 2.2, tipo: 'texto', texto: '¿GOL?', x: X(100), y: 26, dur: 1.2, color: '#ffe14d', tam: 3 });
    const acierto = Math.random() < 0.75;
    m.bandera = v === 'fuera_previo' ? acierto : v === 'valido' ? Math.random() < 0.12 : false;
    ev.push({ t: 1.0, tipo: 'bandera', asis: this.asistenteDe(A), valor: m.bandera });
    return {
      dur: 2.8, actores: act, balon: kB, eventos: ev, lineaFuera: v === 'fuera_previo' || m.bandera ? X(uLinea) : null,
      contacto, clave: { t: 0.8, nombre: 'Instante del centro' },
      restringir: { hasta: 0.8, uMaxD: uLinea - 1, uMaxA: 91 },
      punto: { x: X(97), y: yS }, inv: { atk: st, def: dm }, resaltar: [st, dm],
    };
  }

  // Tanda de penaltis: ¿se adelantó el portero antes del disparo?
  _g_tandaRep(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u);
    const atk = this._elegir(A, ['DEL', 'MED']), gk = this.portero(D).i;
    const tk = 1.15, lado = Math.random() < 0.5 ? 1 : -1, yT = 34 + lado * rnd(1.6, 2.6);
    const adelanto = m.verdad === 'repetir' ? rnd(0.9, 1.5) : rnd(0.05, 0.25); // metros por delante de la línea al disparar
    const act = new Map(), ev = [];
    act.set(atk, [kf(0, X(89.5), 30.5), kf(tk - 0.05, X(93.4), 33.6), kf(tk + 0.6, X(94.6), 34), kf(2.6, X(95), 34)]);
    const uG = 105 - adelanto;
    act.set(gk, [kf(0, X(104.8), 34), kf(tk - 0.45, X(104.8), 34 + lado * 0.2), kf(tk - 0.02, X(uG), 34 + lado * 0.5), kf(tk + 0.1, X(uG - 0.1), 34 + lado * 0.9, 0, 'vuelo'), kf(tk + 0.4, X(uG - 0.2), yT, 1), kf(2.6, X(uG - 0.2), yT, 1)]);
    const kB = [bk(0, X(94), 34), bk(tk, X(94), 34), ...arco(tk, tk + 0.4, X(94), 34, X(uG - 0.3), yT, 0, 0.5, 0.3, 5), ...arco(tk + 0.4, tk + 1.1, X(uG - 0.3), yT, X(98), yT + lado * 6, 0.5, 0, 1.2, 5)];
    ev.push({ t: tk + 0.4, tipo: 'texto', texto: '¡PARADA!', x: X(99), y: 24, dur: 1.1, color: '#ffe14d', tam: 3 });
    const am = String(Math.round(adelanto * 100) / 100).replace('.', ',');
    const contacto = m.verdad === 'repetir'
      ? { t: tk, x: X(uG), y: 34, parte: 'Pies del portero', texto: `En el instante del disparo el portero ya está a ${am} m por delante de la línea, sin ningún pie sobre ella: hay que repetir.` }
      : { t: tk, x: X(uG), y: 34, parte: 'Pies del portero', texto: `En el instante del disparo el portero mantiene un pie sobre la línea (apenas ${am} m de despegue): la parada es válida.` };
    return {
      dur: 2.6, actores: act, balon: kB, eventos: ev, freezeT: tk, quietos: true, lineaFuera: X(105), etiqueta: 'INSTANTE DEL DISPARO',
      contacto, clave: { t: tk, nombre: 'Instante del disparo' },
      punto: { x: X(101), y: 34 }, inv: { atk, def: gk }, resaltar: [atk, gk],
    };
  }

  // Tanda de penaltis: el balón da en el larguero y bota junto a la línea
  _g_tandaLinea(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u);
    const atk = this._elegir(A, ['DEL', 'MED']), gk = this.portero(D).i;
    const tk = 1.15, lado = Math.random() < 0.5 ? 1 : -1, yT = 34 + lado * rnd(0.5, 1.8);
    const dentro = m.verdad === 'gol';
    const uBote = dentro ? 105 + rnd(0.18, 0.4) : 105 - rnd(-0.05, 0.08); // gol solo si el balón entero pasa la línea
    const act = new Map(), ev = [];
    act.set(atk, [kf(0, X(89.5), 30.5), kf(tk - 0.05, X(93.4), 33.6), kf(tk + 0.6, X(94.6), 34), kf(2.8, X(95), 34)]);
    act.set(gk, [kf(0, X(104.8), 34), kf(tk, X(104.8), 34), kf(tk + 0.12, X(104.7), 34 - lado * 0.8, 0, 'vuelo'), kf(tk + 0.45, X(104.6), 34 - lado * 2.6, 1), kf(2.8, X(104.6), 34 - lado * 2.6, 1)]);
    const kB = [bk(0, X(94), 34), bk(tk, X(94), 34),
      ...arco(tk, tk + 0.38, X(94), 34, X(105.1), yT, 0, 2.38, 0.4, 6),
      ...arco(tk + 0.38, tk + 0.62, X(105.1), yT, X(uBote), yT + lado * 0.2, 2.38, 0.11, 0, 4),
      ...arco(tk + 0.62, tk + 1.3, X(uBote), yT + lado * 0.2, X(99.5), yT + lado * 1.5, 0.11, 0.2, 1.6, 6),
      bk(2.8, X(98.8), yT + lado * 1.8, 0)];
    ev.push({ t: tk + 0.38, tipo: 'contacto', x: X(105), y: yT, int: 1 });
    ev.push({ t: tk + 0.62, tipo: 'texto', texto: '¿DENTRO?', x: X(100), y: 25, dur: 1.2, color: '#ffe14d', tam: 3 });
    const cm = Math.round(Math.abs(uBote - 105) * 100);
    const contacto = dentro
      ? { t: tk + 0.62, x: X(uBote), y: yT, parte: 'Bote', texto: `El balón bota ${cm} cm por detrás de la línea: lo ha pasado entero. Es gol.` }
      : { t: tk + 0.62, x: X(uBote), y: yT, parte: 'Bote', texto: `El balón bota ${uBote > 105 ? 'pisando' : 'sobre'} la línea: una parte sigue encima. No es gol.` };
    return {
      dur: 2.8, actores: act, balon: kB, eventos: ev, freezeT: tk + 0.62, quietos: true, lineaFuera: X(105), etiqueta: 'INSTANTE DEL BOTE',
      contacto, clave: { t: tk + 0.62, nombre: 'Ir al bote' },
      punto: { x: X(103), y: yT }, inv: { atk, def: gk }, resaltar: [atk, gk],
    };
  }

  _g_tangana(m) {
    const A = m.A, D = m.D, X = (u) => this.X(A, u), v = m.verdad;
    const u = rnd(50, 76), y0 = rnd(16, 52);
    const P = { x: X(u), y: y0 };
    const ja = shuffle(this.jugadores(A).filter((e) => e.pos !== 'POR')).slice(0, 3);
    const jd = shuffle(this.jugadores(D).filter((e) => e.pos !== 'POR')).slice(0, 3);
    const todos = [...ja, ...jd];
    const peso = (e) => ({ caliente: 4, normal: 2, calmado: 1 }[e.jug.temperamento] || 2);
    let agresor = todos[0], r = Math.random() * todos.reduce((s, e) => s + peso(e), 0);
    for (const e of todos) { if ((r -= peso(e)) <= 0) { agresor = e; break; } }
    const victima = pick(agresor.eq === A ? jd : ja);
    const act = new Map(), ev = [];
    todos.forEach((e, k) => {
      const ang = (k / todos.length) * Math.PI * 2, rad = rnd(1.6, 3);
      const bx = P.x + Math.cos(ang) * rad, by = P.y + Math.sin(ang) * rad;
      const ks = [];
      for (let t = 0; t <= 2.4; t += 0.3) ks.push(kf(t, bx + rnd(-0.6, 0.6), by + rnd(-0.6, 0.6)));
      act.set(e.i, ks);
    });
    const kv = act.get(victima.i), ka = act.get(agresor.i);
    let contacto;
    if (v === 'agresion') {
      const vx = kv[5].x, vy = kv[5].y;
      act.set(agresor.i, [...ka.filter((k) => k.t < 1.1), kf(1.3, vx - 0.9, vy, 0, 'golpe'), kf(1.9, vx - 1.1, vy, 0, 'encara')]);
      act.set(victima.i, [...kv.filter((k) => k.t < 1.4), kf(1.5, vx, vy, 0, 'dolor'), kf(1.9, vx + 0.9, vy + 0.3, 1)]);
      ev.push({ t: 1.45, tipo: 'contacto', x: vx - 0.4, y: vy, int: 3 });
      for (const e of todos) if (e !== agresor && e !== victima) conPose(act.get(e.i), 0.3, 'encara');
      contacto = { t: 1.45, x: vx - 0.4, y: vy, parte: 'Golpe en la cara', texto: `${this.nombreJ(agresor.i)} golpea en la cara a ${this.nombreJ(victima.i)}: agresión, roja directa.` };
    } else if (v === 'amarillas') {
      const pares = [[ja[0], jd[0], 0.6], [jd[1], ja[1], 1.2], [agresor, victima, 1.8]];
      for (const e of todos) conPose(act.get(e.i), 0.1, 'encara');
      for (const [a, b, t] of pares) {
        conPose(act.get(a.i), t, 'empujon'); conPose(act.get(a.i), t + 0.4, 'encara');
        const pb = interp(act.get(b.i), t);
        ev.push({ t: t + 0.1, tipo: 'contacto', x: pb.x, y: pb.y, int: 1.3, dur: 0.6 });
      }
      contacto = { t: 1.8, x: P.x, y: P.y, parte: 'Empujones fuertes', texto: 'Varios jugadores se encaran y se empujan con fuerza por ambos lados: amarilla a los implicados.' };
    } else {
      conPose(ka, 0.4, 'encara'); conPose(kv, 0.4, 'encara');
      conPose(ka, 1.0, 'empujon'); conPose(ka, 1.3, 'encara');
      ev.push({ t: 1.05, tipo: 'contacto', x: P.x, y: P.y, int: 0.6, dur: 0.6 });
      contacto = { t: 1.05, x: P.x, y: P.y, parte: 'Empujón leve', texto: 'Solo gestos y algún empujón leve, sin violencia: basta con calmar a los jugadores.' };
    }
    const kB = [kf(0, P.x + 3, P.y + 3)];
    return { dur: 2.4, actores: act, balon: kB, eventos: ev, punto: P, contacto, clave: { t: contacto.t, nombre: 'Momento clave' }, inv: { agresor: agresor.i, victima: victima.i }, resaltar: [agresor.i, victima.i] };
  }

  _g_lesion(m) {
    // el teatro solo tiene sentido si un equipo va ganando: es ese equipo el que pierde tiempo
    const gana = this.marcador.L > this.marcador.V ? 'L' : this.marcador.V > this.marcador.L ? 'V' : null;
    if (m.verdad === 'teatro') {
      if (!gana) m.verdad = 'leve';
      else { m.D = gana; m.A = gana === 'L' ? 'V' : 'L'; }
    }
    const v = m.verdad, A = m.A, D = m.D;
    const herido = v === 'teatro' ? D : A, rival = herido === 'L' ? 'V' : 'L';
    const X = (u) => this.X(A, u);
    const vic = this._elegir(herido, ['MED', 'DEL', 'DEF']), otro = this._elegir(rival, ['DEF', 'MED']);
    const u = rnd(42, 72), y0 = rnd(16, 52), ys = y0 > 34 ? -1 : 1, tc = 1.1;
    const act = new Map(), ev = [];
    let kV, kO, kB, contacto;
    if (v === 'cabeza') {
      // los dos saltan a por un balón aéreo y chocan cabeza con cabeza
      kV = [kf(0, X(u - 6), y0 - ys * 3), kf(tc, X(u), y0), kf(tc + 0.05, X(u + 0.2), y0, 1, 'inmovil')];
      kO = [kf(0, X(u + 6), y0 + ys * 3), kf(tc, X(u + 0.7), y0 + ys * 0.3), kf(tc + 0.4, X(u + 1.6), y0 + ys * 0.9, 0, 'tropiezo'), kf(tc + 1, X(u + 2.2), y0 + ys * 1.2, 1)];
      kB = [bk(0, X(u - 30), y0 + ys * 8, 0), ...arco(0, tc, X(u - 30), y0 + ys * 8, X(u + 0.35), y0 + ys * 0.15, 0, 2.1, 7, 9), ...arco(tc, tc + 1, X(u + 0.35), y0 + ys * 0.15, X(u + 9), y0 - ys * 5, 2.1, 0, 0.8, 5)];
      ev.push({ t: tc, tipo: 'contacto', x: X(u + 0.35), y: y0 + ys * 0.15, int: 2 });
      contacto = { t: tc, x: X(u + 0.35), y: y0 + ys * 0.15, parte: 'Choque de cabezas', texto: 'Choque de cabezas en el salto. El jugador cae y se queda inmóvil, sin protegerse: posible conmoción. Hay que parar al instante y llamar a las asistencias.' };
    } else if (v === 'grave') {
      // nadie le toca: apoya mal y la rodilla se dobla
      kV = [kf(0, X(u - 9), y0), kf(tc, X(u), y0, 0, 'tropiezo'), kf(tc + 0.5, X(u + 1.2), y0 + ys * 0.3, 1, 'retuerce')];
      kO = [kf(0, X(u + 7), y0 + ys * 5), kf(tc + 0.6, X(u + 3), y0 + ys * 2.5), kf(2.6, X(u + 2.4), y0 + ys * 2.2)];
      kB = [kf(0, X(u - 8.1), y0), kf(tc, X(u + 0.9), y0), kf(tc + 0.8, X(u + 5), y0 + ys * 1.5)];
      contacto = { t: tc, x: X(u), y: y0, parte: 'Apoyo forzado', texto: 'Nadie le toca: apoya mal y se le dobla la rodilla. Se retuerce agarrándose la pierna: lesión seria, hay que llamar a las asistencias.' };
    } else if (v === 'leve') {
      // golpe pequeño en el tobillo: se sienta y se toca la pierna
      kV = [kf(0, X(u - 8), y0), kf(tc, X(u), y0), kf(tc + 0.15, X(u + 0.4), y0, 1, 'sentado')];
      kO = [kf(0, X(u + 7), y0 + ys * 4), kf(tc - 0.15, X(u + 1), y0 + ys * 0.8, 0, 'entradaPie'), kf(tc + 0.5, X(u - 0.5), y0 + ys * 1.2, 0, ''), kf(2.6, X(u - 3), y0 + ys * 1.5)];
      kB = [kf(0, X(u - 7.1), y0), kf(tc - 0.1, X(u + 0.6), y0 + ys * 0.4), kf(tc + 0.8, X(u - 6), y0 + ys * 4)];
      ev.push({ t: tc, tipo: 'contacto', x: X(u + 0.3), y: y0 + ys * 0.4, int: 0.7, dur: 0.6 });
      contacto = { t: tc, x: X(u + 0.3), y: y0 + ys * 0.4, parte: 'Golpe en el tobillo', texto: 'Un golpe leve en el tobillo, sin falta clara. Se sienta y se toca la pierna, consciente y moviéndose: basta con parar un momento para que le atiendan.' };
    } else {
      // teatro: sin contacto, se deja caer despacio y se tapa la cara
      kV = [kf(0, X(u + 2), y0), kf(tc - 0.3, X(u + 1), y0 + ys * 0.5), kf(tc, X(u + 0.9), y0 + ys * 0.5, 1, 'teatro')];
      kO = [kf(0, X(u - 9), y0 + ys * 6), kf(2.6, X(u - 5.5), y0 + ys * 5)];
      kB = [kf(0, X(u - 10), y0 + ys * 6.5), kf(2.6, X(u - 6), y0 + ys * 5.5)];
      const lejos = Math.hypot(X(u - 7) - X(u + 0.9), ys * 5).toFixed(0);
      contacto = { t: tc, x: X(u + 0.9), y: y0 + ys * 0.5, parte: 'Sin contacto', texto: `Nadie le ha tocado (el rival más cercano está a unos ${lejos} m). Se deja caer despacio y se tapa la cara con el partido a punto de acabar y su equipo ganando: está perdiendo tiempo.` };
    }
    act.set(vic, kV); act.set(otro, kO);
    return { dur: 2.6, actores: act, balon: kB, eventos: ev, punto: { x: X(u), y: y0 }, contacto, clave: { t: contacto.t, nombre: 'Momento clave' }, inv: { victima: vic, atk: otro }, resaltar: [vic, otro] };
  }

  _g_protesta(m) {
    const r = this.ents[IDX_ARB];
    const eq = m.A;
    const js = this.jugadores(eq).filter((e) => e.pos !== 'POR').sort((a, b) => dist(a, r) - dist(b, r)).slice(0, 3);
    const atk = js.find((e) => e.jug.temperamento === 'caliente') || js[0];
    const act = new Map(), ev = [];
    js.forEach((e, k) => {
      const ang = (k - 1) * 0.8 + (r.x > 52.5 ? Math.PI : 0);
      const cerca = e === atk && m.verdad === 'insulto' ? 1.3 : 2.4;
      act.set(e.i, [kf(0, e.x, e.y), kf(1.1, r.x + Math.cos(ang) * cerca, r.y + Math.sin(ang) * cerca), kf(2, r.x + Math.cos(ang) * cerca + rnd(-0.4, 0.4), r.y + Math.sin(ang) * cerca)]);
    });
    act.set(IDX_ARB, [kf(0, r.x, r.y)]);
    ev.push(m.verdad === 'insulto'
      ? { t: 1.2, tipo: 'texto', texto: '#@!!', x: r.x, y: r.y - 3, dur: 0.9, color: '#ff5a5a', tam: 2.4, subir: true }
      : { t: 1.2, tipo: 'texto', texto: '¿¡?!', x: r.x, y: r.y - 3, dur: 0.9, color: '#fff', tam: 2.2, subir: true });
    return { dur: 2.0, actores: act, balon: [kf(0, this.balon.x, this.balon.y)], eventos: ev, punto: { x: r.x, y: r.y }, inv: { atk: atk.i }, resaltar: [atk.i] };
  }
}

function interp(kfs, t) {
  if (t <= kfs[0].t) return kfs[0];
  for (let k = 0; k < kfs.length - 1; k++) {
    const a = kfs[k], b = kfs[k + 1];
    if (t < b.t) {
      const f = (t - a.t) / (b.t - a.t);
      return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), c: a.c, z: lerp(a.z || 0, b.z || 0, f) };
    }
  }
  return kfs[kfs.length - 1];
}
