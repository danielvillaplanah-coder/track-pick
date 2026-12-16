// Motor del partido "en vivo" (entre tus jugadas): fútbol con lógica.
// Equipo 0 = el tuyo (índices 0-10, ataca hacia x = 105). Equipo 1 = rival (11-21, ataca hacia x = 0). 22 = árbitro.
// El marcador lo decide el nivel de los equipos (el partido programa goles y ocasiones con "programar");
// el motor se encarga de que se vean: construcción de la jugada, pases, presión, entradas, saques, córners, faltas y disparos.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 4-3-3 en coordenadas "propias" (el equipo ataca hacia x = 105)
const FORM = [[5, 34], [20, 10], [18, 26], [18, 42], [20, 58], [38, 18], [35, 34], [38, 50], [56, 12], [60, 34], [56, 56]];
const ARB = 22;
const eqDe = (i) => (i < 11 ? 0 : 1);
const idx = (t, k) => t * 11 + k;
const kDe = (i) => i % 11;
const gxDe = (t) => (t === 0 ? 105 : 0); // portería que ataca el equipo t
const rel = (t, p) => (t === 0 ? { x: p.x, y: p.y } : { x: 105 - p.x, y: 68 - p.y });
const abs = rel; // la transformación es su propia inversa
// distancia de un punto a un segmento (para ver quién puede cortar un pase)
function aSegmento(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
  const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L, 0, 1);
  return { d: Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y), u, x: a.x + dx * u, y: a.y + dy * u };
}

export class MotorJuego {
  /**
   * pos: array compartido de 23 posiciones {x, y, pose, poseT}; bola: objeto {x, y, z} (se sustituye, leer siempre motor.bola)
   * cfg: { yoI, nivel: [factor mío, factor rival], nombre(i), aviso: { feed(t, cls), rotulo(t, cls, ms), gol(eq, i), stats() } }
   */
  constructor(pos, cfg) {
    this.pos = pos; this.cfg = cfg;
    this.v = pos.map(() => ({ x: 0, y: 0 }));
    this.bola = { x: 52.5, y: 34, z: 0 };
    this.dueno = null; // índice con el balón en los pies
    this.vuelo = null; // { desde, hacia, t, dur, arco, tipo, receptor, fin }
    this.parado = null; // saque a balón parado
    this.estado = 'juego'; // juego | celebra | repe
    this.pend = []; // goles y ocasiones programados { eq, tipo, t }
    this.t = 0; // segundos de juego del motor
    this.ultimo = 0; // equipo del último toque
    this.posesion = 0;
    this.decT = 0; this.inmune = 0;
    this.carrera = [null, null]; // desmarque en curso de cada equipo { i, x, y, hasta }
    this.buf = []; this.repe = null;
    this.cam = { tipo: 'tv' };
    this.est = { pos: [1, 1], tiros: [0, 0], puerta: [0, 0], corners: [0, 0], faltas: [0, 0], amarillas: [0, 0], pases: [0, 0], cortes: [0, 0], robos: [0, 0], fdj: [0, 0], goles: [0, 0] };
    this.amarillas = {};
  }

  nombre(i) { return this.cfg.nombre(i); }
  _feed(t, cls) { this.cfg.aviso.feed(t, cls); }
  _rot(t, cls, ms) { this.cfg.aviso.rotulo(t, cls, ms); }
  _pose(i, pose, durar = 0.6) { const p = this.pos[i]; p.pose = pose; p.poseT = 0; p.poseHasta = durar; }

  // ---------- API para el partido ----------
  programar(eq, tipo) { this.pend.push({ eq, tipo, t: this.t }); }
  saqueCentro(eq) {
    this._colocarFormacion(eq);
    this.dueno = null; this.vuelo = null;
    this.bola = { x: 52.5, y: 34, z: 0 };
    this.parado = { tipo: 'centro', eq, punto: { x: 52.5, y: 34 }, t: 0, espera: 1.6, lanzador: idx(eq, 9) === this.cfg.yoI ? idx(eq, 8) : idx(eq, 9) };
    this.estado = 'juego';
  }
  // tras una jugada tuya, el juego sigue desde donde quedó
  reanudar(res) {
    this.vuelo = null; this.parado = null; this.estado = 'juego';
    for (const p of this.pos) { p.pose = null; }
    if (res === 'gol' || res === 'asistencia') return this.saqueCentro(1);
    const b = { x: clamp(this.bola.x, 1, 104), y: clamp(this.bola.y, 1, 67), z: 0 };
    if (res === 'fuera') return this._balonParado('puerta', 1, { x: 99.5, y: 34 });
    if (res === 'fueraJuego') return this._balonParado('falta', 1, { x: clamp(b.x - 3, 60, 100), y: b.y });
    if (res === 'parada' || res === 'poste') { this._darBalon(idx(1, 0)); return; }
    const eq = res === 'perdida' ? 1 : 0;
    this._darBalon(this._masCercano(eq, b, true));
  }
  pausar() { this.parado = null; this.vuelo = null; }

  // ---------- Paso de simulación ----------
  paso(dt) {
    this.t += dt;
    if (this.estado === 'repe') return this._pasoRepe(dt);
    for (const p of this.pos) if (p.pose && p.poseHasta != null) { p.poseT = (p.poseT || 0) + dt; if (p.poseT > p.poseHasta) { p.pose = null; p.poseHasta = null; } }
    if (this.estado === 'celebra') { this._pasoCelebra(dt); this._grabar(); return; }
    this.est.pos[this.posesion] += dt;
    this._comprobarPendientes();
    if (this.parado) this._pasoParado(dt);
    else if (this.vuelo) this._pasoVuelo(dt);
    else if (this.dueno != null) this._pasoConduccion(dt);
    else this._pasoSuelto();
    this._moverJugadores(dt);
    this._moverArbitro(dt);
    this._grabar();
  }

  // ---------- Hacia dónde va cada jugador ----------
  _lineaFuera(t) {
    // línea del penúltimo defensor rival (en coordenadas del equipo t)
    const xs = [];
    for (let k = 0; k < 11; k++) xs.push(rel(t, this.pos[idx(1 - t, k)]).x);
    xs.sort((a, b) => b - a);
    return Math.max(xs[1], 52.5);
  }
  _objetivo(i) {
    const t = eqDe(i), k = kDe(i), b = rel(t, this.bola);
    const ataca = this.posesion === t;
    let [x, y] = FORM[k];
    if (k === 0) { // portero
      const sal = b.x < 30 ? clamp((30 - b.x) * 0.12, 0, 3) : 0;
      return abs(t, { x: 4 + sal, y: 34 + (b.y - 34) * 0.22 });
    }
    if (ataca) {
      x += clamp((b.x - 35) * 0.55, -6, 30);
      y = 34 + (y - 34) * 1.12 + (b.y - 34) * 0.15;
      if (k >= 8) x = Math.min(x + 3, this._lineaFuera(t) - 0.8);
      if ((k === 1 || k === 4) && b.x > 48 && Math.sign(y - 34) === Math.sign(b.y - 34)) x += 9; // el lateral sube
    } else {
      x += clamp((b.x - 55) * 0.5, -15, 12) - 4;
      y += (b.y - y) * 0.33;
      if (k >= 1 && k <= 4) x = Math.min(x, clamp(b.x - 9, 12, 44)); // la línea defensiva no se deja superar
    }
    return abs(t, { x: clamp(x, 2, 103), y: clamp(y, 2, 66) });
  }
  _moverJugadores(dt) {
    const tg = [], vmax = [];
    for (let i = 0; i < 22; i++) { tg[i] = this._objetivo(i); vmax[i] = 5; }
    const bp = this.vuelo ? this.vuelo.hacia : this.bola;
    // presión y cobertura del equipo que defiende
    if (this.dueno != null && !this.parado) {
      const d = 1 - eqDe(this.dueno), car = this.pos[this.dueno];
      const orden = this._orden(d, car).filter((i) => kDe(i) !== 0);
      const urg = this._urgencia(d);
      tg[orden[0]] = { x: car.x, y: car.y }; vmax[orden[0]] = 6.2 + urg;
      const gDef = d === 0 ? 0 : 105; // portería que defienden
      tg[orden[1]] = { x: car.x + (gDef - car.x) * 0.18, y: car.y + (34 - car.y) * 0.3 }; vmax[orden[1]] = 5.6;
      // apoyos del que lleva el balón
      const a = eqDe(this.dueno), dir = a === 0 ? 1 : -1;
      const comp = this._orden(a, car).filter((i) => i !== this.dueno && kDe(i) !== 0).slice(0, 2);
      comp.forEach((i, n) => {
        const lado = n === 0 ? 1 : -1, adelante = n === 0 ? 9 : -6;
        tg[i] = { x: clamp(car.x + dir * adelante, 3, 102), y: clamp(car.y + lado * (car.y > 34 ? -1 : 1) * 11, 3, 65) };
        vmax[i] = 5.6;
      });
      // desmarque de ruptura de un delantero
      const c = this.carrera[a];
      if (c && this.t < c.hasta && c.i !== this.dueno) { tg[c.i] = { x: c.x, y: c.y }; vmax[c.i] = 7.2; }
      else if (Math.random() < 0.008 && rel(a, car).x > 40) {
        const del = [8, 9, 10].map((kk) => idx(a, kk)).filter((i) => i !== this.dueno && i !== this.cfg.yoI);
        if (del.length) {
          const i = pick(del), lf = this._lineaFuera(a), r = rel(a, this.pos[i]);
          this.carrera[a] = { i, ...abs(a, { x: clamp(lf + rnd(6, 12), 60, 99), y: clamp(r.y + rnd(-6, 6), 8, 60) }), hasta: this.t + 2.5 };
        }
      }
    }
    // balón suelto o en vuelo: los más cercanos van a por él
    if (this.dueno == null && !this.parado) {
      for (const eq of [0, 1]) {
        const o = this._orden(eq, bp)[0];
        if (o != null) { tg[o] = { x: bp.x, y: bp.y }; vmax[o] = 6.8; }
      }
      if (this.vuelo?.receptor != null) { tg[this.vuelo.receptor] = { x: this.vuelo.hacia.x, y: this.vuelo.hacia.y }; vmax[this.vuelo.receptor] = 7; }
    }
    // balón parado: el lanzador va al balón y el resto se coloca
    if (this.parado) {
      const P = this.parado;
      if (P.tipo === 'corner') this._colocarCorner(P, tg);
      if (P.lanzador != null) { tg[P.lanzador] = { x: P.punto.x - (P.eq === 0 ? 0.6 : -0.6), y: P.punto.y }; vmax[P.lanzador] = 6; }
    }
    if (this.dueno != null && !this.parado) tg[this.dueno] = this.conduce || this.pos[this.dueno];
    for (let i = 0; i < 22; i++) {
      const p = this.pos[i], v = this.v[i];
      if (p.pose && ['tropiezo', 'caidaFuerte', 'celebra', 'rodillas'].includes(p.pose)) { v.x *= 0.8; v.y *= 0.8; continue; }
      const dx = tg[i].x - p.x, dy = tg[i].y - p.y, d = Math.hypot(dx, dy);
      const vel = i === this.dueno ? Math.min(5.6, d * 2) : Math.min(vmax[i], d * 1.4);
      const dvx = d > 0.05 ? dx / d * vel : 0, dvy = d > 0.05 ? dy / d * vel : 0;
      const k = Math.min(1, dt * 4.5);
      v.x += (dvx - v.x) * k; v.y += (dvy - v.y) * k;
      p.x = clamp(p.x + v.x * dt, -2, 107); p.y = clamp(p.y + v.y * dt, -2, 70);
      if (!p.pose && kDe(i) === 0) p.pose = 'portero';
    }
  }
  _moverArbitro(dt) {
    const r = this.pos[ARB], b = this.bola;
    const obj = { x: clamp(b.x - 9, 8, 97), y: clamp(b.y + 10, 6, 62) };
    const dx = obj.x - r.x, dy = obj.y - r.y, d = Math.hypot(dx, dy), v = Math.min(5.5, d * 0.9) * dt;
    if (d > 0.1) { r.x += dx / d * v; r.y += dy / d * v; }
  }
  _orden(eq, p) {
    const out = [];
    for (let k = 0; k < 11; k++) out.push(idx(eq, k));
    return out.sort((a, b) => dist(this.pos[a], p) - dist(this.pos[b], p));
  }
  _masCercano(eq, p, sinPortero = false) { return this._orden(eq, p).find((i) => !sinPortero || kDe(i) !== 0); }
  _colocarFormacion(eqSaca) {
    for (let i = 0; i < 22; i++) {
      const t = eqDe(i), [x, y] = FORM[kDe(i)];
      const r = { x: Math.min(x * 0.85, 50), y };
      if (t === eqSaca && kDe(i) === 9) r.x = 52;
      const a = abs(t, r);
      Object.assign(this.pos[i], a, { pose: kDe(i) === 0 ? 'portero' : null });
      this.v[i].x = 0; this.v[i].y = 0;
    }
    this.pos[ARB].x = 45; this.pos[ARB].y = 44;
    this.posesion = eqSaca;
  }

  // ---------- Goles y ocasiones programados ----------
  _pendiente(eq) { return this.pend.find((p) => p.eq === eq); }
  _urgencia(eq) { const p = this._pendiente(eq); return p ? clamp((this.t - p.t) / 10, 0, 1.5) : 0; }
  _comprobarPendientes() {
    for (const p of this.pend) {
      const edad = this.t - p.t;
      if (edad > 20 && !this.parado && !this.vuelo) {
        // la jugada se hace esperar: un robo cerca del balón o un disparo desde la frontal
        if (this.dueno == null || eqDe(this.dueno) !== p.eq) {
          const i = this._masCercano(p.eq, this.bola, true);
          if (dist(this.pos[i], this.bola) < 4) { this._darBalon(i); this._feed(`${this._min()} Balón recuperado por ${this.nombre(i)}`); }
        } else if (edad > 30 && rel(p.eq, this.pos[this.dueno]).x > 74 && this.dueno !== this.cfg.yoI) this._disparar(this.dueno, this._sacarPendiente(p.eq));
        return;
      }
    }
  }
  _sacarPendiente(eq) {
    const k = this.pend.findIndex((p) => p.eq === eq);
    if (k < 0) return null;
    return this.pend.splice(k, 1)[0];
  }

  // ---------- Con el balón en los pies ----------
  _darBalon(i) {
    this.dueno = i; this.vuelo = null; this.decT = rnd(0.35, 1.1); this.inmune = 0.35;
    this.ultimo = eqDe(i); this.posesion = eqDe(i); this.conduce = null;
    const p = this.pos[i];
    this.bola = { x: p.x, y: p.y, z: 0 };
  }
  _pasoConduccion(dt) {
    const i = this.dueno, t = eqDe(i), p = this.pos[i], r = rel(t, p);
    this.inmune -= dt; this.decT -= dt;
    // ¿hay espacio por delante?
    const rivales = this._orden(1 - t, p);
    const cerca = rivales.filter((j) => dist(this.pos[j], p) < 7 && rel(t, this.pos[j]).x > r.x - 1);
    const presion = dist(this.pos[rivales[0]], p);
    const pend = this._pendiente(t);
    let obj;
    if (kDe(i) === 0) obj = { x: r.x, y: r.y };
    else if (!cerca.length) obj = { x: r.x + 6, y: r.y + (34 - r.y) * (r.x > 75 ? 0.15 : 0.04) };
    else { const q = rel(t, this.pos[cerca[0]]); obj = { x: r.x + 1.5, y: r.y + (r.y > q.y ? 4 : -4) }; }
    obj.x = clamp(obj.x, 2, 101); obj.y = clamp(obj.y, 3, 65);
    this.conduce = abs(t, obj);
    // el balón va pegado al pie, un poco por delante
    const v = this.v[i], sp = Math.hypot(v.x, v.y);
    const dir = sp > 0.5 ? { x: v.x / sp, y: v.y / sp } : { x: t === 0 ? 1 : -1, y: 0 };
    const toque = 0.45 + 0.4 * Math.abs(Math.sin(this.t * 5 + i));
    this.bola = { x: p.x + dir.x * toque, y: p.y + dir.y * toque, z: 0 };
    // entradas del rival
    if (this.inmune <= 0) {
      const d = rivales[0];
      if (dist(this.pos[d], p) < 2) {
        const f = this.cfg.nivel[1 - t] * (1 + this._urgencia(1 - t) * 3);
        if (Math.random() < 2 * f * dt) return this._entrada(d, i);
      }
    }
    // ¿disparo?
    const dGol = Math.hypot(105 - r.x, 34 - r.y);
    const enZona = dGol < 25 && Math.abs(r.y - 34) < 18 && kDe(i) !== 0 && i !== this.cfg.yoI;
    if (enZona && pend) return this._disparar(i, this._sacarPendiente(t));
    if (enZona && this.decT <= 0 && Math.random() < 0.35) return this._disparar(i, null);
    // disparo lejano por sorpresa
    if (!enZona && this.decT <= 0 && dGol < 32 && Math.abs(r.y - 34) < 14 && kDe(i) >= 5 && i !== this.cfg.yoI && Math.random() < 0.12) return this._disparar(i, null);
    // ¿pase?
    if (this.decT <= 0 || (presion < 2.3 && Math.random() < dt * 3)) {
      if (presion > 6 && !cerca.length && this.decT > -1.6 && kDe(i) !== 0) return; // sigue conduciendo con espacio
      // centro desde la banda
      if (r.x > 86 && Math.abs(r.y - 34) > 15 && Math.random() < 0.7) return this._centro(i);
      this._pase(i);
    }
  }
  _entrada(d, i) {
    const t = eqDe(i);
    if (Math.random() < 0.34) { // falta
      this._pose(d, 'entradaPie', 0.7); this._pose(i, 'tropiezo', 1.6);
      this.est.faltas[1 - t]++;
      let txt = `${this._min()} Falta de ${this.nombre(d)} sobre ${this.nombre(i)}`;
      if (Math.random() < 0.18) {
        this.est.amarillas[1 - t]++;
        this.amarillas[d] = (this.amarillas[d] || 0) + 1;
        txt += '. Tarjeta amarilla 🟨';
        this._rot(`🟨 Amarilla para ${this.nombre(d)}`, 'mal', 1800);
      }
      this._feed(txt);
      return this._balonParado('falta', t, { x: this.pos[i].x, y: this.pos[i].y });
    }
    // robo limpio
    this.est.robos[1 - t]++;
    this._pose(d, 'entradaPie', 0.5);
    this.dueno = null;
    const p = this.pos[d];
    this.vuelo = { desde: { ...this.bola }, hacia: { x: p.x + rnd(-1.5, 1.5), y: p.y + rnd(-1.5, 1.5) }, t: 0, dur: 0.35, arco: 0, tipo: 'robo', receptor: d };
    this.ultimo = 1 - t;
  }
  _pase(i, forzar = null) {
    const t = eqDe(i), p = this.pos[i], r = rel(t, p), pend = this._pendiente(t);
    const rivales = [...Array(11)].map((_, k) => idx(1 - t, k));
    const libre = (q) => Math.min(...rivales.map((j) => dist(this.pos[j], q)));
    let mejor = null, mejorV = -1e9;
    for (let k = 0; k < 11; k++) {
      const m = idx(t, k);
      if (m === i) continue;
      const q = this.pos[m], d = dist(p, q);
      if (d < 5 || (d > 38 && kDe(i) > 4)) continue;
      const qr = rel(t, q);
      const avance = qr.x - r.x;
      const linea = Math.min(...rivales.map((j) => aSegmento(this.pos[j], p, q).d));
      let v = avance * (pend ? 0.75 : 0.32) + Math.min(libre(q), 10) * 0.6 + Math.min(linea, 6) * 0.9 - Math.abs(d - 16) * 0.1 + rnd(0, 3);
      if (k === 0) v -= 12;
      if (qr.x > this._lineaFuera(t) + 0.5) v -= 8; // estaría en fuera de juego
      if (v > mejorV) { mejorV = v; mejor = m; }
    }
    // el desmarque en carrera pide el balón al hueco
    const c = this.carrera[t];
    if (c && this.t < c.hasta && c.i !== i && dist(p, this.pos[c.i]) < 40 && Math.random() < (pend ? 0.6 : 0.3)) mejor = c.i;
    if (forzar != null) mejor = forzar;
    if (mejor == null) { this.decT = 0.6; return; }
    const q = this.pos[mejor], vq = this.v[mejor];
    const d = dist(p, q);
    const largo = d > 26;
    const vel = largo ? 25 : 20;
    let dur = d / vel + 0.1;
    let hacia = { x: clamp(q.x + vq.x * dur * 0.8, 1, 104), y: clamp(q.y + vq.y * dur * 0.8, 1, 67) };
    // fuera de juego (en el momento del pase)
    const lf = this._lineaFuera(t);
    const adelantado = kDe(mejor) >= 8 && rel(t, q).x > Math.max(r.x + 8, 60) && Math.random() < 0.05; // se le fue la carrera
    if (adelantado || (rel(t, q).x > lf + 0.4 && rel(t, q).x > r.x && rel(t, q).x > 52.5)) {
      this._pose(i, 'pase', 0.4);
      this._feed(`${this._min()} Fuera de juego de ${this.nombre(mejor)}`);
      this._rot('🚩 Fuera de juego', '', 1300);
      this.est.fdj[t]++;
      this.dueno = null;
      return this._balonParado('falta', 1 - t, { x: q.x, y: q.y });
    }
    // pase fallado
    const f = this.cfg.nivel[t];
    if (Math.random() < 0.07 / f + (largo ? 0.1 : 0)) { hacia = { x: clamp(hacia.x + rnd(-6, 6), -3, 108), y: clamp(hacia.y + rnd(-7, 7), -3, 71) }; mejor = null; }
    // ¿lo corta un rival?
    let corta = null;
    for (const j of rivales) {
      if (kDe(j) === 0) continue;
      const s = aSegmento(this.pos[j], p, hacia);
      if (s.u < 0.15 || s.u > 0.92) continue;
      const fr = this.cfg.nivel[1 - t] * (1 + this._urgencia(1 - t) * 3);
      if (s.d < 2.6 && Math.random() < ((2.6 - s.d) / 2.6) * 0.55 * fr) { corta = { j, s }; break; }
    }
    this._pose(i, 'pase', 0.4);
    this.dueno = null; this.ultimo = t;
    if (corta) {
      dur = Math.max(0.25, dur * corta.s.u);
      this.est.cortes[1 - t]++;
      this.vuelo = { desde: { ...this.bola }, hacia: { x: corta.s.x, y: corta.s.y }, t: 0, dur, arco: largo ? 1.2 : 0, tipo: 'corte', receptor: corta.j };
      return;
    }
    this.est.pases[t]++;
    this.vuelo = { desde: { ...this.bola }, hacia, t: 0, dur, arco: largo ? Math.min(6, d * 0.12) : 0.15, tipo: 'pase', receptor: mejor };
  }
  _centro(i) {
    const t = eqDe(i), g = rel(t, this.pos[i]);
    const hacia = abs(t, { x: rnd(95, 100), y: 34 + rnd(-5, 5) + (g.y > 34 ? -1 : 1) });
    this._pose(i, 'pase', 0.4);
    this.dueno = null; this.ultimo = t;
    this.vuelo = { desde: { ...this.bola }, hacia, t: 0, dur: 1.05, arco: 3.6, tipo: 'centro', eq: t };
    this._feed(`${this._min()} Centro de ${this.nombre(i)} al área`);
  }

  // ---------- Balón en el aire o rodando ----------
  _pasoVuelo(dt) {
    const V = this.vuelo;
    V.t += dt;
    const u = clamp(V.t / V.dur, 0, 1);
    // el pase raso sale fuerte y pierde velocidad
    const uu = V.tipo === 'pase' || V.tipo === 'corte' || V.tipo === 'robo' ? Math.min(1, u * (1.25 - 0.25 * u)) : u;
    this.bola = { x: V.desde.x + (V.hacia.x - V.desde.x) * uu, y: V.desde.y + (V.hacia.y - V.desde.y) * uu, z: (V.desde.z || 0) * (1 - u) + (V.hacia.z || 0) * u + Math.sin(u * Math.PI) * (V.arco || 0) };
    if (V.tipo === 'tiro' && u >= 1) return this._finTiro(V);
    if (u < 1) {
      // un compañero llega antes y la controla
      if (V.receptor != null && V.tipo !== 'tiro' && dist(this.pos[V.receptor], this.bola) < 0.8 && u > 0.6) return this._recibe(V.receptor);
      return;
    }
    if (V.tipo === 'centro') return this._remateCentro(V);
    if (this._fuera()) return;
    if (V.receptor != null && dist(this.pos[V.receptor], this.bola) < 2.2) return this._recibe(V.receptor);
    this.vuelo = null; // queda suelto
  }
  _recibe(i) {
    this._darBalon(i);
  }
  _pasoSuelto() {
    if (this._fuera()) return;
    for (const eq of [0, 1]) {
      const o = this._orden(eq, this.bola)[0];
      if (o != null && dist(this.pos[o], this.bola) < 1) return this._darBalon(o);
    }
  }
  _fuera() {
    const b = this.bola, ult = this.ultimo;
    if (b.y < -0.2 || b.y > 68.2) { this._balonParado('banda', 1 - ult, { x: clamp(b.x, 1, 104), y: b.y < 0 ? 0 : 68 }); return true; }
    if (b.x > 105.2) {
      if (ult === 1) this._balonParado('corner', 0, { x: 104.5, y: b.y < 34 ? 0.6 : 67.4 });
      else this._balonParado('puerta', 1, { x: 99.5, y: 34 });
      return true;
    }
    if (b.x < -0.2) {
      if (ult === 0) this._balonParado('corner', 1, { x: 0.5, y: b.y < 34 ? 0.6 : 67.4 });
      else this._balonParado('puerta', 0, { x: 5.5, y: 34 });
      return true;
    }
    return false;
  }

  // ---------- Balón parado ----------
  _balonParado(tipo, eq, punto) {
    this.dueno = null; this.vuelo = null;
    this.bola = { x: punto.x, y: punto.y, z: 0 };
    let lanzador = tipo === 'puerta' ? idx(eq, 0) : this._masCercano(eq, punto, true);
    if (lanzador === this.cfg.yoI && tipo !== 'banda') lanzador = this._orden(eq, punto).find((i) => i !== this.cfg.yoI && kDe(i) !== 0);
    this.parado = { tipo, eq, punto, t: 0, espera: tipo === 'corner' ? 2.4 : tipo === 'falta' ? 2.0 : tipo === 'puerta' ? 1.8 : 1.4, lanzador };
    this.posesion = eq;
    if (tipo === 'corner') { this.est.corners[eq]++; this._feed(`${this._min()} Córner para ${this.cfg.equipo(eq)}`); }
    if (tipo === 'puerta') this._feed(`${this._min()} Saque de puerta`);
  }
  _colocarCorner(P, tg) {
    const a = P.eq, d = 1 - a;
    const at = [5, 6, 7, 8, 9, 10, 2, 3].map((k) => idx(a, k)).filter((i) => i !== P.lanzador);
    at.slice(0, 6).forEach((i, n) => { tg[i] = abs(a, { x: 92 + (n % 3) * 3.5, y: 26 + n * 3 }); });
    [1, 2, 3, 4, 5, 6, 7, 9].map((k) => idx(d, k)).forEach((i, n) => { tg[i] = abs(d, { x: 6 + (n % 3) * 3.5, y: 28 + n * 1.6 }); });
  }
  _pasoParado(dt) {
    const P = this.parado;
    P.t += dt;
    this.bola = { x: P.punto.x, y: P.punto.y, z: 0 };
    const L = this.pos[P.lanzador];
    if (P.t < P.espera || dist(L, P.punto) > 1.4) { if (P.t > P.espera + 4) Object.assign(L, { x: P.punto.x - 0.5, y: P.punto.y }); return; }
    this.parado = null;
    const a = P.eq;
    Object.assign(L, { x: P.punto.x - (a === 0 ? 0.5 : -0.5), y: P.punto.y });
    this._darBalon(P.lanzador);
    if (P.tipo === 'centro') { this._feed(`${this._min()} Saca de centro ${this.cfg.equipo(a)}`); return this._pase(P.lanzador, idx(a, 6)); }
    if (P.tipo === 'banda') { this._pose(P.lanzador, 'pase', 0.5); return this._pase(P.lanzador); }
    if (P.tipo === 'puerta') {
      const obj = pick([5, 6, 7, 8, 9, 10].map((k) => idx(a, k)));
      return this._pase(P.lanzador, obj);
    }
    if (P.tipo === 'corner') { this._pose(P.lanzador, 'pase', 0.4); return this._centro(P.lanzador); }
    if (P.tipo === 'falta') {
      const r = rel(a, P.punto), dGol = Math.hypot(105 - r.x, 34 - r.y);
      if (dGol < 30 && Math.abs(r.y - 34) < 16) {
        const pend = this._pendiente(a);
        this._feed(`${this._min()} Falta peligrosa: ${this.nombre(P.lanzador)} se prepara`);
        if (pend || Math.random() < 0.6) return this._disparar(P.lanzador, pend ? this._sacarPendiente(a) : null, true);
        return this._centro(P.lanzador);
      }
      return this._pase(P.lanzador);
    }
  }

  // ---------- Remates ----------
  _remateCentro(V) {
    const a = V.eq, b = this.bola;
    const at = this._orden(a, b).find((i) => kDe(i) !== 0 && i !== this.cfg.yoI);
    const de = this._orden(1 - a, b).find((i) => kDe(i) !== 0);
    const pend = this._pendiente(a);
    const gana = pend || (dist(this.pos[at], b) < dist(this.pos[de], b) + 1 && Math.random() < 0.45 * this.cfg.nivel[a]);
    if (gana) {
      Object.assign(this.pos[at], { x: b.x - (a === 0 ? 0.4 : -0.4), y: b.y });
      this._pose(at, 'cabezazo', 0.7);
      this.bola = { ...b, z: 2.0 };
      return this._disparar(at, pend ? this._sacarPendiente(a) : null, false, true);
    }
    // despeje del defensa
    Object.assign(this.pos[de], { x: b.x + (a === 0 ? 0.4 : -0.4), y: b.y });
    this._pose(de, 'cabezazo', 0.7);
    this.ultimo = 1 - a;
    if (Math.random() < 0.3) { // la manda a córner
      this._feed(`${this._min()} ${this.nombre(de)} la manda a córner`);
      this.vuelo = { desde: { ...b, z: 2 }, hacia: { x: a === 0 ? 106.5 : -1.5, y: b.y < 34 ? rnd(4, 16) : rnd(52, 64), z: 0 }, t: 0, dur: 0.7, arco: 2, tipo: 'despeje' };
      return;
    }
    const hacia = abs(1 - a, { x: rnd(28, 45), y: clamp(rel(1 - a, b).y + rnd(-18, 18), 4, 64) });
    this.vuelo = { desde: { ...b, z: 2 }, hacia, t: 0, dur: 1.1, arco: 4, tipo: 'despeje' };
    this._feed(`${this._min()} Despeja ${this.nombre(de)}`);
  }
  _disparar(i, pend, falta = false, cabeza = false) {
    const t = eqDe(i), p = this.pos[i], gx = gxDe(t), dir = t === 0 ? 1 : -1;
    let fin;
    if (pend?.tipo === 'gol') fin = 'gol';
    else if (pend) fin = Math.random() < 0.5 ? 'parada' : Math.random() < 0.7 ? 'fuera' : 'poste';
    else fin = Math.random() < 0.42 ? 'parada' : Math.random() < 0.9 ? 'fuera' : 'poste';
    const lado = Math.random() < 0.5 ? -1 : 1;
    const ty = fin === 'gol' ? 34 + lado * rnd(0.8, 3.1) : fin === 'parada' ? 34 + lado * rnd(0.2, 2.6) : fin === 'poste' ? 34 + lado * 3.66 : 34 + lado * rnd(4.2, 7.5);
    const tz = fin === 'fuera' && Math.random() < 0.4 ? rnd(2.7, 4.2) : rnd(0.2, cabeza ? 1.8 : 2.1);
    const d = Math.hypot(gx - p.x, ty - p.y);
    this._pose(i, cabeza ? 'cabezazo' : 'disparo', 0.6);
    this.dueno = null; this.ultimo = t;
    this.est.tiros[t]++;
    if (fin === 'gol' || fin === 'parada') this.est.puerta[t]++;
    const hacia = { x: gx + dir * 0.3, y: ty, z: tz };
    this.vuelo = { desde: { ...this.bola }, hacia, t: 0, dur: d / (falta ? 22 : cabeza ? 17 : 27) + 0.12, arco: falta ? 1.8 : 0, tipo: 'tiro', fin, tirador: i, eq: t };
    // el portero se estira
    const gk = idx(1 - t, 0), pg = this.pos[gk];
    if (fin !== 'fuera' || Math.random() < 0.4) {
      const izq = (ty - pg.y) * dir > 0; // visto desde el portero
      this._pose(gk, izq ? 'estiradaDer' : 'estiradaIzq', 1.4);
      this.v[gk].y = clamp((ty - pg.y) * 2.2, -6, 6);
    }
    this._feed(`${this._min()} ${falta ? 'Lanza la falta' : cabeza ? 'Remata de cabeza' : 'Dispara'} ${this.nombre(i)}…`, t === 0 ? 'bien' : 'mal');
  }
  _finTiro(V) {
    const t = V.eq, gx = gxDe(t), dir = t === 0 ? 1 : -1, gk = idx(1 - t, 0);
    this.vuelo = null;
    if (V.fin === 'gol') {
      this.vuelo = { desde: { ...this.bola }, hacia: { x: gx + dir * 1.7, y: this.bola.y, z: 0 }, t: 0, dur: 0.35, arco: 0, tipo: 'red' };
      this.bola = { ...this.vuelo.hacia };
      return this._gol(t, V.tirador);
    }
    if (V.fin === 'fuera') { this._feed(`${this._min()} ¡Fuera! Se marcha desviado`); this.bola = { x: gx + dir * 2, y: this.bola.y, z: 0 }; this.ultimo = t; this._fuera(); return; }
    if (V.fin === 'poste') {
      this._feed(`${this._min()} ¡Al palo!`, t === 0 ? 'bien' : 'mal'); this._rot('¡Al palo!', '', 1300);
      this.ultimo = t;
      this.vuelo = { desde: { ...this.bola }, hacia: { x: gx - dir * rnd(6, 12), y: 34 + rnd(-9, 9), z: 0 }, t: 0, dur: 0.7, arco: 0.8, tipo: 'rechace' };
      return;
    }
    // parada
    const r = Math.random();
    this._feed(`${this._min()} ¡Parada de ${this.nombre(gk)}!`, t === 0 ? 'mal' : 'bien');
    if (r < 0.4) { this.ultimo = 1 - t; this._rot('¡Paradón!', '', 1200); this.bola = { x: gx + dir * 1.5, y: this.bola.y < 34 ? 30 : 38, z: 0 }; this._balonParado('corner', t, { x: t === 0 ? 104.5 : 0.5, y: this.bola.y < 34 ? 0.6 : 67.4 }); return; }
    if (r < 0.75) { this._darBalon(gk); this.decT = 1.6; this.inmune = 3; return; }
    this.ultimo = 1 - t;
    this.vuelo = { desde: { ...this.bola }, hacia: { x: gx - dir * rnd(5, 11), y: 34 + rnd(-10, 10), z: 0 }, t: 0, dur: 0.6, arco: 0.6, tipo: 'rechace' };
  }

  // ---------- Gol: celebración, repetición y saque de centro ----------
  _gol(t, i) {
    this.estado = 'celebra';
    this.tCel = 0; this.rodilla = false; this.goleador = i; this.eqGol = t;
    this.tGol = this.t;
    this.dueno = null; this.parado = null;
    this.est.goles[t]++;
    this.cfg.aviso.gol(t, i);
    const p = this.pos[i];
    this.esquina = { x: t === 0 ? 103 : 2, y: p.y < 34 ? 3 : 65 };
    this._pose(i, 'celebra', 99);
    this._pose(idx(1 - t, 0), 'lamento', 99);
  }
  _pasoCelebra(dt) {
    this.tCel += dt;
    if (this.vuelo?.tipo === 'red') { this.vuelo.t += dt; if (this.vuelo.t > this.vuelo.dur) this.vuelo = null; }
    const t = this.eqGol, e = this.esquina;
    const comps = this._orden(t, this.pos[this.goleador]).filter((i) => kDe(i) !== 0 && i !== this.goleador).slice(0, 4);
    const mueve = (i, obj, v) => { const p = this.pos[i], dx = obj.x - p.x, dy = obj.y - p.y, d = Math.hypot(dx, dy); if (d > 0.3) { const s = Math.min(v, d * 2) * dt; p.x += dx / d * s; p.y += dy / d * s; } };
    mueve(this.goleador, e, 6.5);
    comps.forEach((i, n) => { mueve(i, { x: e.x - (t === 0 ? 1 : -1) * (1.2 + n * 0.6), y: e.y + (e.y < 34 ? 1 : -1) * (0.8 + (n % 2)) }, 6.5); if (this.tCel > 1.6) this._pose(i, 'celebra', 99); });
    if (this.tCel > 2.3 && !this.rodilla) { this.rodilla = true; if (Math.random() < 0.5) this._pose(this.goleador, 'rodillas', 99); }
    this.cam = { tipo: 'celebra', foco: this.pos[this.goleador] };
    if (this.tCel > 3.4) this._empezarRepe();
  }
  _grabar() {
    if (this.estado === 'repe') return;
    const ult = this.buf[this.buf.length - 1];
    if (ult && this.t - ult.t < 1 / 30) return;
    this.buf.push({ t: this.t, bola: { ...this.bola }, p: this.pos.map((q) => ({ x: q.x, y: q.y, pose: q.pose, poseT: q.poseT })) });
    while (this.buf.length && this.t - this.buf[0].t > 9) this.buf.shift();
  }
  _empezarRepe() {
    const ini = this.tGol - 3.6, fin = this.tGol + 0.6;
    const frames = this.buf.filter((f) => f.t >= ini && f.t <= fin);
    if (frames.length < 10) return this._finRepe();
    this.estado = 'repe';
    this.repe = { frames, t: frames[0].t, fin: frames[frames.length - 1].t };
    this._rot('REPETICIÓN', 'repe', 4800);
    this.cam = { tipo: 'porteria', A: this.eqGol === 0 ? 'L' : 'V' };
  }
  _pasoRepe(dt) {
    const R = this.repe;
    R.t += dt * 0.55;
    const f = R.frames.find((x) => x.t >= R.t) || R.frames[R.frames.length - 1];
    f.p.forEach((q, i) => Object.assign(this.pos[i], q));
    this.bola = { ...f.bola };
    if (R.t >= R.fin) this._finRepe();
  }
  _finRepe() {
    this.repe = null;
    this.cam = { tipo: 'tv' };
    this.buf = [];
    this.saqueCentro(1 - this.eqGol);
  }

  _min() { return `${this.cfg.minuto()}`; }
  // la cámara que el partido debería usar ahora
  camara() { return this.cam; }
}
