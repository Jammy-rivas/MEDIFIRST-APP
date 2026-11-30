import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator,
  Alert, Linking, Modal, StatusBar, Dimensions, SafeAreaView, Platform, FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getGuideById, getAllGuides } from '../../api/firstAidApi';
import { recordGuideView } from '../../api/guideViewApi';
import { attachLocalImages, readSavedGuides } from '../../utils/offlineGuides';
import { reportEvent } from '../../utils/activityReporter';
import { normalizeCategory, toImageSource, withBundledImages, normTitle } from '../../data/guideCatalog';
import { mergeWithCatalog } from '../../data/guideMerge';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const HEADER_RED = '#e74c3c';
const INK_DARK = '#111827';
const INK_BODY = '#374151';
const INK_MUTED = '#6b7280';
const SURFACE_BG = '#f8fafc';
const CARD_BG = '#ffffff';
const BORDER = '#e2e8f0';
const PICTURE_BORDER = '#64748b';

// Heading shown above the chooser options.
const CHOOSER_TITLES = {
  local_cpr: 'Choose an age group',
  local_choking: 'Choose the type of blockage',
};

// ── Videos ───────────────────────────────────────────────────────────────────
const VIDEO_BY_ID = {
  local_cpr: { videoUrl: require('../../../assets/videos/cpr.mp4'), title: 'How to Perform CPR', duration: '3:50' },
  local_cpr_adult: { videoUrl: require('../../../assets/videos/Adult.mp4'), title: 'CPR for Adults', duration: '3:45' },
  local_cpr_child: { videoUrl: require('../../../assets/videos/chil.mp4'), title: 'CPR for Children', duration: '4:10' },
  local_cpr_baby: { videoUrl: require('../../../assets/videos/baby.mp4'), title: 'CPR for Baby', duration: '2:41' },
  local_choking: { videoUrl: require('../../../assets/videos/choking.mp4'), title: 'Heimlich Maneuver for Choking', duration: '2:41' },
  local_choking_complete: { videoUrl: require('../../../assets/videos/choking.mp4'), title: 'Heimlich Maneuver for Choking', duration: '2:41' },
  local_choking_partial: { videoUrl: require('../../../assets/videos/choking.mp4'), title: 'Heimlich Maneuver for Choking', duration: '2:41' },
  local_burns: { videoUrl: require('../../../assets/videos/burns.mp4'), title: 'Treating Burns Properly', duration: '1:30' },
  local_bleeding: { videoUrl: require('../../../assets/videos/bleeding.mp4'), title: 'Controlling Severe Bleeding', duration: '4:27' },
  local_fractures: { videoUrl: require('../../../assets/videos/fractures.mp4'), title: 'Fracture Immobilization', duration: '2:52' },
  local_seizure: { videoUrl: require('../../../assets/videos/seizures.mp4'), title: 'Seizure Guidelines', duration: '2:35' },
  local_stroke: { videoUrl: require('../../../assets/videos/stroke.mp4'), title: 'Stroke Recognition', duration: '3:15' },
};

const VIDEO_BY_CATEGORY = {
  cpr: VIDEO_BY_ID.local_cpr,
  choking: VIDEO_BY_ID.local_choking,
  burns: VIDEO_BY_ID.local_burns,
  bleeding: VIDEO_BY_ID.local_bleeding,
  fractures: VIDEO_BY_ID.local_fractures,
  seizures: VIDEO_BY_ID.local_seizure,
  stroke: VIDEO_BY_ID.local_stroke,
};

// ── Full-screen picture view: back arrow on the left of the header, tap anywhere to close ──
function ImageModal({ visible, imageSource, onClose }) {
  return (
    <Modal visible={visible} transparent={false} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} style={modalStyles.root} onPress={onClose}>
        <View style={modalStyles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={modalStyles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={modalStyles.headerTitle}>Picture</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={modalStyles.imageWrap}>
          {imageSource ? (
            <Image source={imageSource} style={modalStyles.fullImg} resizeMode="contain" />
          ) : null}
        </View>

        <Text style={modalStyles.hint}>Tap anywhere to close</Text>
      </TouchableOpacity>
    </Modal>
  );
}

// ── "What is it?" explanation card, shown above the steps or the chooser ─────
function ExplainCard({ text }) {
  if (!text) return null;
  return (
    <View style={explainStyles.card}>
      <Text style={explainStyles.label}>What is it?</Text>
      <Text style={explainStyles.text}>{text}</Text>
    </View>
  );
}

// ── Chooser: CPR age groups or Choking types ─────────────────────────────────
function VariantChooser({ guide, onSelect }) {
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={chooserStyles.container} showsVerticalScrollIndicator={false}>
      <ExplainCard text={guide.description} />

      <Text style={chooserStyles.heading}>{CHOOSER_TITLES[guide._id] || 'Choose one'}</Text>

      {guide.variants.map((v) => (
        <TouchableOpacity key={v._id} style={chooserStyles.card} onPress={() => onSelect(v)} activeOpacity={0.85}>
          <View style={chooserStyles.cardHeader}>
            <View style={chooserStyles.iconWrap}>
              <Ionicons name="medical" size={20} color={HEADER_RED} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={chooserStyles.label}>{v.variantLabel}</Text>
              {v.ageNote ? <Text style={chooserStyles.note}>{v.ageNote}</Text> : null}
            </View>
            <View style={chooserStyles.openPill}>
              <Text style={chooserStyles.openText}>Open</Text>
              <Ionicons name="chevron-forward" size={14} color={INK_DARK} />
            </View>
          </View>
          <Text style={chooserStyles.desc}>{v.description}</Text>
          <Text style={chooserStyles.count}>{v.steps?.length || 0} steps</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

// ── Step Pager: one step per page. Large picture with border, description below it ──
function StepPager({ steps, startIndex, onIndexChange, onImagePress, imgErrors, onImgError }) {
  const listRef = useRef(null);
  const [current, setCurrent] = useState(startIndex);

  useEffect(() => {
    const t = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: startIndex, animated: false });
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const goTo = (idx) => {
    if (idx < 0 || idx >= steps.length) return;
    listRef.current?.scrollToIndex({ index: idx, animated: true });
    setCurrent(idx);
    onIndexChange(idx);
  };

  const onMomentumEnd = (e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (idx !== current) {
      setCurrent(idx);
      onIndexChange(idx);
    }
  };

  const renderPage = ({ item, index }) => {
    const num = item.stepNumber || index + 1;
    const imgSrc = toImageSource(item.image);

    return (
      <View style={[pagerStyles.page, { width: SCREEN_WIDTH }]}>
        <View style={pagerStyles.titleRow}>
          <View style={pagerStyles.stepBadge}>
            <Text style={pagerStyles.stepBadgeText}>{num}</Text>
          </View>
          <Text style={pagerStyles.title}>{item.title}</Text>
        </View>

        {/* Outer frame: thick border. Inner frame: padding so the picture sits inside the border. */}
        <View style={pagerStyles.imageArea}>
          <View style={pagerStyles.imageInner}>
            {!imgSrc || imgErrors[index] ? (
              <View style={pagerStyles.imgPlaceholder}>
                <Ionicons name="image-outline" size={40} color={INK_MUTED} />
                <Text style={pagerStyles.placeholderLabel}>
                  {imgSrc ? 'Picture could not load' : 'No picture for this step'}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => onImagePress(imgSrc)}
                style={pagerStyles.imgTouch}
              >
                <Image
                  source={imgSrc}
                  style={pagerStyles.img}
                  resizeMode="contain"
                  onError={(e) => {
                    console.log('Guide picture failed:', item.title, e?.nativeEvent?.error);
                    onImgError(index);
                  }}
                />
              </TouchableOpacity>
            )}
          </View>

          {index > 0 && (
            <TouchableOpacity
              onPress={() => goTo(index - 1)}
              style={[pagerStyles.edgeBtn, pagerStyles.edgeLeft]}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={22} color={HEADER_RED} />
            </TouchableOpacity>
          )}

          {index < steps.length - 1 && (
            <TouchableOpacity
              onPress={() => goTo(index + 1)}
              style={[pagerStyles.edgeBtn, pagerStyles.edgeRight]}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={22} color={HEADER_RED} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={pagerStyles.descScroll}
          contentContainerStyle={pagerStyles.descContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={pagerStyles.descCard}>
            <Text style={pagerStyles.descText}>
              {item.description || 'No details for this step.'}
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <FlatList
      ref={listRef}
      data={steps}
      keyExtractor={(item, idx) => String(item.stepNumber || idx)}
      renderItem={renderPage}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={onMomentumEnd}
      getItemLayout={(_, index) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * index, index })}
      initialScrollIndex={startIndex}
      style={{ flex: 1 }}
    />
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
export default function GuideDetailScreen({ navigation, route }) {
  const { guideId, localGuide } = route.params || {};

  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [variant, setVariant] = useState(null);
  const [selectedStepIndex, setSelectedStepIndex] = useState(null);
  const [imgErrors, setImgErrors] = useState({});
  const [modalVisible, setModalVisible] = useState(false);
  const [modalImage, setModalImage] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  // Counts one view of the guide each time it opens (CPR or Choking counts once, not per option).
  useEffect(() => {
    if (guide?._id) {
      recordGuideView(guide);
      reportEvent('guide_viewed');
    }
  }, [guide?._id]);

  useEffect(() => {
    if (localGuide) {
      setGuide(withBundledImages(localGuide));
      setLoading(false);
      return;
    }
    fetchGuide();
  }, [guideId, localGuide]);

  useEffect(() => {
    setVariant(null);
    setSelectedStepIndex(null);
  }, [guideId, localGuide?._id]);

  useEffect(() => {
    setSelectedStepIndex(null);
  }, [variant]);

  const fetchGuide = async () => {
    setLoading(true);
    try {
      // Same merged list as the Guides screen, so admin edits and pictures appear here too.
      const data = await getAllGuides({});
      const list = mergeWithCatalog((data?.guides || []).filter((g) => g && g.title));
      const found =
        list.find((g) => g._id === guideId) ||
        list.find((g) => normTitle(g.title) === normTitle(route.params?.title));
      if (!found) throw new Error('not found');
      const [withPictures] = await attachLocalImages([found]);
      setGuide(withPictures);
    } catch (_) {
      // Offline: use the list saved on the phone, with the same merge.
      const saved = mergeWithCatalog(await readSavedGuides());
      const found =
        saved.find((g) => g._id === guideId) ||
        saved.find((g) => normTitle(g.title) === normTitle(route.params?.title));
      setGuide(found ? (await attachLocalImages([found]))[0] : null);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (selectedStepIndex !== null) {
      setSelectedStepIndex(null);
    } else if (variant) {
      setVariant(null);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('GuidesList');
    }
  };

  const call911 = () => {
    Alert.alert('Call Emergency Services', 'Do you want to place a call to emergency services right now?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Now', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
    ]);
  };

  const handleImgError = (idx) => setImgErrors((prev) => ({ ...prev, [idx]: true }));

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar backgroundColor={HEADER_RED} barStyle="light-content" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={INK_DARK} />
          <Text style={styles.loadingText}>Loading guide…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!guide) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar backgroundColor={HEADER_RED} barStyle="light-content" />
        <View style={styles.center}>
          <Ionicons name="document-text-outline" size={48} color={INK_MUTED} />
          <Text style={styles.errorText}>Guide not found.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const showChooser = guide.variants?.length > 0 && !variant;
  const active = variant || guide;
  const steps = active.steps || [];
  const isPaging = !showChooser && selectedStepIndex !== null && steps.length > 0;
  const video = VIDEO_BY_ID[active._id] || VIDEO_BY_CATEGORY[normalizeCategory(active.category)] || null;
  const headerTitle = showChooser ? guide.title : active.title;

  const handleWatchVideo = () => {
    if (video) navigation.navigate('Videos', { autoPlay: video });
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar backgroundColor={HEADER_RED} barStyle="light-content" />
      {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0, backgroundColor: HEADER_RED }} />}

      <ImageModal
        visible={modalVisible}
        imageSource={modalImage}
        onClose={() => setModalVisible(false)}
      />

      <View style={styles.stickyHeader}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backArrow}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.stickyTitle} numberOfLines={1}>{headerTitle}</Text>

        <TouchableOpacity onPress={call911} style={styles.headerCallBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} activeOpacity={0.8}>
          <Ionicons name="call" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {showChooser ? (
        <VariantChooser guide={guide} onSelect={setVariant} />
      ) : isPaging ? (
        <StepPager
          key={active._id}
          steps={steps}
          startIndex={selectedStepIndex}
          onIndexChange={setSelectedStepIndex}
          onImagePress={(src) => { setModalImage(src); setModalVisible(true); }}
          imgErrors={imgErrors}
          onImgError={handleImgError}
        />
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ExplainCard text={active.description} />

          {steps.length > 0 && <Text style={styles.stepsHeading}>Steps</Text>}

          {steps.length > 0 && (
            <View style={styles.stepIndexColumn}>
              {steps.map((step, idx) => {
                const numLabel = step.stepNumber || idx + 1;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={styles.stepIndexItem}
                    onPress={() => setSelectedStepIndex(idx)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.stepIndexNumCircle}>
                      <Text style={styles.stepIndexNum}>{numLabel}</Text>
                    </View>
                    <Text style={styles.stepIndexLabel} numberOfLines={2}>
                      {step.title || `Step ${numLabel}`}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={INK_MUTED} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {video && (
            <TouchableOpacity style={styles.watchVideoBtn} onPress={handleWatchVideo} activeOpacity={0.85}>
              <Ionicons name="play-circle" size={22} color={INK_DARK} />
              <View style={{ flex: 1 }}>
                <Text style={styles.watchVideoTitle} numberOfLines={1}>Watch Video: {video.title}</Text>
                <Text style={styles.watchVideoDur}>{video.duration}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={INK_MUTED} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {!isPaging && !showChooser && (
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.call911Btn} onPress={call911} activeOpacity={0.85}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.call911Text}>Call 911</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

// ── Stylesheet ───────────────────────────────────────────────────────────────
const explainStyles = StyleSheet.create({
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: HEADER_RED,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  label: { fontSize: 11, fontWeight: '800', color: HEADER_RED, letterSpacing: 0.6, marginBottom: 6, textTransform: 'uppercase' },
  text: { fontSize: 14, color: INK_BODY, lineHeight: 21 },
});

const chooserStyles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 30 },
  heading: { fontSize: 16, fontWeight: '900', color: INK_DARK, marginBottom: 10 },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fdecea' },
  label: { fontSize: 16, fontWeight: '800', color: INK_DARK },
  note: { fontSize: 12, color: INK_MUTED, marginTop: 1 },
  openPill: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#f3f4f6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  openText: { fontSize: 12.5, fontWeight: '700', color: INK_DARK },
  desc: { fontSize: 13, color: INK_BODY, lineHeight: 18, marginTop: 10 },
  count: { fontSize: 11.5, color: INK_MUTED, fontWeight: '600', marginTop: 8 },
});

// Full-screen picture view (black background, back arrow on the left, tap anywhere to close).
const modalStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 10 : 50,
    paddingBottom: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 16, fontWeight: '800' },
  imageWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  fullImg: { width: '100%', height: '100%' },
  hint: { fontSize: 13, color: '#cbd5e1', textAlign: 'center', paddingVertical: 24 },
});

const pagerStyles = StyleSheet.create({
  page: { flex: 1, paddingTop: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, marginBottom: 12 },
  stepBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: HEADER_RED, justifyContent: 'center', alignItems: 'center' },
  stepBadgeText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  title: { flex: 1, fontSize: 19, fontWeight: '800', color: INK_DARK, lineHeight: 25 },

  // Outer frame: thick, dark border with rounded corners. Taller so the picture is easy to see.
  imageArea: {
    marginHorizontal: 16,
    height: SCREEN_HEIGHT * 0.48,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: CARD_BG,
    overflow: 'hidden',
    marginBottom: 14,
  },
  // Inner frame: padding so the picture sits inside its own border.
  imageInner: {
    flex: 1,
    margin: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
  },
  imgTouch: { flex: 1 },
  img: { width: '100%', height: '100%', backgroundColor: '#f8fafc' },
  imgPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 6 },
  placeholderLabel: { fontSize: 12, fontWeight: '600', color: INK_MUTED },

  edgeBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD_BG,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  edgeLeft: { left: 8 },
  edgeRight: { right: 8 },

  // Description below the picture.
  descScroll: { flex: 1 },
  descContent: { paddingHorizontal: 16, paddingBottom: 24 },
  descCard: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  descText: { fontSize: 15, color: INK_BODY, lineHeight: 23 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SURFACE_BG },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 36 },
  loadingText: { marginTop: 12, color: INK_MUTED, fontSize: 14, fontWeight: '600' },
  errorText: { marginTop: 12, color: INK_DARK, fontSize: 16, fontWeight: '700' },
  backBtn: { marginTop: 18, backgroundColor: INK_DARK, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 10 },
  backBtnText: { color: '#fff', fontWeight: '700', fontSize: 13.5 },

  stickyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: HEADER_RED,
    paddingTop: Platform.OS === 'android' ? 12 : 10,
    paddingBottom: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  backArrow: { justifyContent: 'center', alignItems: 'center', padding: 4 },
  stickyTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: '#fff', textAlign: 'center' },
  headerCallBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },

  scroll: { flex: 1 },
  scrollContent: { padding: 16 },

  stepsHeading: { fontSize: 16, fontWeight: '900', color: INK_DARK, marginBottom: 10 },
  stepIndexColumn: { flexDirection: 'column', gap: 8, marginBottom: 18 },
  stepIndexItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: CARD_BG,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  stepIndexNumCircle: { width: 28, height: 28, borderRadius: 14, backgroundColor: HEADER_RED, justifyContent: 'center', alignItems: 'center' },
  stepIndexNum: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
  stepIndexLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: INK_DARK },

  watchVideoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  watchVideoTitle: { fontSize: 14.5, fontWeight: '800', color: INK_DARK },
  watchVideoDur: { fontSize: 12, color: INK_MUTED, marginTop: 2 },

  bottomBar: {
    backgroundColor: CARD_BG,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  call911Btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: HEADER_RED,
    borderRadius: 10,
    paddingVertical: 14,
  },
  call911Text: { color: '#fff', fontSize: 15, fontWeight: '800' },
});