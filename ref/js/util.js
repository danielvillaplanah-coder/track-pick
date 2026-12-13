// Pequeñas utilidades compartidas.
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
// Elige una clave según pesos: { a: 2, b: 1 }
export const pickW = (pesos) => {
  const total = Object.values(pesos).reduce((s, v) => s + v, 0);
  let r = Math.random() * total;
  for (const [k, v] of Object.entries(pesos)) { if ((r -= v) <= 0) return k; }
  return Object.keys(pesos)[0];
};
export const rellenar = (txt, vars) => txt.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
export const euros = (n) => n.toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' €';
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
