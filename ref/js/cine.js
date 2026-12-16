// Escenas "de película" del modo jugador: fondos pintados, retratos con expresiones,
// subtítulos que se escriben solos y decisiones con tiempo límite.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------- Fondos ----------------
const W = 1280, H = 720;
function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }
function brillo(g, x, y, r, color, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color.replace('A', a)); gr.addColorStop(1, color.replace('A', 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
function ruido(g, n, a = 0.05, tam = 2) { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; g.fillRect(Math.random() * W, Math.random() * H, tam, tam); } }
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function ventanas(g, x, y, w, h, cols, filas, luz) {
  const cw = w / cols, ch = h / filas;
  for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) {
    const on = Math.random() < luz;
    g.fillStyle = on ? `rgba(255,${190 + Math.random() * 40 | 0},120,${0.55 + Math.random() * 0.4})` : 'rgba(20,24,40,.7)';
    g.fillRect(x + i * cw + cw * 0.22, y + j * ch + ch * 0.25, cw * 0.56, ch * 0.5);
  }
}
const FONDOS = {
  barrio(g) { // campo de tierra del barrio al atardecer
    g.fillStyle = lin(g, 0, 0, 0, H * 0.62, [[0, '#2b2a5e'], [0.45, '#b4507a'], [0.8, '#f39a5b'], [1, '#ffd18a']]); g.fillRect(0, 0, W, H);
    brillo(g, 930, 380, 260, 'rgba(255,214,140,A)', 0.8);
    // bloques de pisos
    for (let k = 0; k < 9; k++) { const x = k * 150 - 30, h = 160 + (k * 53) % 140, y = 430 - h; rect(g, x, y, 130, h + 10, k % 2 ? '#2a1f3d' : '#33264a'); ventanas(g, x, y + 10, 130, h - 20, 5, Math.floor(h / 30), 0.35); }
    // tierra
    g.fillStyle = lin(g, 0, 430, 0, H, [[0, '#a8744a'], [1, '#6f4a2c']]); g.fillRect(0, 430, W, H - 430);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,35,20' : '230,190,140'},.12)`; g.beginPath(); g.ellipse(Math.random() * W, 430 + Math.random() * 290, 2 + Math.random() * 9, 1 + Math.random() * 3, 0, 0, Math.PI * 2); g.fill(); }
    // líneas de cal gastadas y portería
    g.strokeStyle = 'rgba(245,235,215,.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 520); g.lineTo(W, 505); g.stroke();
    g.strokeStyle = '#e9e4da'; g.lineWidth = 7; g.beginPath(); g.moveTo(160, 470); g.lineTo(160, 365); g.lineTo(420, 360); g.lineTo(420, 468); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1;
    for (let x = 165; x < 420; x += 14) { g.beginPath(); g.moveTo(x, 362); g.lineTo(x - 20, 455); g.stroke(); }
    // valla metálica
    g.strokeStyle = 'rgba(40,30,40,.55)'; g.lineWidth = 1.5;
    for (let x = -400; x < W; x += 22) { g.beginPath(); g.moveTo(x, 300); g.lineTo(x + 140, 440); g.moveTo(x + 140, 300); g.lineTo(x, 440); g.stroke(); }
    rect(g, 0, 296, W, 6, 'rgba(40,30,40,.8)');
    // farola
    rect(g, 1080, 150, 10, 300, '#1a1420'); rect(g, 1060, 145, 60, 12, '#1a1420'); brillo(g, 1092, 160, 120, 'rgba(255,220,150,A)', 0.7);
    brillo(g, 640, 700, 600, 'rgba(255,170,90,A)', 0.15);
  },
  casa(g) { // salón de noche, luz cálida de lámpara
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#4a3a33'], [1, '#2a201c']]); g.fillRect(0, 0, W, H);
    // ventana con la ciudad de noche
    rect(g, 760, 120, 380, 300, '#0d1730');
    for (let k = 0; k < 7; k++) { const x = 760 + k * 56, h = 90 + (k * 37) % 120; rect(g, x, 420 - h, 50, h, '#16203d'); ventanas(g, x, 420 - h + 6, 50, h - 10, 3, Math.floor(h / 20), 0.4); }
    g.strokeStyle = '#2b211c'; g.lineWidth = 14; g.strokeRect(760, 120, 380, 300); g.beginPath(); g.moveTo(950, 120); g.lineTo(950, 420); g.stroke();
    rect(g, 740, 110, 30, 330, 'rgba(150,60,50,.85)'); rect(g, 1130, 110, 30, 330, 'rgba(150,60,50,.85)');
    // estantería con un trofeo pequeño y fotos
    rect(g, 120, 180, 300, 14, '#2a1d16'); rect(g, 120, 300, 300, 14, '#2a1d16');
    rect(g, 150, 230, 40, 50, '#d9b44a'); rect(g, 160, 280, 20, 20, '#6b5320');
    rect(g, 230, 222, 70, 58, '#e8ddd0'); rect(g, 238, 230, 54, 42, '#6d8fb0'); rect(g, 320, 240, 60, 40, '#ddd2c4');
    // sofá
    g.fillStyle = '#5e3b34'; g.beginPath(); g.roundRect(80, 470, 620, 190, 30); g.fill();
    g.fillStyle = '#6e463e'; g.beginPath(); g.roundRect(110, 430, 560, 110, 30); g.fill();
    rect(g, 0, 640, W, 80, '#20160f');
    // lámpara
    rect(g, 690, 300, 8, 340, '#1a120d'); g.fillStyle = '#e9c98a'; g.beginPath(); g.moveTo(650, 300); g.lineTo(740, 300); g.lineTo(720, 240); g.lineTo(670, 240); g.fill();
    brillo(g, 694, 300, 420, 'rgba(255,190,110,A)', 0.45);
    brillo(g, 950, 270, 300, 'rgba(90,130,220,A)', 0.12);
  },
  micasa(g, o) { // tu casa: 0 residencia, 1 apartamento, 2 ático, 3 mansión
    const n = o.nivel || 0;
    if (n === 0) { // habitación de la residencia de la cantera
      g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#cfd6dc'], [1, '#9aa5ad']]); g.fillRect(0, 0, W, H);
      rect(g, 860, 120, 260, 220, '#8fb6d8'); g.strokeStyle = '#e8ecef'; g.lineWidth = 12; g.strokeRect(860, 120, 260, 220);
      rect(g, 80, 260, 520, 30, '#5b6770'); rect(g, 80, 440, 520, 30, '#5b6770'); rect(g, 80, 260, 22, 380, '#4a555d'); rect(g, 578, 260, 22, 380, '#4a555d');
      rect(g, 102, 400, 476, 40, '#e8e2d6'); rect(g, 102, 580, 476, 40, '#e8e2d6');
      rect(g, 700, 300, 120, 160, '#c8202f'); rect(g, 720, 320, 80, 30, '#f4f4f2'); // póster
      rect(g, 0, 640, W, 80, '#6f7a82');
      return;
    }
    if (n === 3) { // mansión: salón enorme con piscina al fondo
      g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#f3efe6'], [1, '#d9d2c4']]); g.fillRect(0, 0, W, H);
      rect(g, 140, 90, 1000, 380, '#87c4ec');
      g.fillStyle = lin(g, 0, 330, 0, 470, [[0, '#3fb2e0'], [1, '#1f86b8']]); g.fillRect(140, 330, 1000, 140);
      for (let k = 0; k < 6; k++) rect(g, 160 + k * 170, 360 + (k % 2) * 30, 90, 4, 'rgba(255,255,255,.6)');
      for (const x of [140, 390, 640, 890, 1140]) rect(g, x - 8, 90, 16, 380, '#ece7dc');
      for (const x of [230, 1020]) { rect(g, x - 4, 140, 8, 200, '#5a4632'); g.fillStyle = '#3f8f4a'; g.beginPath(); g.arc(x, 140, 70, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#efe9df'; g.beginPath(); g.roundRect(120, 500, 640, 140, 40); g.fill(); g.fillStyle = '#e2dacd'; g.beginPath(); g.roundRect(150, 470, 580, 80, 30); g.fill();
      rect(g, 0, 640, W, 80, '#b9ad98'); rect(g, 900, 520, 200, 120, '#2b2b2b'); rect(g, 915, 535, 170, 90, '#d4af37');
      for (let k = 0; k < 14; k++) { const a2 = (k / 14) * Math.PI * 2; g.fillStyle = 'rgba(255,240,200,.9)'; g.beginPath(); g.arc(640 + Math.cos(a2) * 60, 40 + Math.sin(a2) * 14, 6, 0, Math.PI * 2); g.fill(); }
      brillo(g, 640, 50, 260, 'rgba(255,236,190,A)', 0.5);
      return;
    }
    // apartamento (1) y ático (2): ventanal con la ciudad
    const noche = n === 2;
    g.fillStyle = lin(g, 0, 0, 0, H, noche ? [[0, '#2a2630'], [1, '#18151c']] : [[0, '#e9e4dc'], [1, '#cbc3b6']]); g.fillRect(0, 0, W, H);
    const vx = n === 2 ? 80 : 640, vw = n === 2 ? 1120 : 520;
    rect(g, vx, 80, vw, 400, noche ? '#0c1530' : '#9cc8ea');
    for (let k = 0; k < vw / 48; k++) { const x = vx + k * 48, h = 120 + (k * 53) % 220; rect(g, x, 480 - h, 42, h, noche ? '#18213f' : '#7f9cb8'); if (noche) ventanas(g, x, 480 - h + 6, 42, h - 10, 3, Math.floor(h / 22), 0.5); }
    for (let x = vx; x <= vx + vw; x += vw / (n === 2 ? 4 : 2)) rect(g, x - 5, 80, 10, 400, noche ? '#0b0b0e' : '#f5f2ec');
    g.fillStyle = noche ? '#3a3440' : '#7d8a96'; g.beginPath(); g.roundRect(90, 490, 560, 150, 30); g.fill();
    g.fillStyle = noche ? '#4a4252' : '#909eaa'; g.beginPath(); g.roundRect(120, 455, 500, 90, 26); g.fill();
    rect(g, 0, 640, W, 80, noche ? '#120f15' : '#a79a86');
    if (noche) brillo(g, 640, 300, 500, 'rgba(120,140,255,A)', 0.12); else brillo(g, 900, 250, 400, 'rgba(255,250,230,A)', 0.4);
  },
  vestuario(g, o) { // vestuario con taquillas y camisetas colgadas
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#cfd6d8'], [1, '#8d979b']]); g.fillRect(0, 0, W, H);
    // azulejos
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2;
    for (let y = 0; y < 520; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 520); g.stroke(); }
    const [c1, c2] = o.colores || ['#1d3a8a', '#f4f4f2'];
    for (let k = 0; k < 6; k++) {
      const x = 60 + k * 200;
      rect(g, x, 150, 170, 330, '#5d4a3a'); rect(g, x + 6, 156, 158, 318, '#6d5847');
      // camiseta
      g.fillStyle = c1; g.beginPath(); g.moveTo(x + 40, 200); g.lineTo(x + 130, 200); g.lineTo(x + 160, 240); g.lineTo(x + 135, 255); g.lineTo(x + 130, 330); g.lineTo(x + 40, 330); g.lineTo(x + 35, 255); g.lineTo(x + 10, 240); g.closePath(); g.fill();
      g.fillStyle = c2; g.font = '900 52px system-ui'; g.textAlign = 'center'; g.fillText(String([7, 10, 4, 9, 11, 1][k]), x + 85, 290);
      g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x + 85, 200, 45, 130);
    }
    rect(g, 0, 480, W, 20, '#3e2f24'); rect(g, 30, 500, W - 60, 40, '#a37a52'); rect(g, 30, 500, W - 60, 8, '#c89a6a');
    g.fillStyle = lin(g, 0, 540, 0, H, [[0, '#4b5356'], [1, '#2c3133']]); g.fillRect(0, 540, W, H - 540);
    for (const x of [200, 640, 1080]) { rect(g, x - 120, 20, 240, 16, '#f6fbff'); brillo(g, x, 40, 300, 'rgba(235,245,255,A)', 0.35); }
  },
  despacho(g) { // despacho con vistas al campo y pizarra táctica
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#2c3a46'], [1, '#1a232b']]); g.fillRect(0, 0, W, H);
    rect(g, 640, 90, 560, 360, '#8fc1e6');
    g.fillStyle = lin(g, 0, 280, 0, 450, [[0, '#3f9150'], [1, '#2f7340']]); g.fillRect(640, 280, 560, 170);
    for (let k = 0; k < 8; k++) rect(g, 640 + k * 70, 280, 35, 170, 'rgba(255,255,255,.05)');
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.strokeRect(700, 300, 440, 130); g.beginPath(); g.moveTo(920, 300); g.lineTo(920, 430); g.stroke();
    rect(g, 640, 230, 560, 50, '#55616e'); for (let x = 650; x < 1200; x += 9) rect(g, x, 238, 6, 34, ['#c8202f', '#e8e8e8', '#1d3a8a'][(x / 9 | 0) % 3]);
    g.strokeStyle = '#141b21'; g.lineWidth = 16; g.strokeRect(640, 90, 560, 360);
    // pizarra
    rect(g, 70, 120, 440, 280, '#eef2f2'); g.strokeStyle = '#9aa5ab'; g.lineWidth = 8; g.strokeRect(70, 120, 440, 280);
    g.strokeStyle = '#2c6e3f'; g.lineWidth = 3; g.strokeRect(100, 150, 380, 220); g.beginPath(); g.moveTo(290, 150); g.lineTo(290, 370); g.stroke();
    g.fillStyle = '#c8202f'; g.font = '700 26px system-ui';
    for (const [x, y] of [[160, 200], [160, 320], [230, 260], [340, 220], [340, 300], [420, 260]]) g.fillText('×', x, y);
    g.strokeStyle = '#1d3a8a'; g.lineWidth = 3; g.beginPath(); g.moveTo(240, 255); g.quadraticCurveTo(320, 190, 410, 250); g.stroke();
    // mesa
    g.fillStyle = lin(g, 0, 520, 0, H, [[0, '#4a3324'], [1, '#2a1c13']]); g.fillRect(0, 520, W, H - 520);
    rect(g, 0, 515, W, 10, '#6b4a33');
    brillo(g, 920, 260, 500, 'rgba(255,255,240,A)', 0.18);
  },
  clinica(g) { // sala médica del club: camilla, radiografías y luz fría
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#cfdde3'], [1, '#a9bcc5']]); g.fillRect(0, 0, W, H);
    rect(g, 0, 0, W, 60, '#e9f1f4'); for (let x = 80; x < W; x += 320) { rect(g, x, 18, 200, 22, '#ffffff'); brillo(g, x + 100, 60, 220, 'rgba(255,255,255,A)', 0.35); }
    // negatoscopio con radiografías
    rect(g, 760, 130, 420, 230, '#e8f4fb'); g.strokeStyle = '#6d7f88'; g.lineWidth = 8; g.strokeRect(760, 130, 420, 230);
    for (let k = 0; k < 2; k++) {
      const x = 790 + k * 200; rect(g, x, 150, 170, 190, '#1b2630');
      g.strokeStyle = 'rgba(230,240,245,.8)'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + 85, 165); g.lineTo(x + 78, 255); g.lineTo(x + 88, 330); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.ellipse(x + 80, 258, 16, 10, 0, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = 'rgba(200,32,47,.85)'; g.beginPath(); g.arc(868, 215, 12, 0, Math.PI * 2); g.fill();
    // armario con cruz
    rect(g, 70, 140, 220, 330, '#f4f7f8'); g.strokeStyle = '#9fb0b8'; g.lineWidth = 4; g.strokeRect(70, 140, 220, 330); g.beginPath(); g.moveTo(180, 140); g.lineTo(180, 470); g.stroke();
    rect(g, 160, 175, 40, 12, '#c8202f'); rect(g, 174, 161, 12, 40, '#c8202f');
    // suelo y camilla
    g.fillStyle = lin(g, 0, 480, 0, H, [[0, '#8aa0aa'], [1, '#6c818b']]); g.fillRect(0, 480, W, H - 480);
    rect(g, 360, 470, 380, 34, '#2f6f8f'); rect(g, 360, 456, 380, 16, '#f4f4f2'); rect(g, 380, 504, 12, 90, '#56656c'); rect(g, 708, 504, 12, 90, '#56656c');
    rect(g, 380, 440, 90, 22, '#ffffff');
    ruido(g, 1500, 0.02, 2);
  },
  ciudad(g) { // ciudad deportiva del club, mañana nublada
    g.fillStyle = lin(g, 0, 0, 0, H * 0.6, [[0, '#8796a3'], [1, '#c9d3da']]); g.fillRect(0, 0, W, H);
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(150 + k * 230, 90 + (k % 2) * 40, 160, 40, 0, 0, Math.PI * 2); g.fill(); }
    // edificio del club
    rect(g, 760, 190, 460, 200, '#e8e6e0'); rect(g, 760, 190, 460, 26, '#1d3a8a');
    for (let k = 0; k < 7; k++) rect(g, 785 + k * 62, 240, 44, 90, '#7d97ad');
    rect(g, 940, 330, 100, 60, '#3a4651');
    // campos de entrenamiento
    g.fillStyle = lin(g, 0, 390, 0, H, [[0, '#4a9a52'], [1, '#2f7a3e']]); g.fillRect(0, 390, W, H - 390);
    for (let k = 0; k < 10; k++) rect(g, k * 140, 390, 70, H - 390, 'rgba(255,255,255,.04)');
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 470); g.lineTo(W, 452); g.stroke(); g.beginPath(); g.ellipse(640, 560, 200, 60, 0, 0, Math.PI * 2); g.stroke();
    // conos y porterías pequeñas
    for (let k = 0; k < 8; k++) { g.fillStyle = '#f28c28'; g.beginPath(); g.moveTo(120 + k * 60, 650); g.lineTo(132 + k * 60, 620); g.lineTo(144 + k * 60, 650); g.fill(); }
    g.strokeStyle = '#f4f4f2'; g.lineWidth = 6; g.beginPath(); g.moveTo(80, 440); g.lineTo(80, 380); g.lineTo(260, 378); g.lineTo(260, 438); g.stroke();
    // valla con lona
    rect(g, 0, 360, 740, 30, '#2b3b2e'); g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '800 18px system-ui'; g.fillText('CIUDAD DEPORTIVA · CANTERA', 40, 382);
  },
  prensa(g) { // sala de prensa con el panel de patrocinadores
    g.fillStyle = '#111823'; g.fillRect(0, 0, W, H);
    const cols = ['#1d3a8a', '#f4f4f2'];
    for (let y = 40; y < 520; y += 80) for (let x = (y / 80 % 2) * 90; x < W; x += 180) {
      rect(g, x, y, 170, 70, y / 80 % 2 ? '#1a2740' : '#22314f');
      g.fillStyle = cols[(x / 180 | 0) % 2]; g.font = '900 20px system-ui'; g.textAlign = 'center';
      g.fillText(['AGUA SIERRA', 'FUT TV', 'BANCO NORTE', 'SPORTEX'][((x + y) / 90 | 0) % 4], x + 85, y + 42);
    }
    rect(g, 0, 520, W, 200, '#2a2f38'); rect(g, 0, 520, W, 12, '#3a414d');
    for (let k = 0; k < 7; k++) { const x = 380 + k * 80; rect(g, x, 470, 8, 60, '#111'); g.fillStyle = ['#c8202f', '#1d3a8a', '#f2d21b', '#111'][k % 4]; g.beginPath(); g.roundRect(x - 14, 440, 36, 34, 8); g.fill(); }
    for (let k = 0; k < 5; k++) brillo(g, 100 + k * 270, 600 + (k % 2) * 60, 120, 'rgba(255,255,255,A)', 0.25);
  },
  tunel(g, o) { // túnel de vestuarios con la luz del estadio al fondo
    g.fillStyle = '#0b0f14'; g.fillRect(0, 0, W, H);
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#1b232c'], [1, '#0b0f14']]);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(760, 250); g.lineTo(520, 250); g.closePath(); g.fill();
    for (let k = 0; k < 9; k++) { const u = k / 9; const x0 = 520 - 520 * (1 - u) ** 1.6, x1 = 760 + 520 * (1 - u) ** 1.6; g.strokeStyle = `rgba(120,140,160,${0.1 + u * 0.15})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, 250 + 470 * (1 - u) ** 1.6); g.lineTo(x0, 250 - 250 * (1 - u) ** 1.6); g.moveTo(x1, 250 + 470 * (1 - u) ** 1.6); g.lineTo(x1, 250 - 250 * (1 - u) ** 1.6); g.stroke(); }
    rect(g, 520, 170, 240, 160, '#f8fbff');
    brillo(g, 640, 250, 520, 'rgba(240,250,255,A)', 0.55);
    const [c1] = o.colores || ['#1d3a8a'];
    g.fillStyle = c1; g.globalAlpha = 0.5; g.fillRect(0, 300, 140, 300); g.fillRect(W - 140, 300, 140, 300); g.globalAlpha = 1;
    g.fillStyle = lin(g, 0, 480, 0, H, [[0, '#2a3138'], [1, '#0e1216']]); g.beginPath(); g.moveTo(520, 330); g.lineTo(760, 330); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  },
  estacion(g) { // estación de autobuses al amanecer
    g.fillStyle = lin(g, 0, 0, 0, H * 0.7, [[0, '#4d6a9c'], [0.6, '#e8a87c'], [1, '#f6d7a7']]); g.fillRect(0, 0, W, H);
    brillo(g, 300, 420, 260, 'rgba(255,220,170,A)', 0.7);
    for (let k = 0; k < 10; k++) { const x = k * 140, h = 80 + (k * 41) % 100; rect(g, x, 420 - h, 120, h, '#3b3a52'); }
    rect(g, 0, 420, W, 300, '#55525a'); rect(g, 0, 420, W, 10, '#77737b');
    // marquesina
    rect(g, 600, 190, 640, 22, '#2d2f36'); for (const x of [640, 900, 1180]) rect(g, x, 210, 12, 290, '#2d2f36');
    g.fillStyle = 'rgba(180,210,230,.25)'; g.fillRect(620, 212, 600, 200);
    rect(g, 760, 240, 200, 60, '#1b2330'); g.fillStyle = '#f2d21b'; g.font = '700 22px monospace'; g.fillText('06:40  CAPITAL', 778, 280);
    // autobús
    g.fillStyle = '#e8e6e0'; g.beginPath(); g.roundRect(-60, 330, 520, 200, 20); g.fill();
    rect(g, -40, 350, 480, 70, '#5b7b96'); rect(g, -60, 450, 520, 12, '#c8202f');
    for (const x of [60, 360]) { g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x, 530, 36, 0, Math.PI * 2); g.fill(); }
  },
  estadio(g, o) { // grada vista desde el césped, de noche
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#05070d'], [0.5, '#121b30'], [1, '#0b0f18']]); g.fillRect(0, 0, W, H);
    for (const x of [150, 1130]) { brillo(g, x, 60, 260, 'rgba(255,250,225,A)', 0.8); rect(g, x - 60, 40, 120, 40, '#fffbe6'); }
    for (let y = 150; y < 460; y += 10) for (let x = 0; x < W; x += 7) { g.fillStyle = ['#c8202f', '#e8e8e8', '#1d3a8a', '#f2d21b', '#2c2c2c', ...(o.colores || [])][(Math.random() * 7) | 0]; g.globalAlpha = 0.35 + Math.random() * 0.35; g.fillRect(x, y, 4, 5); }
    g.globalAlpha = 1;
    g.fillStyle = lin(g, 0, 460, 0, H, [[0, '#3f9150'], [1, '#2a6b38']]); g.fillRect(0, 460, W, H - 460);
    for (let k = 0; k < 12; k++) rect(g, k * 110, 460, 55, H - 460, 'rgba(255,255,255,.04)');
    rect(g, 0, 440, W, 22, '#141414'); g.fillStyle = '#f2d21b'; g.font = '900 16px system-ui'; for (let x = 20; x < W; x += 260) g.fillText('FUT SIMULATOR', x, 457);
  },
};
export function pintarFondo(canvas, id, opciones = {}) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  (FONDOS[id] || FONDOS.barrio)(g, opciones);
  ruido(g, 4000, 0.04, 2);
  // viñeta
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

// ---------------- Retratos ----------------
let uid = 0;
const oscurecer = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (c) => clamp(Math.round(c * k), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
/**
 * a: { piel, pelo, peinado, ojos, barba, gafas, ropa, ropa2, mujer, edad, canas }
 * expr: neutral | feliz | sonrisa | enfadado | triste | sorpresa | serio | preocupado
 */
export function retrato(a = {}, expr = 'neutral') {
  const id = 'r' + (uid++);
  const piel = a.piel || '#d9a577', pelo = a.canas ? '#c9c5bd' : (a.pelo || '#2b1d14'), ropa = a.ropa || '#2c3e50', ropa2 = a.ropa2 || oscurecer(ropa, 0.7);
  const ojos = a.ojos || '#4a3020', m = !!a.mujer;
  const cejaY = { enfadado: [6, -4], triste: [-4, 5], preocupado: [-3, 4], sorpresa: [-7, -7], feliz: [-2, -2], sonrisa: [-1, -1] }[expr] || [0, 0];
  const boca = {
    feliz: '<path d="M84 160 Q100 176 116 160 Q100 168 84 160Z" fill="#fff" stroke="#7a3b32" stroke-width="2.5"/>',
    sonrisa: '<path d="M86 160 Q100 170 114 160" fill="none" stroke="#7a3b32" stroke-width="3" stroke-linecap="round"/>',
    enfadado: '<path d="M87 165 Q100 158 113 165" fill="none" stroke="#6a2f28" stroke-width="3.2" stroke-linecap="round"/>',
    triste: '<path d="M88 166 Q100 159 112 166" fill="none" stroke="#7a3b32" stroke-width="2.8" stroke-linecap="round"/>',
    sorpresa: '<ellipse cx="100" cy="164" rx="6" ry="8" fill="#4a1f1a"/>',
    serio: '<path d="M88 162 L112 162" stroke="#7a3b32" stroke-width="3" stroke-linecap="round"/>',
    preocupado: '<path d="M88 164 Q94 160 100 163 Q106 166 112 162" fill="none" stroke="#7a3b32" stroke-width="2.8" stroke-linecap="round"/>',
  }[expr] || '<path d="M88 162 Q100 165 112 162" fill="none" stroke="#7a3b32" stroke-width="3" stroke-linecap="round"/>';
  const parpado = expr === 'triste' || expr === 'serio' || expr === 'enfadado' ? 4 : expr === 'sorpresa' ? -2 : 0;
  const ojo = (cx) => `<ellipse cx="${cx}" cy="124" rx="9" ry="${5.5 - Math.min(parpado, 2) * 0.6}" fill="#f8f4ee"/>
    <circle cx="${cx + 0.5}" cy="124.5" r="4.6" fill="${ojos}"/><circle cx="${cx + 0.5}" cy="124.5" r="2.2" fill="#111"/><circle cx="${cx + 2}" cy="122.8" r="1.3" fill="#fff"/>
    <path d="M${cx - 10} ${121 + parpado} Q${cx} ${115 + parpado} ${cx + 10} ${121 + parpado}" fill="none" stroke="${oscurecer(piel, 0.55)}" stroke-width="${m ? 3 : 2}"/>`;
  const ceja = (cx, s) => `<path d="M${cx - 11 * s} ${112 + cejaY[s > 0 ? 0 : 1]} Q${cx} ${106 + (cejaY[0] + cejaY[1]) / 2} ${cx + 11 * s} ${110 + cejaY[s > 0 ? 1 : 0]}" fill="none" stroke="${a.canas ? '#a7a29a' : oscurecer(pelo, 0.9)}" stroke-width="${m ? 3.2 : 4.6}" stroke-linecap="round"/>`;
  const peinados = {
    corto: `<path d="M56 118 Q52 62 100 56 Q148 62 144 118 Q140 92 128 84 Q100 96 72 84 Q60 94 56 118Z" fill="${pelo}"/>`,
    rapado: `<path d="M60 108 Q60 66 100 62 Q140 66 140 108 Q130 80 100 78 Q70 80 60 108Z" fill="${pelo}" opacity=".55"/>`,
    rizado: `${[...Array(13)].map((_, k) => `<circle cx="${62 + (k % 7) * 13}" cy="${72 - (k > 6 ? 10 : 0) + (k % 2) * 6}" r="14" fill="${pelo}"/>`).join('')}<path d="M54 116 Q52 80 70 76 L130 76 Q148 80 146 116 Q138 92 100 90 Q62 92 54 116Z" fill="${pelo}"/>`,
    largo: `<path d="M52 120 Q46 58 100 52 Q154 58 148 120 L152 200 Q140 186 136 150 Q134 100 122 86 Q100 98 70 90 Q62 110 64 150 Q60 186 48 200Z" fill="${pelo}"/>`,
    coleta: `<path d="M56 118 Q52 60 100 54 Q148 60 144 118 Q138 90 126 84 Q100 94 74 84 Q62 94 56 118Z" fill="${pelo}"/><ellipse cx="148" cy="96" rx="13" ry="22" fill="${pelo}"/>`,
    calvo: `<path d="M58 118 Q56 100 62 92 Q60 112 64 126Z M142 118 Q144 100 138 92 Q140 112 136 126Z" fill="${pelo}"/>`,
    mono: `<path d="M56 118 Q52 60 100 54 Q148 60 144 118 Q138 90 126 84 Q100 94 74 84 Q62 94 56 118Z" fill="${pelo}"/><circle cx="100" cy="48" r="17" fill="${pelo}"/>`,
    cresta: `<path d="M62 112 Q60 76 100 70 Q140 76 138 112 Q128 86 100 84 Q72 86 62 112Z" fill="${pelo}" opacity=".5"/><path d="M84 86 Q90 40 102 38 Q114 42 116 86 Q100 80 84 86Z" fill="${pelo}"/>`,
  };
  const pelo2 = peinados[a.peinado] || peinados.corto;
  const detras = a.peinado === 'largo' ? `<path d="M50 120 Q40 160 50 214 L150 214 Q160 160 150 120Z" fill="${oscurecer(pelo, 0.8)}"/>` : '';
  const barba = a.barba === 'corta' ? `<path d="M64 140 Q66 186 100 192 Q134 186 136 140 Q128 170 100 174 Q72 170 64 140Z" fill="${pelo}" opacity=".85"/><path d="M84 152 Q100 146 116 152 Q100 156 84 152Z" fill="${pelo}" opacity=".9"/>`
    : a.barba === 'bigote' ? `<path d="M82 153 Q100 144 118 153 Q100 157 82 153Z" fill="${pelo}"/>`
    : a.barba === 'sombra' ? `<path d="M64 140 Q66 186 100 192 Q134 186 136 140 Q128 170 100 174 Q72 170 64 140Z" fill="${pelo}" opacity=".25"/>` : '';
  const gafas = a.gafasSol ? `<g stroke="#111" stroke-width="3"><rect x="64" y="113" width="31" height="21" rx="8" fill="#151515"/><rect x="105" y="113" width="31" height="21" rx="8" fill="#151515"/><path d="M95 122 L105 122" fill="none"/><path d="M70 117 L80 117" stroke="#fff" stroke-opacity=".35"/></g>`
    : a.gafas ? `<g fill="none" stroke="#1a1a1a" stroke-width="3"><rect x="66" y="112" width="28" height="22" rx="7"/><rect x="106" y="112" width="28" height="22" rx="7"/><path d="M94 122 L106 122"/></g>` : '';
  // complementos que se compran en el modo jugador
  const oro = a.cadena === 'oro' ? '#e8c45a' : '#d7dde2';
  const cadena = a.cadena ? `<path d="M78 186 Q100 214 122 186" fill="none" stroke="${oro}" stroke-width="3.2" stroke-dasharray="4 2"/>${a.cadena === 'oro' ? `<circle cx="100" cy="207" r="6" fill="${oro}" stroke="#a8862c" stroke-width="1.5"/>` : ''}` : '';
  const pendiente = a.pendiente ? `<circle cx="55" cy="142" r="3.6" fill="#e9f6ff" stroke="#9fd3ff" stroke-width="1.2"/><circle cx="145" cy="142" r="3.6" fill="#e9f6ff" stroke="#9fd3ff" stroke-width="1.2"/>` : '';
  const tatuaje = a.tatuajeCuello ? `<g fill="none" stroke="#1b2a3a" stroke-width="2" opacity=".7"><path d="M88 168 Q94 176 88 184"/><path d="M93 172 l6 -4 l2 7 z"/><path d="M110 166 q6 8 0 16"/></g>` : '';
  const bolso = a.bolso ? `<path d="M58 196 L134 246" stroke="#5a3a1c" stroke-width="5" fill="none"/><circle cx="96" cy="221" r="3" fill="#e8c45a"/>` : '';
  const estilo = a.ropaEstilo === 'alta' ? `<path d="M64 186 L92 238 L100 206 Z M136 186 L108 238 L100 206 Z" fill="${oscurecer(ropa.startsWith('#') ? ropa : '#222222', 0.6)}" stroke="${ropa2}" stroke-width="2"/><path d="M92 196 L100 206 L108 196" fill="#f4f4f2"/>`
    : a.ropaEstilo === 'disenador' ? `<g fill="${ropa2}" opacity=".55">${[...Array(10)].map((_, k) => `<path d="M${36 + k * 14} ${222 - (k % 2) * 12} l4 -6 l4 6 l-4 6z"/>`).join('')}</g>`
    : a.ropaEstilo === 'marca' ? `<path d="M128 214 l14 -6 l-4 10 z" fill="${ropa2}"/>` : '';
  const arrugas = a.edad > 50 ? `<g stroke="${oscurecer(piel, 0.7)}" stroke-width="1.5" fill="none" opacity=".7"><path d="M78 100 Q100 96 122 100"/><path d="M80 92 Q100 88 120 92"/><path d="M70 132 Q66 136 64 132"/><path d="M130 132 Q134 136 136 132"/><path d="M84 150 Q80 158 84 164"/><path d="M116 150 Q120 158 116 164"/></g>` : '';
  const mejillas = expr === 'feliz' || expr === 'sonrisa' ? `<ellipse cx="74" cy="146" rx="10" ry="6" fill="#e0706a" opacity=".22"/><ellipse cx="126" cy="146" rx="10" ry="6" fill="#e0706a" opacity=".22"/>` : '';
  const cara = m ? 'M60 118 Q60 70 100 66 Q140 70 140 118 Q140 168 100 190 Q60 168 60 118Z' : 'M58 116 Q58 68 100 64 Q142 68 142 116 Q143 166 112 186 Q100 193 88 186 Q57 166 58 116Z';
  return `<svg viewBox="0 0 200 240" class="retrato-svg" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="${id}p" cx="38%" cy="38%" r="70%"><stop offset="0" stop-color="${piel}"/><stop offset="0.75" stop-color="${piel}"/><stop offset="1" stop-color="${oscurecer(piel, 0.72)}"/></radialGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ropa}"/><stop offset="1" stop-color="${oscurecer(ropa.startsWith('#') ? ropa : '#2c3e50', 0.55)}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
  </defs>
  ${detras}
  <path d="M18 240 Q22 196 64 186 L136 186 Q178 196 182 240Z" fill="url(#${id}r)"/>
  <path d="M84 184 L100 206 L116 184" fill="none" stroke="${ropa2}" stroke-width="7" stroke-linejoin="round"/>
  ${estilo}${bolso}
  <path d="M84 160 L84 190 Q100 200 116 190 L116 160Z" fill="${oscurecer(piel, 0.82)}"/>${tatuaje}${cadena}
  <ellipse cx="57" cy="128" rx="8" ry="13" fill="${oscurecer(piel, 0.9)}"/><ellipse cx="143" cy="128" rx="8" ry="13" fill="${oscurecer(piel, 0.85)}"/>
  <path d="${cara}" fill="url(#${id}p)"/>
  ${arrugas}${mejillas}
  <path d="M100 124 Q96 142 92 146 Q100 150 108 146" fill="none" stroke="${oscurecer(piel, 0.68)}" stroke-width="2.2" stroke-linecap="round"/>
  ${ojo(80)}${ojo(120)}${ceja(80, 1)}${ceja(120, -1)}
  ${barba}${boca}${gafas}${pelo2}${pendiente}
  <path d="${cara}" fill="url(#${id}s)"/>
  </svg>`;
}

// ---------------- Reproductor de escenas ----------------
const TONOS = { humilde: ['🤝', 'Humilde'], ambicioso: ['🔥', 'Ambicioso'], rebelde: ['⚡', 'Rebelde'] };
/**
 * escena: { fondo, colores, titulo, lineas: [[quien, expr, texto]], opciones: [{ texto, tono, efectos, respuesta: [[quien, expr, texto]] }], tiempo, cierre }
 * ctx: { personaje(id) -> { nombre, rol, aspecto }, texto(t) -> string, aplicar(efectos) -> [lineas], alFin(resultado) }
 */
export function reproducirEscena(cont, escena, ctx) {
  cont.innerHTML = `
  <div class="cine">
    <canvas class="cine-fondo"></canvas>
    <div class="cine-actores"><div class="actor izq"></div><div class="actor der"></div></div>
    <div class="cine-banda arriba"></div><div class="cine-banda abajo"></div>
    ${escena.titulo ? `<div class="cine-titulo">${esc(ctx.texto(escena.titulo))}</div>` : ''}
    <div class="cine-efectos"></div>
    <div class="cine-sub"><div class="cine-quien"></div><p class="cine-texto"></p><div class="cine-sig">▼</div></div>
    <div class="cine-ops"></div>
    <button class="cine-saltar" title="Pasar">⏭</button>
  </div>`;
  const $ = (s) => cont.querySelector(s);
  pintarFondo($('.cine-fondo'), escena.fondo, { colores: escena.colores, nivel: escena.nivel });
  const actores = { izq: null, der: null };
  let cola = escena.lineas.map((l) => l.slice());
  let escribiendo = null, linea = null, fase = 'lineas', timer = null, vivo = true;
  const actualizarActores = (quien, expr) => {
    if (quien === 'narrador') {
      cont.querySelectorAll('.actor').forEach((a) => a.classList.remove('habla'));
      return;
    }
    // tú siempre a la izquierda; los demás a la derecha (o a la izquierda si tú no estás en escena)
    let lado;
    if (quien === 'tu') lado = 'izq';
    else if (actores.der === quien || !actores.der) lado = 'der';
    else if (actores.izq === quien || (!actores.izq || actores.izq !== 'tu')) lado = 'izq';
    else lado = 'der';
    actores[lado] = quien;
    const el = $(`.actor.${lado}`);
    const pj = ctx.personaje(quien);
    el.innerHTML = `${retrato(pj.aspecto, expr || 'neutral')}`;
    el.classList.add('visible');
    cont.querySelectorAll('.actor').forEach((a) => a.classList.toggle('habla', a === el));
  };
  const mostrar = (l) => {
    linea = l;
    const [quien, expr, texto] = l;
    const pj = ctx.personaje(quien);
    actualizarActores(quien, expr);
    $('.cine-quien').innerHTML = quien === 'narrador' ? '' : `<b>${esc(pj.nombre)}</b>${pj.rol ? ` <span>${esc(pj.rol)}</span>` : ''}`;
    $('.cine-sub').classList.toggle('narra', quien === 'narrador');
    const full = ctx.texto(texto);
    const el = $('.cine-texto');
    let n = 0;
    el.textContent = '';
    clearInterval(escribiendo);
    escribiendo = setInterval(() => {
      n += 2;
      el.textContent = full.slice(0, n);
      if (n >= full.length) { clearInterval(escribiendo); escribiendo = null; }
    }, 28);
    $('.cine-sig').classList.toggle('oculto', false);
  };
  const siguiente = () => {
    if (!vivo) return;
    if (escribiendo) { clearInterval(escribiendo); escribiendo = null; $('.cine-texto').textContent = ctx.texto(linea[2]); return; }
    if (cola.length) return mostrar(cola.shift());
    if (fase === 'lineas' && escena.opciones?.length) return mostrarOpciones();
    if (fase === 'respuesta' && escena.cierre?.length) { fase = 'cierre'; cola = escena.cierre.map((l) => l.slice()); return mostrar(cola.shift()); }
    terminar(null);
  };
  let elegida = null;
  const mostrarOpciones = () => {
    fase = 'opciones';
    $('.cine-sig').classList.add('oculto');
    const T = escena.tiempo ?? 12;
    $('.cine-ops').innerHTML = `<div class="cine-reloj"><i></i></div>${escena.opciones.map((o, k) => {
      const t = TONOS[o.tono];
      return `<button class="cine-op ${o.tono || ''}" data-k="${k}">${t ? `<span class="tono">${t[0]} ${t[1]}</span>` : ''}${esc(ctx.texto(o.texto))}</button>`;
    }).join('')}`;
    $('.cine-ops').classList.add('visible');
    const t0 = performance.now();
    const reloj = $('.cine-reloj i');
    timer = setInterval(() => {
      const u = 1 - (performance.now() - t0) / (T * 1000);
      reloj.style.width = `${clamp(u, 0, 1) * 100}%`;
      if (u <= 0) { const k = escena.opciones.findIndex((o) => o.porDefecto); elegir(k >= 0 ? k : escena.opciones.length - 1, true); }
    }, 50);
  };
  const elegir = (k, tarde = false) => {
    if (fase !== 'opciones') return;
    clearInterval(timer);
    elegida = { ...escena.opciones[k], k, tarde };
    $('.cine-ops').classList.remove('visible');
    $('.cine-ops').innerHTML = '';
    const efectos = ctx.aplicar({ ...(elegida.efectos || {}), tono: elegida.tono });
    if (efectos.length) {
      const box = $('.cine-efectos');
      box.innerHTML = efectos.map((e) => `<div class="${e.tono}">${e.icono} ${esc(e.texto)}</div>`).join('');
      box.classList.add('visible');
      setTimeout(() => box.classList.remove('visible'), 3200);
    }
    fase = 'respuesta';
    cola = [...(tarde ? [] : [['tu', elegida.expr || (elegida.tono === 'rebelde' ? 'enfadado' : elegida.tono === 'ambicioso' ? 'sonrisa' : 'neutral'), elegida.texto]]), ...(elegida.respuesta || []).map((l) => l.slice())];
    if (tarde) cola.unshift(['narrador', null, 'Te quedas callado. El silencio también es una respuesta.']);
    siguiente();
  };
  const terminar = () => {
    if (!vivo) return;
    vivo = false;
    clearInterval(escribiendo); clearInterval(timer);
    cont.querySelector('.cine').classList.add('sale');
    setTimeout(() => ctx.alFin(elegida), 350);
  };
  cont.querySelector('.cine').addEventListener('click', (e) => {
    const op = e.target.closest('.cine-op');
    if (op) return elegir(+op.dataset.k);
    if (e.target.closest('.cine-saltar')) {
      if (fase === 'opciones') return;
      clearInterval(escribiendo); escribiendo = null;
      // salta hasta las opciones (o hasta el final)
      cola = [];
      if (fase === 'lineas' && escena.opciones?.length) return mostrarOpciones();
      return terminar();
    }
    if (fase !== 'opciones') siguiente();
  });
  siguiente();
  return { destruir: () => { vivo = false; clearInterval(escribiendo); clearInterval(timer); } };
}

// ---------------- Ilustraciones de la tienda (modo jugador) ----------------
export function dibujoCoche(color = '#c8202f', tipo = 'compacto') {
  const cuerpos = {
    compacto: 'M20 70 Q22 52 44 50 L70 34 Q80 30 96 30 L130 30 Q146 30 156 44 L172 52 Q186 56 186 70 L186 78 L20 78Z',
    berlina: 'M12 70 Q14 54 36 52 L66 36 Q76 32 92 32 L138 32 Q152 34 164 46 L182 52 Q194 56 194 70 L194 78 L12 78Z',
    suv: 'M14 72 L14 50 Q16 40 30 38 L52 22 Q60 18 74 18 L150 18 Q166 18 174 30 L186 40 Q194 44 194 56 L194 78 L14 78Z',
    deportivo: 'M8 72 Q12 60 40 56 L80 40 Q92 36 112 36 L132 38 Q156 42 176 56 Q196 60 196 70 L196 76 L8 76Z',
    hiper: 'M4 72 Q10 64 44 60 L90 42 Q104 38 120 40 L140 44 Q168 52 186 60 Q198 64 198 70 L198 74 L4 74Z',
  };
  const cristal = { compacto: 'M74 38 L96 34 L128 34 Q140 34 148 46 L74 48Z', berlina: 'M70 40 L92 36 L136 36 Q148 38 156 48 L70 50Z', suv: 'M56 26 L74 22 L148 22 Q160 22 168 34 L56 38Z', deportivo: 'M86 44 L112 40 L130 42 Q146 46 156 54 L86 56Z', hiper: 'M94 46 L118 43 L138 47 Q154 52 162 58 L94 60Z' }[tipo];
  return `<svg viewBox="0 0 210 100" class="dib-coche" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="104" cy="88" rx="96" ry="6" fill="#000" opacity=".35"/>
    <path d="${cuerpos[tipo] || cuerpos.compacto}" fill="${color}"/>
    <path d="${cristal}" fill="#bfe2f5" opacity=".85"/>
    <path d="M20 66 L190 66" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
    ${[52, 158].map((x) => `<circle cx="${x}" cy="78" r="14" fill="#151515"/><circle cx="${x}" cy="78" r="7" fill="#b9c0c6"/>`).join('')}
    <rect x="${tipo === 'suv' ? 186 : 184}" y="62" width="10" height="5" rx="2" fill="#ffe9a8"/>
  </svg>`;
}
export function dibujoCasa(tipo = 'compartido') {
  const d = {
    compartido: '<rect x="40" y="20" width="130" height="90" fill="#8f9aa3"/>' + [0, 1, 2].map((f) => [0, 1, 2, 3].map((c) => `<rect x="${52 + c * 30}" y="${30 + f * 26}" width="18" height="16" fill="${f === 1 && c === 1 ? '#ffd27a' : '#c9d6df'}"/>`).join('')).join(''),
    apartamento: '<rect x="60" y="6" width="90" height="104" fill="#c7b8a3"/>' + [0, 1, 2, 3].map((f) => [0, 1, 2].map((c) => `<rect x="${70 + c * 26}" y="${14 + f * 24}" width="16" height="16" fill="${f === 2 ? '#ffd27a' : '#dfe9f0'}"/>`).join('')).join(''),
    atico: '<rect x="50" y="20" width="110" height="90" fill="#5d6670"/><rect x="40" y="8" width="130" height="16" fill="#2c3238"/><rect x="58" y="-2" width="94" height="12" fill="#9fd0ef"/>' + [0, 1, 2].map((f) => `<rect x="60" y="${32 + f * 26}" width="90" height="14" fill="#9fd0ef" opacity=".8"/>`).join(''),
    mansion: '<rect x="20" y="50" width="170" height="60" fill="#f1ece2"/><path d="M14 52 L105 14 L196 52Z" fill="#8b5a3c"/><rect x="92" y="74" width="26" height="36" fill="#6b4a2f"/>' + [34, 60, 140, 166].map((x) => `<rect x="${x}" y="64" width="16" height="22" fill="#9fd0ef"/>`).join('') + '<rect x="0" y="110" width="210" height="8" fill="#3fb2e0"/>',
  }[tipo] || '';
  return `<svg viewBox="0 0 210 120" class="dib-casa" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="110" width="210" height="10" fill="#3f8f4a"/>${d}</svg>`;
}
