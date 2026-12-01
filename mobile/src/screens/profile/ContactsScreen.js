import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, TextInput, Alert, ActivityIndicator, SafeAreaView, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import api from '../../api/axiosConfig';
import { SectionHeader, useProfile } from './ProfileContext';

const RELATIONSHIPS = [
  'Mother',
  'Father',
  'Spouse',
  'Husband',
  'Wife',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Guardian',
  'Partner',
  'Friend',
  'Relative',
  'Other'
];
const NAME_RE = /^[A-Za-z][A-Za-z .'\-/]*$/;
const EMPTY_FORM = { name: '', relationship: '', relationshipCustom: '', phoneNumber: '' };

const validateName = (v) => {
  const t = (v || '').trim();
  if (!t) return 'Name is required.';
  if (t.length < 2) return 'Name is too short.';
  if (!NAME_RE.test(t)) return 'Use letters only (no numbers or symbols).';
  return '';
};
const validateRelationship = (v) => {
  const t = (v || '').trim();
  if (!t) return 'Relationship is required.';
  if (t.length < 2) return 'Relationship is too short.';
  if (!NAME_RE.test(t)) return 'Enter a real relationship (e.g. Mom, Spouse), letters only.';
  return '';
};
const validatePhone = (v) => {
  const t = (v || '').trim();
  if (!t) return 'Phone number is required.';
  if (/[A-Za-z]/.test(t)) return 'Phone number must contain digits only.';
  const digits = t.replace(/[\s\-()]/g, '');
  if (/^\+?63\d{10}$/.test(digits)) return '';
  if (/^09\d{9}$/.test(digits)) return '';
  if (digits.length < 10) return 'Phone number is too short.';
  if (digits.length > 13) return 'Phone number is too long.';
  return 'Enter a valid PH mobile number (e.g. 0912 345 6789 or +63 912 345 6789).';
};

export default function ContactsScreen() {
  const navigation = useNavigation();
  const { logCall } = useProfile();
  const { isGuest } = useSelector((state) => state.auth);
  const [contacts, setContacts]           = useState([]);
  const [showForm, setShowForm]           = useState(false);
  const [form, setForm]                   = useState(EMPTY_FORM);
  const [errors, setErrors]               = useState({});
  const [showRelPicker, setShowRelPicker] = useState(false);
  const [saving, setSaving]               = useState(false);
  const [loading, setLoading]             = useState(true);
  const [editingId, setEditingId]         = useState(null);
  const [viewContact, setViewContact]     = useState(null); // contact shown in the details popup

  // The relationship that will be saved: the picked value, or the typed text when "Other" is chosen.
  const effectiveRelationship = () =>
    form.relationship === 'Other' ? (form.relationshipCustom || '').trim() : form.relationship;

  const validateAll = () => ({
    name: validateName(form.name),
    relationship: form.relationship === 'Other' && !form.relationshipCustom.trim()
      ? 'Type your relationship.'
      : validateRelationship(effectiveRelationship()),
    phoneNumber: validatePhone(form.phoneNumber),
  });

  useEffect(() => { fetchContacts(); }, []);

  const fetchContacts = async () => {
    try { const r = await api.get('/user/emergency-contacts'); setContacts(r.data.contacts || []); }
    catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const startAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setShowForm(true);
  };

  const startEdit = (c) => {
    setEditingId(c._id);
    const rel = c.relationship || '';
    // A custom relationship (not in the list) is shown under "Other" so it stays editable.
    const isListed = RELATIONSHIPS.includes(rel);
    setForm({
      name: c.name || '',
      relationship: rel && !isListed ? 'Other' : rel,
      relationshipCustom: rel && !isListed ? rel : '',
      phoneNumber: c.phoneNumber || '',
    });
    setErrors({});
    setShowForm(true);
  };

  const saveContact = async () => {
    const errs = validateAll();
    setErrors(errs);
    if (errs.name || errs.relationship || errs.phoneNumber) {
      Alert.alert('Check Your Entry', 'Please fix the highlighted fields.');
      return;
    }

    const cleanNewPhone = form.phoneNumber.replace(/[\s\-()]/g, '');
    const isDuplicate = contacts.some(c => c._id !== editingId && c.phoneNumber.replace(/[\s\-()]/g, '') === cleanNewPhone);
    if (isDuplicate) {
      Alert.alert('Duplicate Number', 'This phone number is already saved in your emergency contacts.');
      return;
    }

    try {
      setSaving(true);
      if (editingId) {
        await api.put('/user/emergency-contacts/' + editingId, {
          name:         form.name.trim(),
          relationship: effectiveRelationship(),
          phoneNumber:  form.phoneNumber.trim(),
        });
      } else {
        await api.post('/user/emergency-contacts', {
          name:         form.name.trim(),
          relationship: effectiveRelationship(),
          phoneNumber:  form.phoneNumber.trim(),
        });
      }
      await fetchContacts();
      setForm(EMPTY_FORM);
      setErrors({});
      setEditingId(null);
      setShowForm(false);
    } catch {
      Alert.alert('Error', 'Failed to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const deleteContact = (id, name) => Alert.alert('Remove Contact', 'Remove ' + name + '?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => {
      try {
        await api.delete('/user/emergency-contacts/' + id);
        fetchContacts();
      } catch {
        Alert.alert('Error', 'Could not remove contact. Please try again.');
      }
    } },
  ]);

  const renderContact = (c) => (
    <TouchableOpacity key={c._id} style={s.contactCard} onPress={() => setViewContact(c)} activeOpacity={0.85}>
      <View style={s.contactAvatar}>
        <Ionicons name="person" size={40} color="gray" />
      </View>

      <View style={s.contactBody}>
        <Text style={s.contactName}>{c.name}</Text>
        <View style={s.contactMeta}>
          <Ionicons name="heart-outline" size={12} color="#94a3b8" />
          <Text style={s.contactRel}>{c.relationship}</Text>
        </View>
        <View style={s.contactMeta}>
          <Ionicons name="call-outline" size={12} color="#e74c3c" />
          <Text style={s.contactPhone}>{c.phoneNumber}</Text>
        </View>
        {c.createdAt && (
          <View style={[s.contactMeta, { marginTop: 2 }]}>
            <Ionicons name="calendar-outline" size={12} color="#94a3b8" />
            <Text style={s.contactDate}>Added: {new Date(c.createdAt).toLocaleDateString()}</Text>
          </View>
        )}
      </View>

      <View style={s.actionsRow}>
        <TouchableOpacity style={s.callBtn} onPress={() => logCall(c.phoneNumber, c.name)}>
          <Ionicons name="call" size={14} color="#fff" />
        </TouchableOpacity>
        {!isGuest && (
          <>
            <TouchableOpacity style={s.smallBtn} onPress={() => startEdit(c)}>
              <Text style={s.smallBtnTxt}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.smallBtn} onPress={() => deleteContact(c._id, c.name)}>
              <Text style={s.smallBtnTxt}>Delete</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#e74c3c' }}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <SectionHeader title="Emergency Contacts" icon="people" onBack={() => navigation.goBack()} />
      </SafeAreaView>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollPad} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={s.center}><ActivityIndicator size="small" color="#e74c3c" /></View>
        ) : (
          <>
            {!isGuest && (
              <View style={s.secHeader}>
                <TouchableOpacity style={[s.addBtn, showForm && { backgroundColor: '#e2e8f0' }]} onPress={() => { if (!showForm) startAdd(); else setShowForm(false); }}>
                  <Ionicons name={showForm ? 'close' : 'add'} size={14} color="#1e293b" />
                  <Text style={s.addBtnTxt}>{showForm ? 'Cancel' : 'Add'}</Text>
                </TouchableOpacity>
              </View>
            )}

            {isGuest && (
              <View style={s.guestNote}>
                <Ionicons name="information-circle-outline" size={14} color="#e67e22" />
                <Text style={s.guestNoteTxt}>Sign in to add or manage emergency contacts.</Text>
              </View>
            )}

            {showForm && (
              <View style={s.featureCard}>
                <Text style={s.featureCardTitle}>{editingId ? 'Edit Emergency Contact' : 'New Emergency Contact'}</Text>

                <View style={{ marginBottom: 4 }}>
                  <TextInput
                    style={[s.textArea, errors.name && s.inputError]}
                    value={form.name}
                    onChangeText={v => { setForm({ ...form, name: v }); if (errors.name) setErrors({ ...errors, name: '' }); }}
                    placeholder="Full Name"
                    placeholderTextColor="#ccc"
                    autoCapitalize="words"
                  />
                  {errors.name ? <Text style={s.fieldError}>{errors.name}</Text> : null}
                </View>

                <View style={{ marginBottom: 4 }}>
                  <TextInput
                    style={[s.textArea, errors.phoneNumber && s.inputError]}
                    value={form.phoneNumber}
                    onChangeText={v => { setForm({ ...form, phoneNumber: v }); if (errors.phoneNumber) setErrors({ ...errors, phoneNumber: '' }); }}
                    placeholder="Phone Number"
                    placeholderTextColor="#ccc"
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                  />
                  {errors.phoneNumber ? <Text style={s.fieldError}>{errors.phoneNumber}</Text> : null}
                </View>

                <Text style={s.fieldLabel}>Relationship</Text>
                <TouchableOpacity style={[s.dropdownBtn, errors.relationship && s.inputError]} onPress={() => setShowRelPicker(true)} activeOpacity={0.85}>
                  <Text style={form.relationship ? s.dropdownBtnTxt : s.dropdownPlaceholder}>
                    {form.relationship === 'Other'
                      ? (form.relationshipCustom || 'Other (type below)')
                      : (form.relationship || 'Select relationship (e.g. Mom, Spouse)')}
                  </Text>
                  <Ionicons name="chevron-down" size={18} color="#999" />
                </TouchableOpacity>
                {errors.relationship ? <Text style={s.fieldError}>{errors.relationship}</Text> : null}

                {/* Stays visible while "Other" is selected, so typing works. */}
                {form.relationship === 'Other' && (
                  <View style={{ marginTop: 8 }}>
                    <TextInput
                      style={[s.textArea, errors.relationship && s.inputError]}
                      value={form.relationshipCustom}
                      onChangeText={v => { setForm({ ...form, relationshipCustom: v }); if (errors.relationship) setErrors({ ...errors, relationship: '' }); }}
                      placeholder="Type relationship (letters only)"
                      placeholderTextColor="#ccc"
                      autoCapitalize="words"
                    />
                  </View>
                )}

                <Modal visible={showRelPicker} transparent animationType="slide" onRequestClose={() => setShowRelPicker(false)}>
                  <View style={s.pickerOverlay}>
                    <View style={s.pickerSheet}>
                      <View style={s.pickerHandle} />
                      <Text style={s.pickerTitle}>Select Relationship</Text>
                      <ScrollView style={s.pickerList} keyboardShouldPersistTaps="handled">
                        {RELATIONSHIPS.map(r => (
                          <TouchableOpacity
                            key={r}
                            style={[s.pickerItem, form.relationship === r && s.pickerItemOn]}
                            onPress={() => {
                              setForm({ ...form, relationship: r, relationshipCustom: r === 'Other' ? form.relationshipCustom : '' });
                              setErrors({ ...errors, relationship: '' });
                              setShowRelPicker(false);
                            }}
                            activeOpacity={0.8}
                          >
                            <Text style={[s.pickerItemTxt, form.relationship === r && s.pickerItemTxtOn]}>{r}</Text>
                            {form.relationship === r && <Ionicons name="checkmark" size={18} color="#e74c3c" />}
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                      <TouchableOpacity style={s.pickerCancel} onPress={() => setShowRelPicker(false)} activeOpacity={0.85}>
                        <Text style={s.pickerCancelTxt}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Modal>

                <TouchableOpacity style={s.saveBtn} onPress={saveContact} disabled={saving} activeOpacity={0.85}>
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name={editingId ? 'checkmark' : 'person-add'} size={14} color="#fff" />
                      <Text style={s.saveBtnTxt}>{editingId ? 'Update Contact' : 'Add Contact'}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {!showForm && contacts.length === 0 && (
              <View style={s.emptyState}>
                <View style={[s.emptyIconBox, { backgroundColor: 'transparent' }]}>
                  <Ionicons name="people-outline" size={40} color="#2980b9" />
                </View>
                <Text style={s.emptyTitle}>No Contacts Yet</Text>
                <Text style={s.emptyDesc}>Add emergency contacts so responders can reach your family.</Text>
              </View>
            )}

            {!showForm && contacts.length > 0 && contacts.map(renderContact)}
          </>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ══ VIEW CONTACT DETAILS (opens when a contact is tapped) ══ */}
      <Modal visible={!!viewContact} transparent animationType="fade" onRequestClose={() => setViewContact(null)}>
        <View style={s.viewOverlay}>
          <View style={s.viewCard}>
            {viewContact && (
              <>
                <View style={s.viewAvatar}>
                  <Ionicons name="person" size={34} color="#fff" />
                </View>
                <Text style={s.viewName}>{viewContact.name}</Text>

                <View style={s.viewRow}>
                  <Ionicons name="heart-outline" size={18} color="#64748b" />
                  <View style={s.viewRowBody}>
                    <Text style={s.viewLabel}>Relationship</Text>
                    <Text style={s.viewValue}>{viewContact.relationship || '—'}</Text>
                  </View>
                </View>
                <View style={s.viewRow}>
                  <Ionicons name="call-outline" size={18} color="#64748b" />
                  <View style={s.viewRowBody}>
                    <Text style={s.viewLabel}>Phone Number</Text>
                    <Text style={s.viewValue}>{viewContact.phoneNumber}</Text>
                  </View>
                </View>
                <View style={s.viewRow}>
                  <Ionicons name="calendar-outline" size={18} color="#64748b" />
                  <View style={s.viewRowBody}>
                    <Text style={s.viewLabel}>Date Added</Text>
                    <Text style={s.viewValue}>
                      {viewContact.createdAt ? new Date(viewContact.createdAt).toLocaleDateString() : '—'}
                    </Text>
                  </View>
                </View>

                <View style={s.viewActions}>
                  <TouchableOpacity
                    style={[s.viewBtn, { backgroundColor: '#27ae60' }]}
                    onPress={() => logCall(viewContact.phoneNumber, viewContact.name)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="call" size={15} color="#fff" />
                    <Text style={s.viewBtnTxt}>Call</Text>
                  </TouchableOpacity>
                  {!isGuest && (
                    <>
                      <TouchableOpacity
                        style={[s.viewBtn, s.viewBtnOutline]}
                        onPress={() => { const c = viewContact; setViewContact(null); startEdit(c); }}
                        activeOpacity={0.85}
                      >
                        <Text style={s.viewBtnOutlineTxt}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.viewBtn, s.viewBtnOutline]}
                        onPress={() => { const c = viewContact; setViewContact(null); deleteContact(c._id, c.name); }}
                        activeOpacity={0.85}
                      >
                        <Text style={s.viewBtnOutlineTxt}>Delete</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </>
            )}
            <TouchableOpacity style={s.viewClose} onPress={() => setViewContact(null)} activeOpacity={0.85}>
              <Text style={s.viewCloseTxt}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f0f2f5' },
  scroll: { flex: 1 },
  scrollPad: { padding: 14, paddingTop: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 40 },
  secHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 14 },
  guestNote: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fef9ef', borderWidth: 1, borderColor: '#fbe3bf', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  guestNoteTxt: { fontSize: 12, color: '#b9770e', fontWeight: '600', flex: 1, flexWrap: 'wrap' },
  featureCard:     { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 18, marginBottom: 12 },
  featureCardIcon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  featureCardTitle:{ fontSize: 15, fontWeight: '900', color: '#1a1a2e', marginBottom: 10 },
  textArea: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#333', backgroundColor: '#fafafa', marginBottom: 10, textAlignVertical: 'top', minHeight: 48 },
  inputError: { borderColor: '#e74c3c', backgroundColor: '#fff5f5' },
  fieldError: { fontSize: 11, color: '#e74c3c', fontWeight: '600', marginTop: -4, marginBottom: 8, marginLeft: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 6, marginLeft: 2 },
  dropdownBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: '#fafafa', marginBottom: 4 },
  dropdownBtnTxt: { fontSize: 14, color: '#333', fontWeight: '600' },
  dropdownPlaceholder: { fontSize: 14, color: '#ccc' },
  pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  pickerSheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 16, maxHeight: '80%' },
  pickerHandle: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#ddd', alignSelf: 'center', marginVertical: 10 },
  pickerTitle: { fontSize: 16, fontWeight: '800', color: '#1a1a2e', textAlign: 'center', marginBottom: 8 },
  pickerList: { maxHeight: 360 },
  pickerItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#f4f4f4' },
  pickerItemOn: { backgroundColor: '#fdecea' },
  pickerItemTxt: { fontSize: 15, color: '#333', fontWeight: '600' },
  pickerItemTxtOn: { color: '#e74c3c', fontWeight: '800' },
  pickerCancel: { marginTop: 10, marginHorizontal: 20, backgroundColor: '#f0f0f0', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  pickerCancelTxt: { fontSize: 15, fontWeight: '700', color: '#555' },
  saveBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#e74c3c', paddingVertical: 15, borderRadius: 14, elevation: 4, shadowColor: '#e74c3c', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8 },
  saveBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
  addBtn:          { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#f1f5f9', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  addBtnTxt:       { color: '#1e293b', fontSize: 12, fontWeight: '700' },
  contactCard:     { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 },
  contactAvatar:   { width: 50, height: 50, borderRadius: 15, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  contactBody:     { flex: 1 },
  contactName:     { fontSize: 14, fontWeight: '800', color: '#1a1a2e', marginBottom: 4 },
  contactMeta:     { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  contactRel:      { fontSize: 11, color: '#aaa' },
  contactPhone:    { fontSize: 12, color: '#e74c3c', fontWeight: '700' },
  contactDate:     { fontSize: 11, color: '#94a3b8' },
  actionsRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'flex-end' },
  callBtn:         { width: 34, height: 34, borderRadius: 11, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center' },
  smallBtn:        { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: 'transparent' },
  smallBtnTxt:     { fontSize: 11, fontWeight: '700', color: '#1e293b' },
  viewOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 100, paddingBottom: 24 },
  viewCard:     { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  viewAvatar:   { width: 68, height: 68, borderRadius: 20, backgroundColor: '#94a3b8', justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: 10 },
  viewName:     { fontSize: 18, fontWeight: '800', color: '#1a1a2e', textAlign: 'center', marginBottom: 16 },
  viewRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  viewRowBody:  { flex: 1 },
  viewLabel:    { fontSize: 11, color: '#94a3b8', fontWeight: '700', letterSpacing: 0.3 },
  viewValue:    { fontSize: 15, color: '#0f172a', fontWeight: '700', marginTop: 1 },
  viewActions:  { flexDirection: 'row', gap: 8, marginTop: 16 },
  viewBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 10 },
  viewBtnTxt:   { color: '#fff', fontSize: 13, fontWeight: '800' },
  viewBtnOutline:    { borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: 'transparent' },
  viewBtnOutlineTxt: { color: '#1e293b', fontSize: 13, fontWeight: '700' },
  viewClose:    { marginTop: 12, backgroundColor: '#f0f0f0', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  viewCloseTxt: { fontSize: 14, fontWeight: '700', color: '#555' },
  delBtn:          { width: 34, height: 34, borderRadius: 11, backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center' },
  emptyState:  { alignItems: 'center', paddingVertical: 44 },
  emptyIconBox:{ width: 68, height: 68, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle:  { fontSize: 16, fontWeight: '800', color: '#1a1a2e', marginBottom: 5 },
  emptyDesc:   { fontSize: 13, color: '#bbb', textAlign: 'center', lineHeight: 20, paddingHorizontal: 30 },
});