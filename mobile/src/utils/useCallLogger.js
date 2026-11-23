import { useRef, useEffect, useCallback } from 'react';
import { AppState, Alert, Linking } from 'react-native';
import api from '../api/axiosConfig';

// Dials a number, then asks "Did you make this call?" when the user returns to the app.
// Only a "Yes" answer is saved to call history.
export default function useCallLogger({ canLog = true, source = 'emergency', onLogged } = {}) {
  const pending     = useRef(null);
  const canLogRef   = useRef(canLog);
  const sourceRef   = useRef(source);
  const onLoggedRef = useRef(onLogged);
  canLogRef.current   = canLog;
  sourceRef.current   = source;
  onLoggedRef.current = onLogged;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !pending.current) return;
      const { number, label, overrideSource } = pending.current;
      pending.current = null;

      Alert.alert('Did you make this call?', `${label}\n${number}`, [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: async () => {
          try {
            const r = await api.post('/call-logs', { 
              hotlineName: label, 
              hotlineNumber: number,
              source: overrideSource || sourceRef.current 
            });
            if (onLoggedRef.current && r.data.log) onLoggedRef.current(r.data.log);
          } catch (_) { /* not saved if the request fails */ }
        } },
      ]);
    });
    return () => sub.remove();
  }, []);

  const dialAndLog = useCallback((number, label, overrideSource) => {
    if (!canLogRef.current) { Linking.openURL(`tel:${number}`); return; }
    pending.current = { number, label, overrideSource };
    Linking.openURL(`tel:${number}`).catch(() => { pending.current = null; });
  }, []);

  return dialAndLog;
}