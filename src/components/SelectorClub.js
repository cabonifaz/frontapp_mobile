import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, Modal, ScrollView, TextInput, ActivityIndicator, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../constants';
import { maestroService } from '../services/maestroService';
import { FiltroUbicacion, coincideCancha } from './FiltroUbicacion';

// APP-AVO-065: "Club al que pertenezco (socio)". Es opcional.
// value = { id, nombre } | null   ·   onChange(null | { id, nombre })
export function SelectorClub({ value, onChange }) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const [clubes, setClubes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [ubicacion, setUbicacion] = useState(null);

  useEffect(() => {
    if (!abierto || clubes.length) return;
    setCargando(true);
    maestroService.clubes()
      .then(res => setClubes(Array.isArray(res) ? res : []))
      .catch(() => setClubes([]))
      .finally(() => setCargando(false));
  }, [abierto]);

  const filtrados = clubes.filter(c => coincideCancha(c, ubicacion, busqueda));

  function elegir(club) {
    onChange(club ? { id: club.id_club, nombre: club.nombre } : null);
    setAbierto(false);
  }

  return (
    <View style={styles.grupo}>
      <Text style={styles.etiqueta}>{t('club.etiqueta')}</Text>
      <TouchableOpacity style={styles.campo} onPress={() => setAbierto(true)} activeOpacity={0.7}>
        <Text style={[styles.valor, !value && { color: colors.textSecondary }]} numberOfLines={1}>
          {value?.nombre || t('club.placeholder')}
        </Text>
        {value ? (
          <TouchableOpacity onPress={() => onChange(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        )}
      </TouchableOpacity>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.cabecera}>
            <Text style={styles.titulo}>{t('club.titulo')}</Text>
            <TouchableOpacity onPress={() => setAbierto(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.buscador}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.buscadorInput}
              placeholder={t('club.buscar')}
              placeholderTextColor={colors.textSecondary}
              value={busqueda}
              onChangeText={setBusqueda}
              underlineColorAndroid="transparent"
            />
          </View>

          <FiltroUbicacion canchas={clubes} valor={ubicacion} onChange={setUbicacion} />

          {cargando ? (
            <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={styles.fila} onPress={() => elegir(null)}>
                <Text style={[styles.filaNombre, { color: colors.textSecondary }]}>{t('club.ninguno')}</Text>
              </TouchableOpacity>
              {filtrados.map(c => (
                <TouchableOpacity key={c.id_club} style={styles.fila} onPress={() => elegir(c)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.filaNombre}>{c.nombre}</Text>
                    <Text style={styles.filaUbicacion}>{c.departamento}</Text>
                  </View>
                  {value?.id === c.id_club && <Ionicons name="checkmark" size={20} color={colors.accent} />}
                </TouchableOpacity>
              ))}
              <View style={{ height: 30 }} />
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { marginBottom: 16 },
  etiqueta: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  campo: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: '#E0E0E0', paddingVertical: 10,
  },
  valor: { flex: 1, fontSize: 16, color: colors.textPrimary, marginRight: 8 },

  modal: { flex: 1, backgroundColor: '#FFFFFF' },
  cabecera: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12,
  },
  titulo: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  buscador: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 10,
    paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#F2F2F2',
  },
  buscadorInput: { flex: 1, paddingVertical: 10, marginLeft: 8, fontSize: 15, color: colors.textPrimary },
  fila: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  filaNombre: { fontSize: 15, color: colors.textPrimary },
  filaUbicacion: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});
