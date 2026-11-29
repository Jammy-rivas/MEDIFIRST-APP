import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Linking, Alert, ActivityIndicator,
  ScrollView, SafeAreaView, StatusBar, Platform, Modal, TextInput,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';
import { reportEvent } from '../../utils/activityReporter';



const SEARCH_RADIUS = 5000;
const GPS_TIMEOUT_MS = 8000;
const NEARBY_REQUEST_TIMEOUT_MS = 40000;
const DUPLICATE_DISTANCE_M = 300;

const C = {
  primary: '#27ae60',
  gray: '#64748b',
  text: '#0f172a',
  sub: '#64748b',
  muted: '#94a3b8',
  border: '#e2e8f0',
  bg: '#f5f7fa',
  card: '#ffffff',
  danger: '#e74c3c',
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const normName = (s = '') => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Shows meters under 1 km (for example "350 m away"), kilometers above that.
function formatDistance(m) {
  if (m === null || m === undefined || Number.isNaN(m)) return 'Distance not set';
  if (m < 1000) return `${Math.round(m)} m away`;
  return `${(m / 1000).toFixed(1)} km away`;
}

function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hasValidCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
}

// Merges the same hospital listed twice, and hides nearby results that are already in MediFirst Verified.
function cleanNearbyList(list, curatedNames) {
  const out = [];
  list.forEach((h) => {
    const n = normName(h.name);
    if (curatedNames.has(n)) return;
    const dup = out.find(
      (o) =>
        normName(o.name) === n &&
        getDistanceMeters(o.lat, o.lng, h.lat, h.lng) < DUPLICATE_DISTANCE_M
    );
    if (dup) {
      if (!dup.phone && h.phone) dup.phone = h.phone;
      return;
    }
    out.push({ ...h });
  });
  return out;
}

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

function normalizePhone(p) {
  if (!p) return '';
  return String(p).replace(/[^\d+]/g, '');
}

async function getQuickLocation() {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 }).catch(() => null);
  try {
    const fresh = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
      GPS_TIMEOUT_MS,
      'GPS timed out'
    );
    return fresh.coords;
  } catch {
    if (last?.coords) return last.coords;
    throw new Error('Could not get your location. Turn on GPS and tap Try Again.');
  }
}

const openMapsSearch = (name, city) => {
  const q = encodeURIComponent(`${name} ${city || ''} Philippines`.trim());
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
};

const getDirections = (lat, lng, name) => {
  const url = hasValidCoords(lat, lng)
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
  Linking.openURL(url);
};

// ── Small components (kept outside the screen so they don't re-mount) ────────

function ActionButton({ label, icon, onPress }) {
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress} activeOpacity={0.8}>
      <Ionicons name={icon} size={15} color={C.text} />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}

// Call when a number exists, otherwise Find number. Same style for both.
function CallAction({ phone, name, onCall }) {
  const hasPhone = !!(phone && String(phone).trim().length > 0);
  return hasPhone
    ? <ActionButton label="Call" icon="call-outline" onPress={() => onCall(phone, name)} />
    : <ActionButton label="Find number" icon="search-outline" onPress={() => openMapsSearch(name)} />;
}

// One line of text with a small icon on the left (address or phone number).
function InfoLine({ text, icon }) {
  const safeText = text || '';
  const isPhone =
    safeText &&
    (safeText.includes('+') || safeText.includes('-') || /\d{7}/.test(safeText)) &&
    !safeText.toLowerCase().includes('street') &&
    !safeText.toLowerCase().includes('avenue') &&
    !safeText.toLowerCase().includes('rd') &&
    !safeText.toLowerCase().includes('brgy');

  const iconEl = icon ? <Ionicons name={icon} size={13} color={C.gray} style={styles.infoIcon} /> : null;

  if (isPhone) {
    const numbers = safeText
      .split(/[,/;\n]|(\s+or\s+)/i)
      .map((n) => (n || '').trim())
      .filter((n) => n.length > 3 && /\d/.test(n));
    if (numbers.length > 0) {
      return (
        <View style={{ marginTop: 3 }}>
          {numbers.map((num, idx) => (
            <View key={idx} style={styles.infoLine}>
              {iconEl}
              <Text style={[styles.infoText, { color: C.text, fontWeight: '500' }]} numberOfLines={1}>
                {num}
              </Text>
            </View>
          ))}
        </View>
      );
    }
  }

  return (
    <View style={styles.infoLine}>
      {iconEl}
      <Text style={styles.infoText} numberOfLines={2}>{safeText}</Text>
    </View>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export default function HospitalLocatorScreen() {
  const navigation = useNavigation();
  const { isGuest } = useSelector((state) => state.auth);
  // Dials the number, then asks "Did you make this call?" and saves to Call History on Yes.
  const dialAndLog = useCallLogger({ canLog: !isGuest, source: 'hospital' });

  const [curated, setCurated] = useState([]);

  const [location, setLocation] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(true);
  const [nearbyMsg, setNearbyMsg] = useState('Getting your location…');
  const [nearbyError, setNearbyError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [detailItem, setDetailItem] = useState(null);
  const [callChoiceModal, setCallChoiceModal] = useState(null);

  // Call a hospital: handles single or multiple numbers (comma/slash separated).
  const callHospital = (phone, name) => {
    const raw = (phone || '').trim();
    if (!raw) {
      Alert.alert('No Phone Number', `${name} has no number in our list. Open Google Maps to find it?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Find Number', onPress: () => openMapsSearch(name) },
      ]);
      return;
    }

    // Split multiple numbers by common separators (comma, slash, semicolon, newline, 'or')
    const numbers = raw
      .split(/[,/;\n]|(\s+or\s+)/i)
      .map((n) => (n || '').trim())
      .filter((n) => n.length > 3 && /\d/.test(n));

    if (numbers.length > 1) {
      setCallChoiceModal({ name, numbers });
      return;
    }

    const p = normalizePhone(raw);
    if (!p) {
      Alert.alert('No Phone Number', `${name} has no valid number in our list. Open Google Maps to find it?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Find Number', onPress: () => openMapsSearch(name) },
      ]);
      return;
    }

    Alert.alert(`Call ${name}`, `Dial ${raw}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call', onPress: () => dialAndLog(p, name) },
    ]);
  };

  const loadCurated = useCallback(async () => {
    try {
      const r = await api.get('/hospitals');
      setCurated((r.data.hospitals || []).filter((h) => h.name));
    } catch {
      setCurated([]);
    }
  }, []);

  const loadNearby = useCallback(async () => {
    setNearbyLoading(true);
    setNearbyError(null);
    setNearbyMsg('Getting your location…');

    const slowTimer = setTimeout(() => {
      setNearbyMsg('Still searching. This can take a moment.');
    }, 6000);

    let stage = 'location';
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setNearbyError('Location permission is needed to find hospitals near you.');
        setNearby([]);
        return;
      }

      const coords = await getQuickLocation();
      setLocation({ latitude: coords.latitude, longitude: coords.longitude });

      stage = 'server';
      setNearbyMsg('Searching nearby hospitals…');
      const r = await api.get('/hospitals/nearby', {
        params: { lat: coords.latitude, lng: coords.longitude },
        timeout: NEARBY_REQUEST_TIMEOUT_MS,
      });

      const withDistance = (r.data.hospitals || [])
        .map((h) => ({
          ...h,
          distanceMeters: getDistanceMeters(coords.latitude, coords.longitude, h.lat, h.lng),
        }))
        .filter((h) => h.distanceMeters <= SEARCH_RADIUS);

      setNearby(withDistance);
      reportEvent('hospital_searched');
    } catch (err) {
      setNearby([]);
      setNearbyError(
        stage === 'location'
          ? err.message
          : err?.response?.data?.message || 'Could not load nearby hospitals. Tap Try Again.'
      );
    } finally {
      clearTimeout(slowTimer);
      setNearbyLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurated();
    loadNearby();
  }, [loadCurated, loadNearby]);

  const refreshAll = () => {
    loadCurated();
    loadNearby();
  };

  // Names from the admin list, used to hide the same hospital in the nearby list.
  const curatedNames = useMemo(() => new Set(curated.map((h) => normName(h.name))), [curated]);

  const cleanedNearby = useMemo(() => cleanNearbyList(nearby, curatedNames), [nearby, curatedNames]);

  // Admin hospitals, in the same shape as nearby results. Distance appears when the admin saved coordinates.
  const verifiedItems = useMemo(
    () =>
      curated
        .filter((h) => h.isActive !== false) // only listed facilities (isActive) appear
        .map((h) => {
        // The Hospital model stores location.coordinates as [longitude, latitude].
        // Also accepts latitude/longitude in case the API sends them separately.
        const lat = Number(h.latitude ?? h.location?.coordinates?.[1]);
        const lng = Number(h.longitude ?? h.location?.coordinates?.[0]);
        const ok = hasValidCoords(lat, lng);
        return {
          id: `v_${h._id}`,
          name: h.name,
          address: h.address || 'No address listed',
          phone: h.phone || null,
          isVerified: true,
          lat: ok ? lat : null,
          lng: ok ? lng : null,
          distanceMeters: ok && location
            ? getDistanceMeters(location.latitude, location.longitude, lat, lng)
            : null,
        };
      }),
    [curated, location]
  );

  const nearbyItems = useMemo(
    () => cleanedNearby.map((h) => ({ ...h, isVerified: false })),
    [cleanedNearby]
  );

  const q = searchQuery.toLowerCase().trim();
  const matches = (h) =>
    !q ||
    (h.name || '').toLowerCase().includes(q) ||
    (h.address || '').toLowerCase().includes(q);

  const allItems = useMemo(() => [...verifiedItems, ...nearbyItems], [verifiedItems, nearbyItems]);

  // The list shows only hospitals within 5 km of the user (Hospital Directory module, item 1).
  // Nearby results are already limited to 5 km. Admin-listed hospitals are checked by their coordinates.
  // If the user's location is not available yet, the listed hospitals are shown instead.
  const browseItems = useMemo(
    () =>
      allItems.filter(
        (h) =>
          !h.isVerified ||
          !location ||
          (h.distanceMeters != null && h.distanceMeters <= SEARCH_RADIUS)
      ),
    [allItems, location]
  );

  // Sorted by distance (nearest first), then by name.
  // When the user types in the search box, all listed hospitals are searched (data dictionary: "can search the listed hospitals").
  const visibleItems = useMemo(
    () =>
      (q ? allItems.filter(matches) : browseItems)
        .slice()
        .sort((a, b) => {
          const distA = a.distanceMeters ?? 999999;
          const distB = b.distanceMeters ?? 999999;
          if (distA !== distB) return distA - distB;
          return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
        }),
    [allItems, browseItems, q]
  );

  const hasAnyItem = browseItems.length > 0;
  const noSearchResults = !!q && visibleItems.length === 0 && !nearbyLoading;

  const openAllOnMap = () => {
    if (!location) return;
    const { latitude, longitude } = location;
    Linking.openURL(`https://www.google.com/maps/search/hospitals/@${latitude},${longitude},15z/data=!3m1!4b1`);
  };

  // Tapping the card opens the full hospital details (name, address, phone, GPS location).
  const renderItem = (item) => (
    <TouchableOpacity
      key={item.id}
      style={styles.card}
      onPress={() => setDetailItem(item)}
      activeOpacity={0.85}
    >
      <View style={styles.cardTop}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name="hospital-marker" size={20} color={C.gray} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
          <View style={styles.badgeRow}>
            <Text style={[styles.distText, item.distanceMeters == null && { color: C.muted }]}>
              {formatDistance(item.distanceMeters)}
            </Text>
            {item.isVerified && (
              <View style={styles.tagPill}>
                <Text style={styles.tagPillText}>MediFirst</Text>
              </View>
            )}
          </View>
          <InfoLine icon="location-outline" text={item.address} />
          <InfoLine icon="call-outline" text={item.phone || 'No number listed'} />
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.muted} style={{ alignSelf: 'center' }} />
      </View>
      <View style={styles.cardActions}>
        <CallAction phone={item.phone} name={item.name} onCall={callHospital} />
        <ActionButton
          label="Directions"
          icon="navigate-outline"
          onPress={() => {
            reportEvent('hospital_directions_opened');
            getDirections(item.lat, item.lng, item.name);
          }}
        />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.header}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={styles.headerInner}>
          {isGuest && (
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 12 }} hitSlop={8}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Hospital Locator</Text>
            <Text style={styles.headerSub}>Find emergency care near you</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {/* Map shortcut */}
        <TouchableOpacity style={styles.mapRow} onPress={openAllOnMap} activeOpacity={0.8} disabled={!location}>
          <Ionicons name="map-outline" size={18} color={C.gray} />
          <Text style={styles.mapRowText}>View all hospitals on Google Maps</Text>
          <Ionicons name="chevron-forward" size={16} color={C.muted} />
        </TouchableOpacity>

        {/* List header with search inside the same bordered card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadRow}>
            <View>
              <Text style={styles.sectionTitle}>
                {nearbyLoading && !hasAnyItem
                  ? 'Nearby Hospitals (within 5 km)'
                  : `Nearby Hospitals (within 5 km) · ${visibleItems.length}`}
              </Text>
              <Text style={styles.sectionSub}>Sorted by distance · tap a hospital to view details</Text>
            </View>
            <TouchableOpacity onPress={refreshAll} disabled={nearbyLoading} hitSlop={8}>
              <Ionicons name="refresh" size={18} color={nearbyLoading ? C.muted : C.gray} />
            </TouchableOpacity>
          </View>

          {hasAnyItem && (
            <View style={styles.searchInside}>
              <Ionicons name="search" size={16} color={C.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name or address"
                placeholderTextColor={C.text}
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && Platform.OS !== 'ios' && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color={C.muted} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {nearbyLoading && (
          <View style={styles.loaderRow}>
            <ActivityIndicator color={C.gray} />
            <Text style={styles.loaderText}>{nearbyMsg}</Text>
          </View>
        )}

        {!nearbyLoading && nearbyError && (
          <View style={styles.emptyCard}>
            <Ionicons name="alert-circle-outline" size={26} color={C.danger} />
            <Text style={styles.emptyTitle}>Nearby search unavailable</Text>
            <Text style={styles.emptySub}>{nearbyError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadNearby}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}

        {visibleItems.map(renderItem)}

        {!nearbyLoading && !hasAnyItem && !nearbyError && (
          <View style={styles.emptyCard}>
            <Ionicons name="business-outline" size={26} color={C.muted} />
            <Text style={styles.emptyTitle}>No hospitals within 5 km</Text>
            <Text style={styles.emptySub}>Tap refresh, or check that GPS is on.</Text>
          </View>
        )}

        {!nearbyLoading && noSearchResults && (
          <View style={styles.emptyCard}>
            <Ionicons name="search-outline" size={26} color={C.muted} />
            <Text style={styles.emptyTitle}>No match for "{searchQuery}"</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => setSearchQuery('')}>
              <Text style={styles.retryText}>Clear search</Text>
            </TouchableOpacity>
          </View>
        )}

        {hasAnyItem && (
          <Text style={styles.footnote}>
            Nearby results come from OpenStreetMap, so numbers may be missing. In a life-threatening emergency, call 911.
          </Text>
        )}
      </ScrollView>

      <DetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onCall={callHospital}
      />

      {/* Call choice modal for multiple numbers */}
      <Modal visible={!!callChoiceModal} transparent animationType="slide" onRequestClose={() => setCallChoiceModal(null)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: C.text, marginBottom: 4 }}>
              Call {callChoiceModal?.name}
            </Text>
            <Text style={{ fontSize: 14, color: C.text, marginBottom: 16, fontWeight: '500', lineHeight: 20 }}>
              Multiple numbers available. Choose one to call:
            </Text>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {callChoiceModal?.numbers?.map((num, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    paddingVertical: 12, paddingHorizontal: 12, marginBottom: 8,
                    borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#f8fafc',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{num}</Text>
                  </View>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row', alignItems: 'center', backgroundColor: C.primary,
                      paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, gap: 6,
                    }}
                    onPress={() => {
                      const n = callChoiceModal.name;
                      setCallChoiceModal(null);
                      dialAndLog(normalizePhone(num), n);
                    }}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="call" size={14} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Call</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={{
                marginTop: 14, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1',
                paddingVertical: 12, borderRadius: 12, alignItems: 'center',
              }}
              onPress={() => setCallChoiceModal(null)}
              activeOpacity={0.85}
            >
              <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Detail sheet (opened by tapping a card) ──────────────────────────────────

function DetailRow({ icon, label, value }) {
  if (!value) return null;
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={16} color={C.gray} style={{ width: 22 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

function DetailModal({ item, onClose, onCall }) {
  if (!item) return null;
  const hasPhone = !!normalizePhone(item.phone);
  const lat = Number(item.lat);
  const lng = Number(item.lng);
  // GPS location of the hospital (latitude, longitude), shown when the hospital has coordinates.
  const gps = hasValidCoords(lat, lng) ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : 'No GPS location listed';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.sheetHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetName} numberOfLines={2}>{item.name}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={C.gray} />
            </TouchableOpacity>
          </View>

          {/* Hospital name (header), address, phone number, and GPS location */}
          <View>
            <DetailRow icon="location-outline" label="Address" value={item.address || 'No address listed'} />
            <DetailRow icon="call-outline" label="Phone" value={item.phone || 'No number listed'} />
            <DetailRow icon="pin-outline" label="GPS location" value={gps} />
          </View>

          <View style={styles.sheetActions}>
            <TouchableOpacity
              style={[styles.sheetBtn, styles.sheetBtnOutline]}
              onPress={() => {
                if (hasPhone) {
                  onClose();
                  onCall(item.phone, item.name);
                } else {
                  openMapsSearch(item.name);
                }
              }}
              activeOpacity={0.85}
            >
              <Ionicons name={hasPhone ? 'call-outline' : 'search-outline'} size={16} color={C.text} />
              <Text style={styles.sheetBtnText}>{hasPhone ? 'Call' : 'Find number'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sheetBtn, styles.sheetBtnOutline]}
              onPress={() => {
                reportEvent('hospital_directions_opened');
                getDirections(item.lat, item.lng, item.name);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="navigate-outline" size={16} color={C.text} />
              <Text style={styles.sheetBtnText}>Directions</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  header: { backgroundColor: C.primary },
  headerInner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 22, paddingBottom: 14 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.9)', marginTop: 3 },

  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, marginHorizontal: 16, marginTop: 14, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 14, borderWidth: 1, borderColor: C.border },
  mapRowText: { flex: 1, fontSize: 14, fontWeight: '600', color: C.text },

  sectionCard: { backgroundColor: C.card, marginHorizontal: 16, marginTop: 14, marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 12 },
  sectionHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: C.text, letterSpacing: 0.2 },
  sectionSub: { fontSize: 12, color: C.text, marginTop: 2, fontWeight: '500' },

  searchInside: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  searchInput: { flex: 1, fontSize: 14, color: C.text, paddingVertical: 0, fontWeight: '400' },

  card: { backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardTop: { flexDirection: 'row', gap: 12 },
  iconCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
  cardName: { fontSize: 14, fontWeight: '900', color: C.text, marginBottom: 6, letterSpacing: 0.2 },

  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  distText: { fontSize: 12, fontWeight: '500', color: C.text },
  tagPill: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: C.border, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  tagPillText: { fontSize: 11, fontWeight: '700', color: C.text },

  infoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 3 },
  infoIcon: { marginTop: 3 },
  infoText: { flex: 1, fontSize: 13, color: C.text, fontWeight: '500', lineHeight: 20 },

  cardActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff' },
  actionText: { fontSize: 13, fontWeight: '700', color: C.text },

  loaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, padding: 14, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  loaderText: { flex: 1, fontSize: 14, color: C.text, fontWeight: '500' },

  emptyCard: { alignItems: 'center', marginHorizontal: 16, marginBottom: 10, padding: 20, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: C.text, marginTop: 8, textAlign: 'center' },
  emptySub: { fontSize: 13, color: C.text, marginTop: 4, textAlign: 'center', lineHeight: 18, fontWeight: '500' },
  retryBtn: { marginTop: 12, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border },
  retryText: { fontSize: 12, fontWeight: '700', color: C.text },

  footnote: { fontSize: 11, color: C.muted, textAlign: 'center', marginHorizontal: 24, marginTop: 8, lineHeight: 16 },

  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingBottom: 22, paddingTop: 8 },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  sheetName: { fontSize: 16, fontWeight: '800', color: C.text },
  sheetDist: { fontSize: 12, color: C.sub, marginTop: 3 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  detailLabel: { fontSize: 10, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  detailValue: { fontSize: 14, color: C.text, marginTop: 2, fontWeight: '500' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  sheetBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 13, borderRadius: 12 },
  sheetBtnOutline: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.border },
  sheetBtnText: { color: C.text, fontWeight: '700', fontSize: 14 },
});