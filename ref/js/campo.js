// Dibuja el campo, los jugadores, el balón y los efectos en un <canvas>.
// Las coordenadas del juego están en metros: campo de 105 x 68.
const LARGO = 105, ANCHO = 68, MARGEN = 3.5;

export class Campo {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.anchoCss = 0;
    this.redimensionar();
    this.ro = new ResizeObserver(() => this.redimensionar());
    this.ro.observe(canvas.parentElement || canvas);
  }

  destruir() { this.ro.disconnect(); }

  redimensionar() {
    const w = Math.max(240, (this.cv.parentElement || this.cv).clientWidth);
    if (w === this.anchoCss) return;
    this.anchoCss = w;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = w * (ANCHO + 2 * MARGEN) / (LARGO + 2 * MARGEN);
    this.cv.style.width = w + 'px';
    this.cv.style.height = h + 'px';
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.s = this.cv.width / (LARGO + 2 * MARGEN);
  }

  px(x) { return (x + MARGEN) * this.s; }
  py(y) { return (y + MARGEN) * this.s; }

  dibujar(v) {
    const c = this.ctx, s = this.s;
    c.save();
    c.filter = v.desenfoque ? `blur(${v.desenfoque * (this.cv.width / 700)}px)` : 'none';
    this._cesped(v);
    this._lineas();
    if (v.lineaFuera != null) this._lineaFuera(v.lineaFuera);
    const res = new Set(v.resaltar || []);
    // jugadores
    for (const e of v.ents) {
      if (e.fuera) continue;
      this._jugador(e, res.has(e.i));
    }
    this._balon(v.balon);
    for (const ef of v.efectos || []) this._efecto(ef);
    c.restore();
    if (v.lluvia) this._lluvia();
    if (v.etiqueta) this._etiqueta(v.etiqueta);
  }

  _cesped(v) {
    const c = this.ctx, s = this.s;
    const base = v.lluvia ? ['#2f6b3c', '#2a6136'] : ['#3a8a4a', '#347d43'];
    c.fillStyle = base[1];
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    const franjas = 14, w = LARGO / franjas;
    for (let i = 0; i < franjas; i++) {
      c.fillStyle = base[i % 2];
      c.fillRect(this.px(i * w), this.py(-MARGEN), w * s + 1, (ANCHO + 2 * MARGEN) * s);
    }
    if (v.cesped === 'malo') {
      c.fillStyle = 'rgba(120,95,50,.25)';
      for (let i = 0; i < 18; i++) {
        const x = (i * 37.7) % LARGO, y = (i * 23.3) % ANCHO;
        c.beginPath(); c.ellipse(this.px(x), this.py(y), 3 * s, 1.6 * s, i, 0, Math.PI * 2); c.fill();
      }
    }
  }

  _lineas() {
    const c = this.ctx, s = this.s;
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = Math.max(1, 0.14 * s);
    const R = (x, y, w, h) => c.strokeRect(this.px(x), this.py(y), w * s, h * s);
    R(0, 0, LARGO, ANCHO);
    c.beginPath(); c.moveTo(this.px(52.5), this.py(0)); c.lineTo(this.px(52.5), this.py(ANCHO)); c.stroke();
    c.beginPath(); c.arc(this.px(52.5), this.py(34), 9.15 * s, 0, Math.PI * 2); c.stroke();
    const punto = (x, y) => { c.beginPath(); c.arc(this.px(x), this.py(y), Math.max(1.2, 0.3 * s), 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill(); };
    punto(52.5, 34);
    for (const lado of [0, 1]) {
      const x0 = lado ? LARGO - 16.5 : 0;
      R(x0, 34 - 20.16, 16.5, 40.32);
      R(lado ? LARGO - 5.5 : 0, 34 - 9.16, 5.5, 18.32);
      const pp = lado ? LARGO - 11 : 11;
      punto(pp, 34);
      c.beginPath();
      const ang = Math.acos(5.5 / 9.15);
      if (lado) c.arc(this.px(pp), this.py(34), 9.15 * s, Math.PI - ang, Math.PI + ang);
      else c.arc(this.px(pp), this.py(34), 9.15 * s, -ang, ang);
      c.stroke();
      // portería
      c.fillStyle = 'rgba(255,255,255,.18)';
      const gx = lado ? LARGO : -2;
      c.fillRect(this.px(gx), this.py(34 - 3.66), 2 * s, 7.32 * s);
      c.strokeRect(this.px(gx), this.py(34 - 3.66), 2 * s, 7.32 * s);
    }
  }

  _lineaFuera(x) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = '#3ff0ff';
    c.lineWidth = Math.max(1.5, 0.2 * this.s);
    c.setLineDash([6, 4]);
    c.beginPath(); c.moveTo(this.px(x), this.py(0)); c.lineTo(this.px(x), this.py(ANCHO)); c.stroke();
    c.restore();
  }

  _jugador(e, resaltado) {
    const c = this.ctx, s = this.s;
    const x = this.px(e.x), y = this.py(e.y);
    const esArb = e.eq === 'R', esAsis = e.eq === 'A';
    const r = (esAsis ? 0.95 : 1.3) * s;
    // sombra
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.beginPath(); c.ellipse(x + 0.25 * s, y + 0.35 * s, r, r * 0.8, 0, 0, Math.PI * 2); c.fill();
    if (resaltado) {
      c.strokeStyle = '#ffe14d';
      c.lineWidth = Math.max(2, 0.3 * s);
      c.beginPath(); c.arc(x, y, r + 0.7 * s, 0, Math.PI * 2); c.stroke();
    }
    const relleno = esArb || esAsis ? '#141414' : e.color;
    const borde = esArb || esAsis ? '#f5d90a' : e.color2;
    c.fillStyle = relleno;
    c.strokeStyle = borde;
    c.lineWidth = Math.max(1.5, 0.28 * s);
    c.beginPath();
    if (e.caido) c.ellipse(x, y, r * 1.35, r * 0.62, 0.5, 0, Math.PI * 2);
    else c.arc(x, y, r, 0, Math.PI * 2);
    c.fill(); c.stroke();
    if (!esArb && !esAsis && !e.caido && r > 5) {
      c.fillStyle = borde;
      c.font = `700 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(e.num, x, y + 0.5);
    }
    if (esAsis && e.bandera) {
      c.strokeStyle = '#eee'; c.lineWidth = Math.max(1, 0.15 * s);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.6 * s, y - 3.2 * s); c.stroke();
      c.fillStyle = '#ff3b3b';
      c.fillRect(x + 0.6 * s, y - 3.2 * s, 1.6 * s, 1.1 * s);
      c.fillStyle = '#ffd400';
      c.fillRect(x + 0.6 * s, y - 2.65 * s, 1.6 * s, 0.55 * s);
    }
  }

  _balon(b) {
    if (!b) return;
    const c = this.ctx, s = this.s;
    const x = this.px(b.x), y = this.py(b.y), r = Math.max(2.5, 0.6 * s);
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.beginPath(); c.arc(x + 0.2 * s, y + 0.3 * s, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = Math.max(1, 0.12 * s);
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  }

  _efecto(ef) {
    const c = this.ctx, s = this.s;
    const a = Math.max(0, 1 - ef.edad / (ef.dur || 1));
    if (a <= 0) return;
    const x = this.px(ef.x), y = this.py(ef.y);
    c.save();
    c.globalAlpha = a;
    if (ef.tipo === 'contacto') {
      const r = (1.2 + ef.int * 0.9) * s * (0.6 + 0.4 * Math.min(1, ef.edad * 4));
      c.fillStyle = ef.int >= 2.5 ? '#ff3b3b' : ef.int >= 1.5 ? '#ffa31a' : '#fff4a3';
      c.beginPath();
      const puntas = 8;
      for (let i = 0; i < puntas * 2; i++) {
        const rr = i % 2 ? r * 0.45 : r;
        const an = (i / (puntas * 2)) * Math.PI * 2;
        c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      c.closePath(); c.fill();
    } else if (ef.tipo === 'texto' || ef.tipo === 'mano') {
      const t = ef.tipo === 'mano' ? '✋' : ef.texto;
      c.font = `800 ${Math.round((ef.tam || 2.4) * s)}px system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = Math.max(2, 0.35 * s); c.strokeStyle = 'rgba(0,0,0,.6)';
      const yy = y - (ef.subir ? ef.edad * 3 * s : 0);
      c.strokeText(t, x, yy);
      c.fillStyle = ef.color || '#fff';
      c.fillText(t, x, yy);
    }
    c.restore();
  }

  _lluvia() {
    const c = this.ctx, t = performance.now() / 1000;
    c.save();
    c.strokeStyle = 'rgba(210,225,255,.35)';
    c.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97.3 + t * 120) % this.cv.width);
      const y = ((i * 53.1 + t * 520) % this.cv.height);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 10); c.stroke();
    }
    c.restore();
  }

  _etiqueta(txt) {
    const c = this.ctx;
    const f = Math.max(11, this.cv.width / 50);
    c.save();
    c.font = `800 ${f}px system-ui, sans-serif`;
    const w = c.measureText(txt).width + f * 1.2;
    c.fillStyle = 'rgba(10,12,11,.75)';
    c.fillRect(f * 0.6, f * 0.6, w, f * 1.8);
    c.fillStyle = '#ffe14d';
    c.textBaseline = 'middle';
    c.fillText(txt, f * 1.2, f * 1.5);
    c.restore();
  }
}
