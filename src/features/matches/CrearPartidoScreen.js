import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';   // CORREGIDO: respeta barra de estado y botones de Android
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../constants';
import { maestroService } from '../../services/maestroService';
import { partidoService } from '../../services/partidoService';
import { amistadService } from '../../services/amistadService';
import { ligaService } from '../../services/ligaService';
import { doblesService } from '../../services/doblesService';
import { getAvatarSource } from '../../utils/avatars';
import { TIPOS_JUEGO } from '../../constants/maestro';
import { deporteActivo } from '../../utils/deporteActivo';   // NUEVO (07)
import { FiltroUbicacion, coincideCancha } from '../../components/FiltroUbicacion';

const HORAS = [
  '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];

function getHorasDisponibles(fechaSeleccionada) {
  if (!fechaSeleccionada || fechaSeleccionada.key !== '0') return HORAS;
  const horaActual = new Date().getHours();
  return HORAS.filter(h => parseInt(h, 10) > horaActual);
}

// NUEVO (idiomas): cada día guarda el número de mes (0-11); el nombre del mes
// se muestra en el idioma elegido (fechas.mesesCortos).
function getNextDays(n = 14) {
  const days = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    days.push({ key: String(i), day: d.getDate(), mes: d.getMonth(), iso: `${yyyy}-${mm}-${dd}` });
  }
  return days;
}

// 'Singles' / 'Dobles' son valores internos; el texto visible sale de las traducciones
const TIPO_JUEGO_MAP = {
  'Singles': TIPOS_JUEGO.SINGLES,
  'Dobles':  TIPOS_JUEGO.DOBLES,
};

// NUEVO: modalidades del amistoso
const MODALIDADES = [
  { key: 'abierta', label: 'crear.convocatoria' },
  { key: 'amigo',   label: 'crear.retarAmigo' },
];

const DAYS = getNextDays(14);

function CanchaModal({ visible, onClose, onSelect, courts, loadingCanchas }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [ubicacion, setUbicacion] = useState(null);   // departamento elegido (null = todos)

  const filtered = courts.filter(c => coincideCancha(c, ubicacion, search));

  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{t('crear.cancha.seleccionar')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('crear.cancha.buscar')}
            placeholderTextColor={colors.textSecondary}
            value={search}
            onChangeText={setSearch}
            underlineColorAndroid="transparent"
          />
        </View>

        <FiltroUbicacion canchas={courts} valor={ubicacion} onChange={setUbicacion} />

        {loadingCanchas ? (
          <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
        ) : (
          <ScrollView contentContainerStyle={styles.modalListContent}>
            {filtered.map(c => {
              const idCancha = c.id_maestro ?? c.id;
              const nombreCancha = c.name ?? c.nombre ?? t('crear.cancha.nombre');
              const uriCancha = c.uri ?? c.foto_url;
              const direccionCancha = c.address ?? c.descripcion;

              return (
                <TouchableOpacity key={idCancha} style={styles.courtCard} onPress={() => onSelect(c)}>
                  {uriCancha ? (
                    <Image source={{ uri: uriCancha }} style={styles.courtImg} />
                  ) : (
                    <View style={[styles.courtImg, styles.canchaImgPlaceholder]}>
                      <Ionicons name="image-outline" size={28} color={colors.textSecondary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.courtName}>{nombreCancha}</Text>
                    {direccionCancha ? (
                      <View style={styles.addressRow}>
                        <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                        <Text style={styles.courtAddress}> {direccionCancha}</Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

// NUEVO: selector de amigo para el reto directo
function AmigoModal({ visible, onClose, onSelect, onIrRanking, titulo, excluir = [] }) {
  const { t } = useTranslation();
  const [amigos, setAmigos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    setSearch('');
    amistadService.listarAmigos()
      .then(res => setAmigos(Array.isArray(res) ? res : []))
      .catch(() => setAmigos([]))
      .finally(() => setLoading(false));
  }, [visible]);

  const term = search.trim().toLowerCase();
  const disponibles = amigos.filter(a => !excluir.includes(a.id_usuario));
  const filtrados = term
    ? disponibles.filter(a => (a.nombre_completo ?? '').toLowerCase().includes(term))
    : disponibles;

  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{titulo ?? t('crear.amigo.tituloRetar')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {amigos.length > 0 && (
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('crear.amigo.buscar')}
              placeholderTextColor={colors.textSecondary}
              value={search}
              onChangeText={setSearch}
              underlineColorAndroid="transparent"
            />
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
        ) : amigos.length === 0 ? (
          <View style={styles.amigosEmpty}>
            <Ionicons name="people-outline" size={44} color={colors.textSecondary} />
            <Text style={styles.amigosEmptyTitle}>{t('crear.amigo.sinAmigos')}</Text>
            <Text style={styles.amigosEmptyText}>{t('crear.amigo.sinAmigosTexto')}</Text>
            <TouchableOpacity style={[styles.accentBtn, { paddingHorizontal: 40 }]} onPress={onIrRanking}>
              <Text style={styles.accentBtnText}>{t('crear.amigo.irRanking')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.modalListContent}>
            {filtrados.map(a => (
              <TouchableOpacity key={a.id_usuario} style={styles.courtCard} onPress={() => onSelect(a)}>
                <Image source={getAvatarSource(a.foto_perfil_url)} style={styles.amigoAvatar} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.courtName} numberOfLines={1}>{a.nombre_completo}</Text>
                  <View style={styles.addressRow}>
                    <Ionicons name="trophy" size={13} color={colors.textSecondary} />
                    <Text style={styles.courtAddress}> {a.posicion_ranking ?? t('header.sinRanking')}   {Number(a.puntaje_total ?? 0).toFixed(1)} pts</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function SuccessScreen({ onPress }) {
  const { t } = useTranslation();
  return (
    <View style={styles.successContainer}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={styles.successCircle}>
          <MaterialCommunityIcons name="tennis" size={72} color={colors.dark} />
        </View>
        <Text style={styles.successTitle}>{t('crear.exito.titulo')}</Text>
        <Text style={styles.successSubtitle}>{t('crear.exito.subtitulo')}</Text>
      </View>
      <TouchableOpacity style={styles.accentBtn} onPress={() => onPress('MisSolicitudes')}>
        <Text style={styles.accentBtnText}>{t('crear.exito.irSolicitudes')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// NUEVO: confirmación del reto directo
function RetoEnviadoScreen({ amigo, onPress }) {
  const { t } = useTranslation();
  const firstName = (amigo?.nombre_completo ?? t('crear.exito.tuAmigo')).split(' ')[0];
  return (
    <View style={styles.successContainer}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={styles.successCircle}>
          <Image source={getAvatarSource(amigo?.foto_perfil_url)} style={styles.successAvatar} />
        </View>
        <Text style={styles.successTitle}>{t('crear.exito.retoEnviado', { nombre: firstName })}</Text>
        <Text style={styles.successSubtitle}>{t('crear.exito.retoEnviadoTexto', { nombre: firstName })}</Text>
      </View>
      <TouchableOpacity style={styles.accentBtn} onPress={onPress}>
        <Text style={styles.accentBtnText}>{t('crear.exito.irPartidos')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// NUEVO: confirmación al crear un partido de dobles
function DoblesCreadoScreen({ mensaje, onPress }) {
  const { t } = useTranslation();
  return (
    <View style={styles.successContainer}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={styles.successCircle}>
          <Ionicons name="people" size={72} color={colors.dark} />
        </View>
        <Text style={styles.successTitle}>{t('crear.exito.doblesCreado')}</Text>
        <Text style={styles.successSubtitle}>{mensaje}</Text>
      </View>
      <TouchableOpacity style={styles.accentBtn} onPress={onPress}>
        <Text style={styles.accentBtnText}>{t('crear.exito.irSolicitudes')}</Text>
      </TouchableOpacity>
    </View>
  );
}

function AmigoSlot({ label, amigo, hint, onPress }) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity style={styles.canchaCard} onPress={onPress} activeOpacity={0.8}>
      {amigo ? (
        <Image source={getAvatarSource(amigo.foto_perfil_url)} style={styles.amigoAvatar} />
      ) : (
        <View style={[styles.amigoAvatar, styles.canchaImgPlaceholder]}>
          <Ionicons name="person-add-outline" size={24} color={colors.textSecondary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.slotLabel}>{label}</Text>
        <Text style={styles.canchaName} numberOfLines={1}>{amigo ? amigo.nombre_completo : t('crear.amigo.seleccionar')}</Text>
        {!!hint && <Text style={styles.canchaHint}>{hint}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

export function CrearPartidoScreen({ navigation, route }) {
  const { t } = useTranslation();   // NUEVO: idiomas
  const mesesCortos = t('fechas.mesesCortos', { returnObjects: true });
  const tipo = route?.params?.tipo ?? 'Rankeado';
  const amigoInicial = route?.params?.amigo ?? null; // llega desde PlayerProfile o AmigosScreen
  // NUEVO: reto de liga (llega desde LigaDetalle con { liga, rival })
  const ligaParam  = route?.params?.liga ?? null;
  const rivalLiga  = route?.params?.rival ?? null;
  const esLiga     = !!ligaParam;
  const esAmistoso = !esLiga && tipo !== 'Rankeado';

  const [cancha, setCancha] = useState(null);
  const [fecha, setFecha] = useState(null);
  const [hora, setHora] = useState(null);
  const [tipoJuego, setTipoJuego] = useState(route?.params?.tipoJuego === 'Dobles' ? 'Dobles' : 'Singles');
  const [numSets, setNumSets] = useState(5);
  const [showCanchaModal, setShowCanchaModal] = useState(false);
  const [success, setSuccess] = useState(false);
  const [creando, setCreando] = useState(false);

  // NUEVO: modalidad y amigo seleccionado
  const [modalidad, setModalidad] = useState(amigoInicial ? 'amigo' : 'abierta');
  const [amigo, setAmigo] = useState(amigoInicial);
  const [showAmigoModal, setShowAmigoModal] = useState(false);
  const [retoEnviado, setRetoEnviado] = useState(null);

  // NUEVO: dobles
  const [companero, setCompanero] = useState(null);
  const [rival1, setRival1] = useState(null);
  const [rival2, setRival2] = useState(null);
  const [modoRivales, setModoRivales] = useState('convocatoria'); // 'convocatoria' | 'directo'
  const [slotAmigo, setSlotAmigo] = useState(null);                // 'amigo' | 'companero' | 'rival1' | 'rival2'
  const [doblesCreado, setDoblesCreado] = useState(null);          // mensaje del backend

  const esDirecto = esAmistoso && modalidad === 'amigo';
  const textoTipoJuego = (v) => (v === 'Dobles' ? t('partidos.dobles') : t('partidos.singles'));

  // --- CANCHAS REALES DESDE LA API ---
  const [canchas, setCanchas] = useState([]);
  const [loadingCanchas, setLoadingCanchas] = useState(true);

  useEffect(() => {
    async function fetchCanchas() {
      try {
        const res = await maestroService.canchas();
        setCanchas(res ?? []);
      } catch (e) {
        console.error('Error al cargar canchas:', e);
      } finally {
        setLoadingCanchas(false);
      }
    }
    fetchCanchas();
  }, []);

  useEffect(() => {
    if (hora && fecha) {
      const disponibles = getHorasDisponibles(fecha);
      if (!disponibles.includes(hora)) setHora(null);
    }
  }, [fecha]);

  const horasDisponibles = getHorasDisponibles(fecha);
  const inicioLiga = ligaParam?.fecha_inicio ? String(ligaParam.fecha_inicio).split('T')[0] : null;
  const finLiga    = ligaParam?.fecha_fin ? String(ligaParam.fecha_fin).split('T')[0] : null;
  const diasDisponibles = esLiga
    ? DAYS.filter(d => (!inicioLiga || d.iso >= inicioLiga) && (!finLiga || d.iso <= finLiga))
    : DAYS;
  const esDoblesAmistoso = esAmistoso && tipoJuego === 'Dobles';
  const canConfirm = !!cancha && !!fecha && !!hora && !creando
    && (esDoblesAmistoso
          ? (!!companero && (modoRivales === 'convocatoria' || (!!rival1 && !!rival2)))
          : (!esDirecto || !!amigo))
    && (!esLiga || !!rivalLiga);

  const handleCrear = async () => {
    if (!canConfirm) return;
    try {
      setCreando(true);
      const datos = {
        id_cancha: cancha.id_maestro ?? cancha.id,
        fecha: fecha.iso,
        hora,
        id_tipo_juego: TIPO_JUEGO_MAP[tipoJuego] ?? TIPOS_JUEGO.SINGLES,
        id_deporte: deporteActivo(),
      };

      if (esDoblesAmistoso) {
        const res = await doblesService.crear({
          idCompanero: companero.id_usuario,
          idRival1:    modoRivales === 'directo' ? rival1.id_usuario : null,
          idRival2:    modoRivales === 'directo' ? rival2.id_usuario : null,
          idCancha:    datos.id_cancha,
          fecha:       datos.fecha,
          hora:        datos.hora,
          numSets:     3,   // NUEVO (08): los dobles siempre al mejor de 3
        });
        setDoblesCreado(res?.mensaje ?? t('crear.exito.invitacionesEnviadas'));
        return;
      }

      if (esLiga) {
        await ligaService.retar(ligaParam.id_liga, {
          id_rival:  rivalLiga.id_usuario,
          id_cancha: datos.id_cancha,
          fecha:     datos.fecha,
          hora:      datos.hora,
        });
        setRetoEnviado(rivalLiga);
      } else if (tipo === 'Rankeado') {
        await partidoService.crearRankeado(datos);
      } else if (esDirecto) {
        await partidoService.crearAmistosoDirecto({ ...datos, num_sets: numSets, id_rival: amigo.id_usuario });
        setRetoEnviado(amigo);
      } else {
        await partidoService.crearAmistoso({ ...datos, num_sets: numSets });
      }
      setSuccess(true);
    } catch (e) {
      Alert.alert(t('comun.error'), e.message ?? t('crear.errorCrear'));
    } finally {
      setCreando(false);
    }
  };

  const irATab = (index) => navigation.reset({
    index: 0,
    routes: [{
      name: 'MainTabs',
      state: { index, routes: [{ name: 'Home' }, { name: 'Ranking' }, { name: 'Resultados' }, { name: 'Partidos' }, { name: 'Perfil' }] },
    }],
  });

  if (doblesCreado) {
    return (
      <SafeAreaView style={styles.safe}>
        <DoblesCreadoScreen
          mensaje={doblesCreado}
          onPress={() => navigation.reset({
            index: 1,
            routes: [
              {
                name: 'MainTabs',
                state: { index: 3, routes: [{ name: 'Home' }, { name: 'Ranking' }, { name: 'Resultados' }, { name: 'Partidos' }, { name: 'Perfil' }] },
              },
              { name: 'MisSolicitudes' },
            ],
          })}
        />
      </SafeAreaView>
    );
  }

  if (success && retoEnviado) {
    return (
      <SafeAreaView style={styles.safe}>
        <RetoEnviadoScreen amigo={retoEnviado} onPress={() => irATab(3)} />
      </SafeAreaView>
    );
  }

  if (success) {
    return (
      <SafeAreaView style={styles.safe}>
        <SuccessScreen onPress={() => navigation.reset({
          index: 1,
          routes: [
            {
              name: 'MainTabs',
              state: { index: 3, routes: [{ name: 'Home' }, { name: 'Ranking' }, { name: 'Resultados' }, { name: 'Partidos' }, { name: 'Perfil' }] },
            },
            { name: 'MisSolicitudes' },
          ],
        })} />
      </SafeAreaView>
    );
  }

  const tituloPantalla = esLiga ? t('crear.titulos.liga')
    : esDoblesAmistoso ? t('crear.titulos.dobles')
    : esDirecto ? t('crear.titulos.directo')
    : tipo === 'Rankeado' ? t('crear.titulos.rankeado') : t('crear.titulos.amistoso');

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{tituloPantalla}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* Reglas de matchmaking — solo Rankeado */}
        {tipo === 'Rankeado' && (
          <View style={styles.matchmakingCard}>
            <View style={styles.matchmakingHeader}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.accent} />
              <Text style={styles.matchmakingTitle}>{t('crear.matchmaking.titulo')}</Text>
            </View>
            <View style={styles.matchmakingRow}>
              <Ionicons name="trophy-outline" size={15} color={colors.textSecondary} />
              <Text style={styles.matchmakingText}>{t('crear.matchmaking.posiciones')}</Text>
            </View>
            <View style={styles.matchmakingRow}>
              <Ionicons name="ribbon-outline" size={15} color={colors.textSecondary} />
              <Text style={styles.matchmakingText}>{t('crear.matchmaking.global')}</Text>
            </View>
            <View style={styles.matchmakingRow}>
              <Ionicons name="time-outline" size={15} color={colors.textSecondary} />
              <Text style={styles.matchmakingText}>{t('crear.matchmaking.tiempo')}</Text>
            </View>
          </View>
        )}

        {/* NUEVO: tipo de juego primero en amistoso (define el resto del formulario) */}
        {esAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.tipoJuego')}</Text>
            <View style={[styles.toggle, { marginBottom: 20 }]}>
              {['Singles', 'Dobles'].map(tj => (
                <TouchableOpacity
                  key={tj}
                  style={[styles.toggleBtn, tipoJuego === tj && styles.toggleBtnActive]}
                  onPress={() => setTipoJuego(tj)}
                >
                  <Text style={[styles.toggleText, tipoJuego === tj && styles.toggleTextActive]}>{textoTipoJuego(tj)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* NUEVO: dobles — compañero y rivales */}
        {esDoblesAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.tuPareja')}</Text>
            <AmigoSlot
              label={t('crear.companero')}
              amigo={companero}
              hint={companero ? t('crear.tocaCambiar') : t('crear.debeAceptar')}
              onPress={() => setSlotAmigo('companero')}
            />

            <Text style={[styles.sectionTitle, { marginTop: 8 }]}>{t('crear.comoRivales')}</Text>
            <View style={[styles.toggle, { marginBottom: 12 }]}>
              {[{ key: 'convocatoria', label: t('crear.convocatoria') }, { key: 'directo', label: t('crear.elegirRivales') }].map(m => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.toggleBtn, modoRivales === m.key && styles.toggleBtnActive]}
                  onPress={() => setModoRivales(m.key)}
                >
                  <Text style={[styles.toggleText, modoRivales === m.key && styles.toggleTextActive]}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {modoRivales === 'directo' ? (
              <>
                <AmigoSlot label={t('crear.rival1')} amigo={rival1} onPress={() => setSlotAmigo('rival1')} />
                <AmigoSlot label={t('crear.rival2')} amigo={rival2} onPress={() => setSlotAmigo('rival2')} />
                <Text style={styles.mandatoryNote}>{t('crear.notaDirecto')}</Text>
              </>
            ) : (
              <Text style={styles.mandatoryNote}>{t('crear.notaConvocatoria')}</Text>
            )}
          </>
        )}

        {/* NUEVO: ¿Con quién? — solo Amistoso singles */}
        {esAmistoso && !esDoblesAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.conQuien')}</Text>
            <View style={[styles.toggle, { marginBottom: 12 }]}>
              {MODALIDADES.map(m => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.toggleBtn, modalidad === m.key && styles.toggleBtnActive]}
                  onPress={() => setModalidad(m.key)}
                >
                  <Text style={[styles.toggleText, modalidad === m.key && styles.toggleTextActive]}>{t(m.label)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {esDirecto ? (
              <TouchableOpacity style={styles.canchaCard} onPress={() => setShowAmigoModal(true)} activeOpacity={0.8}>
                {amigo ? (
                  <Image source={getAvatarSource(amigo.foto_perfil_url)} style={styles.amigoAvatar} />
                ) : (
                  <View style={[styles.amigoAvatar, styles.canchaImgPlaceholder]}>
                    <Ionicons name="person-add-outline" size={24} color={colors.textSecondary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.canchaName}>{amigo ? amigo.nombre_completo : t('crear.amigo.seleccionar')}</Text>
                  <Text style={styles.canchaHint}>
                    {amigo ? t('crear.tocaCambiar') : t('crear.soloEl')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            ) : (
              <Text style={styles.mandatoryNote}>{t('crear.notaAbierta')}</Text>
            )}
          </>
        )}

        {/* NUEVO: reto de liga — rival fijo y reglas */}
        {esLiga && (
          <>
            <View style={styles.ligaCard}>
              <Ionicons name="trophy" size={16} color={colors.accent} />
              <Text style={styles.ligaNombre} numberOfLines={2}>{ligaParam.nombre_oficial}</Text>
            </View>
            <View style={styles.canchaCard}>
              <Image source={getAvatarSource(rivalLiga?.foto_perfil_url)} style={styles.amigoAvatar} />
              <View style={{ flex: 1 }}>
                <Text style={styles.canchaName}>{rivalLiga?.nombre_completo ?? t('crear.rival')}</Text>
                <Text style={styles.canchaHint}>
                  {rivalLiga?.posicion ? t('crear.posicionTabla', { pos: rivalLiga.posicion }) : t('crear.rivalLiga')}
                  {rivalLiga?.puntos != null ? ` · ${rivalLiga.puntos} pts` : ''}
                </Text>
              </View>
            </View>
            <Text style={styles.mandatoryNote}>{t('crear.notaLiga')}</Text>
          </>
        )}

        {/* Selector de Cancha */}
        <TouchableOpacity style={styles.canchaCard} onPress={() => setShowCanchaModal(true)} activeOpacity={0.8}>
          {cancha && (cancha.foto_url ?? cancha.uri) ? (
            <Image source={{ uri: cancha.foto_url ?? cancha.uri }} style={styles.canchaImg} />
          ) : (
            <View style={[styles.canchaImg, styles.canchaImgPlaceholder]}>
              <Ionicons name={cancha ? 'tennisball-outline' : 'image-outline'} size={28} color={colors.textSecondary} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.canchaName}>
              {cancha ? (cancha.nombre ?? cancha.name) : t('crear.cancha.seleccionar')}
            </Text>
            <Text style={styles.canchaHint}>
              {cancha ? t('crear.cancha.tocaCambiar') : t('crear.cancha.tocaSeleccionar')}
            </Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.mandatoryNote}>{t('crear.notaCancha')}</Text>

        {/* Selección de Fecha */}
        <Text style={styles.sectionTitle}>{t('crear.fecha')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hChipRow}
          style={styles.hScroll}
        >
          {diasDisponibles.map(d => {
            const active = fecha?.key === d.key;
            return (
              <TouchableOpacity
                key={d.key}
                style={[styles.dateChip, active && styles.dateChipActive]}
                onPress={() => setFecha(d)}
              >
                <Text style={[styles.dateChipNum, active && styles.dateChipNumActive]}>{d.day}</Text>
                <Text style={[styles.dateChipMonth, active && styles.dateChipMonthActive]}>
                  {Array.isArray(mesesCortos) ? mesesCortos[d.mes] : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Selección de Hora */}
        <Text style={styles.sectionTitle}>{t('crear.horas')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hChipRow}
          style={styles.hScroll}
        >
          {horasDisponibles.map(h => {
            const active = hora === h;
            return (
              <TouchableOpacity
                key={h}
                style={[styles.horaChip, active && styles.horaChipActive]}
                onPress={() => setHora(h)}
              >
                <Text style={[styles.horaChipText, active && styles.horaChipTextActive]}>{h}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Tipo de juego — Rankeado (en amistoso va arriba; en liga siempre es singles) */}
        {!esLiga && !esAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.tipoJuego')}</Text>
            <View style={styles.toggle}>
              {['Singles', 'Dobles'].map(tj => (
                <TouchableOpacity
                  key={tj}
                  style={[styles.toggleBtn, tipoJuego === tj && styles.toggleBtnActive]}
                  onPress={() => setTipoJuego(tj)}
                >
                  <Text style={[styles.toggleText, tipoJuego === tj && styles.toggleTextActive]}>{textoTipoJuego(tj)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* NUEVO (08): los dobles siempre se juegan 2 de 3 */}
        {esDoblesAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.formato')}</Text>
            <View style={styles.toggle}>
              <View style={[styles.toggleBtn, styles.toggleBtnActive]}>
                <Text style={[styles.toggleText, styles.toggleTextActive]}>{t('partidos.sets3')}</Text>
              </View>
            </View>
            <Text style={styles.formatoNota}>{t('crear.doblesSolo3')}</Text>
          </>
        )}

        {/* Formato de sets — solo Amistoso individual */}
        {esAmistoso && !esDoblesAmistoso && (
          <>
            <Text style={styles.sectionTitle}>{t('crear.formato')}</Text>
            <View style={styles.toggle}>
              {[3, 5].map(n => (
                <TouchableOpacity
                  key={n}
                  style={[styles.toggleBtn, numSets === n && styles.toggleBtnActive]}
                  onPress={() => setNumSets(n)}
                >
                  <Text style={[styles.toggleText, numSets === n && styles.toggleTextActive]}>
                    {n === 3 ? t('partidos.sets3') : t('partidos.sets5')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Botón confirmar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.confirmBtn, !canConfirm && styles.confirmBtnDisabled]}
          disabled={!canConfirm}
          onPress={handleCrear}
        >
          {creando ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={[styles.confirmBtnText, !canConfirm && styles.confirmBtnTextDisabled]}>
              {esDoblesAmistoso ? t('crear.enviarInvitaciones') : esDirecto || esLiga ? t('crear.enviarReto') : t('crear.confirmar')}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <CanchaModal
        visible={showCanchaModal}
        onClose={() => setShowCanchaModal(false)}
        onSelect={c => { setCancha(c); setShowCanchaModal(false); }}
        courts={canchas}
        loadingCanchas={loadingCanchas}
      />

      <AmigoModal
        visible={showAmigoModal}
        onClose={() => setShowAmigoModal(false)}
        onSelect={a => { setAmigo(a); setShowAmigoModal(false); }}
        onIrRanking={() => { setShowAmigoModal(false); irATab(1); }}
      />

      {/* NUEVO: selección de compañero / rivales para dobles */}
      <AmigoModal
        visible={!!slotAmigo}
        titulo={slotAmigo === 'companero' ? t('crear.amigo.tituloCompanero') : t('crear.amigo.tituloRival')}
        excluir={[companero, rival1, rival2]
          .filter(Boolean)
          .filter(x => x !== { companero, rival1, rival2 }[slotAmigo])
          .map(x => x.id_usuario)}
        onClose={() => setSlotAmigo(null)}
        onSelect={a => {
          if (slotAmigo === 'companero') setCompanero(a);
          if (slotAmigo === 'rival1') setRival1(a);
          if (slotAmigo === 'rival2') setRival2(a);
          setSlotAmigo(null);
        }}
        onIrRanking={() => { setSlotAmigo(null); irATab(1); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  formatoNota: { fontSize: 12, color: colors.textSecondary, marginTop: 6 },   // NUEVO (08)
  safe: { flex: 1, backgroundColor: colors.background },
  slotLabel: { fontSize: 11, fontWeight: '800', color: colors.textSecondary, letterSpacing: 0.6, marginBottom: 2 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 16,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: colors.textPrimary },

  content: { paddingHorizontal: 20, paddingTop: 20 },

  matchmakingCard: {
    backgroundColor: colors.accentLight,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    gap: 10,
  },
  matchmakingHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  matchmakingTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  matchmakingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  matchmakingText: { fontSize: 13, color: colors.textSecondary, flex: 1, lineHeight: 18 },

  canchaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    gap: 14,
    marginBottom: 14,
  },
  canchaImg: { width: 70, height: 70, borderRadius: 10, backgroundColor: colors.surface },
  canchaImgPlaceholder: {
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canchaName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  canchaHint: { fontSize: 13, color: colors.textSecondary },

  amigoAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#ccc' },

  ligaCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.dark, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12,
  },
  ligaNombre: { flex: 1, fontSize: 14, fontWeight: '800', color: '#FFFFFF' },

  mandatoryNote: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginBottom: 24 },

  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },

  hScroll: { marginHorizontal: -20, marginBottom: 24 },
  hChipRow: { paddingHorizontal: 20, gap: 10 },

  dateChip: {
    width: 68,
    height: 72,
    backgroundColor: colors.surface,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipActive: { backgroundColor: colors.accent },
  dateChipNum: { fontSize: 22, fontWeight: 'bold', color: colors.textPrimary },
  dateChipNumActive: { color: colors.primary },
  dateChipMonth: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  dateChipMonthActive: { color: colors.primary },

  horaChip: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horaChipActive: { backgroundColor: colors.accent },
  horaChipText: { fontSize: 14, color: colors.textPrimary, fontWeight: '500' },
  horaChipTextActive: { color: colors.primary, fontWeight: '700' },

  toggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 30,
    padding: 4,
    marginBottom: 24,
  },
  toggleBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: 28 },
  toggleBtnActive: { backgroundColor: colors.accent },
  toggleText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  toggleTextActive: { color: colors.primary, fontWeight: '700' },

  bottomBar: { paddingHorizontal: 20, paddingVertical: 16 },
  confirmBtn: {
    backgroundColor: colors.accent,
    borderRadius: 30,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  confirmBtnDisabled: { backgroundColor: colors.surface },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  confirmBtnTextDisabled: { color: colors.textSecondary },

  // Modales
  modalSafe: { flex: 1, backgroundColor: colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: colors.textPrimary, flex: 1, paddingRight: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary },
  modalListContent: { paddingBottom: 20 },
  courtCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 12,
    alignItems: 'center',
    gap: 14,
  },
  courtImg: { width: 80, height: 80, borderRadius: 10, backgroundColor: colors.background },
  courtName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 6 },
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  courtAddress: { fontSize: 13, color: colors.textSecondary },

  amigosEmpty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32, gap: 10 },
  amigosEmptyTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  amigosEmptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 12 },

  // Success
  successContainer: { flex: 1, paddingHorizontal: 32, paddingBottom: 40, paddingTop: 20 },
  successCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  successAvatar: { width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderColor: '#FFFFFF' },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 32,
    marginBottom: 12,
  },
  successSubtitle: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  accentBtn: { backgroundColor: colors.accent, borderRadius: 30, paddingVertical: 18, alignItems: 'center' },
  accentBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
});