// Escena 3D del estadio para analizar las jugadas clave (usa Three.js).
import * as THREE from '../lib/three.min.js';
import { construirEstadio, crearCielo, materialRed, calidadGrafica } from './estadio3d.js';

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
    case 'disparo': { // golpeo con el empeine: pierna atrás y latigazo
      k = ease(p, 0.18); k2 = ease(p - 0.18, 0.14);
      C.rotation.x = -0.12 * k + 0.2 * k2;
      R(L[1], 1.0 * k - 2.3 * k2); R(L[0], -0.25 * k); R(B[0], -0.6 * k, 0, -0.6); R(B[1], 0.5 * k, 0, 0.7);
      break;
    }
    case 'pase': {
      k = ease(p, 0.15); k2 = ease(p - 0.15, 0.15);
      R(L[1], 0.6 * k - 1.2 * k2, 0, -0.25 * k2); R(B[0], -0.3, 0, -0.4); R(B[1], 0.2, 0, 0.4);
      break;
    }
    case 'cabezazo': { // salto y golpe de cabeza
      const aire = Math.sin(clamp(p / 0.6, 0, 1) * Math.PI);
      C.position.y = aire * 0.55; C.rotation.x = -0.35 * aire + 0.45 * ease(p - 0.28, 0.12) * aire;
      R(B[0], -1.1 * aire, 0, -0.6); R(B[1], -1.1 * aire, 0, 0.6); R(L[0], 0.5 * aire); R(L[1], -0.2 * aire);
      break;
    }
    case 'regate': { // amago con el cuerpo
      const s = Math.sin(p * 9) * (1 - ease(p - 0.5, 0.3));
      C.rotation.z = 0.35 * s; C.rotation.x = 0.12;
      R(L[0], 0.4 * s); R(L[1], -0.4 * s); R(B[0], 0, 0, -0.7 - 0.3 * s); R(B[1], 0, 0, 0.7 - 0.3 * s);
      break;
    }
    case 'celebra': { // brazos abiertos y salto
      const sal = Math.abs(Math.sin(p * 4.5)) * 0.25 * (p < 2 ? 1 : 0);
      C.position.y = sal; C.rotation.x = -0.15;
      R(B[0], -2.6, 0, -0.7); R(B[1], -2.6, 0, 0.7); R(L[0], Math.sin(p * 9) * 0.5); R(L[1], -Math.sin(p * 9) * 0.5);
      break;
    }
    case 'rodillas': { // celebración de rodillas
      k = ease(p, 0.4);
      C.position.y = -0.45 * k; C.rotation.x = -0.25 * k;
      R(L[0], 1.5 * k); R(L[1], 1.5 * k); R(B[0], -2.8 * k, 0, -0.5); R(B[1], -2.8 * k, 0, 0.5);
      break;
    }
    case 'portero': // espera en guardia
      C.rotation.x = 0.25; C.position.y = -0.1; R(L[0], -0.3, 0, 0.15); R(L[1], -0.3, 0, -0.15); R(B[0], -0.5, 0, -0.5); R(B[1], -0.5, 0, 0.5);
      break;
    case 'estiradaIzq': case 'estiradaDer': { // estirada del portero
      const dir = pose === 'estiradaIzq' ? 1 : -1;
      k = ease(p, 0.35);
      const aire = Math.sin(clamp(p / 0.55, 0, 1) * Math.PI);
      C.rotation.z = dir * 1.35 * k; C.position.y = 0.25 * k + aire * 0.5;
      R(B[0], -2.9 * k, 0, -0.2); R(B[1], -2.9 * k, 0, 0.2); R(L[0], 0, 0, 0.2 * k); R(L[1], 0, 0, -0.2 * k);
      break;
    }
    case 'lamento': // manos a la cabeza
      R(B[0], -2.6, 0, 0.9); R(B[1], -2.6, 0, -0.9); C.rotation.x = -0.1;
      break;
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
    this.calidad = calidadGrafica(this.r);
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.calidad === 'alta' ? 1.75 : 1.25));
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.05;
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.noche = factores.horario === '21:00';
    this.lluvia = factores.clima === 'lluvia';
    this.tifo = !!factores.tifo; // derbi: tifo y bengalas
    this.aforo = factores.aforo || 'grande'; // tamaño de las gradas según la categoría
    const cielo = this.noche ? 0x0b1430 : this.lluvia ? 0x8d99a3 : 0xa9d4f0;
    // cielo con degradado (y halo de focos de noche)
    const [arriba, horizonte] = this.noche ? ['#03060f', '#1c2a4a'] : this.lluvia ? ['#5f6b75', '#a9b3ba'] : ['#3f86c9', '#d6ebf7'];
    this.scene.background = new THREE.Color(horizonte);
    void arriba;
    crearCielo(this.scene, { noche: this.noche, lluvia: this.lluvia });
    this.scene.fog = new THREE.Fog(cielo, 140, this.lluvia ? 230 : 420);
    this.cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 900);
    // colores de la afición (local y visitante) a partir de las camisetas
    const kit = (eq) => { const m = meta.find((x) => x.eq === eq && x.i % 11 !== 0) || meta.find((x) => x.eq === eq); return m ? [m.color, m.color2] : ['#c8202f', '#f4f4f2']; };
    this.colAficion = { local: kit('L'), visitante: kit('V') };

    const hemi = new THREE.HemisphereLight(this.noche ? 0xbcd0ff : 0xeaf4ff, 0x30452a, this.noche ? 0.9 : 1.15);
    const sol = new THREE.DirectionalLight(this.noche ? 0xfff6e0 : 0xfff3df, this.noche ? 2.2 : this.lluvia ? 1.4 : 2.9);
    if (this.noche) {
      // focos: luces cruzadas para que las sombras no sean de un solo lado
      for (const [x, z] of [[70, 45], [-70, 45], [70, -45]]) { const l = new THREE.DirectionalLight(0xfff4dc, 0.55); l.position.set(x, 60, z); this.scene.add(l); }
    }
    sol.position.set(-35, 70, -25);
    sol.castShadow = true;
    sol.shadow.mapSize.set(this.calidad === 'alta' ? 2048 : 1024, this.calidad === 'alta' ? 2048 : 1024);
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
      const base = ['#4a9a52', '#3d8746'];
      g.fillStyle = '#3a7f43'; g.fillRect(0, 0, W, H);
      const fr = 18, w = 105 / fr;
      // franjas del cortacésped con un ligero degradado (la luz rebota distinto en cada pasada)
      for (let i = 0; i < fr; i++) {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, base[i % 2]); gr.addColorStop(0.5, i % 2 ? '#418e4a' : '#4f9f57'); gr.addColorStop(1, base[i % 2]);
        g.fillStyle = gr; g.fillRect((M + i * w) * PX, 0, w * PX + 1, H);
      }
      // pasadas transversales muy suaves
      for (let j = 0; j < 12; j++) { g.fillStyle = j % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.03)'; g.fillRect(0, (M + j * 68 / 12) * PX, W, 68 / 12 * PX); }
      // briznas y variaciones de color a varias escalas
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(20,45,18,.07)' : 'rgba(190,230,140,.05)';
        g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 6 + Math.random() * 26, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(235,255,200,.06)';
        g.fillRect(Math.random() * W, Math.random() * H, 1.5, 3 + Math.random() * 3);
      }
      const px = (v) => (v + M) * PX;
      // desgaste en las áreas pequeñas y en el centro
      for (const [x, y, r] of [[5, 34, 5], [100, 34, 5], [52.5, 34, 7]]) {
        const gr = g.createRadialGradient(px(x), px(y), 0, px(x), px(y), r * PX);
        gr.addColorStop(0, 'rgba(120,110,60,.16)'); gr.addColorStop(1, 'rgba(120,110,60,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(px(x), px(y), r * PX, 0, Math.PI * 2); g.fill();
      }
      if (cesped === 'malo' || cesped === 'regular') {
        g.fillStyle = cesped === 'malo' ? 'rgba(125,96,52,.55)' : 'rgba(125,96,52,.28)';
        for (const [x, y, r] of [[6, 34, 4], [99, 34, 4], [52.5, 34, 5], [11, 30, 2.5], [94, 38, 2.5], [30, 20, 2], [75, 50, 2]]) {
          g.beginPath(); g.ellipse(px(x), px(y), r * PX, r * 0.7 * PX, 0.3, 0, Math.PI * 2); g.fill();
        }
      }
      g.strokeStyle = 'rgba(250,252,248,.9)';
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
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(105 + 2 * M, 68 + 2 * M), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    this.scene.add(suelo);
    const exterior = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x3e4a3b, roughness: 1 }));
    exterior.rotation.x = -Math.PI / 2;
    exterior.position.y = -0.02;
    exterior.receiveShadow = true;
    this.scene.add(exterior);
  }

  _porterias() {
    const blanco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const hacerRed = materialRed();
    for (const lado of [-1, 1]) {
      const x = lado * 52.5;
      const g = new THREE.Group();
      const poste = new THREE.CylinderGeometry(0.06, 0.06, 2.44, 10);
      for (const z of [-3.66, 3.66]) {
        const m = new THREE.Mesh(poste, blanco); m.position.set(x, 1.22, z); m.castShadow = true; g.add(m);
      }
      const larg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10), blanco);
      larg.rotation.x = Math.PI / 2; larg.position.set(x, 2.44, 0); larg.castShadow = true; g.add(larg);
      const fondo = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44, 24, 8), hacerRed(46, 15));
      fondo.position.set(x + lado * 2, 1.22, 0); fondo.rotation.y = Math.PI / 2; g.add(fondo);
      const techo = new THREE.Mesh(new THREE.PlaneGeometry(2, 7.32, 6, 24), hacerRed(12, 46));
      techo.rotation.x = -Math.PI / 2; techo.position.set(x + lado, 2.44, 0); g.add(techo);
      for (const z of [-3.66, 3.66]) {
        const lat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.44, 6, 8), hacerRed(12, 15));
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
    this.estadio = construirEstadio(this.scene, this.r, { aforo: this.aforo, noche: this.noche, lluvia: this.lluvia, calidad: this.calidad, colores: this.colAficion, tifo: this.tifo });
    this.tPrev = performance.now() / 1000;
  }

  // marcador de las pantallas gigantes: { l, v, gl, gv, min, gol, c1, c2 } (null = logotipo)
  marcador(m) { this.estadio?.marcador(m); }
  // el público salta: 'L' afición local, 'V' afición visitante
  celebrar(lado) { this.estadio?.celebrar(lado); }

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
    this.matOjo ??= new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.3 });
    this.texSombra ??= texturaCanvas(64, 64, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
    // tronco con forma (hombros anchos, cintura estrecha): perfil girado
    this.geoTorso ??= (() => {
      const pf = [[0.001, 1.0], [0.155, 1.0], [0.162, 1.1], [0.185, 1.25], [0.212, 1.38], [0.215, 1.44], [0.17, 1.5], [0.075, 1.535], [0.001, 1.54]].map(([r, y]) => new THREE.Vector2(r, y));
      return new THREE.LatheGeometry(pf, 18);
    })();
    const esOficial = mt.eq === 'R' || mt.eq === 'A';
    const camiseta = esOficial ? '#161616' : mt.color;
    const detalle = esOficial ? '#f5d90a' : mt.color2;
    const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const mCam = mat(camiseta, 0.72), mPant = mat(esOficial ? '#161616' : detalle, 0.7), mMed = mat(mt.medias || camiseta, 0.8), mDet = mat(detalle, 0.7);
    const mPiel = mat(mt.piel || PIELES[(mt.i * 7 + 3) % PIELES.length], 0.58);
    const PELOS = ['#1c140f', '#2b1d14', '#0d0d0d', '#5a3a1e', '#b88a4a', '#3a2a1a'];
    const colPelo = mt.pelo || PELOS[(mt.i * 5 + 1) % PELOS.length];
    const mPelo = mat(colPelo, 0.85), mBota = mat(mt.botas || ['#111', '#f2f2f2', '#e84a1a', '#1a6fe8'][(mt.i * 3) % 4], 0.45);
    const g = new THREE.Group();
    const cuerpo = new THREE.Group();
    g.add(cuerpo);
    const add = (geo, m, x, y, z, padre = cuerpo, sombra = true) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = sombra; padre.add(me); return me; };
    const torso = add(this.geoTorso, mCam, 0, 0, 0);
    torso.scale.set(1, 1, 0.64);
    add(new THREE.TorusGeometry(0.06, 0.014, 6, 14), mDet, 0, 1.535, 0.012, cuerpo, false).rotation.x = Math.PI / 2; // cuello de la camiseta
    const short = add(new THREE.CylinderGeometry(0.17, 0.19, 0.2, 16), mPant, 0, 0.92, 0);
    short.scale.set(1.06, 1, 0.78);
    add(new THREE.CylinderGeometry(0.052, 0.06, 0.11, 10), mPiel, 0, 1.58, 0); // cuello
    // cabeza: cráneo, mandíbula, nariz, orejas, ojos y cejas
    const cabeza = add(new THREE.SphereGeometry(0.108, 20, 16), mPiel, 0, 1.715, 0);
    cabeza.scale.set(0.9, 1.08, 1);
    const mand = add(new THREE.SphereGeometry(0.078, 14, 10), mPiel, 0, 1.655, 0.022);
    mand.scale.set(1, 0.85, 1);
    add(new THREE.SphereGeometry(0.019, 8, 6), mPiel, 0, 1.7, 0.104, cuerpo, false).scale.set(0.9, 1.3, 1); // nariz
    for (const sx of [-1, 1]) {
      add(new THREE.SphereGeometry(0.024, 8, 6), mPiel, 0.098 * sx, 1.71, 0, cuerpo, false).scale.set(0.6, 1, 1); // orejas
      add(new THREE.SphereGeometry(0.0115, 8, 6), this.matOjo, 0.036 * sx, 1.728, 0.093, cuerpo, false); // ojos
      const ceja = add(new THREE.BoxGeometry(0.035, 0.008, 0.008), mPelo, 0.036 * sx, 1.752, 0.097, cuerpo, false);
      ceja.rotation.z = -0.15 * sx;
    }
    const estilo = mt.peinado ?? (mt.i * 11 + 2) % 5;
    if (estilo !== 4) { // 4 = rapado
      const pelo = add(new THREE.SphereGeometry(0.114, 18, 10, 0, Math.PI * 2, 0, Math.PI * (estilo === 1 ? 0.62 : 0.5)), mPelo, 0, 1.73, -0.01);
      pelo.scale.set(0.96, estilo === 2 ? 1.18 : 1.02, 1.04);
      if (estilo === 3) { const cola = add(new THREE.CapsuleGeometry(0.04, 0.12, 4, 8), mPelo, 0, 1.64, -0.11); cola.rotation.x = 0.4; } // coleta
      if (estilo === 2) for (let k = 0; k < 7; k++) add(new THREE.SphereGeometry(0.042, 8, 6), mPelo, Math.cos(k) * 0.075, 1.81 + (k % 2) * 0.02, Math.sin(k) * 0.065 - 0.01); // rizos
    } else add(new THREE.SphereGeometry(0.111, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(colPelo, 1), 0, 1.725, -0.006);
    if (esOficial) add(new THREE.BoxGeometry(0.42, 0.05, 0.3), mat('#f5d90a'), 0, 1.43, 0);
    // piernas: cadera → rodilla (pivote propio) → bota
    const rodillas = [];
    const piernas = [-1, 1].map((s) => {
      const piv = new THREE.Group(); piv.position.set(0.095 * s, 0.88, 0); cuerpo.add(piv);
      add(new THREE.CylinderGeometry(0.088, 0.083, 0.15, 12), mPant, 0, -0.04, 0, piv); // pernera del pantalón
      add(new THREE.CapsuleGeometry(0.072, 0.24, 6, 12), mPiel, 0, -0.22, 0.005, piv); // muslo
      const rod = new THREE.Group(); rod.position.set(0, -0.42, 0); piv.add(rod); rodillas.push(rod);
      add(new THREE.SphereGeometry(0.062, 10, 8), mPiel, 0, 0, 0.01, rod); // rodilla
      const gemelo = add(new THREE.CapsuleGeometry(0.06, 0.24, 6, 12), mMed, 0, -0.2, -0.005, rod); // media con gemelo
      gemelo.scale.set(1, 1, 1.08);
      add(new THREE.CylinderGeometry(0.064, 0.064, 0.04, 12), mDet, 0, -0.06, 0, rod, false); // franja de la media
      const bota = add(new THREE.CapsuleGeometry(0.048, 0.15, 4, 10), mBota, 0, -0.395, 0.05, rod);
      bota.rotation.x = Math.PI / 2; bota.scale.set(1.12, 1, 0.75);
      for (const zz of [-0.03, 0.05, 0.12]) for (const xx of [-0.028, 0.028]) add(this.geoTaco, this.matTaco, xx, -0.44, zz, rod, false);
      return piv;
    });
    // brazos: hombro → codo (pivote propio) → mano
    const codos = [];
    const brazos = [-1, 1].map((s) => {
      const piv = new THREE.Group(); piv.position.set(0.235 * s, 1.43, 0); cuerpo.add(piv);
      add(new THREE.SphereGeometry(0.07, 12, 10), mCam, 0, 0, 0, piv); // hombro
      add(new THREE.CapsuleGeometry(0.06, 0.1, 6, 10), mCam, 0, -0.08, 0, piv); // manga
      add(new THREE.CapsuleGeometry(0.046, 0.12, 6, 10), mPiel, 0, -0.18, 0, piv); // brazo
      const codo = new THREE.Group(); codo.position.set(0, -0.27, 0); piv.add(codo); codos.push(codo);
      add(new THREE.CapsuleGeometry(0.04, 0.17, 6, 10), mPiel, 0, -0.11, 0, codo); // antebrazo
      add(new THREE.SphereGeometry(0.046, 10, 8), mt.guantes ? mat(mt.guantes, 0.6) : mPiel, 0, -0.24, 0.005, codo).scale.set(0.8, 1.1, 0.6); // mano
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
      // dorsal y nombre a la espalda, número pequeño en el pecho
      const texN = this._textoTex(String(mt.num), detalle);
      const mN = new THREE.MeshBasicMaterial({ map: texN, transparent: true });
      const atras = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), mN);
      atras.position.set(0, 1.24, -0.142); atras.rotation.y = Math.PI; cuerpo.add(atras);
      if (mt.nombre) {
        const texNom = texturaCanvas(256, 48, (gg, w, h) => {
          gg.fillStyle = detalle; gg.font = '800 34px system-ui, sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
          gg.fillText(String(mt.nombre).toUpperCase().slice(0, 12), w / 2, h / 2 + 2);
        });
        const nom = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.056), new THREE.MeshBasicMaterial({ map: texNom, transparent: true }));
        nom.position.set(0, 1.405, -0.135); nom.rotation.y = Math.PI; nom.rotation.x = 0.12; cuerpo.add(nom);
      }
      const delante = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), mN);
      delante.position.set(0.08, 1.36, 0.142); cuerpo.add(delante);
    }
    // sombra suave de contacto bajo los pies
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: this.texSombra, transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.02; sombra.renderOrder = 1;
    g.add(sombra);
    this.scene.add(g);
    return { g, cuerpo, piernas, brazos, rodillas, codos, bandera, sombra, eq: mt.eq };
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
    this.balon = new THREE.Mesh(new THREE.SphereGeometry(this.R_BALON, 28, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }));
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
      f.cuerpo.position.set(0, caido * 0.22, 0);
      const amp = caido || conPose ? 0 : clamp(v / 7, 0, 1) * 0.9;
      const fase = e.t * (7 + v * 1.1) + i;
      f.piernas[0].rotation.x = Math.sin(fase) * amp;
      f.piernas[1].rotation.x = -Math.sin(fase) * amp;
      f.brazos[0].rotation.set(-Math.sin(fase) * amp * 0.8, 0, -0.12);
      f.brazos[1].rotation.set(Math.sin(fase) * amp * 0.8, 0, 0.12);
      // la rodilla se dobla cuando la pierna va hacia atrás; los codos, doblados al correr
      const kneeA = amp * 1.5, codo = conPose || caido ? 0.15 : 0.25 + amp * 1.1;
      f.rodillas[0].rotation.x = conPose || caido ? 0 : Math.max(0, Math.sin(fase + 0.9)) * kneeA + 0.06;
      f.rodillas[1].rotation.x = conPose || caido ? 0 : Math.max(0, -Math.sin(fase + 0.9)) * kneeA + 0.06;
      f.codos[0].rotation.x = -codo; f.codos[1].rotation.x = -codo;
      // salto de cabeza
      const dB = Math.hypot(balon.x - en.x, balon.y - en.y);
      let salto = 0;
      if (!caido && !conPose && balon.z > 1.1 && dB < 1.6 && en.eq !== 'R' && en.eq !== 'A') {
        salto = clamp((balon.z - 1.2) * 0.6, 0, 0.45) * (1 - dB / 1.6) + 0.1;
        f.brazos[0].rotation.set(-1.2, 0, -0.5); f.brazos[1].rotation.set(-1.2, 0, 0.5);
      }
      f.g.position.y = salto;
      f.sombra.position.y = 0.02 - salto;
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
    } else if (tipo === 'detras') { // detrás del protagonista, mirando a la portería rival
      const f = c.foco || c.punto, gx = c.porteria ?? 105, dir = gx > 52 ? 1 : -1;
      pos = P(f.x - dir * 8.5, f.y + (f.y - 34) * 0.25, 3.1); obj = P(f.x + dir * 10, 34 + (f.y - 34) * 0.5, 0.6); fov = 50;
    } else if (tipo === 'celebra') { // plano corto de la celebración
      const f = c.foco || c.punto;
      pos = P(f.x - 3.2, f.y + 4.2, 1.55); obj = P(f.x, f.y, 1.25); fov = 38;
    } else if (tipo === 'grada') { // plano general desde lo alto
      const m = mezcla(0.5);
      pos = P(clamp(m.x, 20, 85), -27, 21); obj = P(m.x, 34, 0); fov = 40;
    } else if (tipo === 'porteria') {
      const gx = c.A === 'L' ? 105 : 0, dir = c.A === 'L' ? 1 : -1;
      pos = P(gx + dir * 9, 34, 4.2); obj = P(c.punto.x, c.punto.y, 0.8); fov = 52;
    } else {
      const o = c.orbita;
      obj = P(c.punto.x, c.punto.y, 0.8);
      pos = obj.clone().add(new THREE.Vector3(Math.cos(o.pitch) * Math.sin(o.yaw) * o.dist, Math.sin(o.pitch) * o.dist, Math.cos(o.pitch) * Math.cos(o.yaw) * o.dist));
      fov = 45;
    }
    // las cámaras a ras de suelo nunca salen del césped: más allá se meterían en la grada o el banquillo
    if ((tipo === 'libre' || tipo === 'detras' || tipo === 'celebra') && pos.y < 8) {
      // si se iba a salir, se coloca al otro lado del jugador (dentro del campo, mirando hacia la grada)
      if (Math.abs(pos.z) > 35.8) pos.z = 2 * obj.z - pos.z;
      if (Math.abs(pos.x) > 56) pos.x = 2 * obj.x - pos.x;
      pos.x = clamp(pos.x, -56, 56); pos.z = clamp(pos.z, -35.8, 35.8); pos.y = Math.max(pos.y, 0.6);
    }
    cam.position.copy(pos);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.lookAt(obj);
    if (ocultar != null && this.figs[ocultar]) this.figs[ocultar].g.visible = false;
  }

  dibujar() {
    this._tam();
    this._animarLluvia();
    const t = performance.now() / 1000;
    this.estadio?.animar(t, Math.min(0.1, t - (this.tPrev || t)));
    this.tPrev = t;
    this.r.render(this.scene, this.cam);
  }
}
