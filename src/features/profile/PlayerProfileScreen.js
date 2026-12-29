import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, ImageBackground, Dimensions, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';   // CORREGIDO: respeta barra de estado y botones de Android
import Svg, { Circle } from 'react-native-svg';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../constants';
import { rankingService } from '../../services/rankingService';
import { usuarioService } from '../../services/usuarioService';
import { IconoGenero } from '../../components/IconoGenero';

// Nombre (traducido) de cada deporte, para la lista de deportes que practica el jugador
const CLAVE_DEPORTE = {
  DEPORTE_FRONTON: 'deportes.fronton',
  DEPORTE_TENIS:   'deportes.tenis',
  DEPORTE_PADEL:   'deportes.padel',
};
import { amistadService } from '../../services/amistadService';
import { seguimientoService } from '../../services/seguimientoService';   // NUEVO (037)
import { resultadoService } from '../../services/resultadoService';       // NUEVO (039)
import { MatchCard } from '../results/ResultadosScreen';                  // NUEVO (039)
import { getAvatarSource } from '../../utils/avatars';

const SCREEN_W = Dimensions.get('window').width;
const COVER_H  = 220;
const AVATAR_SIZE = 126;
const TABS = ['Estadísticas', 'Detalles', 'Resultados'];   // NUEVO (039): pestaña Resultados
// NUEVO (idiomas): valor interno de cada pestaña -> clave del texto visible
const CLAVE_TAB = {
  'Estadísticas': 'perfil.tabs.estadisticas',
  'Detalles':     'perfil.tabs.detalles',
  'Resultados':   'perfil.tabs.resultados',
};

const COVER_DEFAULT = 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=800&q=80';

function NivelRing({ percent, size = 72 }) {
  const sw = 7;
  const r = (size - sw) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (percent || 0) / 100);
  const c = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={c} cy={c} r={r} stroke="#E0E0E0" strokeWidth={sw} fill="none" />
        <Circle cx={c} cy={c} r={r} stroke={colors.accent} strokeWidth={sw} fill="none"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: colors.textPrimary }}>
            {percent ?? 0}%
          </Text>
        </View>
      </View>
    </View>
  );
}

function StatRow({ icon, mci, label, value }) {
  return (
    <View style={styles.statRow}>
      <View style={styles.statRowLeft}>
        {mci
          ? <MaterialCommunityIcons name={icon} size={20} color={colors.textPrimary} />
          : <Ionicons name={icon} size={20} color={colors.textPrimary} />}
        <Text style={styles.statRowLabel}>{label}</Text>
      </View>
      <Text style={styles.statRowValue}>{value ?? 0}</Text>
    </View>
  );
}

function EstadisticasTab({ p }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tabContent}>
      <View style={styles.statCardsRow}>
        <View style={[styles.statCard, { flex: 1, marginRight: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 }}>
            <Text style={styles.bigNum}>{p.ranking ?? t('header.sinRanking')}</Text>
            <Ionicons name="trophy" size={18} color={colors.textPrimary} style={{ marginLeft: 6, marginTop: 8 }} />
          </View>
          <Text style={styles.statCardLabel}>{t('perfil.ranking')}</Text>
        </View>
        <View style={[styles.statCard, { flex: 1, marginLeft: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <Text style={styles.bigNum}>{p.nivel ?? '--'}</Text>
            <View style={{ marginLeft: 12, alignItems: 'center' }}>
              <NivelRing percent={p.progresoNivel} />
              <Text style={styles.nivelPts}>{Number(p.pts ?? 0).toFixed(1)} pts</Text>
            </View>
          </View>
          <Text style={styles.statCardLabel}>{t('perfil.nivel')}</Text>
        </View>
      </View>
      <StatRow mci icon="tennis"         label={t('perfil.partidos')}           value={p.partidos} />
      <StatRow     icon="trophy-outline" label={t('perfil.partidosRankeados')}  value={p.partidosRankeados} />
      <StatRow     icon="ribbon-outline" label={t('perfil.victoriasRankeadas')} value={p.victoriasRankeadas} />
      <StatRow     icon="ribbon-outline" label={t('perfil.victorias')}          value={p.victorias} />
    </View>
  );
}

function DetallesTab({ p }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tabContent}>
      <StatRow mci icon="tennis" label={t('perfil.deporteFavorito')} value={p.deporte ?? t('deportes.fronton')} />
      {/* APP-AVO-075: deportes que practica */}
      {p.deportesLista?.length ? (
        <StatRow mci icon="tennis" label={t('perfil.deportesPractica')}
          value={p.deportesLista.map(c => (CLAVE_DEPORTE[c] ? t(CLAVE_DEPORTE[c]) : c)).join(', ')} />
      ) : null}
      {/* APP-AVO-065: club al que pertenece */}
      {p.club ? <StatRow icon="business-outline" label={t('perfil.club')} value={p.club} /> : null}
      {/* NUEVO (036): mano dominante */}
      <StatRow icon="hand-left-outline" label={t('mano.titulo')}
        value={p.manoDominante ? t(`mano.${p.manoDominante}`) : t('mano.sinDefinir')} />
      {p.sobreMi ? (
        <View style={styles.sobreMiCard}>
          <Text style={styles.sobreMiTitle}>{t('perfil.sobreMi')}</Text>
          <Text style={styles.sobreMiText}>{p.sobreMi}</Text>
        </View>
      ) : null}
    </View>
  );
}

// NUEVO (039): resultados confirmados del jugador
function ResultadosTab({ resultados, loading, onPress }) {
  const { t } = useTranslation();
  if (loading) return <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 32 }} />;
  if (!resultados.length) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="trophy-outline" size={40} color={colors.textSecondary} />
        <Text style={styles.emptyText}>{t('perfil.sinResultados')}</Text>
      </View>
    );
  }
  return (
    <View style={styles.tabContent}>
      {resultados.map(m => <MatchCard key={m.id_resultado} match={m} onPress={() => onPress(m)} />)}
    </View>
  );
}

// NUEVO (037): botón Seguir. Solo aparece si NO son amigos (los amigos ya ven sus resultados).
function SeguirBoton({ siguiendo, cargando, onPress }) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      style={[styles.amistadBtn, siguiendo && styles.amistadBtnAmigos]}
      onPress={onPress}
      disabled={cargando}
    >
      {cargando
        ? <ActivityIndicator size="small" color={colors.textPrimary} />
        : <Ionicons name={siguiendo ? 'eye' : 'eye-outline'} size={16} color={colors.textPrimary} />}
      <Text style={styles.amistadBtnText}>{siguiendo ? t('seguir.siguiendo') : t('seguir.seguir')}</Text>
    </TouchableOpacity>
  );
}

// NUEVO: calificación como jugador y, si aplica, como profesor
function Calificaciones({ p }) {
  const { t } = useTranslation();
  const fmt = (v) => (v != null ? Number(v).toFixed(1) : '—');
  return (
    <View style={styles.califRow}>
      <View style={styles.califChip}>
        <Ionicons name="star" size={14} color={colors.accent} />
        <Text style={styles.califValor}>{fmt(p.califJugador)}</Text>
        <Text style={styles.califTexto}>
          {p.totalCalifJugador > 0 ? t('perfil.califJugador', { n: p.totalCalifJugador }) : t('perfil.sinCalificaciones')}
        </Text>
      </View>
      {p.esProfesor && (
        <View style={styles.califChip}>
          <Ionicons name="school" size={14} color={colors.accent} />
          <Text style={styles.califValor}>{fmt(p.califProfesor)}</Text>
          <Text style={styles.califTexto}>
            {p.totalCalifProfesor > 0 ? t('perfil.califProfesor', { n: p.totalCalifProfesor }) : t('perfil.profesor')}
          </Text>
        </View>
      )}
    </View>
  );
}

// NUEVO: acciones de amistad según el estado de la relación
function AmistadAcciones({ estado, cargando, nombre, onAgregar, onCancelar, onAceptar, onRechazar, onEliminar, extra }) {
  const { t } = useTranslation();
  if (!estado || estado === 'MISMO_USUARIO') return null;

  if (cargando) {
    return (
      <View style={styles.amistadRow}>
        <ActivityIndicator size="small" color={colors.textPrimary} />
      </View>
    );
  }

  if (estado === 'PENDIENTE_RECIBIDA') {
    return (
      <View style={styles.amistadRecibida}>
        <Text style={styles.amistadRecibidaText}>{t('perfil.amistad.teEnvioSolicitud', { nombre })}</Text>
        <View style={styles.amistadRow}>
          <TouchableOpacity style={[styles.amistadBtn, styles.amistadBtnFilled]} onPress={onAceptar}>
            <Ionicons name="checkmark" size={16} color={colors.primary} />
            <Text style={styles.amistadBtnTextFilled}>{t('perfil.amistad.aceptar')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.amistadBtn} onPress={onRechazar}>
            <Text style={styles.amistadBtnText}>{t('perfil.amistad.rechazar')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Los estados (NINGUNA, AMIGOS...) vienen del backend y no se traducen; solo sus textos
  const config = {
    NINGUNA:           { icon: 'person-add-outline', label: t('perfil.amistad.agregar'), onPress: onAgregar },
    PENDIENTE_ENVIADA: { icon: 'time-outline',       label: t('perfil.amistad.enviada'), onPress: onCancelar },
    AMIGOS:            { icon: 'people',             label: t('perfil.amistad.amigos'),  onPress: onEliminar },
  }[estado];

  if (!config) return null;

  return (
    <View style={styles.amistadRow}>
      <TouchableOpacity
        style={[styles.amistadBtn, estado === 'AMIGOS' && styles.amistadBtnAmigos]}
        onPress={config.onPress}
      >
        <Ionicons name={config.icon} size={16} color={colors.textPrimary} />
        <Text style={styles.amistadBtnText}>{config.label}</Text>
      </TouchableOpacity>
      {/* NUEVO (037): botón Seguir al lado (no se muestra si ya son amigos) */}
      {estado !== 'AMIGOS' && extra}
    </View>
  );
}

function buildBasicProfile(basicData) {
  return {
    nombre:             basicData.nombre   ?? null,
    avatar:             basicData.avatar   ?? null,
    coverUri:           COVER_DEFAULT,
    ranking:            basicData.ranking  ?? null,
    pts:                basicData.pts      ?? 0,
    nivel:              null,
    progresoNivel:      0,
    partidos:           0,
    partidosRankeados:  0,
    victorias:          0,
    victoriasRankeadas: 0,
    deporte:            null,
    sobreMi:            null,
  };
}

export function PlayerProfileScreen({ navigation, route }) {
  const { t } = useTranslation();   // NUEVO: idiomas
  const [activeTab, setActiveTab] = useState('Estadísticas');
  const basicData = route.params?.player ?? {};
  const idUsuario = basicData.id_usuario ?? null;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // NUEVO: estado de amistad
  const [estadoAmistad, setEstadoAmistad] = useState(null);
  const [idAmistad, setIdAmistad] = useState(null);
  const [accionAmistad, setAccionAmistad] = useState(false);

  // NUEVO (037): seguir
  const [siguiendo, setSiguiendo] = useState(false);
  const [seguidores, setSeguidores] = useState(0);
  const [accionSeguir, setAccionSeguir] = useState(false);

  // NUEVO (039): resultados del jugador
  const [resultados, setResultados] = useState([]);
  const [loadingRes, setLoadingRes] = useState(true);

  const refrescarSeguimiento = useCallback(async () => {
    if (!idUsuario) return;
    try {
      const res = await seguimientoService.estado(idUsuario);
      setSiguiendo(!!res?.siguiendo);
      setSeguidores(Number(res?.seguidores ?? 0));
    } catch {}
  }, [idUsuario]);

  const refrescarAmistad = useCallback(async () => {
    if (!idUsuario) return;
    try {
      const res = await amistadService.estado(idUsuario);
      setEstadoAmistad(res?.estado ?? null);
      setIdAmistad(res?.idAmistad ?? null);
    } catch {
      setEstadoAmistad(null);
    }
  }, [idUsuario]);

  useEffect(() => {
    refrescarAmistad();
    refrescarSeguimiento();   // NUEVO (037)

    // NUEVO (039)
    if (idUsuario) {
      resultadoService.deJugador(idUsuario)
        .then(res => setResultados(Array.isArray(res) ? res : []))
        .catch(() => setResultados([]))
        .finally(() => setLoadingRes(false));
    } else {
      setLoadingRes(false);
    }

    if (!idUsuario) {
      setProfile(buildBasicProfile(basicData));
      setLoading(false);
      return;
    }
    rankingService.perfil(idUsuario)
      .then(res => {
        if (!res) {
          setProfile(buildBasicProfile(basicData));
          return;
        }
        setProfile({
          nombre:             res.nombre_completo          ?? basicData.nombre  ?? null,
          avatar:             res.foto_perfil_url          ?? basicData.avatar  ?? null,
          coverUri:           COVER_DEFAULT,
          ranking:            res.posicion_ranking         ?? basicData.ranking ?? null,
          pts:                res.puntaje_total            ?? basicData.pts     ?? 0,
          nivel:              res.nivel_calculado          ?? null,
          progresoNivel:      res.progreso_nivel_porcentaje ?? 0,
          partidos:           res.total_partidos           ?? 0,
          partidosRankeados:  res.partidos_rankeados       ?? 0,
          victorias:          res.victorias_totales        ?? res.victorias     ?? 0,
          victoriasRankeadas: res.victorias_rankeadas      ?? 0,
          deporte:            res.deporte_nombre           ?? res.deporte       ?? null,
          sobreMi:            res.sobre_mi ?? res.bio_profesor ?? res.descripcion ?? null,
          // NUEVO: calificaciones
          califJugador:       res.calificacion_jugador ?? null,
          totalCalifJugador:  res.total_calificaciones_jugador ?? 0,
          califProfesor:      res.calificacion_profesor ?? null,
          totalCalifProfesor: res.total_calificaciones_profesor ?? 0,
          esProfesor:         Number(res.es_profesor ?? 0) === 1,
          manoDominante:      res.mano_dominante ?? null,   // NUEVO (036)
        });
      })
      .catch(() => setProfile(buildBasicProfile(basicData)))
      .finally(() => setLoading(false));
  }, []);

  // APP-AVO-065 / 075: club y deportes que practica (se cargan aparte)
  const [extra, setExtra] = useState(null);
  useEffect(() => {
    if (!idUsuario) return;
    usuarioService.clubDeportes(idUsuario).then(setExtra).catch(() => {});
  }, [idUsuario]);

  const p = {
    ...(profile ?? {}),
    club: extra?.club ?? null,
    genero: extra?.genero ?? null,
    deportesLista: extra?.deportes ? String(extra.deportes).split(',') : [],
  };
  const nombreVisible = p.nombre ?? t('perfil.jugador');
  const firstName = String(nombreVisible).split(' ')[0];

  async function ejecutarAccion(fn) {
    try {
      setAccionAmistad(true);
      await fn();
      await refrescarAmistad();
    } catch (e) {
      Alert.alert(t('comun.error'), e.message ?? t('perfil.amistad.errorAccion'));
      await refrescarAmistad();
    } finally {
      setAccionAmistad(false);
    }
  }

  const onAgregar = () => ejecutarAccion(async () => {
    const res = await amistadService.enviarSolicitud(idUsuario);
    if (res?.estado === 'AMIGOS') {
      Alert.alert(t('perfil.amistad.ahoraAmigos'), t('perfil.amistad.tambienTeEnvio', { nombre: firstName }));
    }
  });

  const onCancelar = () => Alert.alert(t('perfil.amistad.cancelarTitulo'), t('perfil.amistad.cancelarMensaje', { nombre: firstName }), [
    { text: t('perfil.amistad.no'), style: 'cancel' },
    { text: t('perfil.amistad.siCancelar'), style: 'destructive', onPress: () => ejecutarAccion(() => amistadService.eliminar(idUsuario)) },
  ]);

  const onAceptar  = () => ejecutarAccion(() => amistadService.responder(idAmistad, true));
  const onRechazar = () => ejecutarAccion(() => amistadService.responder(idAmistad, false));

  const onEliminar = () => Alert.alert(t('perfil.amistad.eliminarTitulo'), t('perfil.amistad.eliminarMensaje', { nombre: firstName }), [
    { text: t('comun.cancelar'), style: 'cancel' },
    { text: t('perfil.amistad.eliminar'), style: 'destructive', onPress: () => ejecutarAccion(() => amistadService.eliminar(idUsuario)) },
  ]);

  // NUEVO (037)
  async function onSeguir() {
    try {
      setAccionSeguir(true);
      if (siguiendo) await seguimientoService.dejarDeSeguir(idUsuario);
      else await seguimientoService.seguir(idUsuario);
    } catch (e) {
      Alert.alert(t('comun.error'), e.message ?? t('perfil.amistad.errorAccion'));
    } finally {
      await refrescarSeguimiento();
      setAccionSeguir(false);
    }
  }

  function retarAmistoso() {
    navigation.navigate('CrearPartido', {
      tipo: 'Amistoso',
      amigo: {
        id_usuario:       idUsuario,
        nombre_completo:  p.nombre,
        foto_perfil_url:  p.avatar,
        posicion_ranking: p.ranking,
        puntaje_total:    p.pts,
      },
    });
  }

  if (loading) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const sonAmigos = estadoAmistad === 'AMIGOS';
  const esMiPerfil = estadoAmistad === 'MISMO_USUARIO';

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>

        <ImageBackground source={{ uri: p.coverUri ?? COVER_DEFAULT }} style={styles.cover}>
          <SafeAreaView edges={['top']}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </SafeAreaView>
        </ImageBackground>

        <View style={styles.sheet}>

          <View style={styles.avatarWrap}>
            <Image source={getAvatarSource(p.avatar)} style={styles.avatar} />
          </View>

          <View style={styles.rankBadge}>
            <Ionicons name="trophy" size={14} color={colors.primary} />
            <Text style={styles.rankBadgeText}>{p.ranking ?? t('header.sinRanking')}</Text>
          </View>

          <View style={styles.nombreFila}>
            <Text style={styles.name}>{nombreVisible}</Text>
            <IconoGenero genero={p.genero} size={22} />
          </View>
          <Text style={styles.ptsText}>{Number(p.pts ?? 0).toFixed(1)} pts</Text>
          {/* NUEVO (037): seguidores */}
          {seguidores > 0 && (
            <Text style={styles.seguidoresText}>{t('seguir.seguidores', { count: seguidores })}</Text>
          )}

          {/* NUEVO: calificaciones */}
          <Calificaciones p={p} />

          <AmistadAcciones
            estado={estadoAmistad}
            cargando={accionAmistad}
            nombre={firstName}
            onAgregar={onAgregar}
            onCancelar={onCancelar}
            onAceptar={onAceptar}
            onRechazar={onRechazar}
            onEliminar={onEliminar}
            extra={<SeguirBoton siguiendo={siguiendo} cargando={accionSeguir} onPress={onSeguir} />}
          />

          <View style={styles.tabBar}>
            {TABS.map(tab => (
              <TouchableOpacity key={tab} style={styles.tabItem} onPress={() => setActiveTab(tab)}>
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{t(CLAVE_TAB[tab])}</Text>
                {activeTab === tab && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === 'Estadísticas' && <EstadisticasTab p={p} />}
          {activeTab === 'Detalles'     && <DetallesTab     p={p} />}
          {activeTab === 'Resultados'   && (
            <ResultadosTab
              resultados={resultados}
              loading={loadingRes}
              onPress={(m) => navigation.navigate('DetalleResultado', { match: m })}
            />
          )}

          {!esMiPerfil && (
            sonAmigos ? (
              <>
                <TouchableOpacity style={styles.retarBtn} onPress={retarAmistoso} activeOpacity={0.85}>
                  <MaterialCommunityIcons name="tennis" size={20} color={colors.primary} />
                  <Text style={styles.retarBtnText}>{t('perfil.retarAmistoso')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => navigation.navigate('RankedMatch')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.secondaryBtnText}>{t('perfil.verLigas')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={styles.retarBtn}
                onPress={() => navigation.navigate('RankedMatch')}
                activeOpacity={0.85}
              >
                <Ionicons name="trophy-outline" size={20} color={colors.primary} />
                <Text style={styles.retarBtnText}>{t('perfil.verLigas')}</Text>
              </TouchableOpacity>
            )
          )}

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  cover: { width: SCREEN_W, height: COVER_H },
  backBtn: {
    marginTop: 8, marginLeft: 20,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    marginTop: -28,
    paddingHorizontal: 20,
    paddingTop: AVATAR_SIZE / 2 + 20,
    alignItems: 'center',
  },
  avatarWrap: {
    position: 'absolute',
    top: -(AVATAR_SIZE / 2),
    alignSelf: 'center',
  },
  avatar: {
    width: AVATAR_SIZE, height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 4, borderColor: colors.background,
    backgroundColor: '#ccc',
  },
  rankBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 20, paddingHorizontal: 18, paddingVertical: 7,
    gap: 6, marginBottom: 12,
  },
  rankBadgeText: { fontSize: 16, fontWeight: 'bold', color: colors.primary },
  name: { fontSize: 22, fontWeight: 'bold', color: colors.textPrimary, marginBottom: 4 },
  ptsText: { fontSize: 15, color: colors.textSecondary, marginBottom: 10 },
  seguidoresText: { fontSize: 13, color: colors.textSecondary, marginTop: -6, marginBottom: 10 },
  emptyState: { alignItems: 'center', marginTop: 32, gap: 10, width: '100%' },
  emptyText: { fontSize: 14, color: colors.textSecondary },

  // NUEVO: calificaciones
  califRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap', justifyContent: 'center' },
  califChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5,
  },
  califValor: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  califTexto: { fontSize: 12, color: colors.textSecondary },

  // Amistad
  amistadRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 20, minHeight: 38 },
  amistadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: colors.textPrimary, borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 8,
  },
  amistadBtnAmigos: { borderColor: colors.border, backgroundColor: colors.surface },
  amistadBtnFilled: { backgroundColor: colors.accent, borderColor: colors.accent },
  amistadBtnText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  amistadBtnTextFilled: { fontSize: 14, fontWeight: '700', color: colors.primary },
  amistadRecibida: {
    width: '100%', alignItems: 'center',
    backgroundColor: colors.accentLight, borderRadius: 16,
    paddingTop: 14, paddingHorizontal: 14, marginBottom: 20,
  },
  amistadRecibidaText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary, marginBottom: 10, textAlign: 'center' },

  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1, borderBottomColor: colors.border,
    width: '100%',
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 14, position: 'relative' },
  tabText: { fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  tabTextActive: { color: colors.textPrimary, fontWeight: '600' },
  tabIndicator: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 3, backgroundColor: colors.accent, borderRadius: 2,
  },
  tabContent: { width: '100%', paddingTop: 16 },
  statCardsRow: { flexDirection: 'row', marginBottom: 12 },
  statCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
  bigNum: { fontSize: 36, fontWeight: 'bold', color: colors.textPrimary },
  statCardLabel: { fontSize: 14, color: colors.textSecondary },
  nivelPts: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  statRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.surface, borderRadius: 14, padding: 16,
    marginBottom: 10, width: '100%',
  },
  statRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 0 },
  statRowLabel: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  // El valor ocupa el espacio que queda y, si es largo (varios deportes, nombre del club), baja de línea
  statRowValue: { flex: 1, marginLeft: 12, textAlign: 'right', fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  nombreFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sobreMiCard: {
    backgroundColor: colors.surface, borderRadius: 14, padding: 16,
    marginTop: 10, width: '100%',
  },
  sobreMiTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 8 },
  sobreMiText: { fontSize: 14, color: colors.textSecondary, lineHeight: 21 },

  retarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.accent,
    borderRadius: 30,
    paddingVertical: 18,
    width: '100%',
    marginTop: 24,
  },
  retarBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  secondaryBtn: {
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.textPrimary,
    borderRadius: 30, paddingVertical: 16,
    width: '100%', marginTop: 12,
  },
  secondaryBtnText: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
});