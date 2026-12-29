import React from 'react';
import { ScrollView, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../constants';

// Ubicaciones (departamentos) distintas de una lista de canchas, en el orden en que aparecen.
// La ubicación viene en 'descripcion' (o 'address' en las pantallas que ya renombran el campo).
export function ubicacionDe(cancha) {
  return cancha?.descripcion ?? cancha?.address ?? '';
}

export function ubicacionesDe(canchas) {
  const vistas = [];
  for (const c of canchas ?? []) {
    const u = ubicacionDe(c);
    if (u && !vistas.includes(u)) vistas.push(u);
  }
  return vistas;
}

// ¿La cancha cumple el filtro de ubicación y el texto buscado?
export function coincideCancha(cancha, ubicacion, busqueda) {
  if (ubicacion && ubicacionDe(cancha) !== ubicacion) return false;
  const texto = `${cancha?.nombre ?? cancha?.name ?? ''} ${ubicacionDe(cancha)}`.toLowerCase();
  return texto.includes((busqueda ?? '').toLowerCase());
}

// Fila de botones para filtrar las canchas por departamento. valor = null → todas.
export function FiltroUbicacion({ canchas, valor, onChange }) {
  const { t } = useTranslation();
  const ubicaciones = ubicacionesDe(canchas);
  if (ubicaciones.length < 2) return null;

  const opciones = [{ clave: null, texto: t('crear.cancha.todas') }, ...ubicaciones.map(u => ({ clave: u, texto: u }))];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.fila}
      contentContainerStyle={styles.contenido}
    >
      {opciones.map(o => {
        const activo = (valor ?? null) === o.clave;
        return (
          <TouchableOpacity
            key={o.clave ?? '__todas'}
            style={[styles.chip, activo && styles.chipActivo]}
            onPress={() => onChange(o.clave)}
            activeOpacity={0.7}
          >
            <Text style={[styles.chipTexto, activo && styles.chipTextoActivo]}>{o.texto}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Altura fija: sin ella, en Android la fila de botones quedaba más baja que los botones y se veían cortados
  fila: { flexGrow: 0, flexShrink: 0, height: 48, marginBottom: 8 },
  contenido: { paddingHorizontal: 16, alignItems: 'center' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  chipActivo: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipTexto: { fontSize: 13, color: colors.textPrimary },
  chipTextoActivo: { color: '#FFFFFF', fontWeight: '600' },
});
