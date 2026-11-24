import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  TextInput,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Modal,
  Switch,
  RefreshControl,
  KeyboardAvoidingView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getAllGuidesAdmin,
  createGuide,
  updateGuide,
  deleteGuide,
} from '../../api/adminApi';
import { LOCAL_GUIDES } from '../firstAid/GuidesListScreen';

// Must match the baseURL in src/api/axiosConfig.js.
// Testing on a phone with your computer: use http://YOUR_IP:5000/api instead.
const API_BASE = 'https://medifirst-production.up.railway.app/api';

const RED = '#e74c3c';
const ADMIN_HEADER = '#0f172a';
const BORDER = '#e2e8f0';
const TEXT = '#2e261a';
const MUTED = '#7a7a7a';

// ── Categories ───────────────────────────────────────────────────────────────

const CATEGORY_LABELS = {
  cpr: 'CPR',
  choking: 'Choking',
  burns: 'Burns',
  bleeding: 'Bleeding',
  fractures: 'Fractures',
  heatstroke: 'Heat Stroke',
  poisoning: 'Poisoning',
  seizures: 'Seizure',
  stroke: 'Stroke',
  'allergic-reaction': 'Allergy',
  general: 'General',
};

const CATEGORY_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  heatstroke: 'thermometer',
  poisoning: 'skull',
  seizures: 'pulse',
  stroke: 'medkit',
  'allergic-reaction': 'alert-circle',
  general: 'medkit',
};

// Maps older names to the IDs used everywhere else.
const normalizeCategory = (c = '') => {
  const v = String(c).toLowerCase().trim();
  if (v === 'seizure') return 'seizures';
  if (v === 'heat_stroke') return 'heatstroke';
  return v;
};

// "Snake Bite" -> "snake-bite"
const slugCategory = (v = '') =>
  String(v).toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

const labelFor = (id) =>
  CATEGORY_LABELS[id] ||
  String(id || '').replace(/[-_]/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

// ── Helpers ──────────────────────────────────────────────────────────────────

// Built-in guides live in the app, not on the server, so they can't be saved or deleted here.
const isBuiltIn = (id) => String(id || '').startsWith('local_');

const isRemoteUrl = (uri) => /^https?:\/\//.test(String(uri || ''));

// Uploads a phone photo and returns its public URL.
const uploadImage = async (uri) => {
  const token = await AsyncStorage.getItem('token');

  const form = new FormData();
  form.append('image', {
    uri,
    name: `guide_${Date.now()}.jpg`,
    type: 'image/jpeg',
  });

  const res = await fetch(`${API_BASE}/first-aid/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok || !data.url) {
    throw new Error(data.message || `Image upload failed (HTTP ${res.status}).`);
  }
  return data.url;
};

// Keeps existing URLs, uploads phone photos, and returns '' when empty.
const resolveImage = async (uri) => {
  if (!uri) return '';
  if (isRemoteUrl(uri)) return uri;
  return uploadImage(uri);
};

// Steps come from either the new format or the older CPR format.
const getSteps = (guide) =>
  guide?.steps?.length ? guide.steps : guide?.cprModes?.adult?.steps || [];

const SEVERITY_LEVELS = ['critical', 'high', 'medium', 'low'];

const SEVERITY_CONFIG = {
  critical: { text: '#dc2626' },
  high: { text: '#ea580c' },
  medium: { text: '#d97706' },
  low: { text: '#16a34a' },
};

const EMPTY_STEP = { stepNumber: 1, title: '', description: '', image: '' };

// ════════════════════════════════════════════════════════════════════════════

export default function AdminContentScreen({ navigation, route }) {
  const initialGuides =
    route.params?.guides && route.params.guides.length > 0
      ? route.params.guides
      : LOCAL_GUIDES;

  const [guides, setGuides] = useState(initialGuides);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Add / edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [catInputOpen, setCatInputOpen] = useState(false);
  const [catInput, setCatInput] = useState('');
  const [formSeverity, setFormSeverity] = useState('medium');
  const [formSteps, setFormSteps] = useState([{ ...EMPTY_STEP }]);
  const [formOffline, setFormOffline] = useState(true);

  // Preview modal
  const [previewGuide, setPreviewGuide] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);

  const fetchGuides = useCallback(async () => {
    try {
      const data = await getAllGuidesAdmin();
      if (data?.guides && data.guides.length > 0) {
        setGuides(data.guides);
      } else {
        setGuides(LOCAL_GUIDES);
      }
    } catch {
      setGuides((prev) => (prev && prev.length > 0 ? prev : LOCAL_GUIDES));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchGuides();
  }, [fetchGuides]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchGuides();
  };

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('AdminHome');
  };

  // ── Category input ────────────────────────────────────────────────────────

  const saveCategoryInput = () => {
    const slug = slugCategory(catInput);
    if (!slug) return Alert.alert('Missing Field', 'Type a category name.');
    setFormCategory(slug);
    setCatInput('');
    setCatInputOpen(false);
  };

  const cancelCategoryInput = () => {
    setCatInput('');
    setCatInputOpen(false);
  };

  // ── Open modals ───────────────────────────────────────────────────────────

  const openAddModal = () => {
    setIsEditing(false);
    setEditId(null);
    setFormTitle('');
    setFormCategory('');
    setCatInputOpen(false);
    setCatInput('');
    setFormSeverity('medium');
    setFormSteps([{ ...EMPTY_STEP }]);
    setFormOffline(true);
    setModalVisible(true);
  };

  const openEditModal = (guide) => {
    if (isBuiltIn(guide._id)) {
      return Alert.alert('Built-in Guide', 'This guide is part of the app and cannot be edited here.');
    }
    setIsEditing(true);
    setEditId(guide._id);
    setFormTitle(guide.title || '');
    setFormCategory(normalizeCategory(guide.category));
    setCatInputOpen(false);
    setCatInput('');
    setFormSeverity(guide.severity || 'medium');

    const source = getSteps(guide);
    setFormSteps(
      source.length > 0
        ? source.map((st, idx) => ({
            stepNumber: st.stepNumber || idx + 1,
            title: st.title || `Step ${idx + 1}`,
            description: st.description || '',
            image: st.image || st.imageUrl || '',
          }))
        : [{ ...EMPTY_STEP }]
    );
    setFormOffline(guide.isOfflineAvailable !== false);
    setModalVisible(true);
  };

  // ── Images ────────────────────────────────────────────────────────────────

  const pickStepImage = async (index) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.length) {
        updateStepField(index, 'image', result.assets[0].uri);
      }
    } catch {
      Alert.alert('Error', 'Failed to pick image from library.');
    }
  };

  // ── Steps ─────────────────────────────────────────────────────────────────

  const addStepRow = () => {
    setFormSteps((prev) => [
      ...prev,
      { stepNumber: prev.length + 1, title: '', description: '', image: '' },
    ]);
  };

  const removeStepRow = (index) => {
    if (formSteps.length <= 1) {
      return Alert.alert('Notice', 'At least one step is required.');
    }
    setFormSteps(
      formSteps
        .filter((_, i) => i !== index)
        .map((st, idx) => ({ ...st, stepNumber: idx + 1 }))
    );
  };

  const updateStepField = (index, field, value) => {
    setFormSteps((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  // ── Save ──────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    const title = formTitle.trim();
    const category = formCategory;

    if (!title) {
      return Alert.alert('Missing Field', 'Please enter a guide title.');
    }
    if (!category) {
      return Alert.alert('Missing Field', 'Please add a category.');
    }

    const cleanedSteps = formSteps.filter(
      (st) => st.title.trim() || st.description.trim() || st.image
    );
    if (cleanedSteps.length === 0) {
      return Alert.alert('Missing Step', 'Please add at least one step.');
    }

    try {
      setSaving(true);

      // Upload each step photo first, then save the guide with their URLs.
      const steps = [];
      for (let i = 0; i < cleanedSteps.length; i++) {
        const st = cleanedSteps[i];
        const imageUrl = await resolveImage(st.image);
        steps.push({
          stepNumber: i + 1,
          title: st.title.trim() || `Step ${i + 1}`,
          description: st.description.trim(),
          image: imageUrl,
        });
      }

      // The guide's short description is the first step's description (or the title).
      const description = steps.map((st) => st.description).find((d) => d) || title;

      const payload = {
        title,
        category,
        severity: formSeverity,
        description,
        steps,
        isOfflineAvailable: formOffline,
      };

      if (isEditing) {
        await updateGuide(editId, payload);
        Alert.alert('Saved', `"${title}" was updated.`);
      } else {
        await createGuide(payload);
        Alert.alert('Published', `"${title}" was published.`);
      }

      setModalVisible(false);
      await fetchGuides();
    } catch (e) {
      Alert.alert(
        'Not Saved',
        e?.response?.data?.message ||
          e?.message ||
          'The server did not save this guide. Check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────

  const handleDelete = (guide) => {
    if (isBuiltIn(guide._id)) {
      return Alert.alert('Built-in Guide', 'This guide is part of the app and cannot be deleted here.');
    }
    Alert.alert('Delete Guide', `Delete "${guide.title}"? Users will no longer see it.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteGuide(guide._id);
            setGuides((prev) => prev.filter((g) => g._id !== guide._id));
            if (previewGuide?._id === guide._id) setPreviewVisible(false);
          } catch (e) {
            Alert.alert(
              'Not Deleted',
              e?.response?.data?.message || 'The server did not delete this guide. It is still published.'
            );
          }
        },
      },
    ]);
  };

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guides
      .filter((g) => {
        if (!q) return true;
        const cat = normalizeCategory(g.category);
        return (
          (g.title || '').toLowerCase().includes(q) ||
          (g.description || '').toLowerCase().includes(q) ||
          cat.includes(q)
        );
      })
      .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  }, [guides, search]);

  // ── Card ──────────────────────────────────────────────────────────────────

  const renderGuide = ({ item }) => {
    const iconName = CATEGORY_ICONS[normalizeCategory(item.category)] || 'medical';
    const builtIn = isBuiltIn(item._id);

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => {
          setPreviewGuide(item);
          setPreviewVisible(true);
        }}
        activeOpacity={0.75}
      >
        <View style={s.cardRow}>
          <View style={s.guideIconWrap}>
            <Ionicons name={iconName} size={22} color={RED} />
          </View>
          <View style={s.cardBody}>
            <View style={s.cardHeader}>
              <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={s.severityText}>{(item.severity || 'info').toUpperCase()}</Text>
            </View>
            <Text style={s.cardDesc} numberOfLines={2}>{item.description}</Text>
            <View style={s.cardFooter}>
              <Text style={s.stepsText}>{labelFor(normalizeCategory(item.category))}</Text>
              {builtIn && (
                <View style={s.builtInTag}>
                  <Text style={s.builtInTagTxt}>APP</Text>
                </View>
              )}
            </View>

            <View style={s.actionRow}>
              <TouchableOpacity onPress={() => openEditModal(item)} activeOpacity={0.6}>
                <Text style={[s.actionTxt, builtIn && s.actionTxtDisabled]}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item)} activeOpacity={0.6}>
                <Text style={[s.actionTxt, builtIn && s.actionTxtDisabled]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} translucent={false} />

      {/* ══ HEADER (title on the left, next to the back arrow) ══ */}
      <SafeAreaView style={s.appHeader} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrInner}>
          <TouchableOpacity onPress={goBack} style={s.backBtn} hitSlop={10} activeOpacity={0.8}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.hdrTitle}>First Aid Guides</Text>
        </View>
      </SafeAreaView>

      {/* ══ ADD + SEARCH + CATEGORY TEXT ══ */}
      <View style={s.topSection}>
        <View style={s.addRow}>
          <TouchableOpacity onPress={openAddModal} activeOpacity={0.7}>
            <Text style={s.addTxt}>+ Add</Text>
          </TouchableOpacity>
        </View>

        <View style={[s.searchBar, searchFocused && s.searchBarFocused]}>
          <Ionicons name="search" size={16} color="#999" />
          <TextInput
            style={s.searchInput}
            placeholder="Search guides"
            placeholderTextColor="#999"
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={s.allCatTxt}>All Categories</Text>
      </View>

      {/* ══ LIST ══ */}
      {loading ? (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={RED} />
          <Text style={s.loadingText}>Loading First Aid Guides...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredGuides}
          keyExtractor={(item, idx) => String(item._id || idx)}
          renderItem={renderGuide}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RED} />}
          ListEmptyComponent={
            <View style={s.emptyBox}>
              <Ionicons name="search-outline" size={42} color="#ccc" />
              <Text style={s.emptyTitle}>No Guides Found</Text>
              <Text style={s.emptySub}>
                {search.trim() ? `No results matching "${search}"` : 'Tap + Add to create a guide.'}
              </Text>
            </View>
          }
        />
      )}

      {/* ══ ADD / EDIT MODAL ══ */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} />
          <View style={s.modalHeader}>
            <Text style={s.modalHeaderTitle}>{isEditing ? 'Edit First-Aid Guide' : 'Add New First-Aid Guide'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={s.modalCloseBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={s.modalForm} keyboardShouldPersistTaps="handled">
              <Text style={s.formLabel}>Guide Title</Text>
              <TextInput style={s.formInput} value={formTitle} onChangeText={setFormTitle} />

              {/* Category: "+ Add category" text, then the name box with Cancel and OK */}
              <View style={s.catHeaderRow}>
                <Text style={s.formLabel}>Category</Text>
                {!catInputOpen && (
                  <TouchableOpacity onPress={() => setCatInputOpen(true)} activeOpacity={0.7}>
                    <Text style={s.addCatTxt}>+ Add category</Text>
                  </TouchableOpacity>
                )}
              </View>

              {formCategory ? (
                <View style={s.selectedCatBox}>
                  <Text style={s.selectedCatTxt}>{labelFor(formCategory)}</Text>
                  <TouchableOpacity onPress={() => setFormCategory('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={16} color={MUTED} />
                  </TouchableOpacity>
                </View>
              ) : null}

              {catInputOpen && (
                <View>
                  <TextInput
                    style={s.formInput}
                    placeholder="Add category name"
                    placeholderTextColor="#94a3b8"
                    value={catInput}
                    onChangeText={setCatInput}
                    autoCapitalize="none"
                    autoFocus
                  />
                  <View style={s.catButtonRow}>
                    <TouchableOpacity style={s.catCancelBtn} onPress={cancelCategoryInput} activeOpacity={0.8}>
                      <Text style={s.catCancelTxt}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.catOkBtn} onPress={saveCategoryInput} activeOpacity={0.85}>
                      <Text style={s.catOkTxt}>OK</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Severity: plain buttons, no color */}
              <Text style={s.formLabel}>Severity Level</Text>
              <View style={s.segmentedRow}>
                {SEVERITY_LEVELS.map((sev) => {
                  const sel = formSeverity === sev;
                  return (
                    <TouchableOpacity
                      key={sev}
                      style={s.segBtn}
                      onPress={() => setFormSeverity(sev)}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.segBtnTxt, sel && s.segBtnTxtSel]}>{sev.toUpperCase()}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={s.switchRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={s.switchTitle}>Offline Available</Text>
                  <Text style={s.switchSub}>Save on the phone for use without internet</Text>
                </View>
                <Switch
                  value={formOffline}
                  onValueChange={setFormOffline}
                  trackColor={{ false: '#cbd5e1', true: '#27ae60' }}
                  thumbColor="#fff"
                />
              </View>

              {/* Steps header: "+ Add step" as plain red text, like "+ Add category" */}
              <View style={s.stepsHeaderRow}>
                <Text style={s.formLabel}>Steps</Text>
                <TouchableOpacity onPress={addStepRow} activeOpacity={0.7}>
                  <Text style={s.addStepTxt}>+ Add step</Text>
                </TouchableOpacity>
              </View>

              {formSteps.map((step, idx) => (
                <View key={idx} style={s.stepCard}>
                  <View style={s.stepCardHeader}>
                    <View style={s.stepNumberBadge}>
                      <Text style={s.stepNumberTxt}>{idx + 1}</Text>
                    </View>
                    <Text style={s.stepCardTitle}>Step {idx + 1}</Text>
                    {formSteps.length > 1 && (
                      <TouchableOpacity onPress={() => removeStepRow(idx)} style={s.stepRemoveBtn}>
                        <Ionicons name="trash-outline" size={16} color={RED} />
                      </TouchableOpacity>
                    )}
                  </View>

                  <TextInput
                    style={[s.formInput, { marginBottom: 6 }]}
                    placeholder="Step title"
                    placeholderTextColor="#94a3b8"
                    value={step.title}
                    onChangeText={(v) => updateStepField(idx, 'title', v)}
                  />
                  <TextInput
                    style={[s.formInput, s.textArea, { marginBottom: 6 }]}
                    placeholder="Description"
                    placeholderTextColor="#94a3b8"
                    value={step.description}
                    onChangeText={(v) => updateStepField(idx, 'description', v)}
                    multiline
                  />

                  <View style={s.imageRow}>
                    {step.image ? (
                      <View style={s.thumbWrap}>
                        <Image source={{ uri: step.image }} style={s.thumb} />
                        <TouchableOpacity onPress={() => updateStepField(idx, 'image', '')} style={s.thumbRemove}>
                          <Ionicons name="close" size={12} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    ) : null}
                    <TouchableOpacity style={s.stepImgBtn} onPress={() => pickStepImage(idx)} activeOpacity={0.8}>
                      <Ionicons name="image-outline" size={16} color="#334155" />
                      <Text style={s.stepImgBtnTxt}>{step.image ? 'Change Image' : 'Add Image'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              <View style={{ height: 20 }} />
            </ScrollView>
          </KeyboardAvoidingView>

          <View style={s.modalFooter}>
            <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)} activeOpacity={0.8}>
              <Text style={s.cancelBtnTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.saveBtn, saving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.saveBtnTxt}>{isEditing ? 'Save Changes' : 'Publish Guide'}</Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ══ PREVIEW MODAL ══ */}
      <Modal visible={previewVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPreviewVisible(false)}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} />
          <View style={s.modalHeader}>
            <Text style={s.modalHeaderTitle}>Guide Preview</Text>
            <TouchableOpacity onPress={() => setPreviewVisible(false)} style={s.modalCloseBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {previewGuide && (
            <ScrollView contentContainerStyle={s.previewContent}>
              <View style={s.previewCard}>
                <Text style={s.previewTitle}>{previewGuide.title}</Text>
                <View style={s.badgeRow}>
                  <View style={[s.badge, { backgroundColor: '#f1f5f9' }]}>
                    <Text style={[s.badgeTxt, { color: '#475569' }]}>
                      {labelFor(normalizeCategory(previewGuide.category)).toUpperCase()}
                    </Text>
                  </View>
                  <View style={[s.badge, { backgroundColor: '#f1f5f9' }]}>
                    <Text style={[s.badgeTxt, { color: SEVERITY_CONFIG[previewGuide.severity]?.text || '#475569' }]}>
                      {String(previewGuide.severity || 'MEDIUM').toUpperCase()} SEVERITY
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={s.previewSectionTitle}>Steps ({getSteps(previewGuide).length})</Text>

              {getSteps(previewGuide).map((st, i) => (
                <View key={i} style={s.previewStepCard}>
                  <View style={s.previewStepNum}>
                    <Text style={s.previewStepNumTxt}>{st.stepNumber || i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.previewStepTitle}>{st.title || `Step ${i + 1}`}</Text>
                    {(st.image || st.imageUrl) && isRemoteUrl(st.image || st.imageUrl) ? (
                      <Image source={{ uri: st.image || st.imageUrl }} style={s.previewStepImg} resizeMode="cover" />
                    ) : null}
                    {st.description ? <Text style={s.previewStepDesc}>{st.description}</Text> : null}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}

          {previewGuide && (
            <View style={s.modalFooter}>
              <TouchableOpacity
                style={[s.cancelBtn, { borderColor: RED }]}
                onPress={() => {
                  setPreviewVisible(false);
                  handleDelete(previewGuide);
                }}
                activeOpacity={0.8}
              >
                <Text style={[s.cancelBtnTxt, { color: RED }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.saveBtn}
                onPress={() => {
                  setPreviewVisible(false);
                  openEditModal(previewGuide);
                }}
                activeOpacity={0.85}
              >
                <Text style={s.saveBtnTxt}>Edit Guide</Text>
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { marginTop: 10, fontSize: 13, color: MUTED },

  // Header: title on the left, next to the back arrow
  appHeader: {
    backgroundColor: ADMIN_HEADER,
    paddingBottom: 14,
    paddingHorizontal: 12,
  },
  hdrInner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  hdrTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // Top section: + Add, search box, category text
  topSection: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  addRow: { alignItems: 'flex-end', marginBottom: 10 },
  addTxt: { fontSize: 14, fontWeight: '800', color: RED },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f5f6f8', borderWidth: 1, borderColor: BORDER, borderRadius: 10,
    paddingHorizontal: 12, height: 40,
  },
  searchBarFocused: { borderColor: '#cbd5e1' },
  searchInput: { flex: 1, fontSize: 13, color: TEXT, paddingVertical: 0 },
  allCatTxt: { fontSize: 12.5, fontWeight: '700', color: TEXT, marginTop: 8 },

  // List cards
  listContent: { padding: 16, paddingBottom: 30 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: BORDER,
    padding: 16, marginBottom: 12,
    shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  guideIconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  severityText: { fontSize: 10, fontWeight: '700', color: MUTED, letterSpacing: 0.6 },
  cardDesc: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepsText: { fontSize: 11, color: MUTED, fontWeight: '600' },
  builtInTag: { backgroundColor: '#e0e7ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  builtInTagTxt: { fontSize: 9, fontWeight: '800', color: '#3730a3' },

  // Edit / Delete: plain gray text
  actionRow: { flexDirection: 'row', gap: 20, marginTop: 12 },
  actionTxt: { fontSize: 13, fontWeight: '700', color: '#4b5563' },
  actionTxtDisabled: { color: '#cbd5e1' },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TEXT, marginTop: 10 },
  emptySub: { fontSize: 12, color: MUTED, textAlign: 'center', marginTop: 4 },

  // Modals
  modalRoot: { flex: 1, backgroundColor: '#f8fafc' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: ADMIN_HEADER, paddingHorizontal: 16, paddingVertical: 14,
  },
  modalHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  modalForm: { padding: 16 },
  formLabel: { fontSize: 12, fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  formInput: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 13.5, color: '#0f172a', marginBottom: 12,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },

  // Category
  catHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  addCatTxt: { fontSize: 13, fontWeight: '800', color: RED },
  selectedCatBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1',
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12,
  },
  selectedCatTxt: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  catButtonRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginBottom: 12 },
  catCancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff' },
  catCancelTxt: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  catOkBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: ADMIN_HEADER },
  catOkTxt: { fontSize: 13, fontWeight: '800', color: '#fff' },

  // Severity
  segmentedRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  segBtnTxt: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  segBtnTxtSel: { fontWeight: '900', color: '#0f172a' },

  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 16 },
  switchTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  switchSub: { fontSize: 11, color: '#64748b', marginTop: 2 },

  // Steps
  stepsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  addStepTxt: { fontSize: 13, fontWeight: '800', color: RED },
  stepCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 10 },
  stepCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  stepNumberBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: ADMIN_HEADER, justifyContent: 'center', alignItems: 'center' },
  stepNumberTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  stepCardTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', flex: 1 },
  stepRemoveBtn: { padding: 4 },

  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' },
  thumbWrap: { position: 'relative' },
  thumb: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#e2e8f0' },
  thumbRemove: { position: 'absolute', top: -6, right: -6, backgroundColor: RED, borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  stepImgBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  stepImgBtnTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },

  modalFooter: { flexDirection: 'row', padding: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: BORDER, gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  cancelBtnTxt: { fontSize: 13.5, fontWeight: '700', color: '#64748b' },
  saveBtn: { flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: ADMIN_HEADER, alignItems: 'center', justifyContent: 'center' },
  saveBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#fff' },

  // Preview
  previewContent: { padding: 16, paddingBottom: 40 },
  previewCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BORDER, marginBottom: 14 },
  previewTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  badgeTxt: { fontSize: 10, fontWeight: '800' },
  previewSectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  previewStepCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: BORDER, marginBottom: 10, gap: 12 },
  previewStepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: ADMIN_HEADER, justifyContent: 'center', alignItems: 'center' },
  previewStepNumTxt: { color: '#fff', fontSize: 13, fontWeight: '800' },
  previewStepTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  previewStepImg: { width: '100%', height: 150, borderRadius: 10, marginTop: 8, backgroundColor: '#e2e8f0' },
  previewStepDesc: { fontSize: 12.5, color: '#475569', marginTop: 6, lineHeight: 18 },
});