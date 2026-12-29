import { useEffect, useState } from 'react';
import { partidoService } from '../services/partidoService';

// Dado un listado de partidos, devuelve el conjunto de ids que son de dobles MIXTO
// (jugadores de los dos géneros). Solo consulta los partidos de dobles.
export function useMixtos(items, obtenerId = (x) => x.id_partido ?? x.id_encuentro ?? x.id) {
  const [mixtos, setMixtos] = useState(() => new Set());

  const clave = (items ?? [])
    .filter(x => Number(x.es_dobles ?? 0) === 1)
    .map(x => Number(obtenerId(x)))
    .filter(Boolean)
    .sort((a, b) => a - b)
    .join(',');

  useEffect(() => {
    if (!clave) { setMixtos(new Set()); return undefined; }
    let activo = true;
    partidoService.mixtos(clave.split(',').map(Number))
      .then(res => {
        if (activo) setMixtos(new Set((Array.isArray(res) ? res : []).map(r => Number(r.id_partido))));
      })
      .catch(() => {});
    return () => { activo = false; };
  }, [clave]);

  return mixtos;
}
