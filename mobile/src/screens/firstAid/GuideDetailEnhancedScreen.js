import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  StatusBar,
  Dimensions,
  SafeAreaView,
  Platform,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getGuideById } from '../../api/firstAidApi';
import { LOCAL_GUIDES } from './GuidesListScreen';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const HEADER_RED = '#e74c3c';
const INK_DARK = '#111827';
const INK_BODY = '#374151';
const INK_MUTED = '#6b7280';
const SURFACE_BG = '#f8fafc';
const CARD_BG = '#ffffff';
const SOFT_FILL = '#f3f4f6';
const BORDER = '#e2e8f0';

// ── Asset & Config Maps ────────────────────────────────────────────────────────
const CPR_VIDEO_MAP = {
  adult: { videoUrl: require('../../../assets/videos/Adult.mp4'), title: 'CPR for Adults', duration: '3:45', category: 'cpr' },
  child: { videoUrl: require('../../../assets/videos/chil.mp4'), title: 'CPR for Children', duration: '4:10', category: 'cpr' },
  baby: { videoUrl: require('../../../assets/videos/baby.mp4'), title: 'CPR for Baby', duration: '2:41', category: 'cpr' },
};

const GUIDE_VIDEO_MAP = {
  local_cpr: { videoUrl: require('../../../assets/videos/cpr.mp4'), title: 'How to Perform CPR', duration: '3:50', category: 'cpr' },
  local_choking: { videoUrl: require('../../../assets/videos/choking.mp4'), title: 'Heimlich Maneuver for Choking', duration: '2:41', category: 'choking' },
  local_burns: { videoUrl: require('../../../assets/videos/burns.mp4'), title: 'Treating Burns Properly', duration: '1:30', category: 'burns' },
  local_bleeding: { videoUrl: require('../../../assets/videos/bleeding.mp4'), title: 'Controlling Severe Bleeding', duration: '4:27', category: 'bleeding' },
  local_fractures: { videoUrl: require('../../../assets/videos/fractures.mp4'), title: 'Fracture Immobilization', duration: '2:52', category: 'fractures' },
  local_seizure: { videoUrl: require('../../../assets/videos/seizures.mp4'), title: 'Seizure Guidelines', duration: '2:35', category: 'seizures' },
  local_stroke: { videoUrl: require('../../../assets/videos/stroke.mp4'), title: 'Stroke Recognition', duration: '3:15', category: 'stroke' },
  local_poison: { videoUrl: require('../../../assets/videos/poison.mp4'), title: 'Poisoning Response', duration: '2:20', category: 'poisoning' },
  local_heatstroke: { videoUrl: require('../../../assets/videos/heatstroke.mp4'), title: 'Heat Stroke Response', duration: '3:05', category: 'heatstroke' },
};

const CATEGORY_LABELS = {
  cpr: 'CPR',
  choking: 'Choking',
  burns: 'Burns',
  bleeding: 'Bleeding',
  fractures: 'Fractures',
  seizure: 'Seizure',
  seizures: 'Seizure',
  stroke: 'Stroke',
  heat_stroke: 'Heat Stroke',
  heatstroke: 'Heat Stroke',
  poisoning: 'Poisoning',
};

const PLACEHOLDER_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  seizure: 'pulse',
  stroke: 'sunny',
  poison: 'skull',
  other: 'medical',
};

const CPR_MODE_CONFIG = [
  {
    key: 'adult',
    label: 'Adult',
    ageNote: 'Ages 8 and older',
    icon: 'person',
    details: ['Use 2 hands', 'Push 2 inches deep', '30 compressions : 2 breaths'],
  },
  {
    key: 'child',
    label: 'Child',
    ageNote: 'Ages 1 – 7',
    icon: 'body',
    details: ['Use 1 or 2 hands', 'Push 2 inches deep', '30 compressions : 2 breaths'],
  },
  {
    key: 'baby',
    label: 'Baby / Infant',
    ageNote: 'Under 1 year old',
    icon: 'happy',
    details: ['Use 2 fingers only', 'Push 1.5 inches deep', '30 compressions : 2 breaths'],
  },
];

// ── Fullscreen Image Modal Component ──────────────────────────────────────────
function ImageModal({ visible, imageSource, caption, onClose }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={modalStyles.overlay}>
        <StatusBar backgroundColor="#000" barStyle="light-content" />

        <TouchableOpacity
          style={modalStyles.closeBtn}
          onPress={onClose}
          activeOpacity={0.8}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={22} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={1} style={modalStyles.imgContainer} onPress={onClose}>
          {imageSource && (
            <Image source={imageSource} style={modalStyles.fullImg} resizeMode="contain" />
          )}
        </TouchableOpacity>

        <View style={modalStyles.footer}>
          {caption ? (
            <Text style={modalStyles.captionText}>{caption}</Text>
          ) : (
            <Text style={modalStyles.tapHintText}>Tap anywhere to close</Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ── CPR Selector Component ────────────────────────────────────────────────────
function CprSelector({ onSelect }) {
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={cprStyles.container} showsVerticalScrollIndicator={false}>
      <View style={cprStyles.promptBlock}>
        <Text style={cprStyles.promptTitle}>Who needs CPR?</Text>
        <Text style={cprStyles.promptSub}>Select an age group to choose a step.</Text>
      </View>

      {CPR_MODE_CONFIG.map((mode) => (
        <TouchableOpacity
          key={mode.key}
          style={cprStyles.modeCard}
          onPress={() => onSelect(mode.key)}
          activeOpacity={0.85}
        >
          <View style={cprStyles.modeHeader}>
            <View style={cprStyles.modeIconWrap}>
              <Ionicons name={mode.icon} size={20} color={HEADER_RED} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={cprStyles.modeLabel}>{mode.label}</Text>
              <Text style={cprStyles.modeAge}>{mode.ageNote}</Text>
            </View>
            <View style={cprStyles.selectPill}>
              <Text style={cprStyles.selectPillText}>Open</Text>
              <Ionicons name="chevron-forward" size={14} color={INK_DARK} />
            </View>
          </View>

          <View style={cprStyles.detailsList}>
            {mode.details.map((d, i) => (
              <Text key={i} style={cprStyles.detailText}>• {d}</Text>
            ))}
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

// ── Step Pager (swipe + edge chevrons, one step per full-screen page) ────────
function StepPager({ steps, startIndex, onIndexChange, onImagePress, imgErrors, onImgError, placeholderIcon }) {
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
    const hasImg = item.image && !imgErrors[index];
    const imgSrc = hasImg ? (typeof item.image === 'string' ? { uri: item.image } : item.image) : null;
    const showLeft = index > 0;
    const showRight = index < steps.length - 1;

    return (
      <View style={[pagerStyles.page, { width: SCREEN_WIDTH }]}>
        <View style={pagerStyles.titleRow}>
          <View style={pagerStyles.stepBadge}>
            <Text style={pagerStyles.stepBadgeText}>{num}</Text>
          </View>
          <Text style={pagerStyles.title}>{item.title}</Text>
        </View>

        <View style={pagerStyles.imageArea}>
          {hasImg ? (
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => onImagePress(imgSrc, item.imageCaption || '')}
              style={StyleSheet.absoluteFill}
            >
              <Image
                source={imgSrc}
                style={pagerStyles.img}
                resizeMode="cover"
                onError={() => onImgError(index)}
              />
            </TouchableOpacity>
          ) : (
            <View style={pagerStyles.imgPlaceholder}>
              <Ionicons name={placeholderIcon} size={32} color={INK_MUTED} />
              <Text style={pagerStyles.placeholderLabel}>Step {num}</Text>
            </View>
          )}

          {showLeft && (
            <TouchableOpacity
              onPress={() => goTo(index - 1)}
              style={[pagerStyles.edgeBtn, pagerStyles.edgeLeft]}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={22} color={HEADER_RED} />
            </TouchableOpacity>
          )}

          {showRight && (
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

        <ScrollView contentContainerStyle={pagerStyles.pageContent} showsVerticalScrollIndicator={false}>
          {hasImg && item.imageCaption ? (
            <Text style={pagerStyles.imgCaption}>{item.imageCaption}</Text>
          ) : null}
          <Text style={pagerStyles.desc}>{item.description}</Text>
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

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function GuideDetailScreen({ navigation, route }) {
  const { guideId, localGuide } = route.params || {};

  const [guide, setGuide] = useState(localGuide || null);
  const [loading, setLoading] = useState(!localGuide);
  const [selectedStepIndex, setSelectedStepIndex] = useState(null);
  const [imgErrors, setImgErrors] = useState({});
  const [modalVisible, setModalVisible] = useState(false);
  const [modalImage, setModalImage] = useState(null);
  const [modalCaption, setModalCaption] = useState('');
  const [cprMode, setCprMode] = useState(null);

  const scrollRef = useRef(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const guideKey = guideId || localGuide?._id;
  const isCpr = guide?.hasCprModes === true;
  const fallbackVideoKey = `local_${guide?.category?.toLowerCase()}`;
  const linkedVideo = (isCpr && cprMode) ? (CPR_VIDEO_MAP[cprMode] || null) : (GUIDE_VIDEO_MAP[guideKey] || GUIDE_VIDEO_MAP[fallbackVideoKey] || { videoUrl: require('../../../assets/videos/cpr.mp4'), title: guide?.title ? `Video: ${guide.title}` : 'First Aid Demonstration', duration: '2:30', category: guide?.category || 'general' });

  useEffect(() => {
    if (!localGuide) fetchGuide();
  }, [guideId]);

  useEffect(() => {
    setCprMode(null);
    setSelectedStepIndex(null);
  }, [guideKey]);

  useEffect(() => {
    setSelectedStepIndex(null);
  }, [cprMode]);

  const fetchGuide = async () => {
    try {
      const data = await getGuideById(guideId);
      if (data?.guide) {
        const srvGuide = data.guide;
        const local = LOCAL_GUIDES.find(
          (g) => g._id === guideId || g.title?.toLowerCase() === srvGuide.title?.toLowerCase() || g.category?.toLowerCase() === srvGuide.category?.toLowerCase()
        );
        if (local && srvGuide.steps) {
          srvGuide.steps = srvGuide.steps.map((st, idx) => ({
            ...st,
            image: st.image || local.steps?.[idx]?.image || null,
          }));
        }
        setGuide(srvGuide);
      }
    } catch (_) {
      const local = LOCAL_GUIDES.find(
        (g) => g._id === guideId || g.title?.toLowerCase() === route.params?.title?.toLowerCase()
      );
      if (local) setGuide(local);
    } finally {
      setLoading(false);
    }
  };

  const handleImgError = (idx) => setImgErrors((prev) => ({ ...prev, [idx]: true }));

  const openSingleStepScreen = (idx) => {
    setSelectedStepIndex(idx);
  };

  const openImage = (imageSource, caption = '') => {
    setModalImage(imageSource);
    setModalCaption(caption);
    setModalVisible(true);
  };

  const call911 = () => {
    Alert.alert('Call Emergency Services', 'Do you want to place a call to emergency services right now?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Now', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
    ]);
  };

  const handleWatchVideo = () => {
    if (!linkedVideo) return;
    navigation.navigate('Videos', { autoPlay: linkedVideo });
  };

  const handleBack = () => {
    if (selectedStepIndex !== null) {
      setSelectedStepIndex(null);
    } else if (isCpr && cprMode) {
      setCprMode(null);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('GuidesList');
    }
  };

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

  const activeModeConfig = isCpr && cprMode ? CPR_MODE_CONFIG.find((m) => m.key === cprMode) : null;
  const stepsToRender = isCpr && cprMode ? (guide.cprModes?.[cprMode]?.steps || []) : (guide.steps || []);
  const placeholderIcon = PLACEHOLDER_ICONS[guide.category] || 'medical';

  const isPaging = selectedStepIndex !== null && stepsToRender.length > 0;

  const categoryLabel = CATEGORY_LABELS[guide.category] || guide.title || route.params?.title || 'First Aid Guide';

  const screenTitle = isPaging
    ? categoryLabel
    : isCpr && activeModeConfig
      ? `CPR · ${activeModeConfig.label}`
      : (guide?.title || route.params?.title || 'First Aid Guide');

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar backgroundColor={HEADER_RED} barStyle="light-content" />
      {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0, backgroundColor: HEADER_RED }} />}

      <ImageModal
        visible={modalVisible}
        imageSource={modalImage}
        caption={modalCaption}
        onClose={() => setModalVisible(false)}
      />

      {/* ── TOP HEADER ── */}
      <View style={styles.stickyHeader}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backArrow}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.stickyTitle} numberOfLines={1}>{screenTitle}</Text>

        <TouchableOpacity onPress={call911} style={styles.headerCallBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} activeOpacity={0.8}>
          <Ionicons name="call" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ── CPR MODE SELECTOR ── */}
      {isCpr && !cprMode ? (
        <CprSelector onSelect={setCprMode} />
      ) : isPaging ? (
        <StepPager
          key={`${guideKey}-${cprMode || 'default'}`}
          steps={stepsToRender}
          startIndex={selectedStepIndex}
          onIndexChange={setSelectedStepIndex}
          onImagePress={openImage}
          imgErrors={imgErrors}
          onImgError={handleImgError}
          placeholderIcon={placeholderIcon}
        />
      ) : (
        /* ── STEP LIST ── */
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {stepsToRender.length > 0 && (
            <View style={styles.stepIndexColumn}>
              {stepsToRender.map((step, idx) => {
                const numLabel = step.stepNumber || idx + 1;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={styles.stepIndexItem}
                    onPress={() => openSingleStepScreen(idx)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.stepIndexNumCircle}>
                      <Text style={styles.stepIndexNum}>{numLabel}</Text>
                    </View>
                    <Text style={styles.stepIndexLabel} numberOfLines={1}>
                      {step.title || `Step ${numLabel}`}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={INK_MUTED} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {linkedVideo && (
            <TouchableOpacity
              style={styles.watchVideoBtn}
              onPress={handleWatchVideo}
              activeOpacity={0.85}
            >
              <Ionicons name="play-circle" size={22} color={INK_DARK} />
              <View style={{ flex: 1 }}>
                <Text style={styles.watchVideoTitle} numberOfLines={1}>
                  Watch Video: {linkedVideo.title}
                </Text>
                <Text style={styles.watchVideoDur}>{linkedVideo.duration}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={INK_MUTED} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* ── BOTTOM CALL 911 BUTTON ── */}
      {!isPaging && (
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

// ── Stylesheet ────────────────────────────────────────────────────────────────
const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  closeBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 28,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imgContainer: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.74, justifyContent: 'center', alignItems: 'center' },
  fullImg: { width: SCREEN_WIDTH, height: '100%' },
  footer: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 24 },
  captionText: { color: 'rgba(255,255,255,0.9)', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  tapHintText: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
});

const cprStyles = StyleSheet.create({
  container: { padding: 16 },
  promptBlock: { marginBottom: 16 },
  promptTitle: { fontSize: 18, fontWeight: '900', color: INK_DARK, letterSpacing: 0.2 },
  promptSub: { fontSize: 13, color: INK_MUTED, fontWeight: '500', marginTop: 4, lineHeight: 18 },

  modeCard: {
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
  modeHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeLabel: { fontSize: 16, fontWeight: '800', color: INK_DARK },
  modeAge: { fontSize: 12, color: INK_MUTED, marginTop: 1 },
  selectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: SOFT_FILL,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  selectPillText: { fontSize: 12.5, fontWeight: '700', color: INK_DARK },

  detailsList: { marginTop: 12, gap: 5 },
  detailText: { fontSize: 13, color: INK_BODY, lineHeight: 18 },
});

const pagerStyles = StyleSheet.create({
  page: { flex: 1, paddingTop: 16 },
  pageContent: { paddingHorizontal: 16, paddingBottom: 24 },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: HEADER_RED,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBadgeText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: INK_DARK,
    lineHeight: 26,
  },

  imageArea: {
    marginHorizontal: 16,
    height: SCREEN_HEIGHT * 0.36,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD_BG,
    overflow: 'hidden',
    marginBottom: 14,
  },
  img: { width: '100%', height: '100%', backgroundColor: SOFT_FILL },
  imgPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  placeholderLabel: { fontSize: 12, fontWeight: '600', color: INK_MUTED },

  edgeBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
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

  imgCaption: {
    color: INK_MUTED,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  desc: { fontSize: 15, color: INK_BODY, lineHeight: 23 },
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
  backArrow: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  stickyTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: '#fff', textAlign: 'center' },
  headerCallBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },

  scroll: { flex: 1 },
  scrollContent: { padding: 16 },

  stepIndexColumn: {
    flexDirection: 'column',
    gap: 8,
    marginBottom: 18,
  },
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
  stepIndexNumCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: HEADER_RED,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIndexNum: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  stepIndexLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: INK_DARK,
  },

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