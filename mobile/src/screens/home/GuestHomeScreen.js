import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Animated, Linking, Image,
  Platform, ActivityIndicator, SafeAreaView, StatusBar, Modal,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logout, setAuthInitialRoute } from '../../store/authSlice';
import * as Location from 'expo-location';
import { setUnread, clearUnread, loadGuestSeenIds, loadDismissedIds, computeUnread, markGuestAllSeen, markGuestOneSeen } from '../../store/notifSlice';
import { loadAlertsWithCache } from '../../api/alertsCache';

const GUIDES_DOWNLOAD_KEY   = 'medifirst_guides_downloaded';
const FIRST_LAUNCH_KEY      = 'medifirst_first_launch_done';
const SEEN_ALERTS_KEY       = 'medifirst_seen_alerts';
const TOTAL_GUIDES          = 9;


const MEMBER_PERKS = [
  { icon: 'people',   color: '#2980b9', bg: '#e8f4fb', label: 'Emergency\nContacts' },
  { icon: 'person',   color: '#8e44ad', bg: '#f5eef8', label: 'Medical\nProfile' },
  { icon: 'location', color: '#27ae60', bg: '#e9f7ef', label: 'Location\nSMS' },
  { icon: 'time',     color: '#c0392b', bg: '#fdecea', label: 'Call\nHistory' },
  { icon: 'heart',    color: '#e74c3c', bg: '#fdecea', label: 'Health\nTips' },
  { icon: 'chatbubbles', color: '#e74c3c', bg: '#fdecea', label: 'MediFirst\nAI' },
];



// Same icon/color mapping as the logged-in NotificationsScreen so alerts read identically
const ALERT_TYPE_META = {
  emergency: { icon: 'warning',             color: '#e74c3c', bg: '#fdecea', label: 'EMERGENCY'   },
  alert:     { icon: 'megaphone',           color: '#e67e22', bg: '#fef5ec', label: 'ADMIN ALERT' },
  update:    { icon: 'refresh-circle',      color: '#2980b9', bg: '#eaf2fd', label: 'SYSTEM UPDATE' },
  info:      { icon: 'information-circle',  color: '#27ae60', bg: '#e8f8f5', label: 'INFO'        },
};

const SOURCES = [
  { category: '🫀 CPR & Cardiac Arrest', color: '#e74c3c', items: [{ title: 'WikiHow — How to Perform CPR on an Adult, Child, Baby', url: 'https://www.wikihow.com/Perform-CPR' }] },
  { category: '😮‍💨 Choking', color: '#e67e22', items: [{ title: 'WikiHow — How to Help a Choking Victim', url: 'https://www.wikihow.com/Help-a-Choking-Victim' }] },
  { category: '🔥 Burns & Wounds', color: '#f39c12', items: [{ title: 'WikiHow — How to Treat a Burn', url: 'https://www.wikihow.com/Treat-a-Burn' }] },
  { category: '🩹 Bleeding & Wounds', color: '#c0392b', items: [{ title: 'WikiHow — How to Stop a Cut from Bleeding', url: 'https://www.wikihow.com/Stop-Bleeding' }] },
  { category: '🦴 Fractures & Broken Bones', color: '#8e44ad', items: [{ title: 'WikiHow — How to Treat a Broken Foot', url: 'https://www.wikihow.com/Treat-a-Foot-Fracture' }] },
  { category: '⚡ Seizures', color: '#2980b9', items: [{ title: 'WikiHow — How to Help Someone Having a Seizure', url: 'https://www.wikihow.com/Stop-a-Seizure' }] },
  { category: '🧠 Stroke', color: '#d35400', items: [{ title: 'WikiHow — How to Recognize a Stroke', url: 'https://www.wikihow.com/Identify-if-Someone-Had-a-Stroke' }] },
  { category: '🌡️ Heat Stroke', color: '#f39c12', items: [{ title: 'WikiHow — How to Treat Heat Stroke', url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/extreme-heat-safety/heat-check.html' }] },
  { category: '☠️ Poisoning', color: '#27ae60', items: [{ title: 'WikiHow — How to Treat Poisoning', url: 'https://www.wikihow.com/Treat-Poisoning' }] },
  { category: '🏥 Hospital & Emergency Locator', color: '#27ae60', items: [{ title: 'OpenStreetMap — Overpass API', url: 'https://overpass-api.de' }, { title: 'OpenStreetMap Foundation', url: 'https://www.openstreetmap.org' }] },
  { category: '🤖 AI Assistant', color: '#16a085', items: [{ title: 'Groq AI — LLaMA 3.3 Model', url: 'https://console.groq.com' }, { title: 'Meta LLaMA 3 — Open Source LLM', url: 'https://ai.meta.com/llama/' }] },
  { category: '📱 App Technology', color: '#34495e', items: [{ title: 'React Native — Mobile Framework', url: 'https://reactnative.dev' }, { title: 'Expo — Development Platform', url: 'https://expo.dev' }, { title: 'Node.js + MongoDB — Backend', url: 'https://nodejs.org' }] },
];

export default function GuestHomeScreen({ navigation }) {
  const dispatch = useDispatch();
  const fadeAnim  = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const [isDownloaded,     setIsDownloaded]     = useState(true);
  const [downloadChecked,  setDownloadChecked]  = useState(false);
  const [downloading,      setDownloading]      = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [promptVisible,    setPromptVisible]    = useState(false);
  const [alerts,           setAlerts]           = useState([]);
  const [seenAlertIds,     setSeenAlertIds]     = useState([]);
  const [unreadCount,      setUnreadCount]      = useState(0);
  const unreadAlerts = alerts.filter(a => !seenAlertIds.includes(a._id)).length;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
    initApp();
  }, []);

  const unsub = useRef(null);
  useEffect(() => {
    unsub.current = navigation.addListener('focus', () => {
      initApp();
    });
    return () => { if (unsub.current) unsub.current(); };
  }, [navigation]);

  const initApp = async () => {
    try {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' && perm.canAskAgain) {
          await Location.requestForegroundPermissionsAsync();
        }
      } catch (_) {}

      const [downloaded, launched] = await Promise.all([
        AsyncStorage.getItem(GUIDES_DOWNLOAD_KEY),
        AsyncStorage.getItem(FIRST_LAUNCH_KEY),
      ]);
      const alreadyDownloaded = downloaded === 'true';
      setIsDownloaded(alreadyDownloaded);
      setDownloadChecked(true);
      if (!alreadyDownloaded && launched !== 'true') {
        setTimeout(() => setPromptVisible(true), 600);
      }
    } catch (_) {}
    loadAlerts();
  };

  const loadAlerts = async () => {
    try {
      const { list } = await loadAlertsWithCache();
      setAlerts(list);
      const [seen, dismissed] = await Promise.all([loadGuestSeenIds(), loadDismissedIds()]);
      setSeenAlertIds(seen);
      const visible = list.filter((n) => !dismissed.includes(n._id));
      const count = computeUnread(visible, seen);
      setUnreadCount(count);
      dispatch(setUnread(count));
    } catch (_) {}
  };

  const openAlerts = () => {
    dispatch(clearUnread());
    navigation.navigate('GuestAlerts');
  };

  const openSources = () => {
    navigation.navigate('Sources');
  };

  const dismissPrompt = async () => {
    setPromptVisible(false);
    try { await AsyncStorage.setItem(FIRST_LAUNCH_KEY, 'true'); } catch (_) {}
  };

  const handleDownload = async (fromPrompt = false) => {
    if (isDownloaded) {
      Alert.alert(
        ' Already Downloaded',
        `All ${TOTAL_GUIDES} guides are saved on your device and work without internet.`,
        [
          { text: 'Remove Download', style: 'destructive', onPress: confirmRemove },
          { text: 'OK', style: 'cancel' },
        ]
      );
      return;
    }
    if (fromPrompt) setPromptVisible(false);
    setDownloading(true);
    setDownloadProgress(0);
    try {
      for (let i = 1; i <= TOTAL_GUIDES; i++) {
        await new Promise(r => setTimeout(r, 200));
        setDownloadProgress(i);
      }
      await AsyncStorage.setItem(GUIDES_DOWNLOAD_KEY, 'true');
      await AsyncStorage.setItem(FIRST_LAUNCH_KEY, 'true');
      setIsDownloaded(true);
      Alert.alert('All Guides Saved!', `${TOTAL_GUIDES} first-aid guides are now on your device.\nThey will load instantly even without internet or an account.`);
    } catch (_) {
      Alert.alert('Error', 'Could not save guides. Please try again.');
    } finally {
      setDownloading(false);
      setDownloadProgress(0);
    }
  };

  const confirmRemove = async () => {
    try {
      await AsyncStorage.removeItem(GUIDES_DOWNLOAD_KEY);
      setIsDownloaded(false);
    } catch (_) {}
  };

  const handleCall911 = () => {
    Alert.alert(' Call 911', 'Do you want to call emergency services?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Now', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
    ]);
  };

  const handleSignUp = () => {
    dispatch(setAuthInitialRoute('Register'));
    dispatch(logout());
  };
  const handleLogIn  = () => {
    dispatch(setAuthInitialRoute('Login'));
    dispatch(logout());
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, promptVisible && { paddingBottom: 130 }]}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[0]}>
        {/* ══ HEADER ══ */}
        <SafeAreaView style={styles.appHeader}>
          <View style={styles.hdrInner}>
            <View style={styles.hdrBrand}>
              <View style={styles.hdrLogoWrap}>
                <Image source={require('../../../assets/logo2.png')} style={styles.hdrLogoImg} resizeMode="contain" />
                <View style={styles.hdrPulseDot}><Ionicons name="pulse" size={7} color="#fff" /></View>
              </View>
              <View>
                <Text style={styles.hdrTitle}>MediFirst</Text>
                <Text style={styles.hdrSub}>First Aid Assistant</Text>
              </View>
            </View>
            <View style={styles.hdrActions}>
              <TouchableOpacity style={styles.hdrIconBtn} onPress={openAlerts} activeOpacity={0.85}>
                <Ionicons name="notifications-outline" size={26} color="#fff" />
                {unreadCount > 0 && <View style={styles.hdrBadgeDot} />}
              </TouchableOpacity>

            </View>
          </View>
        </SafeAreaView>

        {/* Emergency */}
        <Animated.View style={{ opacity: fadeAnim, paddingHorizontal: 16, marginTop: 20, marginBottom: 4 }}>
          <Text style={[styles.sectionTitle, { fontSize: 18 }]}>Emergency Tools</Text>
        </Animated.View>
        <Animated.View style={[styles.unifiedCard, { opacity: fadeAnim }]}>
          {/* Header strip removed */}
          <TouchableOpacity style={styles.cardRow} onPress={handleCall911} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="call" size={22} color="#e74c3c" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>Call 911</Text><Text style={styles.rowSub}>Ambulance · Fire · Police</Text></View>
            <View style={styles.rowBadge}><Text style={[styles.rowBadgeText, { color: '#555' }]}>CALL</Text></View>
          </TouchableOpacity>
          <View style={styles.cardDivider} />
          <TouchableOpacity style={styles.cardRow} onPress={() => navigation.navigate('Hospital')} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="location" size={22} color="#27ae60" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>Nearby Hospitals</Text><Text style={styles.rowSub}>Find emergency care near you</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#ccc" />
          </TouchableOpacity>
          <View style={styles.cardDivider} />
          <TouchableOpacity style={styles.cardRow} onPress={() => navigation.navigate('Guides')} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="book" size={22} color="#2980b9" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>First Aid Guides</Text><Text style={styles.rowSub}>CPR, burns, choking & more</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#ccc" />
          </TouchableOpacity>
          <View style={styles.cardDivider} />
          <TouchableOpacity style={styles.cardRow} onPress={() => navigation.navigate('Videos')} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="play-circle" size={22} color="#16a085" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>Video Instructions</Text><Text style={styles.rowSub}>Watch first aid videos to learn</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#ccc" />
          </TouchableOpacity>
          <View style={styles.cardDivider} />
          <TouchableOpacity style={styles.cardRow} onPress={() => handleDownload(false)} disabled={downloading} activeOpacity={0.82}>
            <View style={styles.rowIcon}>
              {downloading

                ? <ActivityIndicator size="small" color="#27ae60" />
                : <Ionicons name={isDownloaded ? 'checkmark-circle' : 'download'} size={22} color={isDownloaded ? '#27ae60' : '#e74c3c'} />}
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>
                {downloading ? `Saving guides… ${downloadProgress}/${TOTAL_GUIDES}` : isDownloaded ? 'Guides Downloaded' : 'Download Guides'}
              </Text>
              {downloading ? (
                <View style={[styles.downloadProgressWrap, { backgroundColor: isDownloaded ? '#e9f7ef' : '#fdecea' }]}>
                  <View style={[styles.downloadProgressFill, { width: `${(downloadProgress / TOTAL_GUIDES) * 100}%`, backgroundColor: isDownloaded ? '#27ae60' : '#e74c3c' }]} />
                </View>
              ) : (
                <Text style={styles.rowSub}>
                  {isDownloaded ? `${TOTAL_GUIDES} guides saved — works offline` : `Save all ${TOTAL_GUIDES} guides for offline use`}
                </Text>
              )}
            </View>
            {!downloading && !isDownloaded && (
              <Ionicons name="chevron-forward" size={18} color="#ccc" />
            )}
          </TouchableOpacity>
          <View style={styles.cardDivider} />
          <TouchableOpacity style={styles.cardRow} onPress={() => navigation.navigate('Sources')} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="document-text" size={22} color="#8e44ad" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>Sources & References</Text><Text style={styles.rowSub}>Medical guidelines & literature</Text></View>
            <Ionicons name="chevron-forward" size={18} color="#ccc" />
          </TouchableOpacity>
        </Animated.View>


        {/* Sign up promo */}
        <Animated.View style={{ opacity: fadeAnim, paddingHorizontal: 16, marginTop: 24, marginBottom: 14 }}>
          <Text style={[styles.sectionTitle, { fontSize: 18 }]}>Member Benefits</Text>
        </Animated.View>
        <Animated.View style={{ opacity: fadeAnim, paddingHorizontal: 16 }}>
          <View style={styles.perkGrid}>
            {MEMBER_PERKS.map((p) => (
              <View key={p.label} style={styles.perkCard}>
                <View style={styles.perkIconWrap}><Ionicons name={p.icon} size={22} color={p.color} /></View>
                <Text style={styles.perkLabel}>{p.label}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity style={styles.registerBtn} onPress={handleSignUp} activeOpacity={0.85}>
            <Ionicons name="person-add" size={18} color="#fff" />
            <Text style={styles.registerBtnText}>Create Account</Text>
          </TouchableOpacity>
          <View style={styles.loginBtn}>
            <Text style={styles.loginBtnText}>Already have an account?</Text>
            <TouchableOpacity onPress={handleLogIn} activeOpacity={0.7}>
              <Text style={styles.loginBtnHighlight}> Log In</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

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

      {/* Offline Guides Download Banner - Non-intrusive bottom card above navbar */}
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
                  Download content guides so you will always have access the First Aid Guides with no internet.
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
                onPress={() => handleDownload(true)}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f5f6f8' },
  contentContainer: { paddingBottom: 24 },
  // ══════ GUEST ALERTS MODAL (mirrors NotificationsScreen) ══════
  gRoot: { flex: 1, backgroundColor: '#f5f6f8' },
  gSafeArea: { backgroundColor: '#e74c3c' },
  gHeader: {
    backgroundColor: '#e74c3c',
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 15,
  },
  gCloseBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  gWelcomeRow:      { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  gWelcomeIconWrap: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center', marginRight: 12, position: 'relative' },
  gActiveDot:       { position: 'absolute', top: 1, right: 1, width: 10, height: 10, borderRadius: 5, backgroundColor: '#2ecc71', borderWidth: 2, borderColor: '#e74c3c' },
  gWelcomeInfo:     { flex: 1 },
  gWelcomeTitle:    { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 1 },
  gWelcomeSub:      { fontSize: 10, color: 'rgba(255,255,255,0.75)', marginTop: 0, fontStyle: 'italic' },
  gPillsRow:       { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 3, alignItems: 'center' },
  gPill:           { flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: 7 },
  gPillActive:     { backgroundColor: '#fff' },
  gPillText:       { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  gPillTextActive: { color: '#e74c3c', fontWeight: '800' },
  gPillDivider:    { width: 1, height: 12, backgroundColor: 'rgba(255,255,255,0.25)' },
  gCardContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 18,
    flex: 1,
    minHeight: 450,
  },
  gListHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  gAdminPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#eafaf1', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  gAdminPillTxt: { fontSize: 10, fontWeight: '800', color: '#27ae60', letterSpacing: 0.3 },
  gMarkReadBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  gMarkReadTxt: { fontSize: 12, color: '#e74c3c', fontWeight: '700' },
  gNotifCard: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf2f7',
    overflow: 'hidden',
  },
  gNewDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#e74c3c', marginRight: 6 },
  gIconBox: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  gCardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  gTitleWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  gTitle: { fontSize: 14, fontWeight: '800', flex: 1, marginRight: 8, color: '#1a1a2e' },
  gMsg: { fontSize: 13, color: '#4a5568', lineHeight: 18, marginBottom: 6 },
  gCardBottomRow: { flexDirection: 'row', alignItems: 'center' },
  gAdminBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  gAdminSenderTxt: { fontSize: 11, fontWeight: '700', color: '#e74c3c' },
  gDotSep: { marginHorizontal: 6, color: '#ccc', fontSize: 12 },
  gTime: { fontSize: 11, color: '#a0aec0', fontWeight: '500' },
  gCardActions: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  gActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  gMarkReadAction: { backgroundColor: '#fdecea', borderWidth: 1, borderColor: '#f5c6c0' },
  gMarkReadActionTxt: { fontSize: 12, fontWeight: '700', color: '#e74c3c' },
  gTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  gTagTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  gEmptyBox: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20 },
  gEmptyIconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#f0f4f8', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  gEmptyText: { textAlign: 'center', color: '#1a1a2e', fontSize: 15, fontWeight: '800' },
  gEmptySub: { textAlign: 'center', color: '#718096', marginTop: 4, fontSize: 12, lineHeight: 17 },

  appHeader:    { backgroundColor: '#e74c3c', elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 10, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0 },
  hdrInner:     { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 30, paddingBottom: 5 },
  hdrBrand:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hdrLogoWrap:  { position: 'relative' },
  hdrLogoImg:   { width: 48, height: 48 },
  hdrPulseDot:  { position: 'absolute', bottom: -1, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#e74c3c' },
  hdrTitle:     { fontSize: 17, fontWeight: '900', color: '#fff', letterSpacing: 0.5, lineHeight: 20 },
  hdrSub:       { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 0, fontStyle: 'italic' },
  hdrActions:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hdrIconBtn:    { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  hdrStrip:     { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(0,0,0,0.12)', paddingHorizontal: 16, paddingVertical: 8 },
  hdrStripText: { fontSize: 13, color: 'rgba(255,255,255,0.88)', fontWeight: '500', flex: 1 },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#c0392b', letterSpacing: 1.5, marginBottom: 6 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#1a1a2e' },

  unifiedCard:     { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, borderWidth: 1, borderColor: '#e1e4e8' },
  cardHeaderStrip: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fef5f5', paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#fce8e8' },
  cardHeaderText:  { fontSize: 11, color: '#c0392b', fontWeight: '700', letterSpacing: 0.4 },
  cardRow:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  cardDivider:     { height: 1, backgroundColor: '#e5e9ef', marginHorizontal: 16 },
  rowIcon:         { width: 42, height: 42, justifyContent: 'center', alignItems: 'center' },
  rowIconWrap:     { position: 'relative' },
  iconDot:         { position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: 7, backgroundColor: '#e74c3c', borderWidth: 2.5, borderColor: '#fff' },
  rowText:         { flex: 1 },
  rowTitle:        { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  rowSub:          { fontSize: 11, color: '#999', marginTop: 2 },
  rowBadge:        { paddingHorizontal: 0, paddingVertical: 0 },
  rowBadgeText:    { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.4 },

  downloadProgressWrap: { height: 6, borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  downloadProgressFill: { height: 6, borderRadius: 4 },


  perkGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', marginBottom: 18 },
  perkCard:    { width: '30%', backgroundColor: '#fff', borderRadius: 16, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 5 },
  perkIconWrap:{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  perkLabel:   { fontSize: 11, fontWeight: '700', color: '#1a1a2e', textAlign: 'center', lineHeight: 15 },

  registerBtn:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#27ae60', borderRadius: 14, paddingVertical: 15, gap: 9, marginBottom: 10, elevation: 4 },
  registerBtnText:   { fontSize: 15, fontWeight: '800', color: '#fff' },
  loginBtn:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, borderWidth: 1.5, borderColor: '#fff' },
  loginBtnText:      { fontSize: 14, color: '#888' },
  loginBtnHighlight: { fontSize: 14, fontWeight: '700', color: '#3498db' },

  tipCard:   { margin: 16, marginTop: 20, backgroundColor: '#ffffff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  tipHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 7 },
  tipTitle:  { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  tipText:   { fontSize: 13, color: '#64748b', lineHeight: 19 },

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
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  bottomPromptTextWrap: {
    flex: 1,
  },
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
  hdrBadgeDot:   { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
});