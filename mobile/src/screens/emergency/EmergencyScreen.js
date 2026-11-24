import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  ScrollView, Linking, Alert, SafeAreaView, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useSelector } from 'react-redux';
import { getPublicHotlines } from '../../api/adminApi';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';

const EMERGENCY_NUMBERS = [
  { title: 'Emergency Services', number: '911', sub: 'Police · Ambulance · Fire Department', icon: 'call', color: '#e74c3c', bg: '#fdecea' },
];

const FIRST_AID_TIPS = [
  { icon: 'heart',       color: '#e74c3c', title: 'Cardiac Arrest / CPR', tip: 'Call 911. Give 30 compressions at 100–120/min, 2 rescue breaths. Use AED if available. Repeat until help arrives.' },
  { icon: 'warning',     color: '#e74c3c', title: 'Choking',              tip: 'Give 5 firm back blows between shoulder blades, then 5 abdominal thrusts (Heimlich). Repeat until cleared.' },
  { icon: 'flame',       color: '#e74c3c', title: 'Burns',                tip: 'Cool under running water for 10–20 min. Do not use ice, butter, or creams. Cover loosely with a sterile bandage.' },
  { icon: 'bandage',     color: '#e74c3c', title: 'Severe Bleeding',      tip: 'Apply firm continuous pressure with a clean cloth. Do not remove. Elevate the limb if possible and call 911.' },
  { icon: 'body',        color: '#e74c3c', title: 'Fractures',            tip: 'Keep the injured limb immobilized. Do not try to realign bones. Apply ice packs wrapped in cloth.' },
  { icon: 'pulse',       color: '#e74c3c', title: 'Seizures',             tip: 'Clear hazards. Place on their side. Do not restrain or put anything in their mouth. Time the seizure.' },
  { icon: 'thermometer', color: '#e74c3c', title: 'Heat Stroke',          tip: 'Move person to a cooler environment. Remove excess clothing. Apply cool, wet cloths to skin. Call 911 if severe.' },
];

// Removes spaces, dashes, dots and brackets so the messages app reads the number.
const cleanNumber = (n) => String(n || '').replace(/[\s\-().]/g, '');

function SectionHeader({ title, labelColor }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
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

  useEffect(() => {
    loadContacts();
    (async () => {
      try {
        const d = await getPublicHotlines();
        setAdminHotlines(d.hotlines || []);
      } catch { /* keep static list */ }
    })();
  }, []);

  // Admin-managed hotlines (from backend) take priority, then the built-in list as fallback.
  const hotlines = [
    ...adminHotlines.map((h) => ({
      title: h.name, number: h.number, sub: h.description || 'Admin-managed hotline',
      icon: 'call', color: '#e74c3c', bg: '#fdecea',
    })),
    ...EMERGENCY_NUMBERS,
  ];

  const callNumber = (number, title) => {
    Alert.alert(`📞 ${title}`, `Call ${number}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Now', style: 'destructive', onPress: () => dialAndLog(number, title) },
    ]);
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

      // Reload contacts so the list is current.
      const latest = await loadContacts();

      if (latest.length === 0) {
        Alert.alert(
          'No Emergency Contacts',
          'Add emergency contacts in your Profile first.'
        );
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
  const sendTo = async (contact) => {
    const opened = await openSms(cleanNumber(contact.phoneNumber), notifyMsg);
    if (!opened) Alert.alert('Could not open messages', 'Your phone could not open the messages app.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>

      {/* ══ HEADER ══ */}
      <SafeAreaView style={styles.appHeader}>
        {Platform.OS === 'android' && (
          <View style={{ height: StatusBar.currentHeight || 0 }} />
        )}
        <View style={styles.hdrInner}>
          <View>
            <Text style={styles.hdrTitle}>Emergency Center</Text>
            <Text style={styles.hdrSub}>Critical services & guidance</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* ══ QUICK ACTIONS ══ */}
      <SectionHeader label="QUICK ACTIONS" title="Emergency Tools" labelColor="#e74c3c" />

      <View style={styles.unifiedCard}>
        <TouchableOpacity style={styles.cardRow} onPress={() => callNumber('911', 'Emergency Services')} activeOpacity={0.82}>
          <View style={[styles.rowIcon, { backgroundColor: '#e74c3c' }]}>
            <Ionicons name="call" size={22} color="#fff" />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Call 911</Text>
            <Text style={styles.rowSub}>Ambulance · Fire · Police</Text>
          </View>
          <View style={[styles.rowBadge, { backgroundColor: '#fdecea' }]}>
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
            <Text style={styles.rowSub}>
              {contacts.length > 0
                ? 'Send Location based on emergency contacts'
                : 'Add emergency contacts in your Profile to use this'}
            </Text>
          </View>
          <View style={[styles.rowBadge, { backgroundColor: '#e9f7ef' }]}>
            <Text style={styles.rowBadgeText}>SMS</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* ══ EMERGENCY NUMBERS ══ */}
      <SectionHeader label="EMERGENCY NUMBERS" title="Emergency Numbers" labelColor="#e74c3c" />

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

      {/* ══ FIRST AID PROTOCOLS ══ */}
      <SectionHeader label="QUICK REFERENCE" title="First Aid Protocols" labelColor="#e74c3c" />

      <View style={styles.unifiedCard}>
        {FIRST_AID_TIPS.map((item, idx) => (
          <React.Fragment key={item.title}>
            <View style={styles.tipRow}>
              <View style={styles.tipIcon}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={styles.tipBody}>
                <Text style={styles.tipTitle}>{item.title}</Text>
                <Text style={styles.tipText}>{item.tip}</Text>
              </View>
            </View>
            {idx < FIRST_AID_TIPS.length - 1 && <View style={styles.cardDivider} />}
          </React.Fragment>
        ))}
      </View>

      {/* ── Disclaimer ── */}
      <View style={styles.disclaimer}>
        <Ionicons name="shield-checkmark" size={15} color="#aaa" />
        <Text style={styles.disclaimerText}>
          This app provides general first aid guidance only and is not a substitute for professional medical advice. Always seek qualified emergency assistance immediately.
        </Text>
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
  container:        { flex: 1, backgroundColor: '#f5f6f8' },
  contentContainer: { paddingBottom: 20 },

  appHeader: { backgroundColor: '#e74c3c', elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 8 },
  hdrInner:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, paddingTop: 24 },
  hdrTitle:  { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  hdrSub:    { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 1, fontStyle: 'italic' },

  sectionHeader: { paddingHorizontal: 16, marginTop: 10, marginBottom: 12 },
  sectionLabel:  { fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  sectionTitle:  { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },

  unifiedCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  cardRow:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  cardDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  rowIcon:     { width: 46, height: 46, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  rowText:     { flex: 1 },
  rowTitle:    { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  rowNumber:   { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  rowSub:      { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
  rowBadge:    { backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 0 },
  rowBadgeText:{ fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.4 },

  tipRow:   { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 13, alignItems: 'flex-start' },
  tipIcon:  { width: 42, height: 42, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  tipBody:  { flex: 1 },
  tipTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  tipText:  { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },

  disclaimer:     { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginHorizontal: 16, marginTop: 20, padding: 14, backgroundColor: '#f0f0f0', borderRadius: 12 },
  disclaimerText: { flex: 1, fontSize: 12.5, color: '#0f172a', fontWeight: '500', lineHeight: 18 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:        { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 28 },
  sheetHandle:  { width: 40, height: 5, borderRadius: 3, backgroundColor: '#ddd', alignSelf: 'center', marginBottom: 12 },
  sheetTitle:   { fontSize: 17, fontWeight: '800', color: '#1a1a2e', textAlign: 'center' },
  sheetSub:     { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 14, lineHeight: 17 },
  contactRow:   { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 10 },
  contactName:  { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  contactNum:   { fontSize: 13, color: '#64748b', marginTop: 2 },
  sendBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#27ae60', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  sendBtnTxt:   { color: '#fff', fontSize: 13, fontWeight: '800' },
  sheetCancel:  { marginTop: 14, backgroundColor: '#f0f0f0', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  sheetCancelTxt: { fontSize: 15, fontWeight: '700', color: '#555' },
});