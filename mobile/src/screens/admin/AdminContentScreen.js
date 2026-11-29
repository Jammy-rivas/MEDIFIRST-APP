import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { API_BASE_URL } from '../../api/axiosConfig';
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
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getAllGuidesAdmin,
  createGuide,
  updateGuide,
  deleteGuide,
} from '../../api/adminApi';
import { LOCAL_GUIDES } from '../firstAid/GuidesListScreen';

const API_BASE = API_BASE_URL;

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
  seizures: 'Seizure',
  stroke: 'Stroke',
};

const CATEGORY_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  stroke: 'medkit',
};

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

// Turns a saved value into something <Image> can show.
const getImageSource = (img) => {
  if (!img) return null;
  if (typeof img === 'string') return { uri: img };
  return img;
};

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

  // Read as text first, so a non-JSON reply is shown clearly.
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `Upload went to ${API_BASE} and got HTTP ${res.status}: "${text.slice(0, 80)}". ` +
        'Check that API_BASE matches axiosConfig.js and that the backend is running.'
    );
  }

  if (!res.ok || !data.url) {
    throw new Error(data.message || `Image upload failed (HTTP ${res.status}).`);
  }
  return data.url;
};

// Keeps existing URLs, uploads phone photos, and returns '' when the image was removed.
const resolveImage = async (uri) => {
  if (!uri) return '';
  if (isRemoteUrl(uri)) return uri;
  return uploadImage(uri);
};

// The steps of a guide. CPR and Choking keep their steps inside "variants", so they return [] here.
const getSteps = (guide) => {
  if (!guide) return [];
  if (guide.steps?.length) return guide.steps;
  if (guide.cprModes?.adult?.steps?.length) return guide.cprModes.adult.steps;
  return [];
};

// First step of a guide, looking inside its options when it has them. Used for the list thumbnail.
const firstStepOf = (guide) => {
  const direct = getSteps(guide);
  if (direct.length) return direct[0];
  const firstVariant = guide?.variants?.[0];
  return firstVariant ? getSteps(firstVariant)[0] : null;
};

const stepImageOf = (st) => st?.image || st?.imageUrl || '';

const SEVERITY_LEVELS = ['critical', 'high', 'medium', 'low'];

// Steps have a title and a picture only. The description is not used.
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
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [catInputOpen, setCatInputOpen] = useState(false);
  const [catInput, setCatInput] = useState('');
  const [formSeverity, setFormSeverity] = useState('medium');
  const [formSteps, setFormSteps] = useState([{ ...EMPTY_STEP }]);
  const [formOffline, setFormOffline] = useState(true);

  // Preview modal
  const [previewGuide, setPreviewGuide] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewVariant, setPreviewVariant] = useState(null); // chosen CPR age group or choking type
  const [viewIndex, setViewIndex] = useState(null); // step open in the picture viewer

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

  // ── Open / close modals ───────────────────────────────────────────────────

  const openAddModal = () => {
    setIsEditing(false);
    setEditId(null);
    setFormTitle('');
    setFormDescription('');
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
    setFormDescription(guide.description || '');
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
            description: '',
            image: stepImageOf(st),
          }))
        : [{ ...EMPTY_STEP }]
    );
    setFormOffline(guide.isOfflineAvailable !== false);
    setModalVisible(true);
  };

  const closePreview = () => {
    setPreviewVisible(false);
    setPreviewVariant(null);
    setViewIndex(null);
  };

  const openPreview = (guide) => {
    setPreviewVariant(null);
    setViewIndex(null);
    setPreviewGuide(guide);
    setPreviewVisible(true);
  };

  // Back arrow in the preview: closes the viewer, then the option, then the preview.
  const previewBack = () => {
    if (viewIndex !== null) setViewIndex(null);
    else if (previewVariant) setPreviewVariant(null);
    else closePreview();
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

    // A step is kept when it has a title or a picture.
    const cleanedSteps = formSteps.filter((st) => st.title.trim() || st.image);
    if (cleanedSteps.length === 0) {
      return Alert.alert('Missing Step', 'Please add at least one step.');
    }

    try {
      setSaving(true);

      // Upload each new step photo first. Steps are saved with an empty description.
      const steps = [];
      for (let i = 0; i < cleanedSteps.length; i++) {
        const st = cleanedSteps[i];
        const imageUrl = await resolveImage(st.image);
        steps.push({
          stepNumber: i + 1,
          title: st.title.trim() || `Step ${i + 1}`,
          description: '',
          image: imageUrl,
        });
      }

      // The guide description is the "What is it?" text. If left empty, the title is used.
      const description = formDescription.trim() || title;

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
            if (previewGuide?._id === guide._id) closePreview();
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

  // ── List card (title + description, same as the user list) ────────────────

  const renderGuide = ({ item }) => {
    const iconName = CATEGORY_ICONS[normalizeCategory(item.category)] || 'medical';
    const builtIn = isBuiltIn(item._id);
    const thumb = getImageSource(stepImageOf(firstStepOf(item)));

    return (
      <TouchableOpacity style={s.card} onPress={() => openPreview(item)} activeOpacity={0.75}>
        <View style={s.cardRow}>
          {thumb ? (
            <Image source={thumb} style={s.cardThumb} />
          ) : (
            <View style={s.guideIconWrap}>
              <Ionicons name={iconName} size={22} color={RED} />
            </View>
          )}
          <View style={s.cardBody}>
            <View style={s.cardHeader}>
              <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={s.severityText}>{(item.severity || 'info').toUpperCase()}</Text>
            </View>
            <Text style={s.cardDesc} numberOfLines={2}>{item.description}</Text>

            {builtIn && (
              <View style={s.cardFooter}>
                <View style={s.builtInTag}>
                  <Text style={s.builtInTagTxt}>APP</Text>
                </View>
              </View>
            )}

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

  // ── Preview data ──────────────────────────────────────────────────────────

  const showOptions = !!previewGuide?.variants?.length && !previewVariant;
  const previewTitle = previewVariant?.title || previewGuide?.title || '';
  const previewDesc = previewVariant?.description || previewGuide?.description || '';
  const previewSteps = previewVariant
    ? getSteps(previewVariant)
    : getSteps(previewGuide);
  const viewStep = viewIndex !== null ? previewSteps[viewIndex] : null;
  const viewSrc = viewStep ? getImageSource(stepImageOf(viewStep)) : null;
  const canPrev = viewIndex !== null && viewIndex > 0;
  const canNext = viewIndex !== null && viewIndex < previewSteps.length - 1;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} translucent={false} />

      {/* ══ HEADER ══ */}
      <SafeAreaView style={s.appHeader} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrInner}>
          <TouchableOpacity onPress={goBack} style={s.backBtn} hitSlop={10} activeOpacity={0.8}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.hdrTitle}>First Aid Guides</Text>
        </View>
      </SafeAreaView>

      {/* ══ ADD + SEARCH ══ */}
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

        <Text style={s.allCatTxt}>All Guides ({filteredGuides.length})</Text>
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

              <Text style={s.formLabel}>Description (What is it?)</Text>
              <TextInput
                style={[s.formInput, s.textArea]}
                value={formDescription}
                onChangeText={setFormDescription}
                placeholder="Short explanation shown at the top of the guide"
                placeholderTextColor="#94a3b8"
                multiline
              />

              {/* Category */}
              <Text style={s.formLabel}>Category</Text>
              {!catInputOpen && !formCategory && (
                <TouchableOpacity style={s.formInput} onPress={() => setCatInputOpen(true)} activeOpacity={0.8}>
                  <Text style={{ color: '#94a3b8' }}>Select or add category...</Text>
                </TouchableOpacity>
              )}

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

              {/* Severity */}
              <Text style={s.formLabel}>Severity Level</Text>
              <View style={s.segmentedRow}>
                {SEVERITY_LEVELS.map((sev) => {
                  const sel = formSeverity === sev;
                  return (
                    <TouchableOpacity key={sev} style={s.segBtn} onPress={() => setFormSeverity(sev)} activeOpacity={0.8}>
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

              {/* Steps */}
              <View style={s.stepsHeaderRow}>
                <Text style={s.formLabel}>Steps</Text>
                <TouchableOpacity onPress={addStepRow} activeOpacity={0.7}>
                  <Text style={s.addStepTxt}>+ Add step</Text>
                </TouchableOpacity>
              </View>

              {formSteps.map((step, idx) => {
                const src = getImageSource(step.image);
                return (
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

                    {src ? <Image source={src} style={s.stepFormImg} resizeMode="contain" /> : null}

                    <View style={s.imgActions}>
                      <TouchableOpacity onPress={() => pickStepImage(idx)} activeOpacity={0.7}>
                        <Text style={s.imgAddTxt}>{step.image ? 'Change image' : '+ Add image'}</Text>
                      </TouchableOpacity>
                      {step.image ? (
                        <TouchableOpacity onPress={() => updateStepField(idx, 'image', '')} activeOpacity={0.7}>
                          <Text style={s.imgRemoveTxt}>Remove image</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                );
              })}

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

      {/* ══ PREVIEW MODAL (same layout as the user guide screen) ══ */}
      <Modal visible={previewVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={previewBack}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} />
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={previewBack} style={s.modalCloseBtn} hitSlop={10}>
              <Ionicons name="chevron-back" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={s.modalHeaderTitle} numberOfLines={1}>
              {viewIndex !== null ? `Step ${viewIndex + 1} of ${previewSteps.length}` : 'Guide Preview'}
            </Text>
            <View style={{ width: 32 }} />
          </View>

          {/* Guide page: description, then options or step titles */}
          {previewGuide && viewIndex === null && (
            <ScrollView contentContainerStyle={s.previewContent}>
              <View style={s.previewCard}>
                <Text style={s.previewTitle}>{previewTitle}</Text>
                <View style={s.badgeRow}>
                  <View style={s.grayBadge}>
                    <Text style={s.grayBadgeTxt}>
                      {labelFor(normalizeCategory(previewGuide.category)).toUpperCase()}
                    </Text>
                  </View>
                  <View style={s.grayBadge}>
                    <Text style={s.grayBadgeTxt}>
                      {String(previewGuide.severity || 'MEDIUM').toUpperCase()} SEVERITY
                    </Text>
                  </View>
                </View>
              </View>

              {!!previewDesc && (
                <View style={s.explainCard}>
                  <Text style={s.explainLabel}>What is it?</Text>
                  <Text style={s.explainText}>{previewDesc}</Text>
                </View>
              )}

              {showOptions ? (
                <>
                  <Text style={s.previewSectionTitle}>Choose an option</Text>
                  {previewGuide.variants.map((v) => (
                    <TouchableOpacity
                      key={v._id}
                      style={s.stepRow}
                      onPress={() => { setPreviewVariant(v); setViewIndex(null); }}
                      activeOpacity={0.7}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.stepRowTitle}>{v.variantLabel || v.title}</Text>
                        {v.ageNote ? <Text style={s.stepRowSub}>{v.ageNote}</Text> : null}
                      </View>
                      <Text style={s.stepCount}>{getSteps(v).length} steps</Text>
                      <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  ))}
                </>
              ) : (
                <>
                  <Text style={s.previewSectionTitle}>Steps ({previewSteps.length})</Text>
                  {previewSteps.map((st, i) => (
                    <TouchableOpacity
                      key={i}
                      style={s.stepRow}
                      onPress={() => setViewIndex(i)}
                      activeOpacity={0.7}
                    >
                      <View style={s.numCircle}>
                        <Text style={s.numCircleTxt}>{st.stepNumber || i + 1}</Text>
                      </View>
                      <Text style={[s.stepRowTitle, { flex: 1 }]}>{st.title || `Step ${i + 1}`}</Text>
                      <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  ))}
                </>
              )}
            </ScrollView>
          )}

          {/* Picture viewer: title and picture only, arrows on the sides */}
          {viewStep && (
            <View style={s.viewer}>
              <View style={s.viewerTitleRow}>
                <View style={s.viewerBadge}>
                  <Text style={s.viewerBadgeTxt}>{viewIndex + 1}</Text>
                </View>
                <Text style={s.viewerTitle}>{viewStep.title || `Step ${viewIndex + 1}`}</Text>
              </View>

              <View style={s.viewerImgArea}>
                {viewSrc ? (
                  <Image source={viewSrc} style={s.viewerImg} resizeMode="contain" />
                ) : (
                  <View style={s.viewerNoImgBox}>
                    <Ionicons name="image-outline" size={40} color="#94a3b8" />
                    <Text style={s.viewerNoImg}>No picture for this step</Text>
                  </View>
                )}

                {canPrev && (
                  <TouchableOpacity
                    style={[s.sideBtn, { left: 8 }]}
                    onPress={() => setViewIndex(viewIndex - 1)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="chevron-back" size={22} color="#e74c3c" />
                  </TouchableOpacity>
                )}

                {canNext && (
                  <TouchableOpacity
                    style={[s.sideBtn, { right: 8 }]}
                    onPress={() => setViewIndex(viewIndex + 1)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="chevron-forward" size={22} color="#e74c3c" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {previewGuide && viewIndex === null && (
            <View style={s.modalFooter}>
              <TouchableOpacity
                style={[s.cancelBtn, { borderColor: RED }]}
                onPress={() => {
                  closePreview();
                  handleDelete(previewGuide);
                }}
                activeOpacity={0.8}
              >
                <Text style={[s.cancelBtnTxt, { color: RED }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.saveBtn}
                onPress={() => {
                  closePreview();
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

  // Header
  appHeader: { backgroundColor: ADMIN_HEADER, paddingBottom: 14, paddingHorizontal: 12 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  hdrTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // Top section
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
  cardThumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#e2e8f0' },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  severityText: { fontSize: 10, fontWeight: '700', color: MUTED, letterSpacing: 0.6 },
  cardDesc: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' },
  builtInTag: { backgroundColor: '#e0e7ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  builtInTagTxt: { fontSize: 9, fontWeight: '800', color: '#3730a3' },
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
  modalHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#fff', flex: 1, textAlign: 'center' },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  modalForm: { padding: 16 },
  formLabel: { fontSize: 12, fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  formInput: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 13.5, color: '#0f172a', marginBottom: 12,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },

  // Category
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

  // Steps (form)
  stepsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  addStepTxt: { fontSize: 13, fontWeight: '800', color: RED },
  stepCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 10 },
  stepCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  stepNumberBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: ADMIN_HEADER, justifyContent: 'center', alignItems: 'center' },
  stepNumberTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  stepCardTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', flex: 1 },
  stepRemoveBtn: { padding: 4 },
  stepFormImg: { width: '100%', height: 140, borderRadius: 10, backgroundColor: '#e2e8f0', marginBottom: 8 },
  imgActions: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 4 },
  imgAddTxt: { fontSize: 12.5, fontWeight: '800', color: RED },
  imgRemoveTxt: { fontSize: 12.5, fontWeight: '700', color: '#64748b' },

  modalFooter: { flexDirection: 'row', padding: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: BORDER, gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  cancelBtnTxt: { fontSize: 13.5, fontWeight: '700', color: '#64748b' },
  saveBtn: { flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: ADMIN_HEADER, alignItems: 'center', justifyContent: 'center' },
  saveBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#fff' },

  // Preview page
  previewContent: { padding: 16, paddingBottom: 40 },
  previewCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BORDER, marginBottom: 14 },
  previewTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  grayBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  grayBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#64748b' },

  explainCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 16,
    borderLeftWidth: 4, borderLeftColor: RED, borderWidth: 1, borderColor: BORDER,
  },
  explainLabel: { fontSize: 11, fontWeight: '800', color: RED, letterSpacing: 0.6, marginBottom: 6, textTransform: 'uppercase' },
  explainText: { fontSize: 14, color: '#334155', lineHeight: 21 },

  previewSectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.4 },

  stepRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff',
    borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 10,
  },
  numCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  numCircleTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  stepRowTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  stepRowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  stepCount: { fontSize: 11.5, fontWeight: '600', color: '#64748b' },

  // Picture viewer (title + picture only, same as the user side)
  viewer: { ...StyleSheet.absoluteFillObject, backgroundColor: '#f8fafc', zIndex: 5, paddingTop: 12 },
  viewerTitleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, marginBottom: 14 },
  viewerBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: RED, justifyContent: 'center', alignItems: 'center' },
  viewerBadgeTxt: { fontSize: 13, fontWeight: '800', color: '#fff' },
  viewerTitle: { flex: 1, fontSize: 19, fontWeight: '800', color: '#111827', lineHeight: 25 },
  viewerImgArea: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  viewerImg: { width: '100%', height: '100%', backgroundColor: '#f3f4f6' },
  viewerNoImgBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  viewerNoImg: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  sideBtn: {
    position: 'absolute', top: '50%', marginTop: -22,
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, borderColor: BORDER, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#0f172a', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
  },
});