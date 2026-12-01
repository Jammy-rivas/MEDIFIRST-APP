import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';

import api from '../../api/axiosConfig';
import { LOCAL_GUIDES } from '../../data/guideCatalog';
import { setChatActions } from './chatActions';
import {
  loadUserHistory,
  saveUserHistory,
  getLastActiveConvoId,
  setLastActiveConvoId,
  getUserChatKey,
} from './chatStorage';

// ============================================
// QUICK QUESTIONS (one for each of the 7 guides)
// Each question contains a guide keyword, so the chatbot answers it from the guide.
// ============================================

const QUICK_QUESTIONS = [
  'How do I do CPR?',
  'Someone is choking, what do I do?',
  'How do I treat a burn?',
  'How do I stop severe bleeding?',
  'What do I do for a broken bone?',
  'How do I help someone having a seizure?',
  'What do I do if someone has a stroke?',
];

// ============================================
// MEDIFIRST GUIDE DIRECTORY (for related guide chips)
// ============================================

const CORE_GUIDES = [
  { key: 'local_cpr', title: 'CPR', match: ['cpr', 'cardiopulmonary', 'heart stopped', 'no pulse', 'resuscitation'] },
  { key: 'local_choking', title: 'Choking', match: ['choking', 'heimlich', 'cannot breathe', 'blocked throat'] },
  { key: 'local_burns', title: 'Burn', match: ['burn', 'scald', 'hot liquid', 'charred'] },
  { key: 'local_bleeding', title: 'Bleeding', match: ['bleeding', 'blood', 'hemorrhage', 'cut', 'wound'] },
  { key: 'local_heart', title: 'Heart Attack', match: ['heart attack', 'cardiac', 'chest pain', 'myocardial'] },
  { key: 'local_fractures', title: 'Broken Bone', match: ['broken bone', 'fracture', 'sprain', 'dislocation'] },
  { key: 'local_seizure', title: 'Seizure', match: ['seizure', 'convulsion', 'epilepsy', 'fitting'] },
  { key: 'local_stroke', title: 'Stroke', match: ['stroke', 'face droop', 'slurred', 'numbness one side'] },
];

// ============================================
// RELATED GUIDE DETECTION
// ============================================

function mentionedGuides(text) {
  const t = (text || '').toLowerCase();
  const matched = [];
  const seen = new Set();

  for (const guide of CORE_GUIDES) {
    const hit = (guide.match || []).some((word) => t.includes(word));
    if (hit && !seen.has(guide.key)) {
      seen.add(guide.key);
      matched.push(guide);
    }
  }

  return matched.slice(0, 8);
}

// ============================================
// CHAT TITLE GENERATOR
// ============================================

function titleFromPrompt(prompt) {
  let t = (prompt || '').toLowerCase().trim();

  const FILLER =
    /^(i\s+wanna\s+|i\s+want\s+to\s+|can\s+you\s+|please\s+|teach\s+me\s+|show\s+me\s+|learn\s+(about\s+)?|learning\s+about\s+|how\s+(do\s+i\s+|to\s+)|what\s+(is|are)\s+|guide\s+(for|on)\s+|first\s+aid\s+(for|on)\s+|tell\s+me\s+about\s+|about\s+|learn\s+)/g;

  let prev;
  do {
    prev = t;
    t = t.replace(FILLER, '').trim();
  } while (t !== prev && t.length);

  const wordArr = t.split(/\s+/).filter(Boolean).slice(0, 6);
  const words = wordArr.join(' ');
  const capped =
    wordArr.length <= 1
      ? words.toUpperCase()
      : words.replace(/\b\w/g, (c) => c.toUpperCase());

  return capped || (prompt || 'New chat').slice(0, 40);
}

// ============================================
// BOT TEXT CLEANER
// ============================================

function formatBotText(raw) {
  if (!raw) return { body: '', disclaimer: '' };

  const text = String(raw).replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  const disclaimerPattern =
    /(?:^|\n)\s*(?:---\s*\n)?\s*⚠️?\s*\*{0,2}DISCLAIMER\*{0,2}\s*:?/i;

  const match = disclaimerPattern.exec(text);
  if (!match) return { body: text, disclaimer: '' };

  const body = text.slice(0, match.index).trim();
  const disclaimer = text
    .slice(match.index)
    .replace(/^\s*---\s*/, '')
    .replace(/\*\*/g, '')
    .trim();

  return { body, disclaimer };
}

// ============================================
// FORMATTED BOT TEXT
// ============================================

function FormattedBotText({ text }) {
  const lines = String(text || '').split('\n');

  return (
    <View style={{ flexShrink: 1 }}>
      {lines.map((line, index) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <View key={`space-${index}`} style={{ height: 6 }} />;
        }

        const isMarkdownHeading = /^\*\*.+\*\*:?\s*$/.test(trimmed);

        const cleanText = trimmed
          .replace(/\*\*/g, '')
          .replace(/^[-•]\s*/, '• ')
          .replace(/^(\d+)[.)]\s*/, '$1. ');

        const isHeading =
          isMarkdownHeading ||
          /^(🚨\s*)?(IMMEDIATE ACTION|STEP-BY-STEP INSTRUCTIONS|WHAT NOT TO DO|WHEN TO GET MEDICAL HELP|EMERGENCY WARNING|STEPS|WHAT IS IT\?)\s*:?$/i.test(
            cleanText
          );

        const isBullet = cleanText.startsWith('• ');
        const isNumbered = /^\d+\.\s/.test(cleanText);
        const isIndented = line.startsWith('   ');

        return (
          <Text
            key={`line-${index}`}
            style={[
              styles.bubbleText,
              styles.bubbleTextBot,
              {
                fontWeight: isHeading ? '700' : '400',
                marginTop: isHeading ? 8 : 1,
                marginBottom: isBullet || isNumbered ? 3 : 1,
                marginLeft: isIndented ? 14 : 0,
                color: isIndented ? '#475569' : '#222',
              },
            ]}
          >
            {cleanText}
          </Text>
        );
      })}
    </View>
  );
}

// ============================================
// ASK THE BACKEND (the Groq key stays on the server)
// ============================================

async function askAI(question, previousMessages = []) {
  const history = previousMessages
    .slice(-8)
    .map((m) => ({
      role: m.isBot ? 'assistant' : 'user',
      content: String(m.text || ''),
    }))
    .filter((m) => m.content.trim().length > 0);

  const res = await api.post('/ai/chat', { question, history });

  const answer = res.data?.answer;
  if (!answer) {
    throw new Error(res.data?.message || 'Empty response from the AI.');
  }
  return answer;
}

// ============================================
// TIME
// ============================================

function now() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ============================================
// MESSAGE BUBBLE
// ============================================

function MessageBubble({ item, onGuidePick }) {
  const slideAnim = useRef(new Animated.Value(item.isBot ? -25 : 25)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.93)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }),
    ]).start();
  }, []);

  const { body, disclaimer } = item.isBot
    ? formatBotText(item.text)
    : { body: item.text, disclaimer: '' };

  return (
    <Animated.View
      style={[
        styles.bubbleRow,
        item.isBot ? styles.bubbleRowBot : styles.bubbleRowUser,
        { opacity: opacityAnim, transform: [{ translateX: slideAnim }, { scale: scaleAnim }] },
      ]}
    >
      {item.isBot && (
        <View style={styles.avatar}>
          <Ionicons name="medkit" size={15} color="#fff" />
        </View>
      )}

      <View style={[styles.bubble, item.isBot ? styles.bubbleBot : styles.bubbleUser]}>
        {item.isBot ? (
          <FormattedBotText text={body} />
        ) : (
          <Text style={[styles.bubbleText, styles.bubbleTextUser]}>{body}</Text>
        )}

        {!!disclaimer && <Text style={styles.disclaimerText}>{disclaimer}</Text>}

        {!!(item.guides && item.guides.length) && (
          <View style={styles.guideChipsWrap}>
            <Text style={styles.guideChipsLabel}>Related guides:</Text>
            <View style={styles.guideChipsRow}>
              {item.guides.map((guide) => (
                <GuideChip key={guide.key} guide={guide} onPick={onGuidePick} />
              ))}
            </View>
          </View>
        )}

        <Text style={[styles.timestamp, item.isBot ? styles.timestampBot : styles.timestampUser]}>
          {item.time}
        </Text>
      </View>
    </Animated.View>
  );
}

// ============================================
// GUIDE CHIP
// ============================================

function GuideChip({ guide, onPick }) {
  return (
    <TouchableOpacity onPress={() => onPick(guide)} style={styles.guideChip} activeOpacity={0.85}>
      <Text style={styles.guideChipText}>{guide.title}</Text>
    </TouchableOpacity>
  );
}

// ============================================
// TYPING INDICATOR (three dots that bounce in turn)
// ============================================

function TypingIndicator() {
  const dots = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;

  useEffect(() => {
    const loops = dots.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(value, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600 - i * 150),
        ])
      )
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, []);

  return (
    <View style={styles.typingRow}>
      <View style={styles.avatar}>
        <Ionicons name="medkit" size={15} color="#fff" />
      </View>

      <View style={[styles.bubble, styles.bubbleBot, styles.typingBubble]}>
        <View style={styles.typingDotsRow}>
          {dots.map((value, i) => (
            <Animated.View
              key={i}
              style={[
                styles.typingDot,
                {
                  opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
                  transform: [
                    { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) },
                  ],
                },
              ]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

// ============================================
// MAIN CHATBOT SCREEN
// ============================================

export default function ChatbotScreen({ navigation }) {
  const { user, isGuest } = useSelector((state) => state.auth);
  const userKey = getUserChatKey(user, isGuest);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [currentId, setCurrentId] = useState(null);

  const flatRef = useRef(null);

  // ==========================================
  // START NEW CHAT
  // ==========================================

  const startNewChat = useCallback(() => {
    const id = Date.now().toString();
    setCurrentId(id);

    setMessages([
      {
        id: '0',
        text:
          "Hello! I'm MediFirst AI. Ask me about first aid, including CPR, choking, burns, bleeding, fractures, seizures, and stroke.",
        isBot: true,
        time: now(),
        guides: [],
      },
    ]);

    setConversations((prev) => [
      { id, title: 'New chat', messages: [], updatedAt: Date.now(), titleLocked: false },
      ...prev.filter((c) => c.messages && c.messages.length > 0),
    ]);

    setLastActiveConvoId(user, isGuest, id);
  }, [user, isGuest]);

  // ==========================================
  // RESTORE CONVERSATION
  // ==========================================

  const restoreConvo = useCallback(
    async (convo) => {
      if (!convo) return;

      setCurrentId(convo.id);
      setMessages(
        convo.messages && convo.messages.length
          ? convo.messages
          : [
              {
                id: '0',
                text: "Hello! I'm MediFirst AI. Ask me about any first-aid topic.",
                isBot: true,
                time: now(),
                guides: [],
              },
            ]
      );

      await setLastActiveConvoId(user, isGuest, convo.id);
    },
    [user, isGuest]
  );

  // ==========================================
  // LOAD CHAT HISTORY
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const convos = await loadUserHistory(user, isGuest);
        if (cancelled) return;
        setConversations(convos);

        const lastActiveId = await getLastActiveConvoId(user, isGuest);
        if (cancelled) return;

        const target =
          (lastActiveId && convos.find((c) => c.id === lastActiveId)) ||
          (convos.length > 0 ? convos[0] : null);

        if (target) {
          await restoreConvo(target);
        } else {
          startNewChat();
        }
      } catch (error) {
        console.error('Unable to load chat history:', error);
        if (!cancelled) startNewChat();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userKey]);

  // ==========================================
  // REGISTER CHAT MENU ACTIONS
  // ==========================================

  useEffect(() => {
    setChatActions({
      onNewChat: () => startNewChat(),
      onPickHistory: (id) => {
        (async () => {
          const convos = await loadUserHistory(user, isGuest);
          const found = convos.find((c) => c.id === id);
          if (found) await restoreConvo(found);
        })();
      },
    });
  }, [userKey, startNewChat, restoreConvo]);

  // ==========================================
  // SAVE CONVERSATION
  // ==========================================

  async function persist(msgs) {
    if (!currentId) return;

    const firstUser = msgs.find((m) => !m.isBot);
    const title = firstUser ? titleFromPrompt(firstUser.text) : 'New chat';

    setConversations((prev) => {
      const exists = prev.some((c) => c.id === currentId);

      const updated = exists
        ? prev.map((c) =>
            c.id === currentId
              ? {
                  ...c,
                  title: c.titleLocked ? c.title : title,
                  messages: msgs,
                  updatedAt: Date.now(),
                }
              : c
          )
        : [{ id: currentId, title, messages: msgs, updatedAt: Date.now(), titleLocked: false }, ...prev];

      const sorted = [...updated].sort(
        (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt
      );

      saveUserHistory(user, isGuest, sorted);
      return sorted;
    });

    await setLastActiveConvoId(user, isGuest, currentId);
  }

  // ==========================================
  // SEND MESSAGE
  // ==========================================

  async function sendMessage(text) {
    const question = (text ?? input).trim();
    if (!question || loading) return;

    setInput('');

    const userMsg = {
      id: Date.now().toString(),
      text: question,
      isBot: false,
      time: now(),
    };

    const previousMessages = [...messages];
    const next = [...previousMessages, userMsg];

    setMessages(next);
    setLoading(true);

    try {
      const reply = await askAI(question, previousMessages);

      const botMsg = {
        id: (Date.now() + 1).toString(),
        text: reply,
        isBot: true,
        time: now(),
        guides: mentionedGuides(question + ' ' + reply),
      };

      const updatedMessages = [...next, botMsg];
      setMessages(updatedMessages);
      await persist(updatedMessages);
    } catch (e) {
      console.error('Chatbot error:', e?.response?.data || e?.message || e);

      const errorMessage = {
        id: (Date.now() + 1).toString(),
        text:
          e?.response?.data?.message ||
          'Sorry, I could not process your request right now. Please check your internet connection and try again.',
        isBot: true,
        time: now(),
        guides: [],
      };

      const updatedMessages = [...next, errorMessage];
      setMessages(updatedMessages);
      await persist(updatedMessages);
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // OPEN FIRST-AID GUIDE
  // ==========================================

  const openGuide = (guide) => {
    const full = LOCAL_GUIDES.find((item) => item._id === guide.key);
    if (!full) return;

    navigation.navigate('Guides', {
      screen: 'GuidesList',
      params: full.category ? { category: full.category } : {},
    });
  };

  // ==========================================
  // SCREEN UI
  // ==========================================

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.select({ ios: 0, android: 56 })}
    >
      <SafeAreaView style={{ backgroundColor: '#e74c3c' }}>
        <View>
          {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}

          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => {
                if (navigation.canGoBack()) navigation.goBack();
                else navigation.navigate('Home');
              }}
              style={styles.headerIconCircle}
              activeOpacity={0.85}
            >
              <Ionicons name="chevron-back" size={22} color="#fff" />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>MediFirst AI</Text>

            <TouchableOpacity
              onPress={() => navigation.navigate('ChatMenu')}
              style={styles.headerIconCircle}
              activeOpacity={0.85}
            >
              <Ionicons name="menu" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      {/* QUICK QUESTIONS (scroll sideways, one for each guide) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.quickScroll}
        contentContainerStyle={styles.quickRow}
        keyboardShouldPersistTaps="handled"
      >
        {QUICK_QUESTIONS.map((question) => (
          <TouchableOpacity
            key={question}
            onPress={() => sendMessage(question)}
            style={styles.quickChip}
            activeOpacity={0.8}
            disabled={loading}
          >
            <Text style={styles.quickChipText}>{question}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* CHAT MESSAGES */}
      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MessageBubble item={item} onGuidePick={openGuide} />}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => flatRef.current?.scrollToEnd({ animated: true })}
        ListFooterComponent={loading ? <TypingIndicator /> : null}
        style={{ flex: 1 }}
      />

      {/* MESSAGE INPUT */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask about first aid…"
          placeholderTextColor="#888"
          onSubmitEditing={() => sendMessage()}
          returnKeyType="send"
          multiline
        />

        <TouchableOpacity
          onPress={() => sendMessage()}
          style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnOff]}
          disabled={!input.trim() || loading}
        >
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingTop: 26,
    backgroundColor: '#e74c3c',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.2, flex: 1, textAlign: 'center' },
  headerIconCircle: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },

  listContent: { padding: 16, paddingBottom: 8 },

  bubbleRow: { flexDirection: 'row', marginBottom: 14, alignItems: 'flex-end' },
  bubbleRowBot: { justifyContent: 'flex-start' },
  bubbleRowUser: { justifyContent: 'flex-end' },

  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e74c3c',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  bubble: { maxWidth: '82%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18 },
  bubbleBot: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  bubbleUser: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderBottomRightRadius: 4,
  },

  bubbleText: { fontSize: 15, lineHeight: 20 },
  bubbleTextBot: { color: '#222' },
  bubbleTextUser: { color: '#0f172a' },

  disclaimerText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#666',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    lineHeight: 17,
  },

  timestamp: { fontSize: 11, marginTop: 4 },
  timestampBot: { color: '#888' },
  timestampUser: { color: '#94a3b8' },

  typingRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 14 },
  typingBubble: { paddingVertical: 12, paddingHorizontal: 16 },
  typingDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 14 },
  typingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#888' },

  quickScroll: {
    flexGrow: 0,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  quickRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  quickChip: {
    backgroundColor: '#fef5ec',
    borderWidth: 1,
    borderColor: '#fde0c0',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: { fontSize: 12, color: '#b35b00', fontWeight: '600' },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#f2f2f2',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 120,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#e74c3c',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  sendBtnOff: { backgroundColor: '#f5a5a5', elevation: 0, shadowOpacity: 0 },

  guideChipsWrap: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  guideChipsLabel: { fontSize: 11, color: '#666', fontWeight: '600', marginBottom: 6 },
  guideChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
   guideChip: { backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 2 },
  guideChipText: { fontSize: 12, color: '#e74c3c', fontWeight: '600', textDecorationLine: 'underline' },
});