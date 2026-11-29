import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, TextInput,
  StatusBar, Platform, SafeAreaView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getAllGuides } from '../../api/firstAidApi';
import FeatureDisabled from '../../components/FeatureDisabled';
import { useAppSettings } from '../../utils/appSettings';
import {
  SERVER_CACHE_KEY, attachLocalImages, isDownloaded, readSavedGuides, syncMissingPictures,
} from '../../utils/offlineGuides';
import { LOCAL_GUIDES, normalizeCategory, normTitle, withBundledImages } from '../../data/guideCatalog';

export { LOCAL_GUIDES } from '../../data/guideCatalog';

// Categories shown as a chooser (CPR and Choking). Server guides in these are not listed,
// because the chooser uses the built-in age-group and blockage content.
const CHOOSER_CATEGORIES = new Set(['cpr', 'choking']);

const RED = '#e74c3c';
const BORDER = '#e2e8f0';
const TEXT = '#2e261a';
const MUTED = '#7a7a7a';

const CATEGORY_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  stroke: 'fitness',
};

const DEFAULT_ICON = 'medical';

export default function GuidesListScreen({ navigation, route }) {
  const routeCategory = route.params?.category ?? null;
  const [serverGuides, setServerGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  
  const { settings: appSettings, loaded: settingsLoaded } = useAppSettings();
  const loadGuides = useCallback(async () => {
    const cached = await readSavedGuides();
    setServerGuides(await attachLocalImages(cached.map(withBundledImages)));

    setDownloaded(await isDownloaded());

    let online = false;
    try {
      const net = await NetInfo.fetch();
      online = !!net.isConnected && net.isInternetReachable !== false;
    } catch {
      online = false;
    }
    setOffline(!online);

    if (online) {
      try {
        const data = await getAllGuides({});
        const list = (data?.guides || []).filter((g) => g && g.title);

        await AsyncStorage.setItem(SERVER_CACHE_KEY, JSON.stringify(list));
        setServerGuides(await attachLocalImages(list.map(withBundledImages)));
        setOffline(false);

        syncMissingPictures(list).catch(() => {});
      } catch {
        setOffline(true);
      }
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGuides();
    }, [loadGuides])
  );

  // The 7 built-in guides, plus any server guide in another category.
  // A server guide replaces the built-in one in its category, except CPR and Choking.
  const allGuides = useMemo(() => {
    const keptServer = serverGuides.filter((g) => !CHOOSER_CATEGORIES.has(normalizeCategory(g.category)));
    const serverCats = new Set(keptServer.map((g) => normalizeCategory(g.category)));
    const builtIn = LOCAL_GUIDES.filter((g) => !serverCats.has(normalizeCategory(g.category)));
    return [...keptServer, ...builtIn];
  }, [serverGuides]);
  
  const displayGuides = useMemo(() => {
    const cat = routeCategory ? normalizeCategory(routeCategory) : null;
    const q = searchQuery.trim().toLowerCase();

    return allGuides
      .filter((g) => !cat || normalizeCategory(g.category) === cat)
      .filter((g) => {
        if (!q) return true;
        return (
          (g.title || '').toLowerCase().includes(q) ||
          (g.description || '').toLowerCase().includes(q) ||
          normalizeCategory(g.category).includes(q) ||
          (g.severity || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  }, [allGuides, routeCategory, searchQuery]);

  const onRefresh = () => {
    setRefreshing(true);
    loadGuides();
  };

  const renderGuide = ({ item }) => {
    const iconName = CATEGORY_ICONS[normalizeCategory(item.category)] || DEFAULT_ICON;
    const footerLeft = item.variants?.length
      ? `${item.variants.length} options`
      : `${item.steps?.length || 0} steps`;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('GuideDetail', {
          guideId: item._id,
          title: item.title,
          localGuide: item,
          
        })}
        activeOpacity={0.75}
      >
        <View style={styles.cardRow}>
          <View style={styles.guideIconWrap}>
            <Ionicons name={iconName} size={22} color={RED} />
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.severityText}>{(item.severity || 'info').toUpperCase()}</Text>
            </View>
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
            <View style={styles.cardFooter}>
              <Text style={styles.stepsText}>{footerLeft}</Text>
              <Text style={styles.viewGuideText}>View guide →</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };
  if (settingsLoaded && appSettings.enable_first_aid_guides === false) {
  return <FeatureDisabled title="First Aid Guides" navigation={navigation} />;
}

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
         
      <SafeAreaView style={styles.appHeader}>
  <View style={styles.hdrInner}>
    <TouchableOpacity
      onPress={() => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate('Home');
        }
      }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      activeOpacity={0.7}
      style={styles.hdrIconBtn}
    >
      <Ionicons name="chevron-back" size={24} color="#fff" />
    </TouchableOpacity>

    <View style={{ flex: 1, marginLeft: 6 }}>
      <Text style={styles.hdrTitle}>First Aid Guides</Text>
      <Text style={styles.hdrSub}>Step-by-step first aid instructions</Text>
    </View>

    <TouchableOpacity
      onPress={() => navigation.navigate('Sources')}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      activeOpacity={0.7}
      style={styles.hdrIconBtn}
                                 >
      <Ionicons name="document-text-outline" size={22} color="#fff" />
         </TouchableOpacity>
         </View>
      </SafeAreaView>

      {offline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={14} color="#d35400" />
          <Text style={styles.offlineText}>Offline — showing saved guides</Text>
        </View>
      )}

      <View style={styles.searchSection}>
        <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
          <Ionicons name="search" size={16} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search guides (e.g., CPR, burns)..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>
            {routeCategory ? `Category: ${normalizeCategory(routeCategory)}` : `All Guides (${displayGuides.length})`}
          </Text>
          {routeCategory && (
            <TouchableOpacity
              style={styles.clearFilterBtn}
              onPress={() => navigation.setParams({ category: null })}
            >
              <Ionicons name="close-circle" size={13} color={RED} />
              <Text style={styles.clearFilterText}>Show All</Text>
            </TouchableOpacity>
          )}
        </View>

        {downloaded && (
          <View style={styles.downloadedRow}>
            <Ionicons name="checkmark-circle" size={14} color="#16a34a" />
            <Text style={styles.downloadedText}>Downloaded for offline use</Text>
          </View>
        )}
      </View>

      {loading && displayGuides.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={RED} />
          <Text style={styles.loadingText}>Loading First Aid Guides...</Text>
        </View>
      ) : (
        <FlatList
          data={displayGuides}
          keyExtractor={(item) => String(item._id)}
          renderItem={renderGuide}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RED} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="search-outline" size={42} color="#ccc" />
              <Text style={styles.emptyTitle}>No Guides Found</Text>
              <Text style={styles.emptySub}>Try searching for another topic or clear filters.</Text>
            </View>
          }
          ListFooterComponent={
            <View style={[styles.card, { marginTop: 12, marginBottom: 20 }]}>
              <View style={styles.cardRow}>
                <View style={styles.guideIconWrap}>
                  <Ionicons name="alert-circle" size={22} color="#f39c12" />
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>Disclaimer</Text>
                  <Text style={styles.disclaimerText}>
                    This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or your local emergency number.
                  </Text>
                </View>
              </View>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },

  appHeader: { backgroundColor: RED, elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 8, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 25, paddingBottom: 9 },
  hdrIconBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  hdrTitle: { fontSize: 17, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  hdrSub: { fontSize: 12.5, color: 'rgba(255,255,255,0.8)', marginTop: 1 },

  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fef5ec', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#fbe3d0' },
  offlineText: { fontSize: 11, color: '#d35400', fontWeight: '600' },

  searchSection: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: BORDER },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f5f6f8', borderRadius: 10, paddingHorizontal: 12, height: 40, borderWidth: 1, borderColor: BORDER },
  searchBarFocused: { borderColor: BORDER, backgroundColor: '#f5f6f8' },
  searchInput: { flex: 1, fontSize: 14, color: TEXT },
  filterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  filterLabel: { fontSize: 12.5, fontWeight: '700', color: TEXT },
  clearFilterBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  clearFilterText: { fontSize: 11, color: RED, fontWeight: '600' },
  downloadedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  downloadedText: { fontSize: 11.5, color: '#16a34a', fontWeight: '700' },

  listContent: { padding: 16, paddingBottom: 30 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: BORDER, padding: 16, marginBottom: 12, shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  guideIconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15.2, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  severityText: { fontSize: 10, fontWeight: '800', color: '#0f172a', letterSpacing: 0.6 },
  cardDesc: { fontSize: 12.5, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginBottom: 12 },
  disclaimerText: { fontSize: 12.5, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginTop: 4 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepsText: { fontSize: 11, color: '#0f172a', fontWeight: '600' },
  viewGuideText: { fontSize: 12, color: '#0f172a', fontWeight: '400' },

  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { marginTop: 10, fontSize: 13, color: MUTED },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TEXT, marginTop: 10 },
  emptySub: { fontSize: 12, color: MUTED, textAlign: 'center', marginTop: 4 },
});