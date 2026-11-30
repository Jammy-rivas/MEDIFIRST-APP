import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  ScrollView, Linking, Alert, SafeAreaView, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { getPublicHotlines } from '../../api/adminApi';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';
import { getAllGuides } from '../../api/firstAidApi';
import { mergeWithCatalog } from '../../data/guideMerge';
import { readSavedGuides } from '../../utils/offlineGuides';
import { reportEvent } from '../../utils/activityReporter';

const EMERGENCY_NUMBERS = [
  { title: 'Philippine Red Cross', number: '143', sub: 'National Headquarters & Disaster Management', icon: 'call', color: '#e74c3c' },
  { title: 'National Emergency Hotline', number: '911', sub: 'Police · Ambulance · Fire Department', icon: 'call', color: '#e74c3c' },
];

// Protocols shown on the Emergency Center. They use the same guides as the First Aid Guides list.
// Each one shows the guide's description and its steps (text only). They are NOT clickable,
// so the user can read everything right here without leaving the Emergency Center.
const PROTOCOL_ORDER = [
  { guideId: 'local_cpr', icon: 'heart' },
  { guideId: 'local_choking', icon: 'warning' },
  { guideId: 'local_burns', icon: 'flame' },
  { guideId: 'local_bleeding', icon: 'bandage' },
  { guideId: 'local_fractures', icon: 'body' },
  { guideId: 'local_seizure', icon: 'pulse' },
  { guideId: 'local_stroke', icon: 'fitness' },
];


// Removes spaces, dashes, dots and brackets so the messages app reads the number.
const cleanNumber = (n) => String(n || '').replace(/[\s\-().]/g, '');

// Builds an accurate subtitle from the user's saved emergency contacts.
// TIP: move this into src/utils/ and import it in UserHomeScreen too, so both stay in sync.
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

function SectionHeader({ title }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// Read-only list of numbered steps (title + description). Images are left out to keep the page short.
function StepList({ steps }) {
  const list = Array.isArray(steps) ? steps : [];
  return (
    <View>
      {list.map((s, i) => (
        <View key={s.stepNumber ?? i} style={styles.stepRow}>
          <View style={styles.stepNum}>
            <Text style={styles.stepNumTxt}>{s.stepNumber ?? i + 1}</Text>
          </View>
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>{s.title}</Text>
            {!!s.description && <Text style={styles.stepDesc}>{s.description}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

// Opens the SMS app with one recipient and a message.
const openSms = async (number, message) => {
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${number}${separator}body=${encodeURIComponent(message)}`;
  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) await Linking.openURL(url);
  return canOpen;
};

export default function EmergencyScreen() {
  const [locating, setLocating] = useState(false);
  const [adminHotlines, setAdminHotlines] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [notifyVisible, setNotifyVisible] = useState(false);
  const [notifyList, setNotifyList] = useState([]);
  const [notifyMsg, setNotifyMsg] = useState('');
  // The 7 guides as the admin manages them. Hidden guides are left out.
  const [merged, setMerged] = useState(() => mergeWithCatalog([]));
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await getAllGuides({});
        const list = (data?.guides || []).filter((g) => g && g.title);
        if (alive) setMerged(mergeWithCatalog(list));
      } catch {
        const saved = await readSavedGuides();
        if (alive) setMerged(mergeWithCatalog(saved));
      }
    })();
    return () => { alive = false; };
  }, []);

  const PROTOCOLS = PROTOCOL_ORDER.map((p) => {
    const guide = merged.find((g) => g._id === p.guideId);
    return guide ? { ...p, guide } : null;
  }).filter(Boolean);
  const { isGuest } = useSelector((state) => state.auth);
  const dialAndLog = useCallLogger({ canLog: !isGuest, source: 'emergency' });

  // Loads the signed-in user's emergency contacts. Guests get an error and see no contacts.
  const loadContacts = async () => {
    try {
      const r = await api.get('/user/emergency-contacts');
      const list = (r.data.contacts || []).filter((c) => c.phoneNumber);
      setContacts(list);
      return list;
    } catch {
      setContacts([]);
      return [];
    }
  };

  // Reload contacts every time this screen comes into focus,
  // so the subtitle updates after the user adds/edits/removes a contact in Profile.
  useFocusEffect(
    useCallback(() => {
      if (isGuest) {
        setContacts([]);
      } else {
        loadContacts();
      }
    }, [isGuest])
  );

  useEffect(() => {
    (async () => {
      try {
        const d = await getPublicHotlines();
        setAdminHotlines(d.hotlines || []);
      } catch { /* keep static list */ }
    })();
  }, []);

  // Admin-managed hotlines take priority, then the built-in list as a fallback.
  const hotlines = [
    ...adminHotlines.map((h) => ({
      title: h.name, number: h.number, sub: h.description || 'Admin-managed hotline',
    })),
    ...EMERGENCY_NUMBERS,
  ];

  const callNumber = (number, title) => {
    dialAndLog(number, title);
  };

  // Gets the location, then opens the contact list. Each contact gets its own Send button.
  const openNotify = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location access is required.');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = loc.coords;
      const mapsLink = `https://maps.google.com/?q=${latitude},${longitude}`;
      const msg = `🚨 EMERGENCY! I need help!\nMy location: ${mapsLink}\nLat: ${latitude.toFixed(6)}, Long: ${longitude.toFixed(6)}`;

      const latest = await loadContacts();

      if (latest.length === 0) {
        Alert.alert('No Emergency Contacts', 'Add emergency contacts in your Profile first.');
        return;
      }

      setNotifyList(latest);
      setNotifyMsg(msg);
      setNotifyVisible(true);
    } catch {
      Alert.alert('Error', 'Could not get location. Check your settings.');
    } finally {
      setLocating(false);
    }
  };

  // Opens the messages app for one contact.
  // Events are only reported when the messages app actually opened.
  const sendTo = async (contact) => {
    const opened = await openSms(cleanNumber(contact.phoneNumber), notifyMsg);
    if (opened) {
      reportEvent('emergency_sms_opened');
      reportEvent('report_submitted');
    } else {
      Alert.alert('Could not open messages', 'Your phone could not open the messages app.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>

      {/* ══ HEADER ══ */}
      <SafeAreaView style={styles.appHeader}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={styles.hdrInner}>
          <View>
            <Text style={styles.hdrTitle}>Emergency Center</Text>
            <Text style={styles.hdrSub}>Critical services & guidance</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* ══ QUICK ACTIONS ══ */}
      <SectionHeader title="Emergency Tools" />

      <View style={styles.unifiedCard}>
        <TouchableOpacity style={styles.cardRow} onPress={() => callNumber('911', 'Emergency Services')} activeOpacity={0.82}>
          <View style={[styles.rowIcon, { backgroundColor: '#e74c3c' }]}>
            <Ionicons name="call" size={22} color="#fff" />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Call 911</Text>
            <Text style={styles.rowSub}>Ambulance · Fire · Police</Text>
          </View>
          <View style={styles.rowBadge}>
            <Text style={styles.rowBadgeText}>CALL</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.cardDivider} />
        <TouchableOpacity style={styles.cardRow} onPress={openNotify} disabled={locating} activeOpacity={0.82}>
          <View style={[styles.rowIcon, { backgroundColor: '#27ae60' }]}>
            <Ionicons name={locating ? 'hourglass-outline' : 'people'} size={22} color="#fff" />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{locating ? 'Getting Location…' : 'Notify My Contacts'}</Text>
            <Text style={styles.rowSub} numberOfLines={2}>
              {getNotifySubtitle(contacts, isGuest)}
            </Text>
          </View>
          <View style={styles.rowBadge}>
            <Text style={styles.rowBadgeText}>SMS</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* ══ EMERGENCY NUMBERS ══ */}
      <SectionHeader title="Emergency Numbers" />

      <View style={styles.unifiedCard}>
        {hotlines.map((e, idx) => (
          <React.Fragment key={`${e.title}-${e.number}`}>
            <TouchableOpacity style={styles.cardRow} onPress={() => callNumber(e.number, e.title)} activeOpacity={0.82}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{e.title}</Text>
                <Text style={styles.rowNumber}>{e.number}</Text>
                <Text style={styles.rowSub}>{e.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#bbb" />
            </TouchableOpacity>
            {idx < hotlines.length - 1 && <View style={styles.cardDivider} />}
          </React.Fragment>
        ))}
      </View>

      {/* ══ FIRST AID PROTOCOLS (same content as the guides, read-only, not clickable) ══ */}
      <SectionHeader title="First Aid Protocols" />

      <View style={styles.unifiedCard}>
        {PROTOCOLS.map((p, idx) => {
          const variants = Array.isArray(p.guide.variants) ? p.guide.variants : [];
          return (
            <React.Fragment key={p.guideId}>
              <View style={styles.protoBlock}>
                <View style={styles.protoHeader}>
                  <View style={styles.tipIcon}>
                    <Ionicons name={p.icon} size={22} color="#e74c3c" />
                  </View>
                  <View style={styles.tipBody}>
                    <Text style={styles.tipTitle}>{p.guide.title}</Text>
                    <Text style={styles.tipText}>{p.guide.description}</Text>
                  </View>
                </View>

                {variants.length > 0 ? (
                  variants.map((v) => (
                    <View key={v._id || v.title} style={styles.variantBlock}>
                      <Text style={styles.variantTitle}>
                        {v.variantLabel || v.title}{v.ageNote ? ` · ${v.ageNote}` : ''}
                      </Text>
                      <StepList steps={v.steps} />
                    </View>
                  ))
                ) : (
                  <View style={styles.variantBlock}>
                    <StepList steps={p.guide.steps} />
                  </View>
                )}
              </View>
              {idx < PROTOCOLS.length - 1 && <View style={styles.cardDivider} />}
            </React.Fragment>
          );
        })}
      </View>

      {/* ══ DISCLAIMER ══ */}
      <View style={styles.unifiedCard}>
        <View style={styles.tipRow}>
          <View style={styles.tipIcon}>
            <Ionicons name="alert-circle" size={22} color="#f39c12" />
          </View>
          <View style={styles.tipBody}>
            <Text style={styles.tipTitle}>Disclaimer</Text>
            <Text style={styles.tipText}>
              This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or your local emergency number.
            </Text>
          </View>
        </View>
      </View>

      <View style={{ height: 30 }} />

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f6f8' },
  contentContainer: { paddingBottom: 20 },

  appHeader: { backgroundColor: '#e74c3c', elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 8 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, paddingTop: 24 },
  hdrTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  hdrSub: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 1, fontStyle: 'italic' },

  sectionHeader: { paddingHorizontal: 16, marginTop: 10, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },

  unifiedCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  cardDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  rowIcon: { width: 46, height: 46, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  rowNumber: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  rowSub: { fontSize: 12.5, fontWeight: '400', color: '#0f172a', lineHeight: 18 },
  rowBadge: { backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 0 },
  rowBadgeText: { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.4 },

  tipRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 13, alignItems: 'flex-start' },
  tipIcon: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  tipText: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },

  // First Aid Protocols (read-only)
  protoBlock: { paddingBottom: 14 },
  protoHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, gap: 13, alignItems: 'flex-start' },
  variantBlock: { paddingHorizontal: 16, marginTop: 10 },
  variantTitle: { fontSize: 13, fontWeight: '800', color: '#c0392b', marginBottom: 6, letterSpacing: 0.2 },
  stepRow: { flexDirection: 'row', gap: 10, marginBottom: 10, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  stepNumTxt: { fontSize: 11, fontWeight: '800', color: '#e74c3c' },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', lineHeight: 18 },
  stepDesc: { fontSize: 12.5, fontWeight: '400', color: '#334155', lineHeight: 18, marginTop: 1 },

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
});