import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import api from '../api/axiosConfig';


// Sends one action to the server. Guests have no token, so nothing is sent for them.
export const reportEvent = async (action) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return;
    const res = await api.post('/logs/event', {
      action,
      device: { deviceName: Device.modelName || Device.deviceName || '' },
    });
    console.log('Event logged:', action, res.data);
  } catch (e) {
    console.log('Event NOT logged:', action, e?.response?.status, e?.response?.data || e?.message);
  }
};