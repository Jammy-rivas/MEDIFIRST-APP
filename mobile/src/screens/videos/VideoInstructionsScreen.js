import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Dimensions, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEvent } from 'expo';
import { useFocusEffect } from '@react-navigation/native';

const { width } = Dimensions.get('window');

const RED = '#e74c3c';
const TEXT = '#1a1a2e';
const MUTED = '#64748b';
const BORDER = '#e2e8f0';
const CARD_BG = '#ffffff';
const PAGE_BG = '#f4f6f8';
const CONTROLS_HIDE_MS = 3000;

const VIDEOS = [
  { id: 1,  title: 'CPR Basics for Adults',        category: 'cpr',        duration: '3:45', videoUrl: require('../../../assets/videos/Adult.mp4'),     description: 'Learn the essential steps of performing CPR on adults in emergency situations.' },
  { id: 2,  title: 'CPR for Children',              category: 'cpr',        duration: '4:10', videoUrl: require('../../../assets/videos/chil.mp4'),      description: 'Step-by-step guide to performing CPR on children and infants safely and effectively.' },
  { id: 3,  title: 'CPR for Baby',                  category: 'cpr',        duration: '2:41', videoUrl: require('../../../assets/videos/baby.mp4'),      description: 'Step-by-step demonstration of the Heimlich maneuver to help someone who is choking.' },
  { id: 4,  title: 'Heimlich Maneuver for Choking', category: 'choking',    duration: '2:41', videoUrl: require('../../../assets/videos/choking.mp4'),   description: 'Step-by-step demonstration of the Heimlich maneuver to help someone who is choking.' },
  { id: 5,  title: 'Treating Burns Properly',       category: 'burns',      duration: '1:30', videoUrl: require('../../../assets/videos/burns.mp4'),     description: 'Learn how to properly treat first, second, and third-degree burns.' },
  { id: 6,  title: 'Controlling Severe Bleeding',   category: 'bleeding',   duration: '4:27', videoUrl: require('../../../assets/videos/bleeding.mp4'),  description: 'Techniques for applying pressure and controlling severe bleeding in emergency situations.' },
  { id: 7,  title: 'Fracture Immobilization',      category: 'fractures',  duration: '2:52', videoUrl: require('../../../assets/videos/fractures.mp4'), description: 'How to properly immobilize a fractured bone using splints and available materials.' },
  { id: 8,  title: 'Seizure Guidelines',            category: 'seizures',   duration: '2:35', videoUrl: require('../../../assets/videos/seizures.mp4'),  description: 'Learn how to safely assist someone experiencing a seizure.' },
  { id: 9,  title: 'Stroke Recognition',            category: 'stroke',     duration: '3:15', videoUrl: require('../../../assets/videos/stroke.mp4'),    description: 'Recognize the signs of a stroke and learn how to respond quickly.' },
  { id: 10, title: 'Poisoning Response',            category: 'poisoning',  duration: '2:20', videoUrl: require('../../../assets/videos/poison.mp4'),    description: 'Steps to take if you suspect someone has been poisoned.' },
  { id: 11, title: 'Heat Stroke Response',          category: 'heatstroke', duration: '3:05', videoUrl: require('../../../assets/videos/heatstroke.mp4'),description: 'Learn how to respond to heat stroke and prevent it from worsening.' },
];

const formatTime = (sec) => {
  if (!sec || isNaN(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// ── Progress Bar (scrubable) ──────────────────────────────────────────────────
function ProgressBar({ progress, onSeekRatio }) {
  const [barWidth, setBarWidth] = useState(1);

  const handlePress = (e) => {
    const x = e.nativeEvent.locationX;
    onSeekRatio(Math.max(0, Math.min(1, x / barWidth)));
  };

  const pct = Math.min(Math.max((progress || 0) * 100, 0), 100);

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={handlePress}
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={pS.track}
      hitSlop={{ top: 12, bottom: 12 }}
    >
      <View style={[pS.fill, { width: `${pct}%` }]} />
      <View style={[pS.thumb, { left: `${pct}%` }]} />
    </TouchableOpacity>
  );
}

const pS = StyleSheet.create({
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 2, position: 'relative', justifyContent: 'center' },
  fill:  { position: 'absolute', left: 0, height: '100%', backgroundColor: RED, borderRadius: 2 },
  thumb: { position: 'absolute', width: 13, height: 13, borderRadius: 7, backgroundColor: '#fff', marginLeft: -6, top: -5, elevation: 3 },
});

// ── Video Player ──────────────────────────────────────────────────────────────
function VideoPlayer({ selectedVideo, onClose }) {
  const [currentTime, setCurrentTime]         = useState(0);
  const [duration, setDuration]               = useState(0);
  const [isPlaying, setIsPlaying]             = useState(true);
  const [isReady, setIsReady]                 = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isEnded, setIsEnded]                 = useState(false);
  const [interactionTick, setInteractionTick] = useState(0);

  const timeRef = useRef(0);
  const durationRef = useRef(0);

  const player = useVideoPlayer(selectedVideo.videoUrl, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.25;
    p.play();
  });

  useEffect(() => {
    StatusBar.setBarStyle('light-content');
    if (Platform.OS === 'android') StatusBar.setBackgroundColor(RED);
    return () => {
      StatusBar.setBarStyle('light-content');
      if (Platform.OS === 'android') StatusBar.setBackgroundColor(RED);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => { try { player?.pause(); } catch (_) {} };
    }, [player])
  );

  // Auto-hide controls 3s after they appear, only while playing.
  useEffect(() => {
    if (!controlsVisible || !isPlaying) return;
    const t = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_MS);
    return () => clearTimeout(t);
  }, [controlsVisible, isPlaying, interactionTick]);

  const { status } = useEvent(player, 'statusChange', { status: player.status });
  useEffect(() => {
    if (status === 'readyToPlay') {
      setIsReady(true);
      const d = player?.duration || 0;
      if (d > 0) {
        durationRef.current = d;
        setDuration(d);
      }
    }
  }, [status]);

  const { isPlaying: eventPlaying } = useEvent(player, 'playingChange', { isPlaying: true });
  useEffect(() => { setIsPlaying(eventPlaying); }, [eventPlaying]);

  const { currentTime: eventTime } = useEvent(player, 'timeUpdate', { currentTime: 0, bufferedPosition: 0 });
  useEffect(() => {
    if (eventTime === undefined || eventTime < 0) return;
    timeRef.current = eventTime;
    setCurrentTime((prev) => (Math.floor(prev) !== Math.floor(eventTime) ? eventTime : prev));

    const d = player?.duration || durationRef.current;
    if (d > 0 && d !== durationRef.current) {
      durationRef.current = d;
      setDuration(d);
    }
    if (d > 0 && eventTime >= d - 0.5) {
      setIsEnded(true);
      setIsPlaying(false);
    } else {
      setIsEnded(false);
    }
  }, [eventTime]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    setInteractionTick((n) => n + 1);
  }, []);

  const handleOverlayPress = useCallback(() => {
    if (controlsVisible) {
      setControlsVisible(false);
    } else {
      showControls();
    }
  }, [controlsVisible, showControls]);

  const togglePlayPause = useCallback(() => {
    if (!player) return;
    try { isPlaying ? player.pause() : player.play(); } catch (_) {}
    showControls();
  }, [player, isPlaying, showControls]);

  const seekToSeconds = useCallback((time) => {
    if (!player) return;
    const max = durationRef.current || Infinity;
    const next = Math.max(0, Math.min(max, time));
    try {
      player.currentTime = next;
      timeRef.current = next;
      setCurrentTime(next);
    } catch (err) {
      console.warn('Seek error:', err);
    }
    showControls();
  }, [player, showControls]);

  const handleReplay = useCallback(() => {
    try {
      player.currentTime = 0;
      timeRef.current = 0;
      player.play();
      setIsEnded(false);
    } catch (_) {}
    showControls();
  }, [player, showControls]);

  const handleProgressSeek = useCallback((ratio) => {
    seekToSeconds(ratio * durationRef.current);
  }, [seekToSeconds]);

  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

  return (
    <View style={vS.root}>
      {/* ── TOP BAR (outside the video) ── */}
      <View style={vS.topBar}>
        <TouchableOpacity onPress={onClose} style={vS.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} activeOpacity={0.8}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={vS.topTitle} numberOfLines={1}>{selectedVideo.title}</Text>
      </View>

      {/* ── VIDEO ── */}
      <View style={vS.videoBox}>
        <VideoView
          player={player}
          style={vS.video}
          allowsFullscreen
          allowsPictureInPicture
          nativeControls={false}
        />

        <TouchableOpacity activeOpacity={1} style={vS.overlay} onPress={handleOverlayPress}>
          {controlsVisible && (
            <View style={vS.controlsWrap}>
              <View />

              <View style={vS.centerRow}>
                <TouchableOpacity
                  onPress={isEnded ? handleReplay : togglePlayPause}
                  style={vS.playBtn}
                  activeOpacity={0.85}
                >
                  <Ionicons name={isEnded ? 'refresh' : isPlaying ? 'pause' : 'play'} size={28} color="#fff" />
                </TouchableOpacity>
              </View>

              <View style={vS.bottomBar}>
                <Text style={vS.timeText}>{formatTime(currentTime)}</Text>
                <View style={vS.progressWrap}>
                  <ProgressBar progress={progress} onSeekRatio={handleProgressSeek} />
                </View>
                <Text style={vS.timeText}>{duration > 0 ? formatTime(duration) : selectedVideo.duration}</Text>
              </View>
            </View>
          )}
        </TouchableOpacity>

        {!isReady && (
          <View style={vS.loadingOverlay}>
            <Text style={vS.loadingText}>Loading...</Text>
          </View>
        )}
      </View>

      {/* ── INFO ── */}
      <ScrollView style={vS.infoScroll} showsVerticalScrollIndicator={false}>
        <View style={vS.infoBox}>
          <Text style={vS.infoTitle}>{selectedVideo.title}</Text>

          <View style={vS.durationRow}>
            <Ionicons name="time-outline" size={15} color={MUTED} />
            <Text style={vS.durationText}>
              {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : selectedVideo.duration}
            </Text>
          </View>

          <View style={vS.divider} />

          <Text style={vS.descLabel}>About this video</Text>
          <Text style={vS.descText}>{selectedVideo.description}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ── Player Styles ─────────────────────────────────────────────────────────────
const vS = StyleSheet.create({
  root:     { flex: 1, backgroundColor: '#ffffff' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RED,
    paddingHorizontal: 12,
    paddingTop: (StatusBar.currentHeight || 24) + 10,
    paddingBottom: 12,
    gap: 12,
  },
  backBtn:  { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  topTitle: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '800' },

  videoBox: { width, backgroundColor: '#000' },
  video:    { width, height: width * 9 / 16 },

  overlay:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  controlsWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'space-between' },

  centerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  playBtn:   { width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' },

  bottomBar:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  timeText:     { color: '#fff', fontSize: 12, fontWeight: '600', minWidth: 36 },
  progressWrap: { flex: 1 },

  loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  loadingText:    { color: '#fff', fontSize: 13, fontWeight: '600' },

  infoScroll:   { flex: 1, backgroundColor: '#fff' },
  infoBox:      { padding: 16 },
  catText:      { fontSize: 11, fontWeight: '800', color: RED, letterSpacing: 0.8, marginBottom: 6 },
  infoTitle:    { fontSize: 18, fontWeight: '800', color: TEXT, marginBottom: 8, lineHeight: 24 },
  durationRow:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  durationText: { fontSize: 13, color: MUTED },
  divider:      { height: 1, backgroundColor: '#f1f5f9', marginBottom: 14 },
  descLabel:    { fontSize: 12, fontWeight: '800', color: RED, marginBottom: 6, letterSpacing: 0.5 },
  descText:     { fontSize: 14, color: '#475569', lineHeight: 21 },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function VideoInstructionsScreen({ route, navigation }) {
  const [selectedVideo, setSelectedVideo] = useState(null);

  useEffect(() => {
    if (!selectedVideo) {
      StatusBar.setBarStyle('light-content');
      if (Platform.OS === 'android') StatusBar.setBackgroundColor(RED);
    }
  }, [selectedVideo]);

  useEffect(() => {
    if (route?.params?.autoPlay) {
      const autoVideo =
        VIDEOS.find(v => v.videoUrl === route.params.autoPlay.videoUrl) ||
        route.params.autoPlay;
      setSelectedVideo(autoVideo);
    }
  }, [route?.params?.autoPlay]);

  if (selectedVideo) {
    return <VideoPlayer selectedVideo={selectedVideo} onClose={() => setSelectedVideo(null)} />;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.headerTitle}>First Aid Videos</Text>
            <Text style={styles.headerSub}>{VIDEOS.length} videos available</Text>
          </View>
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Learn first aid with videos</Text>
          <Text style={styles.sectionSub}>Tap any video to start watching</Text>
        </View>

        <View style={styles.card}>
          {VIDEOS.map((video, index) => (
            <React.Fragment key={video.id}>
              {index > 0 && <View style={styles.divider} />}
              <TouchableOpacity
                style={styles.row}
                onPress={() => setSelectedVideo(video)}
                activeOpacity={0.75}
              >
                <View style={styles.videoIconContainer}>
                  <Ionicons name="play-circle" size={22} color="#0f172a" />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{video.title}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>{video.description}</Text>
                  <View style={styles.durationRow}>
                    <Ionicons name="time-outline" size={12} color={MUTED} />
                    <Text style={styles.durationText}>{video.duration}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#cbd5e1" />
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        <View style={styles.tipCard}>
          <Text style={styles.tipText}>
            Watch these videos <Text style={styles.tipEmphasis}>before an emergency</Text> so you'll be prepared when it matters most.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ── List Styles ───────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },
  list:      { paddingBottom: 16 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RED,
    paddingHorizontal: 16,
    paddingTop: 73,
    paddingBottom: 14,
  },
  headerTitle:    { fontSize: 18, fontWeight: '900', color: '#fff' },
  headerSub:      { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  headerBackBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },

  sectionRow:   { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', letterSpacing: 0.5 },
  sectionSub:   { fontSize: 12, color: MUTED, marginTop: 4 },

  videoIconContainer: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  card: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  rowText: { flex: 1, paddingRight: 8 },
  catText: { fontSize: 10, fontWeight: '800', color: RED, letterSpacing: 0.8, marginBottom: 4 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: TEXT, marginBottom: 3, lineHeight: 19 },
  cardDesc:  { fontSize: 12, color: MUTED, lineHeight: 17 },
  durationRow:  { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  durationText: { fontSize: 11, color: MUTED },

  tipCard: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  tipText:     { fontSize: 13, color: MUTED, lineHeight: 20, textAlign: 'center' },
  tipEmphasis: { fontWeight: '700', color: RED },
});