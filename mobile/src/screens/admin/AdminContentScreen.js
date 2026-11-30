import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View, Text, FlatList, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Platform,
  TextInput, ActivityIndicator, Alert, SafeAreaView, Modal, Switch, RefreshControl,
  KeyboardAvoidingView, Image, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAllGuidesAdmin, createGuide, updateGuide, deleteGuide } from '../../api/adminApi';
import { API_BASE_URL } from '../../api/axiosConfig';
import { mergeWithCatalog, copyFor, TAG_BUILTIN } from '../../data/guideMerge';

const API_BASE = API_BASE_URL;
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const RED = '#e74c3c';
const ADMIN_HEADER = '#0f172a';
const BORDER = '#e2e8f0';
const TEXT = '#2e261a';
const MUTED = '#7a7a7a';

const SEVERITY_LEVELS = ['critical', 'high', 'medium', 'low'];
const EMPTY_STEP = { stepNumber: 1, title: '', description: '', image: '' };

const CATEGORY_LABELS = {
  cpr: 'CPR',
  choking: 'Choking',
  burns: 'Burns',
  bleeding: 'Bleeding',
  fractures: 'Fractures',
  seizures: 'Seizure',
  stroke: 'Stroke',
};

// Same icons as the user's Guides list.
const CATEGORY_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  stroke: 'fitness',
};

const DEFAULT_ICON = 'medical';

const normalizeCategory = (c = '') => {
  const v = String(c).toLowerCase().trim();
  if (v === 'seizure') return 'seizures';
  if (v === 'heat_stroke') return 'heatstroke';
  return v;
};

const slugCategory = (v = '') =>
  String(v).toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

const labelFor = (id) =>
  CATEGORY_LABELS[id] ||
  String(id || '').replace(/[-_]/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

// Built-in guides live in the app. Their ids start with "local_".
const isBuiltIn = (id) => String(id || '').startsWith('local_');

const isRemoteUrl = (uri) => /^https?:\/\//.test(String(uri || ''));

const getImageSource = (img) => {
  if (!img) return null;
  if (typeof img === 'string') return { uri: img };
  return img;
};

// Shrinks the phone photo, then uploads it. Returns the public URL.
const uploadImage = async (uri) => {
  const token = await AsyncStorage.getItem('token');

  let fileUri = uri;
  try {
    const small = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    fileUri = small.uri;
  } catch (_) {
    // If shrinking fails, the original photo is uploaded.
  }

  const form = new FormData();
  form.append('image', {
    uri: fileUri,
    name: `guide_${Date.now()}.jpg`,
    type: 'image/jpeg',
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/first-aid/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
  } catch (_) {
    throw new Error('The picture upload was interrupted. Check the connection and try Save again.');
  }

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Upload returned HTTP ${res.status}. Check that the backend is running.`);
  }

  if (!res.ok || !data.url) {
    throw new Error(data.message || `Image upload failed (HTTP ${res.status}).`);
  }
  return data.url;
};

const resolveImage = async (uri) => {
  if (!uri) return '';
  if (isRemoteUrl(uri)) return uri;
  return uploadImage(uri);
};

const stepImageOf = (st) => st?.image || st?.imageUrl || '';

const getSteps = (guide) => (guide?.steps?.length ? guide.steps : []);

const sourcesOf = (guide, variant = null) => {
  if (variant) return [variant];
  if (guide?.variants?.length) return guide.variants;
  return [guide];
};

// Tags for a built-in copy. Keeps the option key for CPR and Choking.
const baseTags = (src) => {
  const tags = [TAG_BUILTIN];
  if (src.variantKey) tags.push(src.variantKey);
  return tags;
};

// ════════════════════════════════════════════════════════════════════════════

export default function AdminContentScreen({ navigation }) {
  // The server list as saved, including any copies of built-in guides.
  const [raw, setRaw] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Add / edit modal. mode: 'add' | 'edit' (your guide) | 'builtin' (app guide, fully editable)
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState('add');
  const [editId, setEditId] = useState(null);
  const [builtinSrc, setBuiltinSrc] = useState(null);
  const [builtinTags, setBuiltinTags] = useState([]);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formTags, setFormTags] = useState([]);
  const [catInput, setCatInput] = useState('');
  const [formSeverity, setFormSeverity] = useState('medium');
  const [formSteps, setFormSteps] = useState([{ ...EMPTY_STEP }]);
  const [formOffline, setFormOffline] = useState(true);

  // CPR and Choking option picker
  const [pickerGuide, setPickerGuide] = useState(null);

  // Preview
  const [previewGuide, setPreviewGuide] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewVariant, setPreviewVariant] = useState(null);
  const [viewIndex, setViewIndex] = useState(null);

  // The 7 built-in guides (with any saved copy) plus your own guides.
  const view = useMemo(() => mergeWithCatalog(raw, { includeHidden: true }), [raw]);

  const fetchGuides = useCallback(async () => {
    try {
      const data = await getAllGuidesAdmin();
      setRaw(data?.guides || []);
    } catch {
      setRaw([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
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

  // ── Category input (typed directly) ───────────────────────────────────────

  const onCategoryChange = (text) => {
    setCatInput(text);
    setFormCategory(slugCategory(text));
  };

  // ── Open modals ───────────────────────────────────────────────────────────

  const openAdd = () => {
    setMode('add');
    setEditId(null);
    setBuiltinSrc(null);
    setFormTitle('');
    setFormDescription('');
    setFormCategory('');
    setCatInput('');
    setFormTags([]);
    setFormSeverity('medium');
    setFormSteps([{ ...EMPTY_STEP }]);
    setFormOffline(true);
    setModalVisible(true);
  };

  const openExtra = (guide) => {
    setMode('edit');
    setEditId(guide._id);
    setBuiltinSrc(null);
    setFormTitle(guide.title || '');
    setFormDescription(guide.description || '');
    setFormCategory(normalizeCategory(guide.category));
    setCatInput(labelFor(normalizeCategory(guide.category)));
    setFormTags(guide.tags || []);
    setFormSeverity(guide.severity || 'medium');

    const source = getSteps(guide);
    setFormSteps(
      source.length > 0
        ? source.map((st, idx) => ({
            stepNumber: idx + 1,
            title: st.title || `Step ${idx + 1}`,
            description: st.description || '',
            image: stepImageOf(st),
          }))
        : [{ ...EMPTY_STEP }]
    );
    setFormOffline(guide.isOfflineAvailable !== false);
    setModalVisible(true);
  };

  // Edit a built-in guide or option. Shows the saved copy when one exists, otherwise the app text.
  const openBuiltIn = (src) => {
    const copy = copyFor(src, raw);
    const source = copy?.steps?.length ? copy.steps : src.steps || [];

    setMode('builtin');
    setEditId(copy?._id || null);
    setBuiltinSrc(src);
    setBuiltinTags(baseTags(src));
    setFormTitle(copy?.title || src.title || '');
    setFormDescription(copy?.description || src.description || '');
    setFormCategory(normalizeCategory(src.category));
    setCatInput(labelFor(normalizeCategory(src.category)));
    setFormTags([]);
    setFormSeverity(copy?.severity || src.severity || 'medium');
    setFormOffline(true);
    setFormSteps(
      source.map((st, idx) => ({
        stepNumber: idx + 1,
        title: st.title || `Step ${idx + 1}`,
        description: st.description || '',
        image: st.image || '',
      }))
    );
    setModalVisible(true);
  };

  // Edit for any guide. CPR and Choking open the option picker first.
  const startEdit = (guide, variant = null) => {
    if (!isBuiltIn(guide._id)) return openExtra(guide);
    if (variant) return openBuiltIn(variant);
    if (guide.variants?.length) return setPickerGuide(guide);
    return openBuiltIn(guide);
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

  // Back arrow in the preview: closes the picture, then the option, then the preview.
  const previewBack = () => {
    if (viewIndex !== null) setViewIndex(null);
    else if (previewVariant) setPreviewVariant(null);
    else closePreview();
  };

  // ── Images and steps ──────────────────────────────────────────────────────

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

    if (!title) {
      return Alert.alert('Missing Field', 'Please enter a guide title.');
    }
    if (mode !== 'builtin' && !formCategory) {
      return Alert.alert('Missing Field', 'Please type a category.');
    }

    // Built-in guides keep every step, so each picture stays on its step.
    // Your own guides keep steps that have a title, a description, or a picture.
    const cleanedSteps = mode === 'builtin'
      ? formSteps
      : formSteps.filter((st) => st.title.trim() || st.description.trim() || st.image);

    if (cleanedSteps.length === 0) {
      return Alert.alert('Missing Step', 'Please add at least one step.');
    }

    try {
      setSaving(true);

      const steps = [];
      for (let i = 0; i < cleanedSteps.length; i++) {
        const st = cleanedSteps[i];
        const imageUrl = await resolveImage(st.image);
        steps.push({
          stepNumber: i + 1,
          title: st.title.trim() || `Step ${i + 1}`,
          description: (st.description || '').trim(),
          image: imageUrl,
        });
      }

      const description = formDescription.trim() || title;

      if (mode === 'builtin') {
        const payload = {
          title,
          category: formCategory,
          severity: formSeverity,
          description,
          steps,
          isOfflineAvailable: true,
          tags: builtinTags,
        };
        if (editId) await updateGuide(editId, payload);
        else await createGuide(payload);
        Alert.alert('Saved', `"${title}" was saved. Users see the change after they reload the guide list.`);
      } else {
        const payload = {
          title,
          category: formCategory,
          severity: formSeverity,
          description,
          steps,
          isOfflineAvailable: formOffline,
          tags: formTags,
        };
        if (mode === 'edit') {
          await updateGuide(editId, payload);
          Alert.alert('Saved', `"${title}" was updated.`);
        } else {
          await createGuide(payload);
          Alert.alert('Published', `"${title}" was published.`);
        }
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

  // Built-in guides are never removed. Delete removes the admin's saved copy, so the app version shows again.
  const deleteBuiltIn = (srcs) => {
    const custom = srcs.filter((src) => copyFor(src, raw));
    if (custom.length === 0) {
      return Alert.alert(
        'Nothing to delete',
        'This guide has no saved changes. It already shows the app version.'
      );
    }

    const label =
      custom.length === 1
        ? custom[0].variantLabel || custom[0].title
        : 'all options of this guide';

    Alert.alert(
      'Delete saved changes',
      `Delete the saved title, text and pictures for ${label}? The app version will show again. The built-in guide stays.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              for (const src of custom) {
                const copy = copyFor(src, raw);
                if (copy) await deleteGuide(copy._id);
              }
              closePreview();
              setModalVisible(false);
              setPickerGuide(null);
              await fetchGuides();
            } catch (e) {
              Alert.alert(
                'Not Deleted',
                e?.response?.data?.message || 'Could not delete the saved changes.'
              );
            }
          },
        },
      ]
    );
  };

  // Deletes one of your own guides. Users will no longer see it.
  const handleDeleteExtra = (guide) => {
    Alert.alert('Delete Guide', `Delete "${guide.title}"? Users will no longer see it.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteGuide(guide._id);
            closePreview();
            await fetchGuides();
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

  // Preview footer: Delete acts on the guide or option that is open.
  const previewDelete = () => {
    const g = previewGuide;
    const v = previewVariant;
    if (!g) return;
    if (isBuiltIn(g._id)) {
      return deleteBuiltIn(sourcesOf(g, v));
    }
    closePreview();
    handleDeleteExtra(g);
  };

  const previewEdit = () => {
    const g = previewGuide;
    const v = previewVariant;
    closePreview();
    startEdit(g, v);
  };

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return view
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
  }, [view, search]);

  // ── Card ──────────────────────────────────────────────────────────────────

  const renderGuide = ({ item }) => {
    const iconName = CATEGORY_ICONS[normalizeCategory(item.category)] || DEFAULT_ICON;
    const builtIn = isBuiltIn(item._id);
    const srcs = sourcesOf(item);

    return (
      <TouchableOpacity style={s.card} onPress={() => openPreview(item)} activeOpacity={0.75}>
        <View style={s.cardRow}>
          <Ionicons name={iconName} size={22} color="#000" style={s.cardIcon} />
          <View style={s.cardBody}>
            <View style={s.cardHeader}>
              <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={s.severityText}>{(item.severity || 'info').toUpperCase()}</Text>
            </View>
            <Text style={s.cardDesc} numberOfLines={2}>{item.description}</Text>

            <View style={s.actionRow}>
              <TouchableOpacity onPress={() => startEdit(item)} activeOpacity={0.6}>
                <Text style={s.actionTxt}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => (builtIn ? deleteBuiltIn(srcs) : handleDeleteExtra(item))}
                activeOpacity={0.6}
              >
                <Text style={s.actionTxt}>Delete</Text>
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
  const previewSteps = previewVariant ? getSteps(previewVariant) : getSteps(previewGuide);
  const viewStep = viewIndex !== null ? previewSteps[viewIndex] : null;
  const viewSrc = viewStep ? getImageSource(stepImageOf(viewStep)) : null;
  const canPrev = viewIndex !== null && viewIndex > 0;
  const canNext = viewIndex !== null && viewIndex < previewSteps.length - 1;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} translucent={false} />

      <SafeAreaView style={s.appHeader} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrInner}>
          <TouchableOpacity onPress={goBack} style={s.backBtn} hitSlop={10} activeOpacity={0.8}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.hdrTitle}>First Aid Guides</Text>
        </View>
      </SafeAreaView>

      <View style={s.topSection}>
        <View style={s.addRow}>
          <TouchableOpacity onPress={openAdd} activeOpacity={0.7}>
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

      {/* ══ OPTION PICKER (CPR and Choking) ══ */}
      <Modal visible={!!pickerGuide} transparent animationType="fade" onRequestClose={() => setPickerGuide(null)}>
        <View style={s.pickerBackdrop}>
          <View style={s.pickerBox}>
            <Text style={s.pickerTitle}>{pickerGuide?.title}</Text>
            <Text style={s.pickerSub}>Choose an option to edit or delete</Text>

            {(pickerGuide?.variants || []).map((v) => (
              <View key={v._id} style={s.pickRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.stepRowTitle}>{v.variantLabel || v.title}</Text>
                  {v.ageNote ? <Text style={s.stepRowSub}>{v.ageNote}</Text> : null}
                </View>

                <TouchableOpacity style={s.smallBtn} onPress={() => { setPickerGuide(null); openBuiltIn(v); }} activeOpacity={0.7}>
                  <Text style={s.smallBtnTxt}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.smallBtn} onPress={() => deleteBuiltIn([v])} activeOpacity={0.7}>
                  <Text style={s.smallBtnTxt}>Delete</Text>
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity style={s.pickerCancel} onPress={() => setPickerGuide(null)} activeOpacity={0.8}>
              <Text style={s.cancelBtnTxt}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ══ ADD / EDIT MODAL ══ */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={s.modalRoot}>
          <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} />
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={s.modalCloseBtn} hitSlop={10}>
              <Ionicons name="chevron-back" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={s.modalHeaderTitle} numberOfLines={1}>
              {mode === 'builtin' ? 'Edit Guide' : mode === 'edit' ? 'Edit First-Aid Guide' : 'Add New First-Aid Guide'}
            </Text>
            <View style={{ width: 32 }} />
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={s.modalForm} keyboardShouldPersistTaps="handled">
              {mode === 'builtin' && (
                <Text style={s.fixedNote}>
                  Changes here are what users see for this guide. Leave a field as it is to keep the app text.
                  A step with no picture shows "No picture for this step" in the app.
                </Text>
              )}

              <Text style={s.formLabel}>Guide Title</Text>
              <TextInput
                style={s.formInput}
                value={formTitle}
                onChangeText={setFormTitle}
              />

              <Text style={s.formLabel}>Description (What is it?)</Text>
              <TextInput
                style={[s.formInput, s.textArea]}
                value={formDescription}
                onChangeText={setFormDescription}
                placeholder="Short explanation shown at the top of the guide"
                placeholderTextColor="#94a3b8"
                multiline
              />

              {mode !== 'builtin' && (
                <>
                  <Text style={s.formLabel}>Category</Text>
                  <TextInput
                    style={s.formInput}
                    placeholder="Type a category, e.g. snake bite"
                    placeholderTextColor="#94a3b8"
                    value={catInput}
                    onChangeText={onCategoryChange}
                    autoCapitalize="none"
                  />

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
                </>
              )}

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

                    <TextInput
                      style={[s.formInput, s.textArea, { marginBottom: 6 }]}
                      placeholder="Step description"
                      placeholderTextColor="#94a3b8"
                      value={step.description}
                      onChangeText={(v) => updateStepField(idx, 'description', v)}
                      multiline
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
                <Text style={s.saveBtnTxt}>
                  {mode === 'add' ? 'Publish Guide' : 'Save Changes'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ══ PREVIEW MODAL ══ */}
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

          {viewStep && (
            <ScrollView contentContainerStyle={s.viewerBody}>
              <View style={s.viewerTitleRow}>
                <View style={s.viewerBadge}>
                  <Text style={s.viewerBadgeTxt}>{viewIndex + 1}</Text>
                </View>
                <Text style={s.viewerTitle}>{viewStep.title || `Step ${viewIndex + 1}`}</Text>
              </View>

              {/* Outer frame: thick border, larger picture. Inner frame: 8px padding so the picture sits inside. */}
              <View style={s.viewerImgArea}>
                <View style={s.viewerInner}>
                  {viewSrc ? (
                    <Image source={viewSrc} style={s.viewerImg} resizeMode="contain" />
                  ) : (
                    <View style={s.viewerNoImgBox}>
                      <Ionicons name="image-outline" size={40} color="#94a3b8" />
                      <Text style={s.viewerNoImg}>No picture for this step</Text>
                    </View>
                  )}
                </View>

                {canPrev && (
                  <TouchableOpacity
                    style={[s.sideBtn, { left: 8 }]}
                    onPress={() => setViewIndex(viewIndex - 1)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="chevron-back" size={22} color={RED} />
                  </TouchableOpacity>
                )}

                {canNext && (
                  <TouchableOpacity
                    style={[s.sideBtn, { right: 8 }]}
                    onPress={() => setViewIndex(viewIndex + 1)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="chevron-forward" size={22} color={RED} />
                  </TouchableOpacity>
                )}
              </View>

              <View style={s.viewerDescCard}>
                <Text style={s.viewerDescText}>
                  {viewStep.description || 'No details for this step.'}
                </Text>
              </View>
            </ScrollView>
          )}

          {previewGuide && viewIndex === null && (
            <View style={s.modalFooter}>
              <TouchableOpacity style={[s.cancelBtn, { borderColor: RED }]} onPress={previewDelete} activeOpacity={0.8}>
                <Text style={[s.cancelBtnTxt, { color: RED }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.saveBtn} onPress={previewEdit} activeOpacity={0.85}>
                <Text style={s.saveBtnTxt}>Edit</Text>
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

  appHeader: { backgroundColor: ADMIN_HEADER, paddingBottom: 14, paddingHorizontal: 12 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  hdrTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },

  topSection: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  addRow: { alignItems: 'flex-end', marginBottom: 10 },
  addTxt: { fontSize: 14, fontWeight: '800', color: RED },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f5f6f8', borderWidth: 1, borderColor: BORDER, borderRadius: 10, paddingHorizontal: 12, height: 40 },
  searchBarFocused: { borderColor: '#cbd5e1' },
  searchInput: { flex: 1, fontSize: 13, color: TEXT, paddingVertical: 0 },
  allCatTxt: { fontSize: 12.5, fontWeight: '700', color: TEXT, marginTop: 8 },

  listContent: { padding: 16, paddingBottom: 30 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: BORDER, padding: 16, marginBottom: 12, shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardIcon: { marginTop: 2 },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  severityText: { fontSize: 10, fontWeight: '700', color: MUTED, letterSpacing: 0.6 },
  cardDesc: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginBottom: 8 },
  actionRow: { flexDirection: 'row', gap: 20, marginTop: 10 },
  actionTxt: { fontSize: 13, fontWeight: '700', color: '#4b5563' },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TEXT, marginTop: 10 },
  emptySub: { fontSize: 12, color: MUTED, textAlign: 'center', marginTop: 4 },

  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', padding: 18 },
  pickerBox: { backgroundColor: '#fff', borderRadius: 18, padding: 18 },
  pickerTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  pickerSub: { fontSize: 12, color: '#64748b', marginBottom: 14 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 10 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1' },
  smallBtnTxt: { fontSize: 12, fontWeight: '700', color: '#4b5563' },
  pickerCancel: { marginTop: 6, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },

  modalRoot: { flex: 1, backgroundColor: '#f8fafc' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: ADMIN_HEADER, paddingHorizontal: 16, paddingVertical: 14 },
  modalHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#fff', flex: 1, textAlign: 'center' },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  modalForm: { padding: 16 },
  fixedNote: { fontSize: 12, color: '#64748b', lineHeight: 17, marginBottom: 14 },
  formLabel: { fontSize: 12, fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  formInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13.5, color: '#0f172a', marginBottom: 12 },
  textArea: { minHeight: 70, textAlignVertical: 'top' },

  segmentedRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  segBtnTxt: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  segBtnTxtSel: { fontWeight: '900', color: '#0f172a' },

  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 16 },
  switchTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  switchSub: { fontSize: 11, color: '#64748b', marginTop: 2 },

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

  previewContent: { padding: 16, paddingBottom: 40 },
  previewCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BORDER, marginBottom: 14 },
  previewTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  grayBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  grayBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#64748b' },

  explainCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: ADMIN_HEADER, borderWidth: 1, borderColor: BORDER },
  explainLabel: { fontSize: 11, fontWeight: '800', color: ADMIN_HEADER, letterSpacing: 0.6, marginBottom: 6, textTransform: 'uppercase' },
  explainText: { fontSize: 14, color: '#334155', lineHeight: 21 },

  previewSectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: BORDER, marginBottom: 10 },
  numCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  numCircleTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  stepRowTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  stepRowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  stepCount: { fontSize: 11.5, fontWeight: '600', color: '#64748b' },

  // Step picture view (same layout as the user side)
  viewerBody: { padding: 16, paddingBottom: 30 },
  viewerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  viewerBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  viewerBadgeTxt: { fontSize: 13, fontWeight: '800', color: '#fff' },
  viewerTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: '#111827', lineHeight: 24 },
  // Outer frame: taller picture area (about 48% of the screen), 3px border with no color.
  viewerImgArea: {
    height: SCREEN_HEIGHT * 0.48,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: '#fff',
    overflow: 'hidden',
    marginBottom: 14,
  },
  // Inner frame: 8px padding so the picture sits inside its own edge.
  viewerInner: {
    flex: 1,
    margin: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
  },
  viewerImg: { width: '100%', height: '100%', backgroundColor: '#f8fafc' },
  viewerNoImgBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  viewerNoImg: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  viewerDescCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BORDER },
  viewerDescText: { fontSize: 15, color: '#374151', lineHeight: 23 },
  // Previous / Next sit on the left and right, centered vertically on the picture.
  sideBtn: { position: 'absolute', top: '50%', marginTop: -22, width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: BORDER, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
});