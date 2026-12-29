import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Image, KeyboardAvoidingView,
  Platform, Alert, ImageBackground, ActivityIndicator,
  Modal, FlatList,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';   // CORREGIDO: respeta barra de estado y botones de Android
import { elegirUnaImagen } from '../../utils/elegirImagen';   // NUEVO (07): cámara o galería
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../constants';
import { PrimaryButton } from '../../components/common';
import { CircularCropModal } from '../../components/CircularCropModal';
import { usuarioService } from '../../services/usuarioService';
import api from '../../services/api';
import { SelectorClub } from '../../components/SelectorClub';
import { uploadImage } from '../../services/imagenService';
import { MANOS_DOMINANTES } from '../../constants/maestro';   // NUEVO (036)
import { getAvatarSource } from '../../utils/avatars';

const DIAS  = Array.from({ length: 31 }, (_, i) => String(i + 1));
const currentYear = new Date().getFullYear();
const AÑOS  = Array.from({ length: 83 }, (_, i) => String(currentYear - 18 - i));   // mínimo 18 años

// ─── Underline field ──────────────────────────────────────────────────────────
function UnderlineField({ label, value, onChangeText, placeholder, keyboardType = 'default', multiline }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {multiline ? (
        <TextInput
          style={styles.logrosInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          multiline
          textAlignVertical="top"
        />
      ) : (
        <TextInput
          style={styles.fieldInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          keyboardType={keyboardType}
        />
      )}
    </View>
  );
}

// ─── Selector (día / mes / año) ───────────────────────────────────────────────
// CORREGIDO: antes la lista se abría flotando sobre el formulario y en Android no
// recibía los toques ni el desplazamiento. Ahora se abre en una ventana desde abajo.
const ALTO_OPCION = 48;

function DropdownField({ label, value, options, onSelect, flex }) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const idx = Math.max(options.indexOf(value), 0);
  return (
    <View style={[styles.fieldGroup, { flex }]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={[styles.dropdownValue, !value && { color: colors.textSecondary }]} numberOfLines={1}>
          {value || label}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.selectorFondo} activeOpacity={1} onPress={() => setOpen(false)} />
        <View style={[styles.selectorHoja, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.selectorCabecera}>
            <Text style={styles.selectorTitulo}>{label}</Text>
            <TouchableOpacity onPress={() => setOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={options}
            keyExtractor={(opt) => String(opt)}
            initialScrollIndex={idx > 2 ? idx - 2 : 0}
            getItemLayout={(_, i) => ({ length: ALTO_OPCION, offset: ALTO_OPCION * i, index: i })}
            style={{ maxHeight: ALTO_OPCION * 6 }}
            renderItem={({ item: opt }) => (
              <TouchableOpacity
                style={[styles.selectorItem, value === opt && styles.selectorItemSel]}
                onPress={() => { onSelect(opt); setOpen(false); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.dropdownItemText, value === opt && { color: colors.accent, fontWeight: '700' }]}>
                  {opt}
                </Text>
                {value === opt && <Ionicons name="checkmark" size={18} color={colors.accent} />}
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

// APP-AVO-063: género obligatorio, solo Hombre / Mujer
const GENEROS_CODIGOS = [
  { codigo: 'GENERO_MASCULINO', clave: 'registro.opciones.masculino' },
  { codigo: 'GENERO_FEMENINO',  clave: 'registro.opciones.femenino' },
];

function GeneroSelector({ selected, onSelect }) {
  const { t } = useTranslation();
  return (
    <View style={styles.manoRow}>
      {GENEROS_CODIGOS.map(({ codigo, clave }) => (
        <TouchableOpacity
          key={codigo}
          style={[styles.manoChip, selected === codigo && styles.manoChipSel]}
          onPress={() => onSelect(codigo)}
          activeOpacity={0.8}
        >
          <Text style={[styles.manoChipText, selected === codigo && styles.manoChipTextSel]}>
            {t(clave)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// NUEVO (036): selector de mano dominante (Diestro / Zurdo / Ambidiestro)
function ManoDominanteSelector({ selected, onSelect }) {
  const { t } = useTranslation();
  return (
    <View style={styles.manoRow}>
      {MANOS_DOMINANTES.map((codigo) => (
        <TouchableOpacity
          key={codigo}
          style={[styles.manoChip, selected === codigo && styles.manoChipSel]}
          onPress={() => onSelect(codigo)}
          activeOpacity={0.8}
        >
          <Text style={[styles.manoChipText, selected === codigo && styles.manoChipTextSel]}>
            {t(`mano.${codigo}`)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Pantalla principal ────────────────────────────────────────────────────────
export function EditProfileScreen({ navigation, route }) {
  const { t } = useTranslation();   // NUEVO: idiomas
  const MESES = t('fechas.meses', { returnObjects: true });
  const initial = route.params?.profile ?? {};
  const parts = (initial.nombre ?? '').split(' ');
  // NUEVO: fecha guardada 'AAAA-MM-DD' -> día / mes / año de los selectores
  const [fy, fm, fd] = (initial.fechaNacimiento ?? '').split('-');

  const [nombre,    setNombre]    = useState(initial.nombrePila ?? parts[0] ?? '');
  const [apellidos, setApellidos] = useState(initial.apellidos ?? parts.slice(1).join(' '));
  const [telefono,  setTelefono]  = useState(initial.telefono ?? '');
  const [sobreMi,   setSobreMi]   = useState(initial.sobreMi ?? '');

  const [dia,  setDia]  = useState(fd ? String(Number(fd)) : '');
  const [mes,  setMes]  = useState(fm && Array.isArray(MESES) ? (MESES[Number(fm) - 1] ?? '') : '');
  const [año,  setAño]  = useState(fy ?? '');

  const [avatarUri,   setAvatarUri]   = useState(initial.avatar ?? null);
  const [rawUri,      setRawUri]      = useState(null);
  const [cropParams,  setCropParams]  = useState(null);
  const [fotoCambiada, setFotoCambiada] = useState(false);   // CORREGIDO: solo se sube si eligió una foto nueva
  const [saving,      setSaving]      = useState(false);
  const [mano,        setMano]        = useState(initial.manoDominante ?? null);   // NUEVO (036)
  const [genero,      setGenero]      = useState(initial.genero ?? null);          // APP-AVO-063
  // APP-AVO-065: club al que pertenece (opcional)
  const [club, setClub] = useState(initial.idClub ? { id: initial.idClub, nombre: initial.club ?? '' } : null);

  // APP-AVO-075: deportes que practica (hasta 3). Se cargan con los deportes que ya eligió.
  const [deportes,     setDeportes]     = useState([]);       // todos los deportes del catálogo
  const [deportesSel,  setDeportesSel]  = useState([]);       // ids elegidos
  const [deportesIni,  setDeportesIni]  = useState([]);
  useEffect(() => {
    api.get('/api/Usuario/deportes-disponibles')
      .then(res => {
        const lista = Array.isArray(res) ? res : [];
        const ids = lista.filter(x => Number(x.elegido) === 1).map(x => Number(x.id_deporte));
        setDeportes(lista);
        setDeportesSel(ids);
        setDeportesIni(ids);
      })
      .catch(() => {});
  }, []);

  function alternarDeporte(id) {
    setDeportesSel(actuales => {
      if (actuales.includes(id)) return actuales.filter(x => x !== id);
      if (actuales.length >= 3) return actuales;
      return [...actuales, id];
    });
  }

  async function pickImage() {
    // NUEVO (07): tomar la foto con la cámara o elegirla de la galería
    const uri = await elegirUnaImagen(t('imagen.tituloPerfil'));
    if (uri) setRawUri(uri);
  }

  async function handleGuardar() {
    // NUEVO: validaciones antes de enviar
    if (!nombre.trim() || !apellidos.trim()) {
      Alert.alert(t('comun.error'), t('editarPerfil.errorNombre'));
      return;
    }
    if (!genero) {   // APP-AVO-063: el género es obligatorio
      Alert.alert(t('comun.error'), t('registro.errores.generoMensaje'));
      return;
    }
    if (deportes.length && deportesSel.length === 0) {   // APP-AVO-075: al menos un deporte
      Alert.alert(t('comun.error'), t('editarPerfil.deportesMinimo'));
      return;
    }
    const algunaFecha = dia || mes || año;
    const fechaCompleta = dia && mes && año;
    if (algunaFecha && !fechaCompleta) {
      Alert.alert(t('comun.error'), t('editarPerfil.errorFechaIncompleta'));
      return;
    }
    let fechaNacimiento = null;
    if (fechaCompleta) {
      const m = (Array.isArray(MESES) ? MESES.indexOf(mes) : -1) + 1;
      const fecha = new Date(Number(año), m - 1, Number(dia));
      if (m < 1 || fecha.getMonth() !== m - 1) {   // ej. 31 de febrero
        Alert.alert(t('comun.error'), t('editarPerfil.errorFechaInvalida'));
        return;
      }
      fechaNacimiento = `${año}-${String(m).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }

    setSaving(true);
    try {
      // NUEVO: nombre, apellidos, celular, fecha de nacimiento y sobre mí
      await usuarioService.actualizarPerfil({ nombre, apellidos, telefono, fechaNacimiento, sobreMi });

      // CORREGIDO: antes un avatar de la app ('avatar_masculino_2') se tomaba como foto nueva
      // y fallaba al subirlo; ahora solo se sube si el usuario eligió una foto.
      const isNewPhoto = fotoCambiada && avatarUri;
      if (isNewPhoto) {
        const url = await uploadImage(avatarUri, cropParams);
        await usuarioService.actualizarFoto(url);
        setAvatarUri(url);
      }
      // APP-AVO-075: deportes que practica (solo si cambiaron)
      const cambiaron = deportesSel.length !== deportesIni.length || deportesSel.some(id => !deportesIni.includes(id));
      if (deportes.length && cambiaron) {
        await usuarioService.guardarDeportes(deportesSel);
      }
      // APP-AVO-065: club (solo si cambió)
      if ((club?.id ?? null) !== (initial.idClub ?? null)) {
        await usuarioService.actualizarClub(club?.id ?? null);
      }
      // APP-AVO-063: género (solo si cambió)
      if (genero && genero !== (initial.genero ?? null)) {
        await usuarioService.actualizarGenero(genero);
      }
      // NUEVO (036): mano dominante
      if (mano && mano !== (initial.manoDominante ?? null)) {
        await usuarioService.actualizarManoDominante(mano);
      }
      Alert.alert(t('editarPerfil.actualizado'), t('editarPerfil.actualizadoMensaje'), [
        { text: t('editarPerfil.ok'), onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert(t('comun.error'), e?.message || t('editarPerfil.errorGuardar'));
    } finally {
      setSaving(false);
    }
  }


  return (
    <SafeAreaView style={styles.safe}>
      <CircularCropModal
        visible={!!rawUri}
        imageUri={rawUri}
        onCancel={() => setRawUri(null)}
        onCrop={(uri, params) => { setAvatarUri(uri); setCropParams(params); setRawUri(null); setFotoCambiada(true); }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('editarPerfil.titulo')}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarWrap}>
              <View style={[styles.avatar, { overflow: 'hidden' }]}>
                {avatarUri && (() => {
                  const PREVIEW = 100;
                  const cp = cropParams;
                  if (cp?.naturalW) {
                    const s = PREVIEW / cp.w;
                    return (
                      <Image
                        source={{ uri: avatarUri }}
                        style={{
                          position: 'absolute',
                          width: cp.naturalW * s,
                          height: cp.naturalH * s,
                          left: -cp.x * s,
                          top: -cp.y * s,
                        }}
                      />
                    );
                  }
                  return <Image source={fotoCambiada ? { uri: avatarUri } : getAvatarSource(avatarUri)} style={styles.avatar} />;
                })()}
              </View>
              <TouchableOpacity style={styles.cameraBtn} onPress={pickImage}>
                <Ionicons name="camera" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.cambiarFotoText}>{t('editarPerfil.cambiarFoto')}</Text>
          </View>

          {/* Información personal */}
          <Text style={styles.sectionTitle}>{t('editarPerfil.infoPersonal')}</Text>

          <UnderlineField label={t('editarPerfil.nombre')}    value={nombre}    onChangeText={setNombre}    placeholder="Juan Pablo" />
          <UnderlineField label={t('editarPerfil.apellidos')} value={apellidos} onChangeText={setApellidos} placeholder="Varillas" />
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('editarPerfil.celular')}</Text>
            <View style={[styles.halfRow, { gap: 8 }]}>
              <View style={{ width: 80 }}>
                <View style={styles.dropdownTrigger}>
                  <Text style={styles.dropdownValue}>PE</Text>
                  <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                {/* CORREGIDO: sin autocompletado de Google, para poder borrar o cambiar el número */}
                <View style={styles.telefonoFila}>
                  <TextInput
                    style={[styles.fieldInput, { flex: 1, borderBottomWidth: 0 }]}
                    value={telefono}
                    onChangeText={(v) => setTelefono(v.replace(/[^0-9+ ]/g, ''))}
                    placeholder="967753444"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="phone-pad"
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    maxLength={15}
                  />
                  {telefono ? (
                    <TouchableOpacity onPress={() => setTelefono('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
          </View>

          {/* APP-AVO-063: Género (obligatorio) */}
          <Text style={styles.sectionTitle}>{t('registro.genero')}</Text>
          <GeneroSelector selected={genero} onSelect={setGenero} />

          {/* APP-AVO-075: Deportes que practica (hasta 3) */}
          {deportes.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>{t('editarPerfil.deportes')}</Text>
              <View style={styles.manoRow}>
                {deportes.map(d => {
                  const id = Number(d.id_deporte);
                  const activo = deportesSel.includes(id);
                  const clave = { DEPORTE_FRONTON: 'deportes.fronton', DEPORTE_TENIS: 'deportes.tenis', DEPORTE_PADEL: 'deportes.padel' }[d.codigo];
                  return (
                    <TouchableOpacity
                      key={id}
                      style={[styles.manoChip, activo && styles.manoChipSel]}
                      onPress={() => alternarDeporte(id)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.manoChipText, activo && styles.manoChipTextSel]}>
                        {clave ? t(clave) : d.nombre}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.fieldLabel, { marginBottom: 16 }]}>{t('editarPerfil.deportesHint')}</Text>
            </>
          )}

          {/* APP-AVO-065: Club al que pertenezco (opcional) */}
          <SelectorClub value={club} onChange={setClub} />

          {/* Fecha de nacimiento */}
          <Text style={styles.fieldLabel}>{t('editarPerfil.fechaNacimiento')}</Text>
          <View style={[styles.halfRow, { gap: 12, marginBottom: 16 }]}>
            <DropdownField label={t('editarPerfil.dia')}  value={dia}  options={DIAS}   onSelect={setDia}  flex={1} />
            <DropdownField label={t('editarPerfil.mes')}  value={mes}  options={Array.isArray(MESES) ? MESES : []}  onSelect={setMes}  flex={2} />
            <DropdownField label={t('editarPerfil.anio')} value={año}  options={AÑOS}   onSelect={setAño}  flex={1.5} />
          </View>

          {/* NUEVO (036): Mano dominante */}
          <Text style={styles.sectionTitle}>{t('mano.titulo')}</Text>
          <ManoDominanteSelector selected={mano} onSelect={setMano} />

          {/* Sobre mí */}
          <Text style={styles.sectionTitle}>{t('editarPerfil.sobreMi')}</Text>
          <UnderlineField
            label={t('editarPerfil.cuentanos')}
            value={sobreMi}
            onChangeText={setSobreMi}
            placeholder={t('editarPerfil.escribeAlgo')}
            multiline
          />

          <View style={{ marginTop: 12 }}>
            <PrimaryButton title={t('editarPerfil.guardar')} onPress={handleGuardar} disabled={saving} loading={saving} />
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  content: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },

  // Avatar
  avatarSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 10,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#ccc',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  cambiarFotoText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
  },

  // NUEVO (036): mano dominante
  manoRow: { flexDirection: 'row', gap: 10, marginBottom: 20, marginTop: 4 },
  manoChip: {
    flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 24,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background,
  },
  manoChipSel: { backgroundColor: colors.accent, borderColor: colors.accent },
  manoChipText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  manoChipTextSel: { color: colors.primary, fontWeight: '700' },

  // Section title
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 8,
    marginTop: 8,
  },

  // Underline input
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  fieldInput: {
    fontSize: 15,
    color: colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C1C',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  logrosInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    minHeight: 110,
    fontSize: 15,
    color: colors.textPrimary,
    marginTop: 4,
  },

  // Dropdown
  halfRow: {
    flexDirection: 'row',
    overflow: 'visible',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C1C',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
  },
  dropdownList: {
    position: 'absolute',
    top: 58,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 1000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  telefonoFila: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderBottomWidth: 1, borderBottomColor: '#1C1C1C',
  },
  selectorFondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  selectorHoja: {
    backgroundColor: colors.background, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingHorizontal: 20, paddingTop: 16,
  },
  selectorCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  selectorTitulo: { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  selectorItem: {
    height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, borderRadius: 12,
  },
  selectorItemSel: { backgroundColor: colors.surface },
  dropdownItemText: {
    fontSize: 15,
    color: colors.textPrimary,
  },

  // Sport grid
  sportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
    marginBottom: 24,
  },
  sportCard: {
    width: '47.5%',
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
  },
  sportCardSelected: {
    borderWidth: 3,
    borderColor: colors.accent,
  },
  sportCardImage: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  sportOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.38)',
    borderRadius: 13,
  },
  sportCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sportLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
});