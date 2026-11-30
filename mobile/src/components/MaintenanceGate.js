import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import api from '../api/axiosConfig';
import { logout } from '../store/authSlice';

// Blocks signed-in regular users while maintenance mode is on.
// Not signed in, and admins, always get through, so the admin can log in and turn maintenance off.
export default function MaintenanceGate({ children }) {
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const role = user?.role;
  const [maintenance, setMaintenance] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await api.get('/settings/public');
        const s = r.data?.settings || {};
        const on = s.maintenance_mode === true || s.maintenance_mode === 'true';
        if (alive) setMaintenance(on);
      } catch {
        // If the server can't be reached, let the app open normally.
        if (alive) setMaintenance(false);
      }
    })();
    return () => { alive = false; };
  }, [isAuthenticated]);

  if (maintenance && isAuthenticated && role !== 'admin') {
    return (
      <View style={styles.box}>
        <Ionicons name="construct-outline" size={48} color="#e74c3c" />
        <Text style={styles.title}>Under maintenance</Text>
        <Text style={styles.text}>
          MediFirst is temporarily unavailable while we make improvements. Please try again later.
        </Text>
        <Text style={styles.text}>For an emergency, call 911 or your local emergency number.</Text>

        <TouchableOpacity style={styles.btn} onPress={() => dispatch(logout())} activeOpacity={0.85}>
          <Text style={styles.btnTxt}>Sign out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: '#f5f6f8', justifyContent: 'center', alignItems: 'center', padding: 28 },
  title: { fontSize: 20, fontWeight: '900', color: '#0f172a', marginTop: 16, marginBottom: 8 },
  text: { fontSize: 14, color: '#475569', textAlign: 'center', lineHeight: 20, marginTop: 6 },
  btn: { marginTop: 24, backgroundColor: '#0f172a', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 28 },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 14 },
});