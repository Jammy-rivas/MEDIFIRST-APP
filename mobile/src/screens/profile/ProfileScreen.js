import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView, StatusBar, Platform, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useProfile } from './ProfileContext';

const TABS = [
  { key: 'Medical',  label: 'Medical',   sub: 'Blood type, allergies & conditions', icon: 'person', color: '#8e44ad', bg: '#f5eef8' },
  { key: 'Contacts', label: 'Contacts',  sub: 'Your saved emergency contacts',      icon: 'people',  color: '#2980b9', bg: '#e8f4fb' },
  { key: 'History',  label: 'History',   sub: 'Your emergency call log',            icon: 'time',    color: '#e74c3c', bg: '#fdecea' },
  { key: 'Settings', label: 'Settings',  sub: 'Account, privacy & app info',        icon: 'cog',     color: '#16a085', bg: '#e8f8f5' },
];

function ProfileMenu() {
  const navigation = useNavigation();
  const {
    user, profile, loading, profileImage,
    handleLogout, pickPhoto
  } = useProfile();

  if (loading) {
    return null;
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#e74c3c" />

      {/* ══ VIBRANT RED HEADER ══ */}
      <SafeAreaView style={s.header} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrContent}>
          {/* Centered Avatar and Name, Email removed */}
          <View style={s.centerContainer}>
            <TouchableOpacity style={s.avatarWrap} onPress={pickPhoto} activeOpacity={0.9}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={s.avatarImg} />
              ) : (
                <View style={s.avatarFallback}>
                  <Ionicons name="person" size={44} color="#fff" />
                </View>
              )}
              <View style={s.cameraPin}>
                <Ionicons name="camera" size={10} color="#fff" />
              </View>
            </TouchableOpacity>

            <View style={s.nameRow}>
              <Text style={s.hdrName} numberOfLines={1}>{user?.firstName} {user?.lastName}</Text>
            </View>
          </View>

          <TouchableOpacity style={s.hdrSignOutBtn} onPress={handleLogout} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={26} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ══ MAIN CONTENT SECTIONS ══ */}
      <ScrollView style={s.scroll} contentContainerStyle={s.scrollPad} showsVerticalScrollIndicator={false}>

        <Text style={s.sectionLabel}>YOUR PROFILE SECTIONS</Text>
        <View style={s.tabBarCard}>
          {TABS.map((tab, i) => (
            <React.Fragment key={tab.key}>
              {i > 0 && <View style={s.cardDivider} />}
              <TouchableOpacity
                style={s.cardRow}
                onPress={() => navigation.navigate(tab.key)}
                activeOpacity={0.75}
              >
                <View style={s.rowIcon}>
                  <Ionicons name={tab.icon} size={22} color={tab.color} />
                </View>
                <View style={s.rowText}>
                  <Text style={s.rowTitle}>{tab.label}</Text>
                  <Text style={s.rowSub}>{tab.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#cbd5e1" />
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

export default function ProfileScreen() {
  return <ProfileMenu />;
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: '#f4f6f8' },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13, fontWeight: '600' },

  header: {
    backgroundColor: '#e74c3c',
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    paddingTop: 11,
    elevation: 6
  },
  hdrContent:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', marginLeft: 40, marginRight: -10 },

  avatarWrap:     { position: 'relative' },
  avatarImg:      { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  avatarFallback: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#fff' },
  cameraPin:      { position: 'absolute', bottom: 2, right: 2, width: 22, height: 22, borderRadius: 13, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#e74c3c' },

  hdrMeta:       { flex: 1 },
  nameRow:       { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  hdrName:       { fontSize: 17, fontWeight: '700', color: '#fff' },
  hdrEmail:      { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 1 },

  hdrSignOutBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },

  /* Scrollable Body */
  scroll:        { flex: 1 },
  scrollPad:     { padding: 16, paddingTop: 14 },

  sectionLabel:  { fontSize: 11, fontWeight: '700', color: '#64748b', letterSpacing: 1, marginBottom: 8, marginTop: 10, marginLeft: 2 },

  tabBarCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2
  },
  cardRow:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 15, gap: 14 },
  cardDivider: { height: 1, backgroundColor: '#f1f5f9', marginLeft: 70 },
  rowIcon:     { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  rowText:     { flex: 1 },
  rowTitle:    { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  rowSub:      { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },

  downloadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 12
  },
  downloadIcon:         { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  downloadTitle:        { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  downloadSub:          { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
  downloadProgressWrap: { height: 4, backgroundColor: '#f0e6fc', borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  downloadProgressFill: { height: 4, backgroundColor: '#8e44ad', borderRadius: 2 },
  downloadBtnPill:      { borderRadius: 8, paddingHorizontal: 11, paddingVertical: 6 },
  downloadBtnTxt:       { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },

  bottomPromptContainer: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    zIndex: 9999,
    elevation: 10,
  },
  bottomPromptCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 6,
  },
  bottomPromptHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  bottomPromptIconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  bottomPromptTextWrap: { flex: 1 },
  bottomPromptTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 3,
  },
  bottomPromptDesc: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
  },
  bottomPromptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
  },
  bottomPromptSkipBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  bottomPromptSkipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  bottomPromptDownloadBtn: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#0f172a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  bottomPromptDownloadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
});

// Header used by the profile sub-screens (Contacts, Medical, History, Settings).
// Shows a white icon next to the title when an `icon` name is passed.
export function SectionHeader({ title, icon, onBack }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#e74c3c', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14 }}>
      <TouchableOpacity onPress={onBack} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="chevron-back" size={24} color="#fff" />
      </TouchableOpacity>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {icon ? <Ionicons name={icon} size={20} color="#fff" /> : null}
        <Text style={{ fontSize: 18, fontWeight: '800', color: '#fff' }}>{title}</Text>
      </View>
      <View style={{ width: 36 }} />
    </View>
  );
}