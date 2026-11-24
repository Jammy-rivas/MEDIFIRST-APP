import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView, StatusBar, Platform, Image, ActivityIndicator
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
    handleLogout, pickPhoto, isDownloaded, downloading, downloadProgress, promptVisible, handleDownload, dismissPrompt
  } = useProfile();

  const initials = ((user?.firstName?.[0] || '') + (user?.lastName?.[0] || '')).toUpperCase();

  if (loading) {
    return (
      <View style={[s.root, s.center]}>
        <ActivityIndicator size="large" color="#e74c3c" />
        <Text style={s.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#e74c3c" />

      {/* ══ VIBRANT RED HEADER ══ */}
      <SafeAreaView style={s.header} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrContent}>

          {/* Circular Interactive Avatar */}
          <TouchableOpacity style={s.avatarWrap} onPress={pickPhoto} activeOpacity={0.9}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={s.avatarImg} />
            ) : (
              <View style={s.avatarFallback}>
                <Text style={s.avatarInitials}>{initials}</Text>
              </View>
            )}
            <View style={s.cameraPin}>
              <Ionicons name="camera" size={10} color="#fff" />
            </View>
          </TouchableOpacity>

          <View style={s.hdrMeta}>
            <View style={s.nameRow}>
              <Text style={s.hdrName} numberOfLines={1}>{user?.firstName} {user?.lastName}</Text>
            </View>
            <Text style={s.hdrEmail} numberOfLines={1}>{user?.email}</Text>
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

        {/* ══ DOWNLOAD GUIDES ══ */}
        <Text style={s.sectionLabel}>OFFLINE STORAGE</Text>
        <View style={s.tabBarCard}>
          <TouchableOpacity style={s.cardRow} onPress={handleDownload} disabled={downloading} activeOpacity={0.82}>
            <View style={s.rowIcon}>
              {downloading
                ? <ActivityIndicator size="small" color={isDownloaded ? '#27ae60' : '#e74c3c'} />
                : <Ionicons name={isDownloaded ? 'checkmark-circle' : 'download'} size={22} color={isDownloaded ? '#27ae60' : '#e74c3c'} />}
            </View>
            <View style={s.rowText}>
              <Text style={s.rowTitle}>
                {downloading ? `Saving guides… ${downloadProgress}/9` : isDownloaded ? 'Guides Downloaded' : 'Download Guides'}
              </Text>
              {downloading ? (
                <View style={[s.downloadProgressWrap, { backgroundColor: isDownloaded ? '#e9f7ef' : '#fdecea' }]}>
                  <View style={[s.downloadProgressFill, { width: `${(downloadProgress / 9) * 100}%`, backgroundColor: isDownloaded ? '#27ae60' : '#e74c3c' }]} />
                </View>
              ) : (
                <Text style={s.rowSub}>
                  {isDownloaded ? '9 guides saved — works offline' : 'Save all 9 guides for offline use'}
                </Text>
              )}
            </View>
            {!downloading && !isDownloaded && (
              <Ionicons name="chevron-forward" size={18} color="#ccc" />
            )}
          </TouchableOpacity>
          <View style={s.cardDivider} />
          <TouchableOpacity style={s.cardRow} onPress={() => navigation.navigate('Sources')} activeOpacity={0.82}>
            <View style={s.rowIcon}><Ionicons name="document-text" size={22} color="#8e44ad" /></View>
            <View style={s.rowText}><Text style={s.rowTitle}>Sources & References</Text><Text style={s.rowSub}>Medical guidelines & literature</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#ccc" />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {promptVisible && (
        <View style={s.bottomPromptContainer}>
          <View style={s.bottomPromptCard}>
            <View style={s.bottomPromptHeader}>
              <View style={s.bottomPromptIconWrap}>
                <Ionicons name="cloud-download-outline" size={20} color="#1e293b" />
              </View>
              <View style={s.bottomPromptTextWrap}>
                <Text style={s.bottomPromptTitle}>Download First Aid Guides</Text>
                <Text style={s.bottomPromptDesc}>
                  Download the guides so you always have access to First Aid information without internet.
                </Text>
              </View>
            </View>
            <View style={s.bottomPromptActions}>
              <TouchableOpacity
                style={s.bottomPromptSkipBtn}
                onPress={dismissPrompt}
                activeOpacity={0.7}
              >
                <Text style={s.bottomPromptSkipText}>No thanks</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.bottomPromptDownloadBtn}
                onPress={() => handleDownload(true)}
                activeOpacity={0.85}
                disabled={downloading}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={s.bottomPromptDownloadBtnText}>Download</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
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

  /* Vibrant Red Header */
  header: {
    backgroundColor: '#e74c3c',
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    paddingTop: 11,
    elevation: 6
  },
  hdrContent:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },

  avatarWrap:     { position: 'relative' },
  avatarImg:      { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarFallback: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.22)', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)' },
  avatarInitials: { fontSize: 16, fontWeight: '700', color: '#fff' },
  cameraPin:      { position: 'absolute', bottom: 0, right: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#e74c3c' },

  hdrMeta:       { flex: 1 },
  nameRow:       { flexDirection: 'row', alignItems: 'center' },
  hdrName:       { fontSize: 16, fontWeight: '700', color: '#fff' },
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