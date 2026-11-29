import React from 'react';
import { 
  View, Text, TouchableOpacity, StyleSheet, 
  ScrollView, ActivityIndicator, TextInput, SafeAreaView, StatusBar, Platform, Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useProfile, SectionHeader } from './ProfileContext';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'];

export default function MedicalScreen() {
  const navigation = useNavigation();
  const { 
    profile, isGuest, editing, setEditing, 
    bloodType, setBloodType, allergies, setAllergies, 
    conditions, setConditions, emergencyNotes, setEmergencyNotes, saving, saveMedical 
  } = useProfile();
  
  const allergyList = profile?.medicalProfile?.allergies || [];
  const condList    = profile?.medicalProfile?.medicalConditions || [];
  const notesVal    = profile?.medicalProfile?.emergencyNotes || '';

  const handleSave = async () => {
    try {
      await saveMedical();
      Alert.alert('Medical Profile Updated', 'Your medical information has been successfully saved.');
    } catch {
      // Handled in context
    }
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#e74c3c' }}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <SectionHeader title="Medical Profile" icon="person" onBack={() => navigation.goBack()} />
      </SafeAreaView>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollPad} showsVerticalScrollIndicator={false}>
        {!isGuest && (
          <View style={s.secHeader}>
            <TouchableOpacity 
              style={[s.editToggle, editing && s.editToggleOn]} 
              onPress={() => setEditing(!editing)}
              activeOpacity={0.8}
            >
              <Ionicons name={editing ? 'close' : 'create-outline'} size={14} color={editing ? '#fff' : '#666'} />
              <Text style={[s.editToggleTxt, editing && { color: '#fff' }]}>{editing ? 'Cancel' : 'Edit'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {isGuest && (
          <View style={s.guestNote}>
            <Ionicons name="information-circle-outline" size={16} color="#e67e22" />
            <Text style={s.guestNoteTxt}>Sign in to add or edit your medical profile data.</Text>
          </View>
        )}

        <View style={s.medicalCard}>
          {/* Blood Type Row */}
          <View style={s.medicalRow}>
            <View style={s.medicalRowIcon}>
              <Ionicons name="water" size={20} color="#e74c3c" />
            </View>
            <View style={s.medicalRowBody}>
              <Text style={s.medicalRowTitle}>Blood Type</Text>
              {editing ? (
                <View style={s.bloodGrid}>
                  {BLOOD_TYPES.map(bt => (
                    <TouchableOpacity 
                      key={bt} 
                      style={[s.btChip, bloodType === bt && s.btChipOn]} 
                      onPress={() => setBloodType(bt)}
                      activeOpacity={0.75}
                    >
                      <Text style={[s.btChipTxt, bloodType === bt && s.btChipTxtOn]}>{bt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <Text style={s.medicalRowValue}>
                  {profile?.medicalProfile?.bloodType || '—'}
                  <Text style={s.medicalRowHint}>
                    {(!profile?.medicalProfile?.bloodType || profile.medicalProfile.bloodType === 'Unknown') 
                      ? '   Tap Edit to record' 
                      : '   On record'}
                  </Text>
                </Text>
              )}
            </View>
          </View>

          <View style={s.medicalDivider} />

          {/* Allergies Row */}
          <View style={s.medicalRow}>
            <View style={s.medicalRowIcon}>
              <Ionicons name="alert-circle" size={20} color="#e67e22" />
            </View>
            <View style={s.medicalRowBody}>
              <Text style={s.medicalRowTitle}>Allergies</Text>
              {editing ? (
                <TextInput 
                  style={s.textArea} 
                  value={allergies} 
                  onChangeText={setAllergies} 
                  placeholder="e.g. Penicillin, Peanuts (separate with commas)" 
                  placeholderTextColor="#aaa" 
                  multiline 
                />
              ) : allergyList.length > 0 ? (
                <View style={s.tagWrap}>
                  {allergyList.map((a, i) => (
                    <Text key={i} style={s.plainTag}>• {a}</Text>
                  ))}
                </View>
              ) : (
                <Text style={s.nilTxt}>No allergies recorded</Text>
              )}
            </View>
          </View>

          <View style={s.medicalDivider} />

          {/* Medical Conditions Row */}
          <View style={s.medicalRow}>
            <View style={s.medicalRowIcon}>
              <Ionicons name="fitness" size={20} color="#2980b9" />
            </View>
            <View style={s.medicalRowBody}>
              <Text style={s.medicalRowTitle}>Medical Conditions</Text>
              {editing ? (
                <TextInput 
                  style={s.textArea} 
                  value={conditions} 
                  onChangeText={setConditions} 
                  placeholder="e.g. Asthma, Diabetes (separate with commas)" 
                  placeholderTextColor="#aaa" 
                  multiline 
                />
              ) : condList.length > 0 ? (
                <View style={s.tagWrap}>
                  {condList.map((c, i) => (
                    <Text key={i} style={s.plainTag}>• {c}</Text>
                  ))}
                </View>
              ) : (
                <Text style={s.nilTxt}>No conditions recorded</Text>
              )}
            </View>
          </View>

          <View style={s.medicalDivider} />

          {/* Emergency Notes Row */}
          <View style={s.medicalRow}>
            <View style={s.medicalRowIcon}>
              <Ionicons name="document-text" size={20} color="#e74c3c" />
            </View>
            <View style={s.medicalRowBody}>
              <Text style={s.medicalRowTitle}>Emergency Notes</Text>
              {editing ? (
                <TextInput 
                  style={s.textArea} 
                  value={emergencyNotes} 
                  onChangeText={setEmergencyNotes} 
                  placeholder="Add any specific emergency notes or instructions..." 
                  placeholderTextColor="#aaa" 
                  multiline 
                />
              ) : notesVal ? (
                <Text style={s.notesValueTxt}>{notesVal}</Text>
              ) : (
                <Text style={s.nilTxt}>No emergency notes added</Text>
              )}
            </View>
          </View>
        </View>

        {editing && (
          <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#fff" />
                <Text style={s.saveBtnTxt}>Save Medical Profile</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Personalized Health Tips */}
        <View style={s.tipsCard}>
          <View style={s.tipsHeader}>
            <View style={s.tipsHeaderIcon}>
              <Ionicons name="bulb" size={18} color="#f59e0b" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.tipsTitle}>Personalized Health Tips</Text>
              <Text style={s.tipsSub}>Based on your medical profile</Text>
            </View>
          </View>

          {allergyList.length > 0 && (
            <View style={s.tipItem}>
              <View style={{ flex: 1 }}>
                <Text style={s.tipBold}>Allergies Alert</Text>
                <Text style={s.tipText}>You have {allergyList.length} recorded allerg{allergyList.length === 1 ? 'y' : 'ies'}. Always inform healthcare providers and check medicine labels</Text>
              </View>
            </View>
          )}

          {condList.length > 0 && (
            <View style={s.tipItem}>
              <View style={{ flex: 1 }}>
                <Text style={s.tipBold}>Medical Conditions</Text>
                <Text style={s.tipText}>Keep medications accessible and know your condition's emergency symptoms. Share this profile with emergency contacts</Text>
              </View>
            </View>
          )}

          {bloodType && bloodType !== 'Unknown' && (
            <View style={s.tipItem}>
              <View style={{ flex: 1 }}>
                <Text style={s.tipBold}>Blood Type {bloodType}</Text>
                <Text style={s.tipText}>In emergencies, medical staff will use your blood type for transfusions. Wear a medical alert ID if necessary</Text>
              </View>
            </View>
          )}

          {allergyList.length === 0 && condList.length === 0 && (!bloodType || bloodType === 'Unknown') && (
            <View style={s.tipItem}>
              <View style={{ flex: 1 }}>
                <Text style={s.tipBold}>Complete Your Profile</Text>
                <Text style={s.tipText}>Add your blood type, allergies, and medical conditions so MediFirst can provide tailored first-aid guidance</Text>
              </View>
            </View>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: '#f4f6f8' },
  scroll:      { flex: 1 },
  scrollPad:   { padding: 12, paddingTop: 16 },
  
  secHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 12 },
  secLabel:    { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  editToggle:  { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  editToggleOn:{ backgroundColor: '#e74c3c' },
  editToggleTxt:{ fontSize: 12, fontWeight: '700', color: '#475569' },
  
  guestNote:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fef9e7', padding: 12, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#fde9c2' },
  guestNoteTxt:{ flex: 1, fontSize: 12, color: '#856404', fontWeight: '500' },
  
  medicalCard:    { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', marginBottom: 14, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, borderWidth: 1, borderColor: '#f0f0f0' },
  medicalRow:     { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 15, gap: 14 },
  medicalRowIcon: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  medicalRowBody: { flex: 1 },
  medicalRowTitle:{ fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 4, letterSpacing: 0.2 },
  medicalRowValue:{ fontSize: 15, fontWeight: '800', color: '#0f172a' },
  medicalRowHint: { fontSize: 11, fontWeight: '500', color: '#999' },
  medicalDivider: { height: 1, backgroundColor: '#f1f5f9', marginHorizontal: 16 },
  
  bloodGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  btChip:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  btChipOn:    { backgroundColor: '#e74c3c', borderColor: '#e74c3c' },
  btChipTxt:   { fontSize: 11.5, fontWeight: '700', color: '#64748b' },
  btChipTxtOn: { color: '#fff' },
  
  textArea:    { backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', padding: 12, fontSize: 13.5, color: '#1e293b', minHeight: 65, textAlignVertical: 'top', marginTop: 4 },
  tagWrap:     { flexDirection: 'column', gap: 3, marginTop: 2 },
  plainTag:    { fontSize: 13.5, color: '#1a1a2e', fontWeight: '500' },
  notesValueTxt: { fontSize: 13.5, color: '#1e293b', fontWeight: '500', lineHeight: 18 },
  nilTxt:      { fontSize: 13, color: '#94a3b8', fontStyle: 'italic' },
  
  saveBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#e74c3c', borderRadius: 14, paddingVertical: 14, elevation: 3, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, marginBottom: 14 },
  saveBtnTxt:  { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
  
  tipsCard:    { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, borderWidth: 1, borderColor: '#f0f0f0' },
  tipsHeader:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  tipsHeaderIcon: { width: 38, height: 38, justifyContent: 'center', alignItems: 'center' },
  tipsTitle:   { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 1, letterSpacing: 0.2 },
  tipsSub:     { fontSize: 11, color: '#64748b', fontWeight: '700', letterSpacing: 0.3 },
  tipItem:     { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 13, gap: 12, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  tipDot:      { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#cbd5e1', marginTop: 7 },
  tipBold:     { fontSize: 13.5, fontWeight: '900', color: '#0f172a', marginBottom: 3, letterSpacing: 0.2 },
  tipText:     { fontSize: 13, lineHeight: 18, color: '#0f172a', fontWeight: '500' },
});