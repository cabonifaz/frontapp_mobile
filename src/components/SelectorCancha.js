import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, Modal, ScrollView, TextInput, ActivityIndicator, Image, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../constants';
import { maestroService } from '../services/maestroService';
import { deporteActivo } from '../utils/deporteActivo';
import { FiltroUbicacion, coincideCancha } from './FiltroUbicacion';

// Datos de la cancha elegida en el formato que esperan las pantallas que ya existían
function adaptar(club, c) {
  const foto = c.foto_url ?? club.foto_url ?? null;
  return {
    id_maestro: c.id_maestro, id: c.id_maestro,
    nombre: c.nombre, name: c.nombre,
    descripcion: club.departamento, address: club.departamento,
    foto_url: foto, fotoUri: foto, uri: foto,
    club: club.nombre,
  };
}

// Sedes que vale la pena mostrar ("Central" o igual al departamento no aportan)
function sedesVisibles(club) {
  return String(club.sedes ?? '').split(' | ').filter(s => s && s !== 'Central' && s !== club.departamento);
}

function textoCanchas(t, n) {
  return Number(n) === 1 ? t('selectorCancha.unaCancha') : t('selectorCancha.canchasN', { n });
}

// Selector de cancha: primero se elige el club (se ve cuántas canchas tiene) y luego la cancha numerada.
//  - soloClub: para filtros; al tocar un club devuelve solo el club ({ nombre }).
//  - onSelect(cancha): cancha = { id_maestro, id, nombre, descripcion, foto_url, ... }
export function SelectorCancha({ visible, onClose, onSelect, soloClub = false }) {
  const { t } = useTranslation();
  const [clubes, setClubes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [ubicacion, setUbicacion] = useState(null);
  const [club, setClub] = useState(null);            // club abierto (detalle)
  const [canchas, setCanchas] = useState([]);
  const [cargandoCanchas, setCargandoCanchas] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setClub(null);
    setCargando(true);
    maestroService.clubesCanchas(deporteActivo())
      .then(res => setClubes(Array.isArray(res) ? res : []))
      .catch(() => setClubes([]))
      .finally(() => setCargando(false));
  }, [visible]);

  async function abrirClub(c) {
    if (soloClub) { onSelect({ nombre: c.nombre, name: c.nombre, club: c.nombre }); return; }
    setCargandoCanchas(true);
    setClub(c);
    try {
      const lista = await maestroService.canchasDeClub(c.id_club, deporteActivo());
      // Todos los clubes abren su detalle (también los de una sola cancha)
      setCanchas(Array.isArray(lista) ? lista : []);
    } catch {
      setCanchas([]);
    } finally {
      setCargandoCanchas(false);
    }
  }

  const filtrados = clubes.filter(c => coincideCancha(c, ubicacion, busqueda));

  // ---------- Detalle del club ----------
  function Detalle({ c }) {
    const sedes = sedesVisibles(c);
    // canchas agrupadas por sede
    const grupos = canchas.reduce((acc, x) => {
      const clave = x.sede && x.sede !== 'Central' ? x.sede : '';
      (acc[clave] = acc[clave] ?? []).push(x);
      return acc;
    }, {});
    return (
      <ScrollView keyboardShouldPersistTaps="handled">
        {c.foto_url ? (
          <Image source={{ uri: c.foto_url }} style={styles.fotoGrande} />
        ) : (
          <View style={[styles.fotoGrande, styles.fotoVacia]}>
            <Ionicons name="image-outline" size={44} color={colors.textSecondary} />
          </View>
        )}
        <View style={styles.detalleCuerpo}>
          {Number(c.es_mi_club) === 1 && (
            <View style={styles.insignia}><Text style={styles.insigniaTxt}>{t('selectorCancha.tuClub')}</Text></View>
          )}
          <Text style={styles.detalleNombre}>{c.nombre}</Text>
          <Text style={styles.detalleSub}>{c.departamento}{sedes.length ? ` · ${sedes.join(' · ')}` : ''}</Text>

          <View style={styles.datos}>
            <Dato icono="tennisball-outline" texto={textoCanchas(t, c.total_canchas)} />
            {c.precio_hora_desde != null && (
              <Dato icono="cash-outline" texto={t('selectorCancha.desde', { precio: Number(c.precio_hora_desde) })} />
            )}
            {c.costo_invitado != null && (
              <Dato icono="person-add-outline" texto={t('selectorCancha.invitado', { precio: Number(c.costo_invitado) })} />
            )}
            {c.direccion ? <Dato icono="location-outline" texto={c.direccion} /> : null}
          </View>
          {Number(c.datos_referenciales) === 1 && (
            <Text style={styles.referencial}>{t('selectorCancha.datosReferenciales')}</Text>
          )}

          {/* Club con una sola cancha: un botón; con varias: las canchas numeradas */}
          {!cargandoCanchas && canchas.length === 1 ? (
            <TouchableOpacity style={styles.botonElegir} activeOpacity={0.85} onPress={() => onSelect(adaptar(c, canchas[0]))}>
              <Text style={styles.botonElegirTxt}>{t('selectorCancha.elegirEsta')}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.eligeTitulo}>{t('selectorCancha.eligeCancha')}</Text>
          )}
          {cargandoCanchas ? (
            <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
          ) : canchas.length === 1 ? null : (
            Object.keys(grupos).map(sede => (
              <View key={sede || '_'} style={{ marginBottom: 14 }}>
                {sede ? <Text style={styles.sedeTitulo}>{sede}</Text> : null}
                <View style={styles.chips}>
                  {grupos[sede].map(x => (
                    <TouchableOpacity key={x.id_maestro} style={styles.chip} activeOpacity={0.7}
                      onPress={() => onSelect(adaptar(c, x))}>
                      <Text style={styles.chipTxt}>{t('selectorCancha.canchaN', { n: x.numero })}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))
          )}
          <View style={{ height: 30 }} />
        </View>
      </ScrollView>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => (club ? setClub(null) : onClose())}>
      <SafeAreaView style={styles.modal}>
        <View style={styles.cabecera}>
          {club ? (
            <TouchableOpacity onPress={() => setClub(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          ) : <View style={{ width: 24 }} />}
          <Text style={styles.titulo}>{t('crear.cancha.seleccionar')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {club ? (
          <Detalle c={club} />
        ) : (
          <>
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
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}>
                {filtrados.map(c => {
                  const mio = Number(c.es_mi_club) === 1;
                  const sedes = sedesVisibles(c);
                  return (
                    <TouchableOpacity key={c.id_club} style={[styles.tarjeta, mio && styles.tarjetaMia]}
                      onPress={() => abrirClub(c)} activeOpacity={0.8}>
                      {c.foto_url ? (
                        <Image source={{ uri: c.foto_url }} style={styles.foto} />
                      ) : (
                        <View style={[styles.foto, styles.fotoVacia]}>
                          <Ionicons name="image-outline" size={28} color={colors.textSecondary} />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        {mio && <View style={styles.insignia}><Text style={styles.insigniaTxt}>{t('selectorCancha.tuClub')}</Text></View>}
                        <Text style={styles.nombre} numberOfLines={2}>{c.nombre}</Text>
                        <Text style={styles.sub} numberOfLines={1}>
                          {c.departamento}{sedes.length ? ` · ${sedes.join(' · ')}` : ''}
                        </Text>
                        <Text style={styles.canchasTxt}>{textoCanchas(t, c.total_canchas)}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  );
                })}
                {!filtrados.length && (
                  <Text style={styles.vacio}>{t('selectorCancha.sinResultados')}</Text>
                )}
              </ScrollView>
            )}
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function Dato({ icono, texto }) {
  return (
    <View style={styles.dato}>
      <Ionicons name={icono} size={18} color={colors.textPrimary} />
      <Text style={styles.datoTxt}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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

  tarjeta: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#F2F2F2', borderRadius: 16, padding: 12, marginBottom: 10,
  },
  tarjetaMia: { borderWidth: 2, borderColor: colors.accent, backgroundColor: '#FFF8DC' },
  foto: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#E0E0E0' },
  fotoVacia: { alignItems: 'center', justifyContent: 'center' },
  insignia: {
    alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 2, marginBottom: 4,
  },
  insigniaTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  nombre: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  canchasTxt: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, marginTop: 4 },
  vacio: { textAlign: 'center', color: colors.textSecondary, marginTop: 30 },

  fotoGrande: { width: '100%', height: 190, backgroundColor: '#E0E0E0' },
  detalleCuerpo: { padding: 20 },
  detalleNombre: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  detalleSub: { fontSize: 14, color: colors.textSecondary, marginTop: 2, marginBottom: 14 },
  datos: { backgroundColor: '#F2F2F2', borderRadius: 14, padding: 14, gap: 10 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  datoTxt: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  referencial: { fontSize: 12, fontStyle: 'italic', color: colors.textSecondary, marginTop: 8 },
  eligeTitulo: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginTop: 22, marginBottom: 10 },
  botonElegir: {
    backgroundColor: colors.accent, borderRadius: 30, paddingVertical: 15, alignItems: 'center', marginTop: 22,
  },
  botonElegirTxt: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  sedeTitulo: { fontSize: 14, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14,
    borderWidth: 1, borderColor: '#D0D0D0', backgroundColor: '#FFFFFF',
  },
  chipTxt: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
});
