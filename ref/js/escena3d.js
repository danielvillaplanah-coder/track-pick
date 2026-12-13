// Escena 3D del estadio para analizar las jugadas clave (usa Three.js).
import * as THREE from '../lib/three.min.js';

const P = (x, y, h = 0) => new THREE.Vector3(x - 52.5, h, y - 34);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (p, d) => { const x = clamp(p / d, 0, 1); return x * x * (3 - 2 * x); };

// Posturas de las jugadas: p = segundos desde que empezó la postura
function aplicarPose(f, pose, p) {
  const C = f.cuerpo, L = f.piernas, B = f.brazos;
  const R = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
  let k, k2;
  switch (pose) {
    case 'entradaPie': // entrada de pie, estirando una pierna
      k = ease(p, 0.2);
      C.rotation.x = 0.18 * k; R(L[1], -1.05 * k); R(L[0], 0.25 * k); R(B[0], 0.3, 0, -0.5 * k); R(B[1], 0.3, 0, 0.5 * k);
      break;
    case 'plancha1': // entrada lanzada con una pierna (imprudente)
      k = ease(p, 0.25);
      C.rotation.x = -1.0 * k; C.position.y = 0.2 * k;
      R(L[1], -0.25 * k, 0, 0.1); R(L[0], 1.9 * k, 0, -0.1); R(B[0], 0.9 * k, 0, -0.6 * k); R(B[1], -1.6 * k, 0, 0.4 * k);
      break;
    case 'plancha2': // plancha con las dos piernas y los tacos por delante (violenta)
      k = ease(p, 0.22);
      C.rotation.x = -1.15 * k; C.position.y = 0.15 * k;
      R(L[0], -0.35 * k, 0, 0.07); R(L[1], -0.35 * k, 0, -0.07); R(B[0], 0.4, 0, -1.1 * k); R(B[1], 0.4, 0, 1.1 * k);
      break;
    case 'tropiezo': // pierde el equilibrio y cae despacio, sin rodar
      k = ease(p, 0.5); k2 = ease(p - 0.5, 0.5);
      C.rotation.x = 0.9 * k + 0.65 * k2; C.position.y = 0.18 * k2;
      R(L[0], -0.3 * k + 0.6 * k2); R(L[1], -0.1 * k + 0.4 * k2); R(B[0], -1.4 * k); R(B[1], -1.4 * k);
      break;
    case 'caidaFuerte': // derribado con fuerza: cae y rueda
      k = ease(p, 0.3);
      C.rotation.set(1.57 * k, ease(p - 0.25, 0.5) * Math.PI, 0); C.position.y = 0.22 * k;
      R(L[0], 0.3 * k, 0, 0.2); R(L[1], -0.3 * k, 0, -0.2); R(B[0], -0.5, 0, -1.2 * k); R(B[1], -0.5, 0, 1.2 * k);
      break;
    case 'vuelo': { // sale despedido por el aire
      const aire = p < 0.55 ? Math.sin(p / 0.55 * Math.PI) : 0;
      k = ease(p, 0.3);
      C.rotation.set(1.57 * k, Math.min(p, 0.55) * 9, 0); C.position.y = 0.22 * k + aire * 0.85;
      R(L[0], 0.4, 0, 0.5); R(L[1], -0.4, 0, -0.5); R(B[0], -2.4, 0, -0.6); R(B[1], -2.4, 0, 0.6);
      break;
    }
    case 'piscinazo': { // se tira sin contacto, con los brazos en alto
      const arriba = p < 0.55 ? ease(p, 0.12) : 1 - ease(p - 0.55, 0.3);
      k = ease(p - 0.1, 0.3);
      const salto = Math.sin(clamp((p - 0.05) / 0.35, 0, 1) * Math.PI) * 0.35;
      const balanceo = p > 0.75 ? Math.sin((p - 0.75) * 9) * 0.35 : 0;
      C.rotation.set(1.57 * k, balanceo, 0); C.position.y = 0.22 * k + salto;
      R(B[0], -2.9 * arriba, 0, -0.5 * arriba); R(B[1], -2.9 * arriba, 0, 0.5 * arriba);
      R(L[0], 0.5 * k); R(L[1], 0.9 * k);
      break;
    }
    case 'retira': // aparta la pierna y las manos atrás
      k = ease(p, 0.2);
      C.rotation.x = -0.15 * k; R(L[1], 0.9 * k); R(L[0], 0); R(B[0], 0.8 * k, 0, -0.2); R(B[1], 0.8 * k, 0, 0.2);
      break;
    case 'empujon':
      k = p < 0.25 ? ease(p, 0.12) : 1 - ease(p - 0.25, 0.2);
      C.rotation.x = 0.25 * k; R(B[0], -1.45 * k, 0, 0.1); R(B[1], -1.45 * k, 0, -0.1);
      break;
    case 'golpe':
      k = p < 0.3 ? ease(p, 0.1) : 1 - ease(p - 0.3, 0.25);
      C.rotation.x = 0.2 * k; R(B[1], -1.7 * k, 0, -0.6 * k); R(B[0], -0.8 * k, 0, 0.2);
      break;
    case 'dolor': // se lleva las manos a la cara y cae de espaldas
      k = ease(p - 0.15, 0.35);
      C.rotation.x = -1.57 * k; C.position.y = 0.22 * k;
      R(B[0], -2.7, 0, 0.35); R(B[1], -2.7, 0, -0.35); R(L[0], -0.3 * k); R(L[1], 0.2 * k);
      break;
    case 'encara':
      C.rotation.x = 0.18; R(B[0], 0.2, 0, -0.35); R(B[1], 0.2, 0, 0.35);
      break;
    case 'mano':
      R(B[1], -2.6, 0, 0.3);
      break;
    case 'inmovil': // boca arriba, brazos sueltos, sin moverse (golpe en la cabeza)
      k = ease(p, 0.3);
      C.rotation.x = -1.57 * k; C.position.y = 0.22 * k;
      R(B[0], 0.1, 0, -0.55 * k); R(B[1], 0.1, 0, 0.55 * k); R(L[0], 0, 0, 0.08); R(L[1], 0, 0, -0.08);
      break;
    case 'retuerce': { // tumbado, se agarra la rodilla y se retuerce
      k = ease(p, 0.35);
      const s = Math.sin(p * 5) * k;
      C.rotation.set(-1.57 * k, 0.35 * s, 0); C.position.y = 0.22 * k;
      R(L[0], -1.35 * k - 0.2 * s); R(L[1], -0.35 * k + 0.25 * s);
      R(B[0], -1.15 * k, 0, 0.35 * k); R(B[1], -1.15 * k, 0, -0.35 * k);
      break;
    }
    case 'sentado': { // sentado en el césped, tocándose el tobillo
      k = ease(p, 0.45);
      C.rotation.x = -0.4 * k; C.position.y = -0.68 * k;
      R(L[0], -1.17 * k); R(L[1], -0.85 * k);
      R(B[0], -1.25 * k, 0, 0.2 * k); R(B[1], -1.0 * k, 0, -0.3 * k);
      break;
    }
    case 'teatro': { // se deja caer despacio y se tapa la cara
      k = ease(p, 0.7);
      const s = p > 0.9 ? Math.sin((p - 0.9) * 6) * 0.3 : 0;
      C.rotation.set(-1.57 * k, s, 0); C.position.y = 0.22 * k;
      R(B[0], -2.75 * k, 0, 0.35); R(B[1], -2.75 * k, 0, -0.35); R(L[0], -0.35 * k - s * 0.5); R(L[1], -0.1 * k);
      break;
    }
  }
}

const PIELES = ['#f1c7a5', '#d9a577', '#b57a4f', '#8a5634', '#5e3a22', '#e8b98f'];

export function soporta3D() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function texturaCanvas(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Escena3D {
  constructor(canvas, { factores = {}, meta }) {
    this.cv = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.noche = factores.horario === '21:00';
    this.lluvia = factores.clima === 'lluvia';
    this.aforo = factores.aforo || 'grande'; // tamaño de las gradas según la categoría
    const cielo = this.noche ? 0x0b1430 : this.lluvia ? 0x8d99a3 : 0x9fd3f5;
    this.scene.background = new THREE.Color(cielo);
    this.scene.fog = new THREE.Fog(cielo, 110, this.lluvia ? 190 : 280);
    this.cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 600);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x2f4a26, this.noche ? 1.1 : 1.3);
    const sol = new THREE.DirectionalLight(0xffffff, this.noche ? 1.8 : this.lluvia ? 1.3 : 2.6);
    sol.position.set(-35, 70, -25);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -65, right: 65, top: 45, bottom: -45, near: 10, far: 200 });
    sol.shadow.camera.updateProjectionMatrix();
    sol.shadow.bias = -0.0006;
    this.scene.add(hemi, sol);

    this._campo(factores.cesped);
    this._porterias();
    this._estadio();
    this.figs = meta.map((mt) => this._figura(mt));
    this._balon();
    this._ayudas();
    if (this.lluvia) this._crearLluvia();

    this.anchoCss = 0;
    this.ro = new ResizeObserver(() => this._tam());
    this.ro.observe(canvas.parentElement);
    this._tam();
  }

  destruir() {
    this.ro.disconnect();
    this.r.dispose();
    this.r.forceContextLoss?.();
  }

  _tam() {
    const w = Math.max(240, this.cv.parentElement.clientWidth);
    if (w === this.anchoCss) return;
    this.anchoCss = w;
    const h = Math.round(w * 9 / 16);
    this.r.setSize(w, h, false);
    this.cv.style.width = w + 'px';
    this.cv.style.height = h + 'px';
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  // ---------- Construcción del estadio ----------
  _campo(cesped) {
    const M = 6, PX = 24;
    const tex = texturaCanvas((105 + 2 * M) * PX, (68 + 2 * M) * PX, (g, W, H) => {
      const base = ['#3f9150', '#37814a'];
      g.fillStyle = base[1]; g.fillRect(0, 0, W, H);
      const fr = 14, w = 105 / fr;
      for (let i = 0; i < fr; i++) { g.fillStyle = base[i % 2]; g.fillRect((M + i * w) * PX, 0, w * PX + 1, H); }
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)';
        g.fillRect(Math.random() * W, Math.random() * H, 3, 3);
      }
      const px = (v) => (v + M) * PX;
      if (cesped === 'malo' || cesped === 'regular') {
        g.fillStyle = cesped === 'malo' ? 'rgba(125,96,52,.55)' : 'rgba(125,96,52,.28)';
        for (const [x, y, r] of [[6, 34, 4], [99, 34, 4], [52.5, 34, 5], [11, 30, 2.5], [94, 38, 2.5], [30, 20, 2], [75, 50, 2]]) {
          g.beginPath(); g.ellipse(px(x), px(y), r * PX, r * 0.7 * PX, 0.3, 0, Math.PI * 2); g.fill();
        }
      }
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.lineWidth = 0.14 * PX;
      const R = (x, y, w2, h2) => g.strokeRect(px(x), px(y), w2 * PX, h2 * PX);
      R(0, 0, 105, 68);
      g.beginPath(); g.moveTo(px(52.5), px(0)); g.lineTo(px(52.5), px(68)); g.stroke();
      g.beginPath(); g.arc(px(52.5), px(34), 9.15 * PX, 0, Math.PI * 2); g.stroke();
      const punto = (x, y) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(px(x), px(y), 0.25 * PX, 0, Math.PI * 2); g.fill(); };
      punto(52.5, 34);
      for (const lado of [0, 1]) {
        R(lado ? 105 - 16.5 : 0, 34 - 20.16, 16.5, 40.32);
        R(lado ? 105 - 5.5 : 0, 34 - 9.16, 5.5, 18.32);
        const pp = lado ? 105 - 11 : 11;
        punto(pp, 34);
        const ang = Math.acos(5.5 / 9.15);
        g.beginPath();
        if (lado) g.arc(px(pp), px(34), 9.15 * PX, Math.PI - ang, Math.PI + ang);
        else g.arc(px(pp), px(34), 9.15 * PX, -ang, ang);
        g.stroke();
      }
    });
    tex.anisotropy = this.r.capabilities.getMaxAnisotropy();
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(105 + 2 * M, 68 + 2 * M), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    this.scene.add(suelo);
    const exterior = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2e5b33, roughness: 1 }));
    exterior.rotation.x = -Math.PI / 2;
    exterior.position.y = -0.02;
    exterior.receiveShadow = true;
    this.scene.add(exterior);
  }

  _porterias() {
    const blanco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const red = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45 });
    for (const lado of [-1, 1]) {
      const x = lado * 52.5;
      const g = new THREE.Group();
      const poste = new THREE.CylinderGeometry(0.06, 0.06, 2.44, 10);
      for (const z of [-3.66, 3.66]) {
        const m = new THREE.Mesh(poste, blanco); m.position.set(x, 1.22, z); m.castShadow = true; g.add(m);
      }
      const larg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10), blanco);
      larg.rotation.x = Math.PI / 2; larg.position.set(x, 2.44, 0); larg.castShadow = true; g.add(larg);
      const fondo = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44, 24, 8), red);
      fondo.position.set(x + lado * 2, 1.22, 0); fondo.rotation.y = Math.PI / 2; g.add(fondo);
      const techo = new THREE.Mesh(new THREE.PlaneGeometry(2, 7.32, 6, 24), red);
      techo.rotation.x = -Math.PI / 2; techo.position.set(x + lado, 2.44, 0); g.add(techo);
      for (const z of [-3.66, 3.66]) {
        const lat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.44, 6, 8), red);
        lat.position.set(x + lado, 1.22, z); g.add(lat);
      }
      this.scene.add(g);
    }
  }

  _quad(a, b, c, d, mat, rep = [1, 1]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a.toArray(), ...b.toArray(), ...c.toArray(), ...d.toArray()], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, rep[0], 0, rep[0], rep[1], 0, rep[1]], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    this.scene.add(m);
    return m;
  }

  _estadio() {
    const publi = texturaCanvas(1024, 64, (g, w, h) => {
      const bloques = [['#f5d90a', '#111', 'LIGA IBÉRICA'], ['#1d3a8a', '#fff', 'REF'], ['#c8202f', '#fff', 'JUEGO LIMPIO'], ['#111', '#f5d90a', 'DIARIO BALÓN']];
      bloques.forEach(([f, t, txt], i) => {
        g.fillStyle = f; g.fillRect(i * w / 4, 0, w / 4, h);
        g.fillStyle = t; g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, i * w / 4 + w / 8, h / 2);
      });
    });
    publi.wrapS = THREE.RepeatWrapping;
    const mPub = new THREE.MeshBasicMaterial({ map: publi, side: THREE.DoubleSide });
    const publico = texturaCanvas(512, 256, (g, w, h) => {
      g.fillStyle = '#1b2029'; g.fillRect(0, 0, w, h);
      const cols = ['#e8e8e8', '#c8202f', '#1d3a8a', '#f2d21b', '#2c2c2c', '#7a1a3d', '#3f9150', '#f4a259'];
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = cols[Math.floor(Math.random() * cols.length)];
        g.fillRect(Math.random() * w, Math.random() * h, 4, 5);
      }
      g.fillStyle = 'rgba(0,0,0,.25)';
      for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3);
    });
    publico.wrapS = publico.wrapT = THREE.RepeatWrapping;
    const mGrada = new THREE.MeshStandardMaterial({ map: publico, roughness: 1, side: THREE.DoubleSide });
    // vallas publicitarias
    const v = 4.5, hv = 0.9;
    this._quad(P(-v, -v), P(105 + v, -v), P(105 + v, -v, hv), P(-v, -v, hv), mPub, [5, 1]);
    this._quad(P(-v, 68 + v), P(105 + v, 68 + v), P(105 + v, 68 + v, hv), P(-v, 68 + v, hv), mPub, [5, 1]);
    this._quad(P(-v, -v), P(-v, 68 + v), P(-v, 68 + v, hv), P(-v, -v, hv), mPub, [3, 1]);
    this._quad(P(105 + v, -v), P(105 + v, 68 + v), P(105 + v, 68 + v, hv), P(105 + v, -v, hv), mPub, [3, 1]);
    // gradas inclinadas
    const a = 9, [b, alto] = { pequeno: [15, 4.5], mediano: [23, 11] }[this.aforo] || [34, 20];
    const lados = [
      [P(-a, -a, 1.5), P(105 + a, -a, 1.5), P(105 + b, -b, alto), P(-b, -b, alto)],
      [P(105 + a, 68 + a, 1.5), P(-a, 68 + a, 1.5), P(-b, 68 + b, alto), P(105 + b, 68 + b, alto)],
      [P(-a, 68 + a, 1.5), P(-a, -a, 1.5), P(-b, -b, alto), P(-b, 68 + b, alto)],
      [P(105 + a, -a, 1.5), P(105 + a, 68 + a, 1.5), P(105 + b, 68 + b, alto), P(105 + b, -b, alto)],
    ];
    for (const [p1, p2, p3, p4] of lados) {
      const largo = p1.distanceTo(p2);
      this._quad(p1, p2, p3, p4, mGrada, [largo / 12, 3]);
    }
    // torres de luz
    const mPoste = new THREE.MeshStandardMaterial({ color: 0x8a9099 });
    const mFoco = new THREE.MeshBasicMaterial({ color: this.noche ? 0xfffbe0 : 0xd8dde3 });
    for (const [x, y] of [[-30, -30], [135, -30], [-30, 98], [135, 98]]) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 45, 8), mPoste);
      poste.position.copy(P(x, y, 22.5)); this.scene.add(poste);
      const foco = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 1), mFoco);
      foco.position.copy(P(x, y, 46)); foco.lookAt(P(52.5, 34, 0)); this.scene.add(foco);
    }
  }

  _textoTex(texto, color, fondo = null, tam = 128) {
    return texturaCanvas(tam, tam, (g, w, h) => {
      if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); }
      g.fillStyle = color;
      g.font = `900 ${Math.round(tam * 0.62)}px system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(texto, w / 2, h / 2 + tam * 0.04);
    });
  }

  _figura(mt) {
    this.geoTaco ??= new THREE.BoxGeometry(0.028, 0.03, 0.028);
    this.matTaco ??= new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.3 });
    const esOficial = mt.eq === 'R' || mt.eq === 'A';
    const camiseta = esOficial ? '#161616' : mt.color;
    const detalle = esOficial ? '#f5d90a' : mt.color2;
    const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const mCam = mat(camiseta), mPant = mat(esOficial ? '#161616' : detalle), mMed = mat(camiseta);
    const mPiel = mat(PIELES[(mt.i * 7 + 3) % PIELES.length], 0.6), mPelo = mat('#1c140f', 0.9), mBota = mat('#111', 0.5);
    const g = new THREE.Group();
    const cuerpo = new THREE.Group();
    g.add(cuerpo);
    const add = (geo, m, x, y, z, padre = cuerpo) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; padre.add(me); return me; };
    const torso = add(new THREE.CapsuleGeometry(0.2, 0.4, 4, 10), mCam, 0, 1.22, 0);
    torso.scale.set(1.3, 1, 0.8);
    add(new THREE.CylinderGeometry(0.22, 0.24, 0.24, 12), mPant, 0, 0.9, 0);
    add(new THREE.SphereGeometry(0.12, 14, 12), mPiel, 0, 1.66, 0);
    const pelo = add(new THREE.SphereGeometry(0.125, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mPelo, 0, 1.68, -0.01);
    pelo.scale.set(1, 0.9, 1);
    if (esOficial) add(new THREE.BoxGeometry(0.42, 0.05, 0.3), mat('#f5d90a'), 0, 1.43, 0);
    const piernas = [-1, 1].map((s) => {
      const piv = new THREE.Group(); piv.position.set(0.1 * s, 0.86, 0); cuerpo.add(piv);
      add(new THREE.CapsuleGeometry(0.075, 0.32, 4, 8), mPiel, 0, -0.2, 0, piv);
      add(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), mMed, 0, -0.56, 0, piv);
      add(new THREE.BoxGeometry(0.11, 0.08, 0.26), mBota, 0, -0.8, 0.05, piv);
      for (const zz of [-0.05, 0.04, 0.13]) for (const xx of [-0.03, 0.03]) add(this.geoTaco, this.matTaco, xx, -0.85, zz, piv);
      return piv;
    });
    const brazos = [-1, 1].map((s) => {
      const piv = new THREE.Group(); piv.position.set(0.3 * s, 1.44, 0); cuerpo.add(piv);
      add(new THREE.CapsuleGeometry(0.065, 0.16, 4, 8), mCam, 0, -0.1, 0, piv);
      add(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), mPiel, 0, -0.34, 0, piv);
      return piv;
    });
    let bandera = null;
    if (mt.eq === 'A') {
      bandera = new THREE.Group();
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), mat('#ddd'), 0, -0.25, 0, bandera);
      const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshStandardMaterial({ map: this._textoTex('', '#000', '#ff3b2f'), side: THREE.DoubleSide }));
      tela.position.set(0.2, -0.38, 0); bandera.add(tela);
      bandera.position.set(0, -0.5, 0);
      brazos[1].add(bandera);
    }
    if (!esOficial) {
      const texN = this._textoTex(String(mt.num), detalle);
      const mN = new THREE.MeshBasicMaterial({ map: texN, transparent: true });
      const atras = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), mN);
      atras.position.set(0, 1.25, -0.17); atras.rotation.y = Math.PI; cuerpo.add(atras);
      const delante = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), mN);
      delante.position.set(0.1, 1.36, 0.165); cuerpo.add(delante);
    }
    this.scene.add(g);
    return { g, cuerpo, piernas, brazos, bandera, eq: mt.eq };
  }

  _balon() {
    const tex = texturaCanvas(256, 128, (g, w, h) => {
      g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1a1a1a';
      for (let i = 0; i < 14; i++) {
        const x = (i * 53) % w, y = (i * 37) % h;
        g.beginPath();
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); }
        g.fill();
      }
    });
    this.R_BALON = 0.15;
    this.balon = new THREE.Mesh(new THREE.SphereGeometry(this.R_BALON, 20, 14), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }));
    this.balon.castShadow = true;
    this.scene.add(this.balon);
  }

  _ayudas() {
    const mAn = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    this.anillos = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 36), mAn);
      m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m;
    });
    this.linea = new THREE.Group();
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 68), new THREE.MeshBasicMaterial({ color: 0x3ff0ff }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = 0.03;
    const muro = new THREE.Mesh(new THREE.PlaneGeometry(68, 2.3), new THREE.MeshBasicMaterial({ color: 0x3ff0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    muro.rotation.y = Math.PI / 2; muro.position.y = 1.15;
    this.linea.add(suelo, muro);
    this.linea.visible = false;
    this.scene.add(this.linea);
    this.marcaAnillo = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: 0xff3b5c, side: THREE.DoubleSide, depthWrite: false }));
    this.marcaAnillo.rotation.x = -Math.PI / 2; this.marcaAnillo.visible = false;
    this.marcaTexto = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.marcaTexto.renderOrder = 11; this.marcaTexto.visible = false;
    this.scene.add(this.marcaAnillo, this.marcaTexto);
    this.sprites = [];
    this.texCache = new Map();
  }

  _texEfecto(ef) {
    const clave = ef.tipo === 'contacto' ? 'c' : ef.tipo === 'mano' ? 'mano' : 't' + ef.texto + ef.color;
    if (this.texCache.has(clave)) return this.texCache.get(clave);
    let t;
    if (ef.tipo === 'contacto') {
      const col = 'rgba(255,255,255,.85)'; // neutro: la gravedad se ve en el gesto, no en el color
      t = texturaCanvas(128, 128, (g, w) => {
        g.fillStyle = col; g.beginPath();
        for (let i = 0; i < 16; i++) { const rr = i % 2 ? 22 : 60, a = i / 16 * Math.PI * 2; g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); }
        g.closePath(); g.fill();
      });
    } else if (ef.tipo === 'mano') t = this._textoTex('✋', '#fff');
    else t = texturaCanvas(256, 96, (g, w, h) => {
      g.font = '900 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(ef.texto, w / 2, h / 2);
      g.fillStyle = ef.color || '#fff'; g.fillText(ef.texto, w / 2, h / 2);
    });
    this.texCache.set(clave, t);
    return t;
  }

  _crearLluvia() {
    const n = 1800, pos = new Float32Array(n * 6);
    this.gotas = [];
    for (let i = 0; i < n; i++) this.gotas.push([Math.random() * 140 - 70, Math.random() * 40, Math.random() * 100 - 50]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.lluviaObj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc8d6ea, transparent: true, opacity: 0.45 }));
    this.scene.add(this.lluviaObj);
  }

  _animarLluvia() {
    if (!this.lluviaObj) return;
    const t = performance.now() / 1000, a = this.lluviaObj.geometry.attributes.position.array;
    this.gotas.forEach(([x, y0, z], i) => {
      const y = 40 - ((40 - y0 + t * 22) % 40);
      a.set([x, y, z, x - 0.05, y + 0.7, z], i * 6);
    });
    this.lluviaObj.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- Actualización por fotograma ----------
  /**
   * e: { ents, vel, rumbo, poses, balon, efectos, t, resaltar, lineaFuera }
   */
  actualizar(e) {
    const { ents, balon } = e;
    ents.forEach((en, i) => {
      const f = this.figs[i];
      f.g.visible = !en.fuera;
      if (en.fuera) return;
      const [vx, vy] = e.vel[i] || [0, 0];
      const v = Math.hypot(vx, vy);
      let rumbo = e.rumbo[i];
      if (rumbo == null) rumbo = Math.atan2(balon.x - en.x, balon.y - en.y);
      f.g.position.copy(P(en.x, en.y));
      f.g.rotation.y = rumbo;
      // caída (tumbado) o carrera
      const conPose = !!en.pose;
      const caido = en.caido && !conPose ? 1 : 0;
      f.cuerpo.rotation.set(caido * Math.PI / 2, 0, 0);
      f.cuerpo.position.y = caido * 0.22;
      const amp = caido || conPose ? 0 : clamp(v / 7, 0, 1) * 0.9;
      const fase = e.t * (7 + v * 1.1) + i;
      f.piernas[0].rotation.x = Math.sin(fase) * amp;
      f.piernas[1].rotation.x = -Math.sin(fase) * amp;
      f.brazos[0].rotation.set(-Math.sin(fase) * amp * 0.8, 0, -0.12);
      f.brazos[1].rotation.set(Math.sin(fase) * amp * 0.8, 0, 0.12);
      // salto de cabeza
      const dB = Math.hypot(balon.x - en.x, balon.y - en.y);
      let salto = 0;
      if (!caido && !conPose && balon.z > 1.1 && dB < 1.6 && en.eq !== 'R' && en.eq !== 'A') {
        salto = clamp((balon.z - 1.2) * 0.6, 0, 0.45) * (1 - dB / 1.6) + 0.1;
        f.brazos[0].rotation.set(-1.2, 0, -0.5); f.brazos[1].rotation.set(-1.2, 0, 0.5);
      }
      f.g.position.y = salto;
      if (conPose) aplicarPose(f, en.pose, en.poseT);
      if (f.bandera) {
        if (en.bandera) f.brazos[1].rotation.set(-2.9, 0, 0.15);
        else f.brazos[1].rotation.set(0.1, 0, 0.15);
      }
    });
    // balón
    this.balon.position.copy(P(balon.x, balon.y, this.R_BALON + (balon.z || 0)));
    this.balon.rotation.set(balon.y / this.R_BALON * 0.5, 0, -balon.x / this.R_BALON * 0.5);
    // anillos de jugadores implicados
    const res = e.resaltar || [];
    this.anillos.forEach((an, k) => {
      const i = res[k], en = i != null ? ents[i] : null;
      an.visible = !!en && !en.fuera;
      if (an.visible) an.position.copy(P(en.x, en.y, 0.04));
    });
    // línea de fuera de juego
    this.linea.visible = e.lineaFuera != null;
    if (this.linea.visible) this.linea.position.x = e.lineaFuera - 52.5;
    // marca del contacto (solo en el informe)
    const mc = e.marca;
    this.marcaAnillo.visible = this.marcaTexto.visible = !!mc;
    if (mc) {
      this.marcaAnillo.position.copy(P(mc.x, mc.y, 0.05));
      if (this.marcaTexto.userData.texto !== mc.texto) {
        this.marcaTexto.material.map = texturaCanvas(512, 96, (g, w, h) => {
          g.fillStyle = 'rgba(255,59,92,.92)'; g.beginPath(); g.roundRect(4, 8, w - 8, h - 16, 18); g.fill();
          g.fillStyle = '#fff'; g.font = '800 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(mc.texto, w / 2, h / 2 + 2);
        });
        this.marcaTexto.material.needsUpdate = true;
        this.marcaTexto.userData.texto = mc.texto;
      }
      this.marcaTexto.scale.set(3.2, 0.6, 1);
      this.marcaTexto.position.copy(P(mc.x, mc.y, 2.7));
    }
    // efectos
    const efs = e.efectos || [];
    while (this.sprites.length < efs.length) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
      s.renderOrder = 10; this.scene.add(s); this.sprites.push(s);
    }
    this.sprites.forEach((s, k) => {
      const ef = efs[k];
      s.visible = !!ef;
      if (!ef) return;
      const a = clamp(1 - ef.edad / (ef.dur || 1), 0, 1);
      s.material.map = this._texEfecto(ef);
      s.material.opacity = a;
      s.material.needsUpdate = true;
      if (ef.tipo === 'contacto') {
        const tam = 0.6 * (0.6 + 0.4 * Math.min(1, ef.edad * 4));
        s.scale.set(tam, tam, 1); s.position.copy(P(ef.x, ef.y, 0.9));
      } else if (ef.tipo === 'mano') {
        s.visible = false; // en 3D se ve el brazo levantado
      } else {
        s.scale.set(3.2, 1.2, 1); s.position.copy(P(ef.x, ef.y, 3 + (ef.subir ? ef.edad * 1.5 : 0)));
      }
    });
  }

  /**
   * tipo: arbitro | tv | asistente | porteria | libre
   * c: { arb:{x,y}, balon, punto, A, linea, orbita:{yaw,pitch,dist} }
   */
  camara(tipo, c) {
    const cam = this.cam;
    const mezcla = (k) => ({ x: c.punto.x * (1 - k) + c.balon.x * k, y: c.punto.y * (1 - k) + c.balon.y * k });
    let pos, obj, fov, ocultar = null;
    if (tipo === 'arbitro') {
      const m = mezcla(0.5);
      pos = P(c.arb.x, c.arb.y, 1.72); obj = P(m.x, m.y, 0.9); fov = 44;
      ocultar = 22;
      if (pos.distanceTo(obj) < 2) pos = P(c.arb.x - 3, c.arb.y - 3, 1.72);
    } else if (tipo === 'tv') {
      const m = mezcla(0.6);
      pos = P(clamp(m.x, 12, 93), -19, 13); obj = P(m.x, m.y, 0.5); fov = 19;
    } else if (tipo === 'asistente') {
      const lx = c.linea ?? c.punto.x;
      const arriba = c.A === 'L';
      pos = P(lx, arriba ? -1.6 : 69.6, 1.7); obj = P(lx, arriba ? 68 : 0, 0.7); fov = 32;
      ocultar = arriba ? 23 : 24;
    } else if (tipo === 'cerca') {
      const f = c.foco || c.punto;
      // de los posibles puntos de vista, el que queda más lejos de los implicados
      const imps = (c.resaltar || []).map((i) => this.figs[i]?.g.position).filter(Boolean);
      const cands = [[1.5, 6.5], [1.5, -6.5], [6.5, 1.5], [-6.5, 1.5]]
        .map(([dx, dy]) => P(clamp(f.x + dx, -3, 108), clamp(f.y + dy, -3, 71), 0.75))
        .map((q) => [q, Math.min(99, ...imps.map((ip) => Math.hypot(ip.x - q.x, ip.z - q.z)))]);
      cands.sort((m, n) => n[1] - m[1]);
      pos = cands[0][0]; obj = P(f.x, f.y, 0.45); fov = 40;
      // ocultar a quien tape la cámara de cerca
      const imp = new Set(c.resaltar || []);
      this.figs.forEach((fg, i) => { if (!imp.has(i) && fg.g.visible && fg.g.position.distanceTo(pos) < 4) fg.g.visible = false; });
    } else if (tipo === 'porteria') {
      const gx = c.A === 'L' ? 105 : 0, dir = c.A === 'L' ? 1 : -1;
      pos = P(gx + dir * 9, 34, 4.2); obj = P(c.punto.x, c.punto.y, 0.8); fov = 52;
    } else {
      const o = c.orbita;
      obj = P(c.punto.x, c.punto.y, 0.8);
      pos = obj.clone().add(new THREE.Vector3(Math.cos(o.pitch) * Math.sin(o.yaw) * o.dist, Math.sin(o.pitch) * o.dist, Math.cos(o.pitch) * Math.cos(o.yaw) * o.dist));
      fov = 45;
    }
    cam.position.copy(pos);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.lookAt(obj);
    if (ocultar != null && this.figs[ocultar]) this.figs[ocultar].g.visible = false;
  }

  dibujar() {
    this._tam();
    this._animarLluvia();
    this.r.render(this.scene, this.cam);
  }
}
