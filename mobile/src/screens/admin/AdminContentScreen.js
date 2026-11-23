import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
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

// ── Categories ───────────────────────────────────────────────────────────────

const DEFAULT_CATEGORIES = [
  'cpr', 'choking', 'burns', 'bleeding', 'fractures', 'heatstroke',
  'poisoning', 'seizures', 'stroke', 'allergic-reaction', 'general',
];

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
  id.replace(/[-_]/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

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

// Returns a URL: keeps existing URLs, uploads phone photos, and returns '' when empty.
const resolveImage = async (uri) => {
  if (!uri) return '';
  if (isRemoteUrl(uri)) return uri;
  return uploadImage(uri);
};

// Steps come from either the new format or the older CPR format.
const getSteps = (guide) =>
  guide?.steps?.length ? guide.steps : guide?.cprModes?.adult?.steps || [];

const SEVERITY_LEVELS = ['critical', 'high', 'medium', 'low'];

const SEVERITY_COLORS = {
  critical: '#e74c3c',
  high: '#e67e22',
  medium: '#f39c12',
  low: '#27ae60',
};

const SEVERITY_CONFIG = {
  critical: { bg: '#fee2e2', border: '#fca5a5', text: '#dc2626' },
  high: { bg: '#ffedd5', border: '#fdba74', text: '#ea580c' },
  medium: { bg: '#fef3c7', border: '#fcd34d', text: '#d97706' },
  low: { bg: '#dcfce7', border: '#86efac', text: '#16a34a' },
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
  const [selectedCat, setSelectedCat] = useState('all');

  // Add / edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formCustomCategory, setFormCustomCategory] = useState('');
  const [formCover, setFormCover] = useState('');
  const [formSeverity, setFormSeverity] = useState('medium');
  const [formDescription, setFormDescription] = useState('');
  const [formSteps, setFormSteps] = useState([{ ...EMPTY_STEP }]);
  const [formOffline, setFormOffline] = useState(true);

  // Preview modal
  const [previewGuide, setPreviewGuide] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);

  // Categories: the defaults plus any category already used by a guide.
  const categoryOptions = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    guides.forEach((g) => {
      const c = normalizeCategory(g.category);
      if (c) set.add(c);
    });
    return Array.from(set).sort((a, b) => labelFor(a).localeCompare(labelFor(b)));
  }, [guides]);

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

  // ── Open modals ───────────────────────────────────────────────────────────

  const openAddModal = () => {
    setIsEditing(false);
    setEditId(null);
    setFormTitle('');
    setFormCategory('');
    setFormCustomCategory('');
    setFormCover('');
    setFormSeverity('medium');
    setFormDescription('');
    setFormSteps([{ ...EMPTY_STEP }]);
    setFormOffline(true);
    setModalVisible(true);
  };

  const openEditModal = (guide) => {
    setIsEditing(true);
    setEditId(guide._id);
    setFormTitle(guide.title || '');
    setFormCategory(normalizeCategory(guide.category));
    setFormCustomCategory('');
    setFormCover(guide.imageUrl || '');
    setFormSeverity(guide.severity || 'medium');
    setFormDescription(guide.description || '');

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

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.length) return result.assets[0].uri;
    return null;
  };

  const pickCoverImage = async () => {
    try {
      const uri = await pickImage();
      if (uri) setFormCover(uri);
    } catch {
      Alert.alert('Error', 'Failed to pick image from library.');
    }
  };

  const pickStepImage = async (index) => {
    try {
      const uri = await pickImage();
      if (uri) updateStepField(index, 'image', uri);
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
    const category = slugCategory(formCustomCategory) || formCategory;

    if (!title) {
      return Alert.alert('Missing Field', 'Please enter a guide title.');
    }
    if (!category) {
      return Alert.alert('Missing Field', 'Please choose a category or type a new one.');
    }
    if (!formDescription.trim()) {
      return Alert.alert('Missing Field', 'Please enter an overview.');
    }
    if (isEditing && isBuiltIn(editId)) {
      return Alert.alert(
        'Built-in Guide',
        'This guide is part of the app, not the server, so it cannot be edited here.'
      );
    }

    const cleanedSteps = formSteps.filter(
      (st) => st.title.trim() || st.description.trim() || st.image
    );
    if (cleanedSteps.length === 0) {
      return Alert.alert('Missing Step', 'Please add at least one step.');
    }

    try {
      setSaving(true);

      // Upload the cover and each step photo first, then save the guide with their URLs.
      const coverUrl = await resolveImage(formCover);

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

      const payload = {
        title,
        category,
        imageUrl: coverUrl,
        severity: formSeverity,
        description: formDescription.trim(),
        steps,
        isOfflineAvailable: formOffline,
      };

      if (isEditing) {
        await updateGuide(editId, payload);
        Alert.alert('Saved', `"${title}" was updated on the server.`);
      } else {
        await createGuide(payload);
        Alert.alert('Published', `"${title}" was published on the server.`);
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

  // ── Preview ───────────────────────────────────────────────────────────────

  const openPreview = (guide) => {
    setPreviewGuide(guide);
    setPreviewVisible(true);
  };

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filteredGuides = guides
    .filter((g) => {
      const q = search.trim().toLowerCase();
      const cat = normalizeCategory(g.category);
      const matchesSearch =
        !q ||
        (g.title || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        cat.includes(q);
      const matchesCat = selectedCat === 'all' || cat === selectedCat;
      return matchesSearch && matchesCat;
    })
    .sort((a, b) => (a.title || '').localeCompare(b.title || ''));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={s.root}>
      {/* ── HEADER ── */}
      <SafeAreaView style={s.safeHeader} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.headerBar}>
          <TouchableOpacity onPress={goBack} style={s.headerBtn} activeOpacity={0.8}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, paddingHorizontal: 10 }}>
            <Text style={s.headerTitle}>First-Aid Management</Text>
            <Text style={s.headerSub}>{guides.length} guides</Text>
          </View>
          <TouchableOpacity onPress={openAddModal} style={s.addHeaderBtn} activeOpacity={0.85}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={s.addHeaderBtnTxt}>Add</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ── SEARCH & CATEGORY FILTER ── */}
      <View style={s.filterContainer}>
        <View style={s.searchBox}>
          <Ionicons name="search" size={17} color="#94a3b8" />
          <TextInput
            style={s.searchInput}
            placeholder="Search guides by title or keyword..."
            placeholderTextColor="#94a3b8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catScroll}>
          {['all', ...categoryOptions].map((id) => {
            const active = selectedCat === id;
            return (
              <TouchableOpacity
                key={id}
                style={[s.catChip, active && s.catChipActive]}
                onPress={() => setSelectedCat(id)}
                activeOpacity={0.8}
              >
                <Text style={[s.catChipTxt, active && s.catChipTxtActive]}>
                  {id === 'all' ? 'ALL' : labelFor(id).toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── GUIDE LIST ── */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color="#e74c3c" />
          <Text style={s.loadingTxt}>Loading First Aid Guides...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#e74c3c" />}
        >
          <View style={s.listMetaRow}>
            <Text style={s.listMetaTxt}>
              Showing {filteredGuides.length} of {guides.length} guides
            </Text>
            <Text style={s.listMetaTip}>Tap a card to preview</Text>
          </View>

          {filteredGuides.length === 0 ? (
            <View style={s.emptyBox}>
              <Ionicons name="book-outline" size={44} color="#cbd5e1" />
              <Text style={s.emptyTitle}>No Guides Found</Text>
              <Text style={s.emptySub}>
                {search.trim() ? `No results matching "${search}"` : 'No first aid guides in this category yet.'}
              </Text>
              <TouchableOpacity style={s.emptyAddBtn} onPress={openAddModal} activeOpacity={0.85}>
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={s.emptyAddTxt}>Create New Guide</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredGuides.map((guide, idx) => {
              const sevColor = SEVERITY_COLORS[guide.severity] || '#f39c12';
              const stepCount = getSteps(guide).length;

              return (
                <TouchableOpacity
                  key={guide._id || idx}
                  style={s.card}
                  onPress={() => openPreview(guide)}
                  activeOpacity={0.75}
                >
                  <View style={[s.severityBar, { backgroundColor: sevColor }]} />
                  <View style={s.cardContent}>
                    <View style={s.cardHeader}>
                      {guide.imageUrl && isRemoteUrl(guide.imageUrl) ? (
                        <Image source={{ uri: guide.imageUrl }} style={s.cardThumb} />
                      ) : (
                        <View style={s.cardIconDot}>
                          <Ionicons name="medkit-outline" size={16} color="#475569" />
                        </View>
                      )}
                      <Text style={s.cardTitle} numberOfLines={2}>{guide.title}</Text>
                      <View style={[s.badge, { backgroundColor: sevColor }]}>
                        <Text style={s.badgeText}>{guide.severity?.toUpperCase() || 'INFO'}</Text>
                      </View>
                    </View>

                    {guide.description ? (
                      <Text style={s.cardDesc} numberOfLines={2}>{guide.description}</Text>
                    ) : null}

                    <View style={s.cardFooter}>
                      <View style={s.stepsChip}>
                        <Ionicons name="list" size={11} color="#666" />
                        <Text style={s.stepsText}>
                          {labelFor(normalizeCategory(guide.category))} · {stepCount} steps
                        </Text>
                      </View>

                      <View style={s.cardActions}>
                        {isBuiltIn(guide._id) && (
                          <View style={s.builtInTag}>
                            <Text style={s.builtInTagTxt}>APP</Text>
                          </View>
                        )}
                        <TouchableOpacity style={s.actionBtn} onPress={() => openEditModal(guide)} activeOpacity={0.7}>
                          <Ionicons name="pencil-outline" size={14} color="#059669" />
                          <Text style={[s.actionBtnTxt, { color: '#059669' }]}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[s.actionBtn, s.deleteBtn]}
                          onPress={() => handleDelete(guide)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="trash-outline" size={14} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ── ADD / EDIT MODAL ── */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
          <View style={s.modalHeader}>
            <Text style={s.modalHeaderTitle}>{isEditing ? 'Edit First-Aid Guide' : 'Add New First-Aid Guide'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={s.modalCloseBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={s.modalForm} keyboardShouldPersistTaps="handled">
              {/* Title */}
              <Text style={s.formLabel}>Guide Title</Text>
              <TextInput style={s.formInput} value={formTitle} onChangeText={setFormTitle} />

              {/* Category: choose an existing one, or type a new one */}
              <Text style={s.formLabel}>Category</Text>
              <View style={s.chipWrap}>
                {categoryOptions.map((id) => {
                  const on = !formCustomCategory.trim() && formCategory === id;
                  return (
                    <TouchableOpacity
                      key={id}
                      style={[s.chip, on && s.chipOn]}
                      onPress={() => {
                        setFormCategory(id);
                        setFormCustomCategory('');
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.chipTxt, on && s.chipTxtOn]}>{labelFor(id)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                style={s.formInput}
                value={formCustomCategory}
                onChangeText={setFormCustomCategory}
                autoCapitalize="none"
              />
              {formCustomCategory.trim() ? (
                <Text style={s.infoNote}>New category: {slugCategory(formCustomCategory)}</Text>
              ) : null}

              {/* Cover image */}
              <Text style={s.formLabel}>Cover Image</Text>
              <View style={s.imageRow}>
                {formCover ? (
                  <View style={s.thumbWrap}>
                    <Image source={{ uri: formCover }} style={s.thumb} />
                    <TouchableOpacity onPress={() => setFormCover('')} style={s.thumbRemove}>
                      <Ionicons name="close" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : null}
                <TouchableOpacity style={s.imagePickBtn} onPress={pickCoverImage} activeOpacity={0.8}>
                  <Ionicons name="image-outline" size={18} color="#fff" />
                  <Text style={s.imagePickTxt}>{formCover ? 'Change Cover' : 'Add Cover'}</Text>
                </TouchableOpacity>
              </View>

              {/* Severity */}
              <Text style={s.formLabel}>Severity Level</Text>
              <View style={s.segmentedRow}>
                {SEVERITY_LEVELS.map((sev) => {
                  const sel = formSeverity === sev;
                  const c = SEVERITY_CONFIG[sev];
                  return (
                    <TouchableOpacity
                      key={sev}
                      style={[s.segBtn, sel && { backgroundColor: c.bg, borderColor: c.border }]}
                      onPress={() => setFormSeverity(sev)}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.segBtnTxt, sel && { color: c.text, fontWeight: '800' }]}>{sev.toUpperCase()}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Overview (no placeholder text) */}
              <Text style={s.formLabel}>Overview / Description</Text>
              <TextInput
                style={[s.formInput, s.textArea]}
                value={formDescription}
                onChangeText={setFormDescription}
                multiline
              />

              {/* Offline */}
              <View style={s.switchRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={s.switchTitle}>Offline Available</Text>
                  <Text style={s.switchSub}>Save in device cache for emergencies without internet</Text>
                </View>
                <Switch
                  value={formOffline}
                  onValueChange={setFormOffline}
                  trackColor={{ false: '#cbd5e1', true: '#27ae60' }}
                  thumbColor="#fff"
                />
              </View>

              {/* Steps: each step can have its own image */}
              <View style={s.stepsHeaderRow}>
                <Text style={s.formLabel}>Steps</Text>
                <TouchableOpacity onPress={addStepRow} style={s.addStepBtn} activeOpacity={0.8}>
                  <Ionicons name="add-circle" size={16} color="#e74c3c" />
                  <Text style={s.addStepTxt}>Add Step</Text>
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
                        <Ionicons name="trash-outline" size={16} color="#e74c3c" />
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

      {/* ── PREVIEW MODAL ── */}
      <Modal visible={previewVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPreviewVisible(false)}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
          <View style={s.modalHeader}>
            <Text style={s.modalHeaderTitle}>Guide Preview</Text>
            <TouchableOpacity onPress={() => setPreviewVisible(false)} style={s.modalCloseBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {previewGuide && (
            <ScrollView contentContainerStyle={s.previewContent}>
              <View style={s.previewCard}>
                {previewGuide.imageUrl && isRemoteUrl(previewGuide.imageUrl) ? (
                  <Image source={{ uri: previewGuide.imageUrl }} style={s.previewImg} resizeMode="cover" />
                ) : null}
                <Text style={s.previewTitle}>{previewGuide.title}</Text>
                <View style={s.badgeRow}>
                  <View style={[s.badge, { backgroundColor: '#f1f5f9' }]}>
                    <Text style={[s.badgeTxt, { color: '#475569' }]}>
                      {labelFor(normalizeCategory(previewGuide.category)).toUpperCase()}
                    </Text>
                  </View>
                  <View style={[s.badge, { backgroundColor: SEVERITY_CONFIG[previewGuide.severity]?.bg || '#fef9e7' }]}>
                    <Text style={[s.badgeTxt, { color: SEVERITY_CONFIG[previewGuide.severity]?.text || '#d4ac0d' }]}>
                      {String(previewGuide.severity || 'MEDIUM').toUpperCase()} SEVERITY
                    </Text>
                  </View>
                </View>
                <Text style={s.previewDesc}>{previewGuide.description}</Text>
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
                      <Image
                        source={{ uri: st.image || st.imageUrl }}
                        style={s.previewStepImg}
                        resizeMode="cover"
                      />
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
                style={[s.cancelBtn, { borderColor: '#e74c3c' }]}
                onPress={() => {
                  setPreviewVisible(false);
                  handleDelete(previewGuide);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={16} color="#e74c3c" />
                <Text style={[s.cancelBtnTxt, { color: '#e74c3c', marginLeft: 4 }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.saveBtn}
                onPress={() => {
                  setPreviewVisible(false);
                  openEditModal(previewGuide);
                }}
                activeOpacity={0.85}
              >
                <Ionicons name="pencil" size={16} color="#fff" />
                <Text style={[s.saveBtnTxt, { marginLeft: 4 }]}>Edit Guide</Text>
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingTxt: { marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '600' },

  // Header
  safeHeader: { backgroundColor: '#0f172a' },
  headerBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  headerBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 11, color: '#94a3b8', marginTop: 1 },
  addHeaderBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#e74c3c',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, gap: 4,
  },
  addHeaderBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '800' },

  // Search & filter
  filterContainer: {
    backgroundColor: '#fff', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8,
    borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 10,
    paddingHorizontal: 10, height: 38, gap: 6, marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#1e293b', height: '100%' },
  catScroll: { gap: 6, paddingBottom: 4 },
  catChip: {
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8,
    backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0',
  },
  catChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  catChipTxt: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  catChipTxtActive: { color: '#fff' },

  // List
  listContainer: { padding: 14, paddingBottom: 40 },
  listMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  listMetaTxt: { fontSize: 12, color: '#64748b', fontWeight: '700' },
  listMetaTip: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic' },

  card: {
    backgroundColor: '#fff', borderRadius: 12, marginBottom: 10,
    flexDirection: 'row', overflow: 'hidden', borderWidth: 1, borderColor: '#e8ecf0',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 3, elevation: 2,
  },
  severityBar: { width: 5 },
  cardContent: { flex: 1, padding: 13 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  cardThumb: { width: 34, height: 34, borderRadius: 8, marginRight: 8, backgroundColor: '#e2e8f0' },
  cardIconDot: {
    width: 34, height: 34, borderRadius: 8, marginRight: 8,
    justifyContent: 'center', alignItems: 'center', backgroundColor: '#f1f5f9',
  },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1a1a2e', marginRight: 6 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  cardDesc: { fontSize: 12, color: '#555', lineHeight: 17, marginBottom: 8 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepsChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
  },
  stepsText: { fontSize: 11, color: '#666', fontWeight: '600' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
  },
  actionBtnTxt: { fontSize: 11, fontWeight: '700' },
  deleteBtn: { borderColor: '#fee2e2', backgroundColor: '#fff5f5', paddingHorizontal: 6 },
  builtInTag: { backgroundColor: '#e0e7ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  builtInTagTxt: { fontSize: 9, fontWeight: '800', color: '#3730a3' },

  // Empty state
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#475569', marginTop: 12 },
  emptySub: { fontSize: 12, color: '#94a3b8', marginTop: 4, textAlign: 'center' },
  emptyAddBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f172a',
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, marginTop: 16, gap: 6,
  },
  emptyAddTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },

  // Modals
  modalRoot: { flex: 1, backgroundColor: '#f8fafc' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#0f172a', paddingHorizontal: 16, paddingVertical: 14,
  },
  modalHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  modalCloseBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center',
  },
  modalForm: { padding: 16 },
  formLabel: {
    fontSize: 12, fontWeight: '800', color: '#334155',
    textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6,
  },
  formInput: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 13.5, color: '#0f172a', marginBottom: 12,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  infoNote: { fontSize: 11.5, color: '#64748b', marginTop: -6, marginBottom: 12 },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: '#e74c3c', borderColor: '#e74c3c' },
  chipTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  chipTxtOn: { color: '#fff' },

  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' },
  thumbWrap: { position: 'relative' },
  thumb: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#e2e8f0' },
  thumbRemove: {
    position: 'absolute', top: -6, right: -6, backgroundColor: '#e74c3c', borderRadius: 10,
    width: 20, height: 20, alignItems: 'center', justifyContent: 'center',
  },
  imagePickBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#34495e', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10,
  },
  imagePickTxt: { color: '#fff', fontWeight: '700' },
  stepImgBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff',
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10,
  },
  stepImgBtnTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },

  segmentedRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  segBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 8,
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1',
    alignItems: 'center', justifyContent: 'center',
  },
  segBtnTxt: { fontSize: 10.5, fontWeight: '700', color: '#64748b' },

  switchRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#fff', padding: 12, borderRadius: 10,
    borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 16,
  },
  switchTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  switchSub: { fontSize: 11, color: '#64748b', marginTop: 2 },

  stepsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  addStepBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addStepTxt: { fontSize: 12, fontWeight: '800', color: '#e74c3c' },
  stepCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 10,
  },
  stepCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  stepNumberBadge: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: '#0f172a',
    justifyContent: 'center', alignItems: 'center',
  },
  stepNumberTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  stepCardTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', flex: 1 },
  stepRemoveBtn: { padding: 4 },

  modalFooter: {
    flexDirection: 'row', padding: 14, backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#e2e8f0', gap: 10,
  },
  cancelBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10,
    borderWidth: 1, borderColor: '#cbd5e1',
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
  },
  cancelBtnTxt: { fontSize: 13.5, fontWeight: '700', color: '#64748b' },
  saveBtn: {
    flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: '#e74c3c',
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
  },
  saveBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#fff' },

  // Preview
  previewContent: { padding: 16, paddingBottom: 40 },
  previewCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 14,
  },
  previewImg: { width: '100%', height: 180, borderRadius: 12, marginBottom: 12, backgroundColor: '#e2e8f0' },
  previewTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  previewDesc: { fontSize: 13, color: '#475569', marginTop: 10, lineHeight: 19 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  badgeTxt: { fontSize: 10, fontWeight: '800' },
  previewSectionTitle: {
    fontSize: 13.5, fontWeight: '800', color: '#0f172a', marginBottom: 10,
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  previewStepCard: {
    flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 10, gap: 12,
  },
  previewStepNum: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: '#e74c3c',
    justifyContent: 'center', alignItems: 'center',
  },
  previewStepNumTxt: { color: '#fff', fontSize: 13, fontWeight: '800' },
  previewStepTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  previewStepImg: { width: '100%', height: 150, borderRadius: 10, marginTop: 8, backgroundColor: '#e2e8f0' },
  previewStepDesc: { fontSize: 12.5, color: '#475569', marginTop: 6, lineHeight: 18 },
});