// Mini-juegos de entrenamiento del modo jugador: tiro, regate y pase.
// entreno(cont, tipo, hab, alFin) -> { destruir }. alFin(q) recibe la calidad de 0 a 1.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

const INFO = {
  tiro: ['🎯 Tiro a puerta', 'Pulsa «¡Chutar!» cuando la aguja esté en la zona verde. 3 disparos.'],
  regate: ['🌀 Regate', 'Los defensas vienen hacia ti. Pulsa «¡Regatear!» cuando estén dentro de la zona amarilla. 5 defensas.'],
  pase: ['🎯 Pase', 'Toca al compañero que se queda libre (verde) antes de que lo cubran. 5 pases.'],
  fisico: ['💪 Gimnasio', 'Pulsa «¡Empujar!» cuando la aguja esté en la zona verde. 4 series.'],
};
export const nombreEntreno = (t) => INFO[t]?.[0] || t;

export function entreno(cont, tipo, hab, alFin) {
  let vivo = true, raf = 0;
  const [titulo, ayuda] = INFO[tipo];
  cont.innerHTML = `<div class="entreno"><div class="ent-cab"><b>${titulo}</b><span class="sutil peq">${ayuda}</span></div>
    <div class="ent-zona"></div><div class="ent-marcas"></div><div class="ent-accion"></div></div>`;
  const $ = (s) => cont.querySelector(s);
  const marcas = [];
  const marcar = (q) => { marcas.push(q); $('.ent-marcas').innerHTML = marcas.map((m) => `<span class="${m >= 0.7 ? 'bien' : m >= 0.35 ? 'medio' : 'mal'}">${m >= 0.7 ? '✔' : m >= 0.35 ? '~' : '✘'}</span>`).join(''); };
  const terminar = () => {
    if (!vivo) return;
    vivo = false; cancelAnimationFrame(raf);
    const q = marcas.reduce((s, m) => s + m, 0) / Math.max(1, marcas.length);
    setTimeout(() => alFin(q), 700);
  };
  const s = clamp(hab / 100, 0.2, 0.99);

  // --- Barra de precisión (tiro y gimnasio) ---
  if (tipo === 'tiro' || tipo === 'fisico') {
    const total = tipo === 'tiro' ? 3 : 4;
    let n = 0, g = null;
    const zona = $('.ent-zona');
    zona.innerHTML = tipo === 'tiro'
      ? `<div class="ent-porteria"><div class="ent-red"></div><div class="ent-diana"></div><div class="ent-portero"></div><div class="ent-balon"></div></div>`
      : `<div class="ent-pesa"><div class="ent-disco"></div><div class="ent-barra-pesa"></div><div class="ent-disco"></div></div>`;
    $('.ent-accion').innerHTML = `<div class="pj-barra"><div class="zona"><i></i></div><div class="aguja"></div></div>
      <button class="btn primario ancho" data-ent="1">${tipo === 'tiro' ? '¡Chutar!' : '¡Empujar!'}</button>`;
    const nueva = () => {
      const ancho = clamp(10 + 24 * s, 9, 32);
      g = { t: 0, vel: 46 + n * 8, fase: rnd(0, 200), ancho, centro: rnd(ancho / 2 + 4, 96 - ancho / 2), listo: true };
      const z = $('.zona'); z.style.left = `${g.centro - ancho / 2}%`; z.style.width = `${ancho}%`;
      if (tipo === 'tiro') {
        const d = $('.ent-diana'); g.dx = rnd(8, 82); g.dy = rnd(10, 60); d.style.left = `${g.dx}%`; d.style.top = `${g.dy}%`;
        const b = $('.ent-balon'); b.style.transition = 'none'; b.style.left = '50%'; b.style.top = '140%'; b.style.transform = 'scale(1.6)';
        $('.ent-portero').style.left = '50%';
      } else $('.ent-pesa').style.transform = 'translateY(0)';
    };
    const golpe = () => {
      if (!g?.listo) return;
      g.listo = false;
      const q = clamp(1 - Math.abs(g.pos - g.centro) / (g.ancho / 2), 0, 1);
      marcar(q);
      if (tipo === 'tiro') {
        const b = $('.ent-balon'), p = $('.ent-portero');
        const fallo = (1 - q) * 30;
        const x = q > 0.15 ? g.dx + rnd(-fallo, fallo) * 0.4 : (g.dx < 50 ? -12 : 108), y = q > 0.15 ? g.dy + rnd(-fallo, fallo) * 0.3 : -15;
        b.style.transition = 'left .45s ease-out, top .45s ease-out, transform .45s'; b.style.left = `${x}%`; b.style.top = `${y}%`; b.style.transform = 'scale(1)';
        p.style.left = `${q >= 0.5 ? 50 + (g.dx < 50 ? 18 : -18) : clamp(g.dx, 15, 85)}%`;
      } else $('.ent-pesa').style.transform = `translateY(${-q * 60}px)`;
      n++;
      setTimeout(() => (n >= total ? terminar() : nueva()), 900);
    };
    $('.ent-accion').addEventListener('click', (e) => { if (e.target.closest('[data-ent]')) golpe(); });
    nueva();
    let ult = performance.now();
    const bucle = (t) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (t - ult) / 1000); ult = t;
      if (g?.listo) { g.t += dt; const u = (g.t * g.vel + g.fase) % 200; g.pos = u <= 100 ? u : 200 - u; $('.aguja').style.left = `${g.pos}%`; if (g.t > 8) golpe(); }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
  }

  // --- Regate: defensas que se acercan por un carril ---
  if (tipo === 'regate') {
    const total = 5;
    let n = 0, d = null;
    $('.ent-zona').innerHTML = `<div class="ent-carril"><div class="ent-ventana"></div><div class="ent-yo">⚽</div><div class="ent-def"></div></div>`;
    $('.ent-accion').innerHTML = '<button class="btn primario ancho" data-ent="1">¡Regatear!</button>';
    const ancho = clamp(10 + 12 * s, 10, 22); // % de la zona buena
    const zIni = 30;
    $('.ent-ventana').style.left = `${zIni}%`; $('.ent-ventana').style.width = `${ancho}%`;
    const nuevo = () => { d = { x: 105, vel: 32 + n * 9 + rnd(-4, 4), vivo: true }; const e = $('.ent-def'); e.className = 'ent-def'; e.style.left = '105%'; };
    const resolver = (q) => {
      d.vivo = false; marcar(q);
      $('.ent-def').classList.add(q >= 0.35 ? 'superado' : 'choca');
      n++;
      setTimeout(() => (n >= total ? terminar() : nuevo()), 650);
    };
    $('.ent-accion').addEventListener('click', (e) => {
      if (!e.target.closest('[data-ent]') || !d?.vivo) return;
      const centro = zIni + ancho / 2;
      const dist = Math.abs(d.x - centro);
      resolver(dist <= ancho / 2 ? clamp(1 - dist / (ancho / 2) * 0.6, 0, 1) : dist <= ancho ? 0.2 : 0);
    });
    nuevo();
    let ult = performance.now();
    const bucle = (t) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (t - ult) / 1000); ult = t;
      if (d?.vivo) { d.x -= d.vel * dt; $('.ent-def').style.left = `${d.x}%`; if (d.x < 14) resolver(0); }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
  }

  // --- Pase: encontrar al compañero libre ---
  if (tipo === 'pase') {
    const total = 5;
    let n = 0, ronda = null;
    const sitios = [[18, 25], [50, 18], [82, 25], [22, 70], [50, 78], [78, 70]];
    $('.ent-zona').innerHTML = `<div class="ent-campo"><div class="ent-yo-pase">⚽</div>${sitios.map(([x, y], k) => `<button class="ent-comp" data-k="${k}" style="left:${x}%;top:${y}%"></button>`).join('')}<div class="ent-reloj"><i></i></div></div>`;
    $('.ent-accion').innerHTML = '<p class="sutil peq centro">Espera a que uno se quede libre…</p>';
    const nuevaRonda = () => {
      cont.querySelectorAll('.ent-comp').forEach((b) => { b.className = 'ent-comp marcado'; });
      ronda = { libre: Math.floor(Math.random() * 6), espera: rnd(0.5, 1.4), lim: 1.9 - n * 0.15 + s * 0.6, t: 0, activa: false, hecha: false };
    };
    const fin = (q) => {
      ronda.hecha = true; marcar(q);
      const b = cont.querySelector(`.ent-comp[data-k="${ronda.libre}"]`);
      b.classList.add(q > 0 ? 'acierto' : 'tarde');
      n++;
      setTimeout(() => (n >= total ? terminar() : nuevaRonda()), 700);
    };
    $('.ent-zona').addEventListener('click', (e) => {
      const b = e.target.closest('.ent-comp');
      if (!b || !ronda || ronda.hecha) return;
      if (!ronda.activa) return; // aún no hay nadie libre
      if (+b.dataset.k === ronda.libre) fin(clamp(1 - (ronda.t / ronda.lim) * 0.6, 0.35, 1));
      else { b.classList.add('error'); fin(0); }
    });
    nuevaRonda();
    let ult = performance.now();
    const bucle = (t) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (t - ult) / 1000); ult = t;
      if (ronda && !ronda.hecha) {
        if (!ronda.activa) {
          ronda.espera -= dt;
          if (ronda.espera <= 0) { ronda.activa = true; cont.querySelector(`.ent-comp[data-k="${ronda.libre}"]`).className = 'ent-comp libre'; }
        } else {
          ronda.t += dt;
          $('.ent-reloj i').style.width = `${clamp(1 - ronda.t / ronda.lim, 0, 1) * 100}%`;
          if (ronda.t >= ronda.lim) fin(0);
        }
      }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
  }

  return { destruir: () => { vivo = false; cancelAnimationFrame(raf); } };
}
