// Edad en años cumplidos a partir de una fecha 'AAAA-MM-DD'. Devuelve null si la fecha no es válida.
export function edadDesde(fechaIso) {
  const [y, m, d] = String(fechaIso ?? '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - y;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) edad -= 1;
  return edad >= 0 && edad < 130 ? edad : null;
}
