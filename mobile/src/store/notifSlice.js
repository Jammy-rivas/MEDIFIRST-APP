import { createSlice } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SEEN_BASE = 'medifirst_seen_alert_ids';
const DISMISSED_BASE = 'medifirst_dismissed_alert_ids';
const GUEST_SEEN_KEY = 'medifirst_guest_seen_alert_ids';

// Each account gets its own keys, so read/deleted state survives logout and login.
const keyFor = (base, userId) => `${base}_${userId || 'guest'}`;

const initialState = {
  unread: 0,
};

const notifSlice = createSlice({
  name: 'notif',
  initialState,
  reducers: {
    setUnread(state, action) {
      state.unread = action.payload;
    },
    clearUnread(state) {
      state.unread = 0;
    },
  },
});

export const { setUnread, clearUnread } = notifSlice.actions;

const readIds = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const addIds = async (key, newIds) => {
  try {
    const existing = await readIds(key);
    const merged = [...new Set([...existing, ...newIds])];
    await AsyncStorage.setItem(key, JSON.stringify(merged));
  } catch {
    // ignore
  }
};

export const loadSeenIds = (userId) => readIds(keyFor(SEEN_BASE, userId));
export const loadDismissedIds = (userId) => readIds(keyFor(DISMISSED_BASE, userId));
export const loadGuestSeenIds = () => readIds(GUEST_SEEN_KEY);

export const computeUnread = (items, seenIds) => {
  const seen = new Set(seenIds);
  return items.filter((n) => !seen.has(n._id)).length;
};

export const markAllSeen = (items, userId) =>
  addIds(keyFor(SEEN_BASE, userId), items.map((n) => n._id));

export const markOneSeen = (id, userId) =>
  addIds(keyFor(SEEN_BASE, userId), [id]);

export const markOneDismissed = (id, userId) =>
  addIds(keyFor(DISMISSED_BASE, userId), [id]);

export const markGuestAllSeen = (items) =>
  addIds(GUEST_SEEN_KEY, items.map((n) => n._id));

export const markGuestOneSeen = (id) => addIds(GUEST_SEEN_KEY, [id]);

export default notifSlice.reducer;