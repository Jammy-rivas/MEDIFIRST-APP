import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Linking, Image, Platform, SafeAreaView, StatusBar, Animated,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { logout, setAuthInitialRoute } from '../../store/authSlice';
import { setUnread, clearUnread, loadGuestSeenIds, loadDismissedIds, computeUnread } from '../../store/notifSlice';
import { loadAlertsWithCache } from '../../api/alertsCache';
import { isDownloaded } from '../../utils/offlineGuides';

const MEMBER_PERKS = [
  { icon: 'people',      color: '#2980b9', bg: '#e8f4fb', label: 'Emergency\nContacts' },
  { icon: 'person',      color: '#8e44ad', bg: '#f5eef8', label: 'Medical\nProfile' },
  { icon: 'location',    color: '#27ae60', bg: '#e9f7ef', label: 'Location\nSMS' },
  { icon: 'time',        color: '#c0392b', bg: '#fdecea', label: 'Call\nHistory' },
  { icon: 'heart',       color: '#e74c3c', bg: '#fdecea', label: 'Health\nTips' },
  { icon: 'chatbubbles', color: '#e74c3c', bg: '#fdecea', label: 'MediFirst\nAI' },
];

export default function GuestHomeScreen({ navigation }) {
  const dispatch = useDispatch();
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const [downloaded, setDownloaded] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
    initApp();
  }, []);

  // Refreshes the header colour and alerts each time this screen is shown again.
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      initApp();
    });
    return unsub;
  }, [navigation]);

  const initApp = async () => {
    try {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' && perm.canAskAgain) {
          await Location.requestForegroundPermissionsAsync();
        }
      } catch (_) {}

      setDownloaded(await isDownloaded());
    } catch (_) {}
    loadAlerts();
  };

  const loadAlerts = async () => {
    try {
      const { list } = await loadAlertsWithCache();
      const [seen, dismissed] = await Promise.all([loadGuestSeenIds(), loadDismissedIds()]);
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

  const handleCall911 = () => {
    Linking.openURL('tel:911');
  };

  const handleSignUp = () => {
    dispatch(setAuthInitialRoute('Register'));
    dispatch(logout());
  };

  const handleLogIn = () => {
    dispatch(setAuthInitialRoute('Login'));
    dispatch(logout());
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[0]}
      >
        {/* ══ HEADER (black once the guides are downloaded) ══ */}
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
          <TouchableOpacity style={styles.cardRow} onPress={handleCall911} activeOpacity={0.82}>
            <View style={styles.rowIcon}><Ionicons name="call" size={22} color="#e74c3c" /></View>
            <View style={styles.rowText}><Text style={styles.rowTitle}>Call 911</Text><Text style={styles.rowSub}>Ambulance · Fire · Police</Text></View>
            <View style={styles.rowBadge}><Text style={styles.rowBadgeText}>CALL</Text></View>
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
        </Animated.View>

        {/* Member benefits */}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f6f8' },
  contentContainer: { paddingBottom: 24 },

  appHeader: {
    backgroundColor: '#e74c3c',
    elevation: 6,
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0,
  },
  appHeaderDark: { backgroundColor: '#0f172a', shadowColor: '#000' },
  hdrInner: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 30, paddingBottom: 5 },
  hdrBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hdrLogoWrap: { position: 'relative' },
  hdrLogoImg: { width: 48, height: 48 },
  hdrPulseDot: { position: 'absolute', bottom: -1, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#e74c3c' },
  hdrTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5, lineHeight: 20 },
  hdrSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 0, fontStyle: 'italic' },
  hdrActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hdrIconBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  hdrBadgeDot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },

  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#1a1a2e' },

  unifiedCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, borderWidth: 1, borderColor: '#e1e4e8' },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  cardDivider: { height: 1, backgroundColor: '#e5e9ef', marginHorizontal: 16 },
  rowIcon: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '900', color: '#1a1a2e' },
  rowSub: { fontSize: 12.5, color: '#4a5568', fontWeight: '400', marginTop: 2 },
  rowBadge: { paddingHorizontal: 0, paddingVertical: 0 },
  rowBadgeText: { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.4 },

  perkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', marginBottom: 18 },
  perkCard: { width: '30%', backgroundColor: '#fff', borderRadius: 16, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 5 },
  perkIconWrap: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  perkLabel: { fontSize: 12, fontWeight: '800', color: '#1a1a2e', textAlign: 'center', lineHeight: 15 },

  registerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#27ae60', borderRadius: 14, paddingVertical: 15, gap: 9, marginBottom: 10, elevation: 4 },
  registerBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  loginBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, borderWidth: 1.5, borderColor: '#fff' },
  loginBtnText: { fontSize: 14, fontWeight: '700', color: '#888' },
  loginBtnHighlight: { fontSize: 14, fontWeight: '700', color: '#3498db' },

  tipCard: { margin: 16, marginTop: 20, backgroundColor: '#ffffff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  tipHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 7 },
  tipTitle: { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  tipText: { fontSize: 13, color: '#64748b', lineHeight: 19 },
});