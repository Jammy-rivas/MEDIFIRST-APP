import { useCallback, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/axiosConfig';

const CACHE_KEY = 'medifirst_app_settings';

// Everything is on unless the admin turns it off.
const DEFAULTS = {
  enable_chatbot: true,
  enable_hospital_locator: true,
  enable_first_aid_guides: true,
  enable_emergency_sms: true,
  enable_gps_sharing: true,
  maintenance_mode: false,
};

export const fetchAppSettings = async () => {
  try {
    const res = await api.get('/settings/public');
    const settings = { ...DEFAULTS, ...(res.data?.settings || {}) };
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(settings));
    return settings;
  } catch {
    // Offline or server down: use the last saved values, or the defaults.
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
    } catch {
      return DEFAULTS;
    }
  }
};

// Reloads the settings each time the screen comes into view.
export function useAppSettings() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      fetchAppSettings().then((s) => {
        if (alive) {
          setSettings(s);
          setLoaded(true);
        }
      });
      return () => {
        alive = false;
      };
    }, [])
  );

  return { settings, loaded };
}