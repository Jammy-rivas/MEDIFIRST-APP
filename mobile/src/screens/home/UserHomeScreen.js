import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Linking, Image,
  Platform, SafeAreaView, StatusBar, Modal,
} from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { logout } from '../../store/authSlice';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';
import { reportEvent } from '../../utils/activityReporter';
import { getUserNotifications } from '../../api/adminApi';
import {
  setUnread, computeUnread, loadSeenIds, loadDismissedIds,
} from '../../store/notifSlice';

// Removes spaces, dashes, dots and brackets so the messages app reads the number.
const cleanNumber = (n) => String(n || '').replace(/[\s\-().]/g, '');

// Builds an accurate subtitle from the user's saved emergency contacts.
const getNotifySubtitle = (contacts, isGuest) => {
  if (isGuest) return 'Sign in and add emergency contacts to use this';
  if (!contacts || contacts.length === 0) {
    return 'Add emergency contacts in your Profile to use this';
  }
  const names = contacts.map((c) => (c.name || '').trim()).filter(Boolean);
  if (names.length === 0) {
    return `Send your location to ${contacts.length} saved contact${contacts.length > 1 ? 's' : ''}`;
  }
  if (names.length === 1) return `Send your location to ${names[0]}`;
  if (names.length === 2) return `Send your location to ${names[0]} and ${names[1]}`;
  return `Send your location to ${names[0]}, ${names[1]} and ${names.length - 2} more`;
};

// Opens the messages app for one recipient.
const openSms = async (number, message) => {
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${number}${separator}body=${encodeURIComponent(message)}`;
  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) await Linking.openURL(url);
  return canOpen;
};

const GUIDE_RED = '#e74c3c';

const CATEGORIES = [
  { id: 'cpr', title: 'CPR', icon: 'heart', description: 'Cardiopulmonary Resuscitation' },
  { id: 'choking', title: 'Choking', icon: 'warning', description: 'Heimlich Maneuver' },
  { id: 'burns', title: 'Burns', icon: 'flame', description: 'Burn Treatment & Care' },
  { id: 'bleeding', title: 'Bleeding', icon: 'bandage', description: 'Stop Severe Bleeding' },
  { id: 'fractures', title: 'Fractures', icon: 'body', description: 'Broken Bone Care' },
  { id: 'seizure', title: 'Seizure', icon: 'pulse', description: 'Seizure Response' },
  { id: 'stroke', title: 'Stroke', icon: 'fitness', description: 'Stroke Emergency Care' },
];

const QUICK_TOOLS = [
  { title: 'Nearby Hospitals', sub: 'Find emergency care near you', icon: 'location', color: '#27ae60', action: 'hospital' },
  { title: 'Emergency Contacts', sub: 'Your saved emergency contacts', icon: 'people', color: '#2980b9', action: 'emergency' },
  { title: 'Medical Profile', sub: 'Blood type, allergies & more', icon: 'person', color: '#8e44ad', action: 'profile' },
  { title: 'Video Instructions', sub: 'Watch how-to first aid videos', icon: 'play-circle', color: '#16a085', action: 'videos' },
];

export default function UserHomeScreen({ navigation }) {
  const dispatch = useDispatch();
  const { user, isGuest } = useSelector((state) => state.auth);
  const unreadCount = useSelector((state) => state.notif?.unread ?? 0);
  const firstName = user?.firstName || null;

  const [locating, setLocating] = useState(false);
  const [notifyVisible, setNotifyVisible] = useState(false);
  const [notifyList, setNotifyList] = useState([]);
  const [notifyMsg, setNotifyMsg] = useState('');
  const [contacts, setContacts] = useState([]);

  // Loads the user's emergency contacts (names + numbers). Guests have none.
  const loadContacts = useCallback(async () => {
    if (isGuest) {
      setContacts([]);
      return [];
    }
    try {
      const r = await api.get('/user/emergency-contacts');
      const list = (r.data.contacts || []).filter((c) => c.phoneNumber);
      setContacts(list);
      return list;
    } catch {
      setContacts([]);
      return [];
    }
  }, [isGuest]);

  // Recalculates the notification badge from the server list, the seen IDs,
  // and the dismissed IDs for this user.
  const refreshUnreadCount = useCallback(async () => {
    try {
      const d = await getUserNotifications();
      const list = d.notifications || [];
      const [seen, dismissed] = await Promise.all([
        loadSeenIds(user?._id),
        loadDismissedIds(user?._id),
      ]);
      const visible = list.filter((n) => !dismissed.includes(n._id));
      dispatch(setUnread(computeUnread(visible, seen)));
    } catch {
      // Keep the current badge if the request fails.
    }
  }, [dispatch, user?._id]);

  // Refresh the contacts and the badge each time this screen is shown,
  // so the subtitle and the dot stay correct after returning from other screens.
  useFocusEffect(
    useCallback(() => {
      loadContacts();
      refreshUnreadCount();
    }, [loadContacts, refreshUnreadCount])
  );

  // Asks for location permission when the app opens (used by Nearby Hospitals and Notify My Contacts).
  useEffect(() => {
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' && perm.canAskAgain) {
          await Location.requestForegroundPermissionsAsync();
        }
      } catch (_) {}
    })();
  }, []);

  // Dials, then saves the call only if the user confirms it was made.
  const dialAndLog = useCallLogger({ canLog: !isGuest, source: 'home' });

  const handleToolPress = (action) => {
    switch (action) {
      case 'hospital': navigation.navigate('Hospital'); break;
      case 'emergency': navigation.navigate('Emergency'); break;
      case 'profile': navigation.navigate('Profile'); break;
      case 'videos': navigation.navigate('Videos'); break;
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
  const handleCall911 = () => {
    dialAndLog('911', 'Emergency Services', 'emergency');
  };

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
      const msg = '🚨 EMERGENCY! I need help!\nMy location: ' + mapsLink;

      // Always fetch the latest contacts (also refreshes the subtitle).
      const list = await loadContacts();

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
  // The event is only logged when the messages app actually opened.
  const sendTo = async (contact) => {
    const opened = await openSms(cleanNumber(contact.phoneNumber), notifyMsg);
    if (opened) {
      reportEvent('emergency_sms_opened');
    } else {
      Alert.alert('Could not open messages', 'Your phone could not open the messages app.');
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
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
            <View style={styles.hdrRightGroup}>
              <TouchableOpacity
                style={styles.hdrIconBtn}
                onPress={handleOpenNotifications}
                activeOpacity={0.7}
              >
                <Ionicons name="notifications-outline" size={32} color="#fff" />
                {unreadCount > 0 && <View style={styles.hdrBadgeDot} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.hdrIconBtn}
                onPress={handleLogout}
                activeOpacity={0.7}
              >
                <Ionicons name="log-out-outline" size={32} color="#fff" />
              </TouchableOpacity>
            </View>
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
          <TouchableOpacity style={styles.emergencyRow} onPress={handleCall911} activeOpacity={0.82}>
            <View style={styles.emergencyRowIcon911}>
              <Ionicons name="call" size={22} color="#fff" />
            </View>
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
              <Text style={styles.emergencyRowTitle}>{locating ? 'Getting Location…' : 'Notify My Contacts'}</Text>
              <Text style={styles.emergencyRowSub} numberOfLines={2}>
                {getNotifySubtitle(contacts, isGuest)}
              </Text>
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
            <TouchableOpacity
              key={tool.title}
              style={styles.toolCard}
              onPress={() => handleToolPress(tool.action)}
              activeOpacity={0.8}
            >
              <View style={styles.toolIcon}>
                <Ionicons name={tool.icon} size={24} color={tool.color} />
              </View>
              <Text style={styles.toolTitle}>{tool.title}</Text>
              <Text style={styles.toolSub}>{tool.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Guides</Text>
        </View>
        <View style={styles.unifiedCard}>
          {CATEGORIES.map((cat, idx) => (
            <React.Fragment key={cat.id}>
              <TouchableOpacity
                style={styles.tipRow}
                onPress={() => navigation.navigate('Guides', { screen: 'GuidesList', params: { category: cat.id } })}
                activeOpacity={0.75}
              >
                <View style={styles.tipIcon}>
                  <Ionicons name={cat.icon} size={22} color={GUIDE_RED} />
                </View>
                <View style={styles.tipBody}>
                  <Text style={styles.tipTitle}>{cat.title}</Text>
                  <Text style={styles.tipText}>{cat.description}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#cbd5e1" />
              </TouchableOpacity>
              {idx < CATEGORIES.length - 1 && <View style={styles.cardDivider} />}
            </React.Fragment>
          ))}
        </View>

        {/* ══ DISCLAIMER ══ */}
        <View style={[styles.unifiedCard, { margin: 16, marginTop: 20, padding: 16 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 7 }}>
            <Ionicons name="alert-circle" size={16} color="#f39c12" />
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#1a1a2e' }}>Disclaimer</Text>
          </View>
          <Text style={{ fontSize: 12.5, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginTop: 4 }}>
            This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or your local emergency number.
          </Text>
        </View>
      </ScrollView>

      {/* ══ FLOATING CHAT BUBBLE ══ */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={() => navigation.navigate('Chatbot')}
        activeOpacity={0.85}
      >
        <Ionicons name="chatbubbles" size={26} color="#fff" />
      </TouchableOpacity>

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
  container: { flex: 1, backgroundColor: '#f5f6f8' },
  contentContainer: { paddingBottom: 16 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 28 },
  sheetHandle: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#ddd', alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#1a1a2e', textAlign: 'center' },
  sheetSub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 14, lineHeight: 17 },
  contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 10 },
  contactName: { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  contactNum: { fontSize: 13, color: '#64748b', marginTop: 2 },
  sendBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#27ae60', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  sendBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '800' },
  sheetCancel: { marginTop: 14, backgroundColor: '#f0f0f0', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  sheetCancelTxt: { fontSize: 15, fontWeight: '700', color: '#555' },

  appHeader: { backgroundColor: '#e74c3c', elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 10, paddingTop: 30, paddingBottom: 0 },
  hdrInner: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 40, paddingBottom: 9 },
  hdrBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hdrLogoWrap: { position: 'relative' },
  hdrLogoImg: { width: 48, height: 48 },
  hdrPulseDot: { position: 'absolute', bottom: -1, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#e74c3c' },
  hdrTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5, lineHeight: 20 },
  hdrSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 0, fontStyle: 'italic' },
  hdrIconBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  hdrBadgeDot: { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  hdrRightGroup: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  hdrStrip: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(0,0,0,0.12)', paddingHorizontal: 16, paddingVertical: 8 },
  hdrStripText: { fontSize: 15, color: 'rgba(255,255,255,0.88)', fontWeight: '700', flex: 1 },

  sectionHeader: { paddingHorizontal: 16, marginTop: 10, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1a1a2e', letterSpacing: 0.2 },

  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, justifyContent: 'space-between', gap: 12 },
  toolCard: { width: '47%', backgroundColor: '#fff', borderRadius: 13, padding: 15, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  toolIcon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  toolTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 3, letterSpacing: 0.2 },
  toolSub: { fontSize: 12.5, color: '#0f172a', fontWeight: '400', lineHeight: 18 },

  emergencyCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, borderWidth: 1, borderColor: '#f0f0f0' },
  emergencyRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 15, gap: 14 },
  emergencyDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  emergencyRowIcon911: { width: 46, height: 46, borderRadius: 13, backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center' },
  emergencyRowIconSMS: { width: 46, height: 46, borderRadius: 13, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center' },
  emergencyRowText: { flex: 1 },
  emergencyRowTitle: { fontSize: 15, fontWeight: '900', color: '#1a1a2e' },
  emergencyRowSub: { fontSize: 12.5, color: '#0f172a', fontWeight: '400', marginTop: 2 },
  emergencyBadge: { backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 0 },
  emergencyBadgeText: { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.5 },

  unifiedCard: {
    marginHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  tipRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 14 },
  tipIcon: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  tipText: { fontSize: 12.5, color: '#0f172a', fontWeight: '400', lineHeight: 18 },
  cardDivider: { height: 1, backgroundColor: '#f1f5f9', marginHorizontal: 16 },

  floatingBtn: {
    position: 'absolute',
    bottom: 70,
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
});