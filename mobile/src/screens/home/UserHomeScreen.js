import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Linking, Image,
  Platform, SafeAreaView, StatusBar, ActivityIndicator, Modal,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { logout } from '../../store/authSlice';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';

// Removes spaces, dashes, dots and brackets so the messages app reads the number.
const cleanNumber = (n) => String(n || '').replace(/[\s\-().]/g, '');

// Opens the messages app for one recipient.
const openSms = async (number, message) => {
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${number}${separator}body=${encodeURIComponent(message)}`;
  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) await Linking.openURL(url);
  return canOpen;
};

const GUIDE_RED = '#e74c3c';
const GUIDE_SOFT_BG = '#fdecea';

const CATEGORIES = [
  { id: 'cpr',         title: 'CPR',        icon: 'heart',       color: GUIDE_RED, description: 'Cardiopulmonary Resuscitation' },
  { id: 'choking',     title: 'Choking',    icon: 'warning',     color: GUIDE_RED, description: 'Heimlich Maneuver' },
  { id: 'burns',       title: 'Burns',      icon: 'flame',       color: GUIDE_RED, description: 'Burn Treatment & Care' },
  { id: 'bleeding',    title: 'Bleeding',   icon: 'bandage',     color: GUIDE_RED, description: 'Stop Severe Bleeding' },
  { id: 'fractures',   title: 'Fractures',  icon: 'body',        color: GUIDE_RED, description: 'Broken Bone Care' },
  { id: 'seizure',     title: 'Seizure',    icon: 'pulse',       color: GUIDE_RED, description: 'Seizure Response' },
  { id: 'stroke',      title: 'Stroke',     icon: 'medkit',      color: GUIDE_RED, description: 'Stroke Emergency Care' },
  { id: 'heat_stroke', title: 'Heat Stroke',icon: 'thermometer', color: GUIDE_RED, description: 'Heat-Related Emergency' },
];

const QUICK_TOOLS = [
  { title: 'Nearby Hospitals',   sub: 'Find emergency care near you',  icon: 'location',    color: '#27ae60', bg: '#e9f7ef', action: 'hospital' },
  { title: 'Emergency Contacts', sub: 'Your saved emergency contacts', icon: 'people',      color: '#2980b9', bg: '#e8f4fb', action: 'emergency' },
  { title: 'Medical Profile',    sub: 'Blood type, allergies & more',  icon: 'person',      color: '#8e44ad', bg: '#f5eef8', action: 'profile' },
  { title: 'Video Instructions', sub: 'Watch how-to first aid videos', icon: 'play-circle', color: '#16a085', bg: '#eefaf8', action: 'videos' },
];

export default function UserHomeScreen({ navigation }) {
  const dispatch  = useDispatch();
  const { user, isGuest } = useSelector((state) => state.auth);
  const unreadCount = useSelector((state) => state.notif?.unread ?? 0);
  const firstName = user?.firstName || null;
  const [locating,       setLocating]       = useState(false);
  const [promptVisible,  setPromptVisible]  = useState(false);
  const [downloading,    setDownloading]    = useState(false);
  const [notifyVisible,  setNotifyVisible]  = useState(false);
  const [notifyList,     setNotifyList]     = useState([]);
  const [notifyMsg,      setNotifyMsg]      = useState('');

  useEffect(() => {
    let mounted = true;
    const checkGuidePrompt = async () => {
      try {
        try {
          const perm = await Location.getForegroundPermissionsAsync();
          if (perm.status !== 'granted' && perm.canAskAgain) {
            await Location.requestForegroundPermissionsAsync();
          }
        } catch (_) {}

        const [downloaded, dismissed] = await Promise.all([
          AsyncStorage.getItem('medifirst_guides_downloaded'),
          AsyncStorage.getItem('medifirst_first_launch_done'),
        ]);
        if (mounted && downloaded !== 'true' && dismissed !== 'true') {
          setTimeout(() => {
            if (mounted) setPromptVisible(true);
          }, 600);
        }
      } catch (_) {}
    };
    checkGuidePrompt();
    return () => { mounted = false; };
  }, []);

  const unsub = useRef(null);
  useEffect(() => {
    unsub.current = navigation.addListener('focus', () => {});
    return () => {
      if (unsub.current) unsub.current();
    };
  }, [navigation]);

  // Dials, then saves the call only if the user confirms it was made.
  const dialAndLog = useCallLogger({ canLog: !isGuest, source: 'home' });

  const handleDownloadGuides = async () => {
    setDownloading(true);
    try {
      for (let i = 1; i <= 9; i++) {
        await new Promise(r => setTimeout(r, 100));
      }
      await AsyncStorage.setItem('medifirst_guides_downloaded', 'true');
      await AsyncStorage.setItem('medifirst_first_launch_done', 'true');
      setPromptVisible(false);
    } catch (_) {
    } finally {
      setDownloading(false);
    }
  };

  const dismissPrompt = async () => {
    setPromptVisible(false);
    try {
      await AsyncStorage.setItem('medifirst_first_launch_done', 'true');
    } catch (_) {}
  };

  const handleToolPress = (action) => {
    switch (action) {
      case 'hospital':  navigation.navigate('Hospital'); break;
      case 'emergency': navigation.navigate('Emergency'); break;
      case 'profile':   navigation.navigate('Profile'); break;
      case 'guides':    navigation.navigate('Guides', { screen: 'GuidesList' }); break;
      case 'videos':    navigation.navigate('Videos'); break;
    }
  };

  const handleOpenNotifications = () => {
    navigation.navigate('Notifications');
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  };

  // One tap: dials 911 immediately.
  const handleCall911 = () => { dialAndLog('911', 'Emergency Services', 'emergency'); };

  // Gets the location, then shows the contact list. Each contact gets its own Send button.
  const openNotify = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = loc.coords;
      const mapsLink = `https://maps.google.com/?q=${latitude},${longitude}`;
      const msg = `EMERGENCY! I need help!\nMy location: ${mapsLink}`;

      let list = [];
      if (!isGuest) {
        try {
          const r = await api.get('/user/emergency-contacts');
          list = (r.data.contacts || []).filter((c) => c.phoneNumber);
        } catch (_) { list = []; }
      }

      if (list.length === 0) {
        Alert.alert(
          'No Emergency Contacts',
          isGuest
            ? 'Sign in and add emergency contacts first.'
            : 'Add emergency contacts in your Profile first.'
        );
        return;
      }

      setNotifyList(list);
      setNotifyMsg(msg);
      setNotifyVisible(true);
    } catch {
      Alert.alert('Error', 'Could not get location.');
    } finally {
      setLocating(false);
    }
  };

  // Opens the messages app for one contact.
  const sendTo = async (contact) => {
    const opened = await openSms(cleanNumber(contact.phoneNumber), notifyMsg);
    if (!opened) Alert.alert('Could not open messages', 'Your phone could not open the messages app.');
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, promptVisible && { paddingBottom: 130 }]}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[0]}
      >
        {/* ══ HEADER ══ */}
        <SafeAreaView style={styles.appHeader}>
          <View style={styles.hdrInner}>
            <View style={styles.hdrBrand}>
              <View style={styles.hdrLogoWrap}>
                <Image
                  source={require('../../../assets/logo2.png')}
                  style={styles.hdrLogoImg}
                  resizeMode="contain"
                />
                <View style={styles.hdrPulseDot}>
                  <Ionicons name="pulse" size={7} color="#fff" />
                </View>
              </View>
              <View>
                <Text style={styles.hdrTitle}>MediFirst</Text>
                <Text style={styles.hdrSub}>First Aid Assistant</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.hdrIconBtn}
              onPress={handleOpenNotifications}
              activeOpacity={0.7}
            >
              <Ionicons name="notifications-outline" size={30} color="#fff" />
              {unreadCount > 0 && <View style={styles.hdrBadgeDot} />}
            </TouchableOpacity>
          </View>
          <View style={styles.hdrStrip}>
            <Text style={styles.hdrStripText}>
              {firstName ? `Welcome back, ${firstName}! Stay safe today.` : 'Welcome back! Stay safe today.'}
            </Text>
          </View>
        </SafeAreaView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Emergency Tools</Text>
        </View>
        <View style={styles.emergencyCard}>
        {/* Header strip removed */}
          <TouchableOpacity style={styles.emergencyRow} onPress={handleCall911} activeOpacity={0.82}>
            <View style={styles.emergencyRowIcon911}><Ionicons name="call" size={22} color="#fff" /></View>
            <View style={styles.emergencyRowText}>
              <Text style={styles.emergencyRowTitle}>Call 911</Text>
              <Text style={styles.emergencyRowSub}>Ambulance · Fire · Police</Text>
            </View>
            <View style={styles.emergencyBadge}>
              <Text style={styles.emergencyBadgeText}>CALL</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.emergencyDivider} />
          <TouchableOpacity style={styles.emergencyRow} onPress={openNotify} disabled={locating} activeOpacity={0.82}>
            <View style={styles.emergencyRowIconSMS}>
              <Ionicons name={locating ? 'hourglass-outline' : 'people'} size={22} color="#fff" />
            </View>
            <View style={styles.emergencyRowText}>
              <Text style={styles.emergencyRowTitle}>{locating ? 'Locating…' : 'Notify My Contacts'}</Text>
              <Text style={styles.emergencyRowSub}>Send Location based on emergency contacts</Text>
            </View>
            <View style={styles.emergencyBadge}>
              <Text style={styles.emergencyBadgeText}>SMS</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Access</Text>
        </View>
        <View style={styles.toolsGrid}>
          {QUICK_TOOLS.map((tool) => (
            <TouchableOpacity key={tool.title} style={styles.toolCard} onPress={() => handleToolPress(tool.action)} activeOpacity={0.8}>
              <View style={styles.toolIcon}>
                <Ionicons name={tool.icon} size={24} color={tool.color} />
              </View>
              <Text style={styles.toolTitle}>{tool.title}</Text>
              <Text style={styles.toolSub}>{tool.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Choose a Topic</Text>
        </View>
        <View style={styles.grid}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={styles.card}
              onPress={() => navigation.navigate('Guides', { screen: 'GuidesList', params: { category: cat.id } })}
              activeOpacity={0.78}
            >
              <View style={styles.cardIconWrap}>
                <Ionicons name={cat.icon} size={24} color={GUIDE_RED} />
              </View>
              <Text style={styles.cardTitle}>{cat.title}</Text>
              <Text style={styles.cardDesc}>{cat.description}</Text>
              <View style={styles.cardAccent} />
            </TouchableOpacity>
          ))}
        </View>

        {/* ══ DISCLAIMER ══ */}
        <View style={styles.tipCard}>
          <View style={styles.tipHeader}>
            <Ionicons name="alert-circle" size={16} color="#f39c12" />
            <Text style={styles.tipTitle}>Disclaimer</Text>
          </View>
          <Text style={styles.tipText}>
            This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or emergency services in an emergency.
          </Text>
        </View>
      </ScrollView>

      {/* ══ FLOATING CHAT BUBBLE ══ */}
      <TouchableOpacity
        style={[styles.floatingBtn, promptVisible && { bottom: 130 }]}
        onPress={() => navigation.navigate('Chatbot')}
        activeOpacity={0.85}
      >
        <Ionicons name="chatbubbles" size={26} color="#fff" />
      </TouchableOpacity>

      {/* Offline Guides Download Banner */}
      {promptVisible && (
        <View style={styles.bottomPromptContainer}>
          <View style={styles.bottomPromptCard}>
            <View style={styles.bottomPromptHeader}>
              <View style={styles.bottomPromptIconWrap}>
                <Ionicons name="cloud-download-outline" size={20} color="#1e293b" />
              </View>
              <View style={styles.bottomPromptTextWrap}>
                <Text style={styles.bottomPromptTitle}>Download First Aid Guides</Text>
                <Text style={styles.bottomPromptDesc}>
                  Download the guides so you always have access to First Aid information without internet.
                </Text>
              </View>
            </View>
            <View style={styles.bottomPromptActions}>
              <TouchableOpacity
                style={styles.bottomPromptSkipBtn}
                onPress={dismissPrompt}
                activeOpacity={0.7}
              >
                <Text style={styles.bottomPromptSkipText}>No thanks</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.bottomPromptDownloadBtn}
                onPress={handleDownloadGuides}
                activeOpacity={0.85}
                disabled={downloading}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.bottomPromptDownloadBtnText}>Download</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      {/* ══ CONTACT PICKER (one Send button per contact) ══ */}
      <Modal visible={notifyVisible} transparent animationType="slide" onRequestClose={() => setNotifyVisible(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Send your location to</Text>
            <Text style={styles.sheetSub}>
              Tap Send for each contact. Your messages app opens with that contact's number filled in.
            </Text>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {notifyList.map((c, idx) => (
                <View key={c._id || `${c.phoneNumber}-${idx}`} style={styles.contactRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactName}>{c.name}</Text>
                    <Text style={styles.contactNum}>{c.phoneNumber}</Text>
                  </View>
                  <TouchableOpacity style={styles.sendBtn} onPress={() => sendTo(c)} activeOpacity={0.85}>
                    <Ionicons name="send" size={14} color="#fff" />
                    <Text style={styles.sendBtnTxt}>Send</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.sheetCancel} onPress={() => setNotifyVisible(false)} activeOpacity={0.85}>
              <Text style={styles.sheetCancelTxt}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f5f6f8' },

  sheetOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:          { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 28 },
  sheetHandle:    { width: 40, height: 5, borderRadius: 3, backgroundColor: '#ddd', alignSelf: 'center', marginBottom: 12 },
  sheetTitle:     { fontSize: 17, fontWeight: '800', color: '#1a1a2e', textAlign: 'center' },
  sheetSub:       { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 14, lineHeight: 17 },
  contactRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 10 },
  contactName:    { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  contactNum:     { fontSize: 13, color: '#64748b', marginTop: 2 },
  sendBtn:        { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#27ae60', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  sendBtnTxt:     { color: '#fff', fontSize: 13, fontWeight: '800' },
  sheetCancel:    { marginTop: 14, backgroundColor: '#f0f0f0', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  sheetCancelTxt: { fontSize: 15, fontWeight: '700', color: '#555' },
  contentContainer: { paddingBottom: 16 },

  appHeader:     { backgroundColor: '#e74c3c', elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 10, paddingTop: 30, paddingBottom: 0 },
  hdrInner:      { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 40, paddingBottom: 9 },
  hdrBrand:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hdrLogoWrap:   { position: 'relative' },
  hdrLogoImg:    { width: 48, height: 48 },
  hdrPulseDot:   { position: 'absolute', bottom: -1, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#e74c3c' },
  hdrTitle:      { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5, lineHeight: 20 },
  hdrSub:        { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 0, fontStyle: 'italic' },
  hdrIconBtn:    { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  hdrBadgeDot:   { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  hdrStrip:      { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(0,0,0,0.12)', paddingHorizontal: 16, paddingVertical: 8 },
  hdrStripText:  { fontSize: 13, color: 'rgba(255,255,255,0.88)', fontWeight: '500', flex: 1 },

  sectionHeader: { paddingHorizontal: 16, marginTop: 10, marginBottom: 12 },
  sectionLabel:  { fontSize: 11, fontWeight: '800', color: '#e74c3c', letterSpacing: 1.5 },
  sectionTitle:  { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },

  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, justifyContent: 'space-between', gap: 12 },
  toolCard:  { width: '47%', backgroundColor: '#fff', borderRadius: 13, padding: 15, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  toolIcon:  { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  toolTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 3, letterSpacing: 0.2 },
  toolSub:   { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },

  emergencyCard:           { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, borderWidth: 1, borderColor: '#f0f0f0' },
  emergencyCardHeader:     { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fef5f5', paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#fce8e8' },
  emergencyCardHeaderText: { fontSize: 11, color: '#c0392b', fontWeight: '700', letterSpacing: 0.4 },
  emergencyRow:            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 15, gap: 14 },
  emergencyDivider:        { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  emergencyRowIcon911:     { width: 46, height: 46, borderRadius: 13, backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center' },
  emergencyRowIconSMS:     { width: 46, height: 46, borderRadius: 13, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center' },
  emergencyRowText:        { flex: 1 },
  emergencyRowTitle:       { fontSize: 15, fontWeight: '800', color: '#1a1a2e' },
  emergencyRowSub:         { fontSize: 13, color: '#0f172a', fontWeight: '500', marginTop: 2 },
  emergencyBadge:          { backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 0 },
  emergencyBadgeText:      { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.5 },

  grid:         { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, justifyContent: 'space-between', marginTop: 4 },
  card:         { width: '48%', backgroundColor: '#fff', borderRadius: 13, padding: 15, overflow: 'hidden', marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  cardIconWrap: { width: 46, height: 46, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  cardTitle:    { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 3, letterSpacing: 0.2 },
  cardDesc:     { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
  cardAccent:   { position: 'absolute', bottom: 0, left: 0, right: 0, height: 0, backgroundColor: 'transparent' },

  tipCard:   { margin: 16, marginTop: 20, backgroundColor: '#ffffff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  tipHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 7 },
  tipTitle:  { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  tipText:   { fontSize: 13, color: '#64748b', lineHeight: 19 },

  floatingBtn: {
    position: 'absolute',
    bottom: 35,
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  bottomPromptContainer: { position: 'absolute', bottom: 12, left: 14, right: 14, zIndex: 9999, elevation: 10 },
  bottomPromptCard: {
    backgroundColor: '#ffffff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 6,
  },
  bottomPromptHeader:  { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  bottomPromptIconWrap:{ width: 36, height: 36, borderRadius: 8, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  bottomPromptTextWrap:{ flex: 1 },
  bottomPromptTitle:   { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 3 },
  bottomPromptDesc:    { fontSize: 12, color: '#64748b', lineHeight: 17 },
  bottomPromptActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10 },
  bottomPromptSkipBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#ffffff' },
  bottomPromptSkipText:{ fontSize: 12, fontWeight: '600', color: '#64748b' },
  bottomPromptDownloadBtn: {
    paddingVertical: 8, paddingHorizontal: 18, borderRadius: 8, backgroundColor: '#0f172a',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 80,
  },
  bottomPromptDownloadBtnText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
});