// Visor de jugadas en 3D: cámaras, reproducción, cámara lenta y minimapa 2D.
import { Escena3D } from './escena3d.js';
import { Campo } from './campo.js';

const CAMARAS = [['arbitro', 'Árbitro'], ['tv', 'TV'], ['cerca', 'Primer plano'], ['asistente', 'Asistente'], ['porteria', 'Portería'], ['libre', 'Libre']];
const VELOCIDADES = [1, 0.5, 0.25];
const IDX_ARB = 22;

export class Visor3D {
  /**
   * cont: elemento donde se monta. opts: { partido, factores, conLinea, camara, desenfoque: () => px }
   */
  constructor(cont, opts) {
    this.o = opts;
    this.p = opts.partido;
    this.cont = cont;
    cont.classList.add('visor3d');
    cont.innerHTML = `
      <div class="v3-escena">
        <canvas class="v3-cv"></canvas>
        <div class="v3-mini"><canvas></canvas></div>
        <div class="v3-etq"></div>
        <div class="v3-ayuda">Arrastra para girar · rueda para acercar</div>
      </div>
      <div class="v3-camaras">${CAMARAS.map(([id, n]) => `<button class="v3-b" data-cam="${id}">${n}</button>`).join('')}</div>
      <div class="v3-ctrl">
        <button class="v3-b" data-v="atras" title="Retroceder">⏮</button>
        <button class="v3-b v3-play" data-v="play" title="Reproducir / pausa">▶</button>
        <button class="v3-b" data-v="adelante" title="Avanzar">⏭</button>
        <input class="v3-rango" type="range" min="0" max="1000" value="0" aria-label="Momento de la jugada">
        <button class="v3-b v3-vel" data-v="vel" title="Velocidad">×1</button>
        <button class="v3-b v3-clave" data-v="clave">🎯 Ir al contacto</button>
      </div>`;
    this.cv = cont.querySelector('.v3-cv');
    this.etq = cont.querySelector('.v3-etq');
    this.rango = cont.querySelector('.v3-rango');
    this.btnPlay = cont.querySelector('.v3-play');
    this.btnVel = cont.querySelector('.v3-vel');
    this.btnClave = cont.querySelector('.v3-clave');
    this.escena = new Escena3D(this.cv, { factores: opts.factores || {}, meta: this.p.meta });
    this.mini = new Campo(cont.querySelector('.v3-mini canvas'));
    this.camara = opts.camara || 'arbitro';
    this.orbita = { yaw: Math.PI, pitch: 0.55, dist: 26 };
    this.velIdx = 1;
    this.t = 0; this.jugando = false; this.modo = null; this.m = null;
    this.visible = true;
    this._marcarCamara();
    this._eventos();
    let ultimo = performance.now();
    this.vivo = true;
    const bucle = (ahora) => {
      if (!this.vivo) return;
      const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
      if (this.visible && this.m) this._fotograma(dt);
      this.raf = requestAnimationFrame(bucle);
    };
    this.raf = requestAnimationFrame(bucle);
  }

  destruir() {
    this.vivo = false;
    cancelAnimationFrame(this.raf);
    this.escena.destruir();
    this.mini.destruir();
  }

  mostrar(v) {
    this.visible = v;
    this.cont.classList.toggle('oculto', !v);
  }

  /** modo: 'vivo' (sigue la jugada en directo) o 'analisis' (controles libres) */
  cargar(m, modo, inicio = null) {
    const nuevo = this.m !== m;
    this.m = m; this.modo = modo;
    this.cont.classList.toggle('en-vivo', modo === 'vivo');
    if (modo === 'analisis') {
      this.jugando = false;
      this.t = inicio ?? (m.guion.freezeT ?? m.guion.dur);
    }
    if (nuevo) this.orbita = { yaw: Math.PI, pitch: 0.55, dist: 26 };
    this._actualizarBotones();
  }

  repetir(vel = 0.5) {
    if (!this.m || this.modo !== 'analisis') return;
    this.t = 0; this.jugando = true;
    this.velIdx = VELOCIDADES.indexOf(vel); if (this.velIdx < 0) this.velIdx = 1;
    this._actualizarBotones();
  }

  usarCamara(c) { this.camara = c; this._marcarCamara(); }

  _eventos() {
    this.cont.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.cam) { this.usarCamara(b.dataset.cam); return; }
      if (this.modo !== 'analisis') return;
      const dur = this.m.guion.dur;
      if (b.dataset.v === 'play') {
        if (!this.jugando && this.t >= dur - 0.01) this.t = 0;
        this.jugando = !this.jugando;
      }
      if (b.dataset.v === 'atras') { this.jugando = false; this.t = Math.max(0, this.t - 0.1); }
      if (b.dataset.v === 'adelante') { this.jugando = false; this.t = Math.min(dur, this.t + 0.1); }
      if (b.dataset.v === 'vel') this.velIdx = (this.velIdx + 1) % VELOCIDADES.length;
      if (b.dataset.v === 'clave' && this.m.guion.clave) { this.jugando = false; this.t = this.m.guion.clave.t; }
      this._actualizarBotones();
    });
    this.rango.addEventListener('input', () => {
      if (this.modo !== 'analisis') return;
      this.jugando = false;
      this.t = this.rango.value / 1000 * this.m.guion.dur;
      this._actualizarBotones();
    });
    // cámara libre: arrastrar para girar, rueda para acercar
    let arr = null;
    this.cv.addEventListener('pointerdown', (e) => {
      arr = { x: e.clientX, y: e.clientY, yaw: this.orbita.yaw, pitch: this.orbita.pitch };
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', (e) => {
      if (!arr) return;
      const dx = e.clientX - arr.x, dy = e.clientY - arr.y;
      if (this.camara !== 'libre' && Math.hypot(dx, dy) > 6) this.usarCamara('libre');
      if (this.camara !== 'libre') return;
      this.orbita.yaw = arr.yaw - dx * 0.008;
      this.orbita.pitch = Math.max(0.05, Math.min(1.45, arr.pitch + dy * 0.006));
    });
    const fin = () => { arr = null; };
    this.cv.addEventListener('pointerup', fin);
    this.cv.addEventListener('pointercancel', fin);
    this.cv.addEventListener('wheel', (e) => {
      if (this.camara !== 'libre') this.usarCamara('libre');
      e.preventDefault();
      this.orbita.dist = Math.max(5, Math.min(70, this.orbita.dist * (1 + Math.sign(e.deltaY) * 0.1)));
    }, { passive: false });
  }

  _marcarCamara() {
    this.cont.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('activo', b.dataset.cam === this.camara));
    this.cont.classList.toggle('cam-libre', this.camara === 'libre');
  }

  _actualizarBotones() {
    this.btnPlay.textContent = this.jugando ? '⏸' : '▶';
    this.btnVel.textContent = '×' + String(VELOCIDADES[this.velIdx]).replace('.', ',');
    const cl = this.m?.guion.clave;
    this.btnClave.style.display = cl ? '' : 'none';
    if (cl) this.btnClave.textContent = '🎯 ' + cl.nombre;
    if (this.m) this.rango.value = Math.round(this.t / this.m.guion.dur * 1000);
  }

  // Dirección a la que mira un jugador: según su último movimiento
  _rumbo(i, t) {
    const m = this.m;
    for (let k = 0; k < 10; k++) {
      const ta = t - k * 0.1, tb = ta - 0.12;
      if (tb < 0) break;
      const a = this.p.frameEn(m, ta).p[i], b = this.p.frameEn(m, tb).p[i];
      const dx = a[0] - b[0], dy = a[1] - b[1];
      if (Math.hypot(dx, dy) > 0.08) return Math.atan2(dx, dy);
    }
    return null;
  }

  _estado(t) {
    const m = this.m, p = this.p;
    const frames = m.frames.length ? null : [p._capturar(0)];
    const fr = frames ? frames[0] : p.frameEn(m, t);
    const f0 = frames ? fr : p.frameEn(m, Math.max(0, t - 0.1));
    const dtt = fr.t - f0.t;
    const conLinea = this.o.conLinea && m.guion.lineaFuera != null;
    const v = p.frameAVista(fr, { resaltar: m.guion.resaltar, lineaFuera: conLinea ? m.guion.lineaFuera : null });
    const vel = fr.p.map((q, i) => (dtt > 0.01 ? [(q[0] - f0.p[i][0]) / dtt, (q[1] - f0.p[i][1]) / dtt] : [0, 0]));
    const rumbo = frames ? fr.p.map(() => null) : fr.p.map((_, i) => this._rumbo(i, t));
    const ct = m.guion.contacto;
    const marca = this.o.conLinea && ct && ct.parte && t >= ct.t - 0.02 ? { x: ct.x, y: ct.y, texto: ct.parte } : null;
    return { ...v, vel, rumbo, t, marca };
  }

  _fotograma(dt) {
    const m = this.m;
    if (this.modo === 'vivo') this.t = m.frames.length ? m.frames[m.frames.length - 1].t : 0;
    else if (this.jugando) {
      this.t += dt * VELOCIDADES[this.velIdx];
      if (this.t >= m.guion.dur) { this.t = m.guion.dur; this.jugando = false; this._actualizarBotones(); }
      else this.rango.value = Math.round(this.t / m.guion.dur * 1000);
    }
    const est = this._estado(this.t);
    this.escena.actualizar(est);
    const arb = est.ents[IDX_ARB];
    this.escena.camara(this.camara, {
      arb: { x: arb.x, y: arb.y }, balon: est.balon, punto: m.guion.punto, A: m.A,
      linea: m.guion.lineaFuera ?? null, orbita: this.orbita, foco: m.guion.contacto || null, resaltar: m.guion.resaltar,
    });
    const blur = this.camara === 'arbitro' && this.o.desenfoque ? this.o.desenfoque() : 0;
    this.cv.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : '';
    this.escena.dibujar();
    this.mini.dibujar({ ...est, efectos: [] });
    const fT = m.guion.freezeT;
    let etq;
    if (this.modo === 'vivo') etq = '● EN DIRECTO';
    else if (this.jugando) etq = 'REPETICIÓN ×' + String(VELOCIDADES[this.velIdx]).replace('.', ',');
    else if (fT != null && Math.abs(this.t - fT) < 0.03) etq = this.m.guion.etiqueta || 'INSTANTE DEL PASE';
    else etq = 'PAUSA · ' + this.t.toFixed(1).replace('.', ',') + ' s';
    if (this.etq.textContent !== etq) this.etq.textContent = etq;
  }
}
