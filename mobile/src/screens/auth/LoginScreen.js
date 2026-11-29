import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
  Linking,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import * as Device from 'expo-device';
import { login, clearError, setGuestMode } from '../../store/authSlice';

export default function LoginScreen({ navigation }) {
  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const dispatch           = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  // Device name only (for example "SM-A546E"). Sent with the login request
  // so the System Logs screen can show which device signed in.
  const deviceInfo = {
    deviceName: Device.modelName || Device.deviceName || '',
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Required Fields', 'All fields are required.');
      return;
    }
    try {
      await dispatch(
        login({ email: email.trim(), password, device: deviceInfo })
      ).unwrap();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || err || 'Invalid credentials.';
      Alert.alert('Login Failed', msg);
    }
  };

  const openMailApp = async () => {
    const gmailUrl = 'googlegmail://';
    try {
      const canOpen = await Linking.canOpenURL(gmailUrl);
      if (canOpen) await Linking.openURL(gmailUrl);
      else await Linking.openURL('mailto:');
    } catch {
      Linking.openURL('mailto:');
    }
  };

  const handleNavigateRegister = () => {
    dispatch(clearError());
    navigation.navigate('Register');
  };

  const handleNavigateForgot = () => {
    dispatch(clearError());
    navigation.navigate('ForgotPassword');
  };

  const isLoading = loading;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* ══ HEADER ══ */}
        <View style={styles.header}>
          <View style={styles.welcomeRow}>
            <TouchableOpacity
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  dispatch(setGuestMode());
                }
              }}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.welcomeIconWrap}>
              <Ionicons name="person" size={26} color="#fff" />
            </View>
            <View style={styles.welcomeInfo}>
              <Text style={styles.welcomeTitle}>Welcome Back!</Text>
              <Text style={styles.welcomeSub}>Sign in to access your medical profile</Text>
            </View>
          </View>
        </View>

        {/* ══ FORM CARD ══ */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign In</Text>
          <Text style={styles.cardSub}>Enter your credentials to continue</Text>

          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#e74c3c" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Email Field */}
          <Text style={styles.inputLabel}>Email Address</Text>
          <View style={styles.inputRow}>
            <Ionicons name="mail-outline" size={18} color="#bbb" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter Email Address"
              placeholderTextColor="#bbb"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* Password Field */}
          <Text style={styles.inputLabel}>Password</Text>
          <View style={styles.inputRow}>
            <Ionicons name="lock-closed-outline" size={18} color="#bbb" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter Password"
              placeholderTextColor="#bbb"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCorrect={false}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={18} color="#bbb" />
            </TouchableOpacity>
          </View>

          {/* Forgot Password Link */}
          <TouchableOpacity
            style={styles.forgotRow}
            onPress={handleNavigateForgot}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* Sign In Button */}
          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="log-in-outline" size={20} color="#fff" />
                <Text style={styles.primaryBtnText}>Sign In</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Register Link */}
          <View style={styles.linkRow}>
            <Text style={styles.linkText}>Don't have an account? </Text>
            <TouchableOpacity onPress={handleNavigateRegister} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.linkHighlight}>Register</Text>
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, minHeight: 24, backgroundColor: '#fff' }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#fff' },
  scroll: { flexGrow: 1, backgroundColor: '#fff' },

  header: {
    backgroundColor: '#e74c3c',
    paddingTop: 30,
    paddingHorizontal: 14,
    paddingBottom: 16,
    elevation: 6,
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },

  welcomeRow:      { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  welcomeIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.25)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  welcomeInfo:     { flex: 1 },
  welcomeTitle:    { fontSize: 18, fontWeight: '900', color: '#fff', marginBottom: 2, letterSpacing: 0.2 },
  welcomeSub:      { fontSize: 12, color: 'rgba(255,255,255,0.85)' },

  card: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingTop: 18,
    flex: 1,
  },
  cardTitle: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginBottom: 4, letterSpacing: 0.2 },
  cardSub:   { fontSize: 13, color: '#aaa', marginBottom: 20 },

  errorBox:  { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fdecea', padding: 12, borderRadius: 10, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#e74c3c' },
  errorText: { color: '#c0392b', fontSize: 13, flex: 1 },

  inputLabel: { fontSize: 13, fontWeight: '900', color: '#0f172a', marginBottom: 6, marginLeft: 2, letterSpacing: 0.2 },
  inputRow:  { flexDirection: 'row', alignItems: 'center', borderRadius: 12, marginBottom: 12, paddingHorizontal: 14, borderWidth: 1.5, borderColor: '#ececec', backgroundColor: '#f8f9fa' },
  inputIcon: { marginRight: 10 },
  input:     { flex: 1, paddingVertical: 14, fontSize: 14, color: '#1a1a2e' },
  eyeBtn:    { padding: 6 },

  forgotRow:  { alignSelf: 'flex-end', marginBottom: 20, paddingTop: 2, paddingBottom: 6 },
  forgotText: { fontSize: 13, fontWeight: '700', color: '#e74c3c' },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#e74c3c', paddingVertical: 16,
    borderRadius: 12, marginBottom: 12,
    shadowColor: '#e74c3c', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  linkRow:       { flexDirection: 'row', justifyContent: 'center', paddingVertical: 8, marginBottom: 20 },
  linkText:      { fontSize: 14, color: '#aaa' },
  linkHighlight: { fontSize: 14, color: '#e74c3c', fontWeight: '700' },
});