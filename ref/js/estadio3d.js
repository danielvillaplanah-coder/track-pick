// Estadio 3D: graderío en forma de cuenco, público animado, cubierta, videomarcadores,
// vallas LED, banquillos, banderines y cielo. Lo usa Escena3D (escena3d.js).
import * as THREE from '../lib/three.min.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// oscurece un color (k = 0 igual, 1 negro): las filas de atrás quedan a la sombra de la cubierta
const oscuro = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(1 - k).getHexString();

export function texturaCanvas(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Calidad gráfica: automática (móvil o tarjeta gráfica por software → baja) o forzada con
// localStorage «fut-graficos» = alta | baja
export function calidadGrafica(renderer) {
  try { const f = localStorage.getItem('fut-graficos'); if (f === 'alta' || f === 'baja') return f; } catch { /* sin almacenamiento */ }
  const movil = matchMedia?.('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  let soft = false;
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    soft = /swiftshader|llvmpipe|software/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
  } catch { /* sin información */ }
  return movil || soft ? 'baja' : 'alta';
}

// ---------- Contorno del estadio: rectángulo de esquinas redondeadas alrededor del campo ----------
// Origen en el centro del campo; x a lo largo (105 m), z a lo ancho (68 m).
const E = 7.5, RC = 6; // separación de la primera fila con las líneas, radio de esquina
const NL = 44, NC = 26, NE = 9; // puntos por lado largo, por lado corto y por esquina
function contorno(d) {
  const X = 52.5 + E + d, Z = 34 + E + d, r = RC + d, sx = X - r, sz = Z - r;
  const pts = [];
  const recta = (x0, z0, x1, z1, n, nx, nz, lado) => { for (let i = 0; i < n; i++) { const k = i / n; pts.push({ x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, nx, nz, lado }); } };
  const arco = (cx, cz, a0, n, lado) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a), lado }); } };
  recta(-sx, -Z, sx, -Z, NL, 0, -1, 0); arco(sx, -sz, -Math.PI / 2, NE, 4);
  recta(X, -sz, X, sz, NC, 1, 0, 1); arco(sx, sz, 0, NE, 5);
  recta(sx, Z, -sx, Z, NL, 0, 1, 2); arco(-sx, sz, Math.PI / 2, NE, 6);
  recta(-X, sz, -X, -sz, NC, -1, 0, 3); arco(-sx, -sz, Math.PI, NE, 7);
  return pts;
}
const N_CONT = 2 * NL + 2 * NC + 4 * NE;

// Extruye un perfil (lista de [d, h, color]) a lo largo del contorno. Cada tramo del perfil
// tiene su color (vértices propios, sin mezclar). filtro(lado) elige qué partes se construyen.
function extruir(perfil, filtro, cerrar = true) {
  const pos = [], col = [], uv = [], idx = [];
  const conts = perfil.map(([d]) => contorno(d));
  const c = new THREE.Color();
  for (let s = 0; s < perfil.length - 1; s++) {
    const A = conts[s], B = conts[s + 1], ha = perfil[s][1], hb = perfil[s + 1][1];
    c.set(perfil[s][2]);
    let largo = 0;
    for (let i = 0; i < N_CONT; i++) {
      const j = (i + 1) % N_CONT;
      if (!filtro(A[i].lado) || (!cerrar && j === 0)) continue;
      const seg = Math.hypot(A[j].x - A[i].x, A[j].z - A[i].z);
      const base = pos.length / 3;
      pos.push(A[i].x, ha, A[i].z, A[j].x, ha, A[j].z, B[j].x, hb, B[j].z, B[i].x, hb, B[i].z);
      for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
      uv.push(largo / 0.55, 0, (largo + seg) / 0.55, 0, (largo + seg) / 0.55, 1, largo / 0.55, 1);
      largo += seg;
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Público: el shader hace que cada aficionado se balancee y, en los goles, salte
function materialPublico(uni, opciones) {
  const m = new THREE.MeshLambertMaterial(opciones);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uni.uT; sh.uniforms.uSalto = uni.uSalto;
    sh.vertexShader = 'uniform float uT;\nuniform float uSalto;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 1.173;
      float fr = fract(ph * 3.17);
      transformed.y += 0.03 * sin(uT * (1.3 + fr) + ph * 6.28)
        + uSalto * abs(sin(uT * (5.5 + fr * 2.5) + ph * 6.28)) * (0.25 + 0.3 * fr) * step(0.18, fr);`);
  };
  return m;
}

/**
 * Construye el estadio en la escena.
 * op: { aforo: pequeno|mediano|grande, noche, lluvia, calidad, tifo (derbi), colores:{local:[c1,c2], visitante:[c1,c2]} }
 * Devuelve { animar(t, dt), celebrar(lado), marcador(datos) }
 */
export function construirEstadio(scene, renderer, op) {
  const alta = op.calidad === 'alta';
  const [cL1, cL2] = op.colores.local, [cV1] = op.colores.visitante;
  const tamano = op.aforo === 'pequeno' ? 0 : op.aforo === 'mediano' ? 1 : 2;
  const todo = () => true, soloLargos = (l) => l === 0 || l === 2;
  const hormigon = '#4a5059', hormOsc = '#30353d';
  const uni = { uT: { value: 0 }, uSalto: { value: 0 } }, uniV = { uT: uni.uT, uSalto: { value: 0 } };
  const raiz = new THREE.Group();
  scene.add(raiz);

  // --- graderío ---
  const asientos = texturaCanvas(64, 64, (g, w, h) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(6, 10, w - 12, h * 0.55, 8); g.fill(); // respaldo
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 3, h); g.fillRect(0, h - 10, w, 10);
  });
  asientos.wrapS = THREE.RepeatWrapping;
  const mGrada = new THREE.MeshLambertMaterial({ vertexColors: true, map: asientos, side: THREE.DoubleSide });
  const filas = []; // { d, h, filtro, ocup }
  const perfil = [[0, 0, hormigon], [0, 1.3, hormigon]];
  const sombraFila = (d) => (tamano === 0 ? 0 : clamp((d - (tamano === 2 ? 6 : 3)) / 26, 0, 0.5));
  const tramo = (d0, h0, n, prof, alto, color, filtro, ocup) => {
    let d = d0, h = h0;
    for (let i = 0; i < n; i++) {
      const k = sombraFila(d);
      perfil.push([d + prof, h, oscuro(color(i), k)]); // asiento (huella)
      filas.push({ d: d + prof * 0.42, h, filtro, ocup, k });
      d += prof; h += alto;
      perfil.push([d, h, oscuro(hormOsc, k)]); // tabica
    }
    return [d, h];
  };
  // colores de los asientos: el del club, con una franja del segundo color
  const colorFila = (n) => (i) => (i % 7 === 3 ? cL2 : cL1);
  let d, h;
  if (tamano === 0) {
    [d, h] = tramo(0, 1.3, 6, 0.85, 0.42, colorFila(6), soloLargos, 0.45);
    perfil.push([d + 0.6, h, hormigon], [d + 0.6, h + 1.5, hormigon]);
    raiz.add(new THREE.Mesh(extruir(perfil, soloLargos, false), mGrada));
  } else {
    [d, h] = tramo(0, 1.3, tamano === 2 ? 15 : 13, 0.8, 0.44, colorFila(15), todo, tamano === 2 ? 0.9 : 0.75);
    if (tamano === 2) {
      // banda de palcos acristalada entre los dos anfiteatros
      perfil.push([d + 0.6, h, hormigon], [d + 0.6, h + 0.9, hormigon], [d + 1.2, h + 0.9, '#20262e'], [d + 1.2, h + 3.4, '#1a2027']);
      const dp = d + 1.15, hp = h + 0.9;
      [d, h] = tramo(d + 1.2, h + 3.4, alta ? 17 : 14, 0.82, 0.58, (i) => (i % 6 === 2 ? cL2 : cL1), todo, 0.88);
      // cristal de los palcos con luz cálida
      const gp = extruir([[dp, hp, '#ffffff'], [dp, hp + 2.5, '#ffffff']], soloLargos);
      gp.attributes.uv.array.forEach((_, k, a) => { if (k % 2 === 0) a[k] *= 0.12; });
      const texPalco = texturaCanvas(128, 64, (g, w, hh) => {
        g.fillStyle = '#0d141c'; g.fillRect(0, 0, w, hh);
        for (let x = 0; x < w; x += 32) {
          const gr = g.createLinearGradient(0, 0, 0, hh);
          const luz = op.noche ? 0.85 : 0.35 + Math.random() * 0.2;
          gr.addColorStop(0, `rgba(255,226,170,${luz})`); gr.addColorStop(1, `rgba(120,150,175,${luz * 0.5})`);
          g.fillStyle = gr; g.fillRect(x + 3, 6, 26, hh - 12);
        }
      });
      texPalco.wrapS = THREE.RepeatWrapping;
      raiz.add(new THREE.Mesh(gp, new THREE.MeshBasicMaterial({ map: texPalco, side: THREE.DoubleSide })));
    }
    perfil.push([d + 0.4, h, hormigon], [d + 0.4, h + 3.2, hormigon]);
    raiz.add(new THREE.Mesh(extruir(perfil, todo), mGrada));
  }
  const fondo = d + 0.4, altoGrada = h + (tamano === 0 ? 1.5 : 3.2);

  // --- público (instancias): torso y cabeza comparten la misma matriz ---
  const ropa = [cL1, cL1, cL1, cL1, cL1, cL2, '#2a2a2a', '#3b4a63', '#7a2030', '#c9c3b6', cL1];
  const pieles = ['#f1c7a5', '#d9a577', '#b57a4f', '#8a5634', '#e8b98f', '#5e3a22'];
  const paso = alta ? 0.58 : 0.78;
  const loc = [], vis = [];
  for (let f = 0; f < filas.length; f++) {
    const fl = filas[f], cont = contorno(fl.d);
    for (let i = 0; i < N_CONT; i++) {
      const a = cont[i], b = cont[(i + 1) % N_CONT];
      if (!fl.filtro(a.lado)) continue;
      const seg = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(seg / paso));
      for (let k = 0; k < n; k++) {
        if (Math.random() > fl.ocup) continue;
        const t = (k + 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        // la afición visitante, en una esquina del fondo
        const visita = tamano > 0 && a.lado === 5 || (tamano > 0 && a.lado === 1 && a.z > 14);
        (visita ? vis : loc).push({ x, z, y: fl.h, rot: Math.atan2(-a.nx, -a.nz), k: fl.k || 0, lado: a.lado, f });
      }
    }
  }
  const gTorso = new THREE.CylinderGeometry(0.15, 0.2, 0.56, alta ? 6 : 5); gTorso.translate(0, 0.44, 0); gTorso.scale(1.15, 1, 0.75);
  const gCabeza = new THREE.SphereGeometry(0.125, alta ? 7 : 5, alta ? 5 : 4); gCabeza.translate(0, 0.86, 0.02);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const masa = (lista, colores, u) => {
    if (!lista.length) return;
    const mT = new THREE.InstancedMesh(gTorso, materialPublico(u, {}), lista.length);
    const mC = new THREE.InstancedMesh(gCabeza, materialPublico(u, {}), lista.length);
    lista.forEach((p, i) => {
      q.setFromAxisAngle(eje, p.rot + (Math.random() - 0.5) * 0.3);
      const s = 0.9 + Math.random() * 0.2;
      m4.compose(v3.set(p.x, p.y, p.z), q, uno.set(s, s, s));
      mT.setMatrixAt(i, m4); mC.setMatrixAt(i, m4);
      const luz = (1 - p.k) * (0.78 + Math.random() * 0.22);
      // tifo del derbi: el fondo local se viste de franjas con los colores del club
      const tifo = op.tifo && u === uni && (p.lado === 3 || ((p.lado === 6 || p.lado === 7) && Math.abs(p.z) < 30));
      const cRopa = tifo ? (Math.floor((p.z + 200) / 3.2) % 2 ? cL1 : cL2) : colores[Math.floor(Math.random() * colores.length)];
      mT.setColorAt(i, col.set(cRopa).multiplyScalar(tifo ? 0.95 - p.k * 0.5 : luz));
      mC.setColorAt(i, col.set(pieles[Math.floor(Math.random() * pieles.length)]).multiplyScalar(luz));
    });
    raiz.add(mT, mC);
  };
  masa(loc, ropa, uni);
  masa(vis, [cV1, cV1, cV1, cV1, '#2a2a2a', '#c9c3b6'], uniV);

  // banderas y pancartas del público local en la primera fila
  if (tamano > 0) {
    const banda = texturaCanvas(512, 64, (g, w, hh) => {
      for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? cL2 : cL1; g.fillRect((k * w) / 8, 0, w / 8, hh); }
    });
    banda.wrapS = THREE.RepeatWrapping;
    const gB = extruir([[0.05, 0.25, '#ffffff'], [0.05, 1.25, '#ffffff']], (l) => l === 3);
    raiz.add(new THREE.Mesh(gB, new THREE.MeshLambertMaterial({ map: banda, vertexColors: true, side: THREE.DoubleSide })));
  }

  // --- cubierta ---
  const focosNoche = [];
  if (tamano > 0) {
    const din = tamano === 2 ? 8 : 4, filtroT = tamano === 2 ? todo : soloLargos;
    const hT = altoGrada + (tamano === 2 ? 4.5 : 3.5);
    const gT = extruir([[din, hT - 0.8, '#8b939d'], [fondo + 0.5, hT, '#6d7580']], filtroT, tamano === 2);
    const techo = new THREE.Mesh(gT, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }));
    techo.castShadow = true; raiz.add(techo);
    // canto frontal (celosía) y pilares
    const gCanto = extruir([[din, hT - 0.8, '#c9ced4'], [din, hT - 2.2, '#9aa1a9']], filtroT, tamano === 2);
    raiz.add(new THREE.Mesh(gCanto, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide })));
    const mPil = new THREE.MeshStandardMaterial({ color: 0x9aa1a9, metalness: 0.5, roughness: 0.5 });
    const cB = contorno(fondo + 0.2);
    for (let i = 0; i < N_CONT; i += 6) {
      if (!filtroT(cB[i].lado)) continue;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, hT, 6), mPil);
      pil.position.set(cB[i].x, hT / 2, cB[i].z); raiz.add(pil);
    }
    // focos bajo el canto de la cubierta
    const cF = contorno(din + 0.3), mFoco = new THREE.MeshBasicMaterial({ color: op.noche ? 0xfffbe6 : 0xdfe4ea });
    for (let i = 0; i < N_CONT; i += 3) {
      if (!filtroT(cF[i].lado)) continue;
      const fo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.5), mFoco);
      fo.position.set(cF[i].x, hT - 2.4, cF[i].z); fo.lookAt(0, 0, 0); raiz.add(fo);
      focosNoche.push(fo.position);
    }
  } else {
    // estadio pequeño: cuatro torres de luz clásicas
    const mPoste = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.5, roughness: 0.5 });
    const mFoco = new THREE.MeshBasicMaterial({ color: op.noche ? 0xfffbe0 : 0xd8dde3 });
    for (const [x, z] of [[-75, -48], [75, -48], [-75, 48], [75, 48]]) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 32, 8), mPoste);
      poste.position.set(x, 16, z); raiz.add(poste);
      const foco = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.8), mFoco);
      foco.position.set(x, 33, z); foco.lookAt(0, 0, 0); raiz.add(foco);
      focosNoche.push(foco.position);
    }
  }
  if (op.noche) {
    const halo = new THREE.SpriteMaterial({ map: texturaCanvas(128, 128, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,250,225,.95)'); gr.addColorStop(0.25, 'rgba(255,245,210,.3)'); gr.addColorStop(1, 'rgba(255,245,210,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const p of focosNoche) { const sp = new THREE.Sprite(halo); sp.scale.setScalar(tamano ? 7 : 22); sp.position.copy(p); raiz.add(sp); }
  }

  // --- videomarcadores (en los fondos, bajo la cubierta) ---
  const pantallas = [];
  let texPantalla = null, ctxPantalla = null;
  if (tamano > 0) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
    ctxPantalla = cv.getContext('2d');
    texPantalla = new THREE.CanvasTexture(cv); texPantalla.colorSpace = THREE.SRGBColorSpace;
    const mP = new THREE.MeshBasicMaterial({ map: texPantalla });
    const mMarco = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6 });
    const hp = tamano === 2 ? altoGrada - 1 : altoGrada + 1.2, xp = 52.5 + E + fondo - 1.5;
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const marco = new THREE.Mesh(new THREE.BoxGeometry(14.6, 5.8, 0.6), mMarco);
      const pan = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.25), mP); pan.position.z = 0.31;
      g.add(marco, pan);
      g.position.set(s * xp, hp, s * 10); g.rotation.y = -s * Math.PI / 2;
      raiz.add(g); pantallas.push(g);
    }
  }
  const pintarMarcador = (m) => {
    if (!ctxPantalla) return;
    const g = ctxPantalla, w = 512, hh = 192;
    g.fillStyle = '#05070b'; g.fillRect(0, 0, w, hh);
    for (let y = 0; y < hh; y += 3) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(0, y, w, 1); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!m) {
      g.fillStyle = cL1; g.fillRect(0, hh - 14, w, 14);
      g.fillStyle = '#fff'; g.font = '900 54px system-ui, sans-serif'; g.fillText('FUT SIMULATOR', w / 2, hh / 2 - 6);
    } else {
      g.fillStyle = m.c1 || cL1; g.fillRect(16, 26, 18, 90); g.fillStyle = m.c2 || cV1; g.fillRect(w - 34, 26, 18, 90);
      g.fillStyle = '#fff'; g.font = '800 46px system-ui, sans-serif';
      g.fillText(m.l, 110, 72); g.fillText(m.v, w - 110, 72);
      g.font = '900 78px system-ui, sans-serif'; g.fillStyle = '#ffd84a'; g.fillText(`${m.gl} - ${m.gv}`, w / 2, 72);
      g.font = '700 34px system-ui, sans-serif'; g.fillStyle = '#cfd6de'; g.fillText(m.min || '', w / 2, 150);
      if (m.gol) { g.fillStyle = '#ffd84a'; g.font = '900 40px system-ui, sans-serif'; g.fillText('¡GOOOL!', w / 2, 150); }
    }
    texPantalla.needsUpdate = true;
  };
  pintarMarcador(null);

  // --- vallas LED alrededor del campo (se desplazan) ---
  const anuncios = [['#f5d90a', '#111', 'AGUA SIERRA'], ['#1d3a8a', '#fff', 'FUT SIMULATOR'], ['#c8202f', '#fff', 'JUEGO LIMPIO'], ['#111', '#f5d90a', 'DIARIO BALÓN'], ['#0e7a4f', '#fff', 'BANCO NORTE'], ['#ff7a1a', '#111', 'SPORTEX']];
  const texLed = texturaCanvas(2048, 64, (g, w, hh) => {
    anuncios.forEach(([f, t, txt], i) => {
      const x0 = (i * w) / anuncios.length, ww = w / anuncios.length;
      g.fillStyle = f; g.fillRect(x0, 0, ww, hh);
      g.fillStyle = t; g.font = '900 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, x0 + ww / 2, hh / 2 + 1);
    });
    for (let x = 0; x < w; x += 3) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 1, hh); }
  });
  texLed.wrapS = THREE.RepeatWrapping; texLed.anisotropy = 4;
  const mLed = new THREE.MeshBasicMaterial({ map: texLed, side: THREE.DoubleSide });
  const v = 4.5, hv = 0.95;
  const valla = (x0, z0, x1, z1, rep) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, hv), mLed);
    m.geometry.attributes.uv.array.forEach((_, k, a) => { if (k % 2 === 0) a[k] *= rep; });
    m.position.set((x0 + x1) / 2, hv / 2, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    raiz.add(m);
    const tras = new THREE.Mesh(new THREE.BoxGeometry(len, hv, 0.15), new THREE.MeshStandardMaterial({ color: 0x111418 }));
    tras.position.copy(m.position); tras.rotation.copy(m.rotation); tras.translateZ(-0.09); raiz.add(tras);
  };
  valla(-52.5 - v, -34 - v, 52.5 + v, -34 - v, 1.6); valla(52.5 + v, 34 + v, -52.5 - v, 34 + v, 1.6);
  valla(-52.5 - v, 34 + v, -52.5 - v, -34 - v, 1); valla(52.5 + v, -34 - v, 52.5 + v, 34 + v, 1);

  // --- banquillos (en la banda de enfrente) con suplentes y área técnica ---
  const mCristal = new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide });
  const mAsiento = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
  // banquillos semienterrados: techo oscuro y frontal de cristal, suplentes sentados
  const mTechoB = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.5, metalness: 0.3 });
  [[-9, cL1], [9, cV1]].forEach(([x, c]) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(7, 0.25, 1.4), mAsiento); base.position.y = 0.12; g.add(base);
    const techoB = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 1.6), mTechoB); techoB.position.set(0, 1.25, 0); techoB.rotation.x = -0.12; g.add(techoB);
    const trasera = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.25, 0.08), mTechoB); trasera.position.set(0, 0.62, -0.75); g.add(trasera);
    for (const sx of [-1, 1]) { const lat = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), mCristal); lat.position.set(sx * 3.6, 0.62, 0); lat.rotation.y = Math.PI / 2; g.add(lat); }
    const mS = new THREE.MeshLambertMaterial({ color: c }), mPiel = new THREE.MeshLambertMaterial({ color: '#c98f62' });
    for (let k = 0; k < 7; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.28), mS); sp.position.set(-3 + k, 0.5, -0.3); g.add(sp);
      const cab = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mPiel); cab.position.set(-3 + k, 0.86, -0.28); g.add(cab);
    }
    g.position.set(x, 0, 34 + 2.9); g.rotation.y = Math.PI;
    raiz.add(g);
  });
  // líneas del área técnica
  const mLin = new THREE.MeshBasicMaterial({ color: 0xf4f6f2 });
  for (const x of [-9, 9]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.1), mLin); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.015, 34 + 1); raiz.add(l);
  }

  // --- banderines de córner ---
  const banderines = [];
  const mPalo = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 });
  const mTela = new THREE.MeshLambertMaterial({ color: cL1 === '#f4f4f2' ? cL2 : cL1, side: THREE.DoubleSide });
  for (const [x, z] of [[-52.5, -34], [52.5, -34], [-52.5, 34], [52.5, 34]]) {
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), mPalo); palo.position.set(x, 0.75, z); palo.castShadow = true; raiz.add(palo);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.32, 6, 2), mTela);
    tela.geometry.translate(0.225, 0, 0); tela.position.set(x, 1.33, z); raiz.add(tela);
    banderines.push(tela);
  }
  const base0 = banderines[0].geometry.attributes.position.array.slice();

  // --- fuera del estadio: edificios de la ciudad ---
  {
    const nE = alta ? 70 : 36;
    const ventanas = texturaCanvas(64, 128, (g, w, hh) => {
      g.fillStyle = op.noche ? '#10141d' : '#8b97a6'; g.fillRect(0, 0, w, hh);
      for (let y = 4; y < hh; y += 10) for (let x = 4; x < w; x += 10) {
        g.fillStyle = op.noche ? (Math.random() < 0.45 ? '#ffd58a' : '#1a2030') : (Math.random() < 0.5 ? '#c9d6e3' : '#6c7a8a');
        g.fillRect(x, y, 6, 6);
      }
    });
    const mEd = new THREE.MeshLambertMaterial({ map: ventanas, color: 0xffffff });
    if (op.noche) { mEd.emissive = new THREE.Color(0xffffff); mEd.emissiveMap = ventanas; mEd.emissiveIntensity = 0.5; }
    const ed = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mEd, nE);
    for (let i = 0; i < nE; i++) {
      const a = (i / nE) * Math.PI * 2 + Math.random() * 0.05, r = 150 + Math.random() * 70;
      const alto = tamano === 0 ? 8 + Math.random() * 14 : 15 + Math.random() * (Math.random() < 0.2 ? 60 : 30), an = 10 + Math.random() * 14;
      m4.compose(v3.set(Math.cos(a) * r * 1.2, alto / 2, Math.sin(a) * r), q.setFromAxisAngle(eje, -a), uno.set(an, alto, an));
      ed.setMatrixAt(i, m4);
    }
    raiz.add(ed);
  }

  // estadio de barrio: árboles alrededor
  if (tamano === 0) {
    const nA = 90, mHoja = new THREE.MeshLambertMaterial({ color: 0xffffff }), mTronco = new THREE.MeshLambertMaterial({ color: 0x5a3d26 });
    const copa = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 7, 7), mHoja, nA), tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 2.2, 5), mTronco, nA);
    for (let i = 0; i < nA; i++) {
      const a = (i / nA) * Math.PI * 2, r = 92 + Math.random() * 30, sc = 0.8 + Math.random() * 0.6;
      const x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r * 0.8;
      m4.compose(v3.set(x, 5.4 * sc, z), q.identity(), uno.set(sc, sc, sc)); copa.setMatrixAt(i, m4);
      copa.setColorAt(i, col.set(0x4a8a42).multiplyScalar(0.8 + Math.random() * 0.4));
      m4.compose(v3.set(x, 1.1 * sc, z), q.identity(), uno.set(sc, sc, sc)); tronco.setMatrixAt(i, m4);
    }
    raiz.add(copa, tronco);
  }

  // bengalas en los fondos durante el derbi
  const bengalas = [];
  if (op.tifo) {
    const texB = texturaCanvas(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.2, 'rgba(255,90,40,.95)'); gr.addColorStop(0.55, 'rgba(255,40,20,.35)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const mB = new THREE.SpriteMaterial({ map: texB, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const zonas = [...loc.filter((p) => p.lado === 3), ...vis];
    for (let k = 0; k < Math.min(12, zonas.length); k++) {
      const p = zonas[Math.floor(Math.random() * zonas.length)];
      const sp = new THREE.Sprite(mB.clone()); sp.position.set(p.x, p.y + 1.3, p.z); sp.scale.setScalar(3.4);
      sp.userData.fase = Math.random() * 10; raiz.add(sp); bengalas.push(sp);
    }
  }

  let salto = 0, saltoV = 0, desplaz = 0;
  return {
    animar(t, dt) {
      uni.uT.value = t;
      salto = Math.max(0, salto - dt * 0.12); saltoV = Math.max(0, saltoV - dt * 0.12);
      uni.uSalto.value = salto; uniV.uSalto.value = saltoV;
      desplaz = (desplaz + dt * 0.035) % 1; texLed.offset.x = desplaz;
      for (const b of bengalas) { const f = 0.75 + Math.sin(t * 23 + b.userData.fase) * 0.15 + Math.sin(t * 37 + b.userData.fase * 2) * 0.1; b.scale.setScalar(3.4 * f); b.material.opacity = 0.7 + 0.3 * f; }
      // los banderines ondean
      for (const b of banderines) {
        const a = b.geometry.attributes.position;
        for (let k = 0; k < a.count; k++) {
          const x = base0[k * 3];
          a.array[k * 3 + 2] = Math.sin(t * 6 + x * 9) * 0.06 * (x / 0.45);
        }
        a.needsUpdate = true;
      }
    },
    // lado: 'L' (local) o 'V' (visitante)
    celebrar(lado) { if (lado === 'V') saltoV = 1; else salto = 1; },
    marcador: pintarMarcador,
  };
}

// Cielo: cúpula con degradado y nubes (o estrellas de noche)
export function crearCielo(scene, { noche, lluvia }) {
  const tex = texturaCanvas(1024, 512, (g, w, h) => {
    const [arriba, medio, horiz] = noche ? ['#02040b', '#0b1530', '#1d2c4d'] : lluvia ? ['#4f5a64', '#7f8a93', '#aab4bb'] : ['#2f74bd', '#6aa7dc', '#dcecf6'];
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, arriba); gr.addColorStop(0.35, medio); gr.addColorStop(0.5, horiz); gr.addColorStop(1, horiz);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (noche) {
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; g.fillRect(Math.random() * w, Math.random() * h * 0.42, 1.5, 1.5); }
    } else {
      // nubes: manchas suaves en la mitad superior
      const n = lluvia ? 120 : 60;
      for (let i = 0; i < n; i++) {
        const x = Math.random() * w, y = h * (0.12 + Math.random() * 0.33), r = 20 + Math.random() * 60;
        const c = g.createRadialGradient(x, y, 0, x, y, r);
        const a = lluvia ? 0.35 : 0.5;
        c.addColorStop(0, `rgba(255,255,255,${a})`); c.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 2.2, r * 0.7, 0, 0, Math.PI * 2); g.fill();
      }
    }
  });
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  cupula.renderOrder = -1;
  scene.add(cupula);
  return cupula;
}

// Red de portería con textura de malla (más creíble que el alambre)
export function materialRed() {
  const t = texturaCanvas(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.closePath(); g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (rx, ry) => {
    const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(rx, ry);
    return new THREE.MeshBasicMaterial({ map: tt, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, opacity: 0.85 });
  };
}

export { clamp };
