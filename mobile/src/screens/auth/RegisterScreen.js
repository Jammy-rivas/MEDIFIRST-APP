import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, KeyboardAvoidingView, Platform, ActivityIndicator,
  Linking,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearError, setGuestMode, registerUser } from '../../store/authSlice';
import { sendRegisterOtp, verifyRegisterOtp } from '../../api/authApi';
import { initNewUserChatHistory } from '../chatbot/chatStorage';

const RULES = {
  firstName:       { validate: v => v.trim().length >= 2,       error: 'First name required.' },
  lastName:        { validate: v => v.trim().length >= 2,       error: 'Last name required.' },
  email:           { validate: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), error: 'Enter a valid email.' },
  password:        { validate: v => v.length >= 6,              error: (v) => v.length === 0 ? 'Password is required.' : 'At least 6 characters required.' },
  confirmPassword: { validate: (v, form) => v.length === 0 || v === form.password, error: 'Password does not match.' },
};

export default function RegisterScreen({ navigation }) {
  const dispatch           = useDispatch();
  const { loading: reduxLoading, error } = useSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched]           = useState({});
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phoneNumber: '',
    password: '', confirmPassword: '',
  });

  // OTP flow state
  const [step, setStep]             = useState(0); // 0 = form, 1 = code entry, 2 = success
  const [otpCode, setOtpCode]       = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError]     = useState('');

  const set   = (key, val) => setForm(prev => ({ ...prev, [key]: val }));
  const touch = (key)      => setTouched(prev => ({ ...prev, [key]: true }));
  const hasError = (key)   => touched[key] && !RULES[key].validate(form[key], form);
  const getError = (key)   => {
    const e = RULES[key].error;
    return typeof e === 'function' ? e(form[key], form) : e;
  };

  const allValid = () =>
    ['firstName', 'lastName', 'email', 'password', 'confirmPassword'].every(k => RULES[k].validate(form[k], form));

  // Step 0 → Send OTP
  const handleRegisterDirect = async () => {
    setTouched(Object.keys(RULES).reduce((a, k) => ({ ...a, [k]: true }), {}));
    if (!allValid()) {
      Alert.alert('Incomplete Fields', 'All fields are required to proceed creating an account.');
      return;
    }
    setOtpError('');
    setOtpLoading(true);
    try {
      const data = await dispatch(registerUser({
        firstName: form.firstName.trim(),
        lastName:  form.lastName.trim(),
        email:     form.email.trim(),
        password:  form.password,
        phoneNumber: form.phoneNumber ? form.phoneNumber.trim() : undefined,
      })).unwrap();

      dispatch(clearError());
      // Re-initialize state so AppNavigator renders TabNavigator directly
      // (No navigation.replace('Main') needed since state change switches navigator)
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err?.message || 'Registration failed.');
      Alert.alert('Registration Failed', msg);
    } finally { setOtpLoading(false); }
  };

  // Step 1 → Verify OTP & Complete Registration
  const handleVerifyOtp = async () => {};

  // Resend OTP
  const handleResendOtp = async () => {
    setOtpError('');
    setOtpLoading(true);
    try {
      await sendRegisterOtp({
        firstName: form.firstName.trim(),
        lastName:  form.lastName.trim(),
        email:     form.email.trim(),
        password:  form.password,
      });
      setOtpError('');
      Alert.alert('Code Resent', 'A new verification code has been sent to your email.');
    } catch (err) {
      setOtpError(err?.response?.data?.message || 'Failed to resend code.');
    } finally { setOtpLoading(false); }
  };

  const openMailApp = async () => {
    const gmailUrl = 'googlegmail://';
    try {
      const canOpen = await Linking.canOpenURL(gmailUrl);
      if (canOpen) await Linking.openURL(gmailUrl);
      else await Linking.openURL('mailto:');
    } catch { Linking.openURL('mailto:'); }
  };

  const isLoading = otpLoading || reduxLoading;

  // ──────────────────  STEP HEADERS  ──────────────────
  const stepTitle = 'Create Account';
  const stepSub = "Join MediFirst — it's completely free";
  const stepIcon = 'person-add';

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* ══ HEADER ══ */}
        <View style={styles.header}>
          <View style={styles.userRow}>
            <TouchableOpacity
              onPress={() => {
                if (step === 1) { setStep(0); setOtpCode(''); setOtpError(''); }
                else if (navigation.canGoBack()) navigation.goBack();
                else dispatch(setGuestMode());
              }}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.avatar}>
              <Ionicons name={stepIcon} size={26} color="#fff" />
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{stepTitle}</Text>
              <Text style={styles.userEmail}>{stepSub}</Text>
            </View>
          </View>

          {/* Step dots (Removed) */}
        </View>

        {/* ══ CARD ══ */}
        <View style={styles.card}>

          {/* ── STEP 0: REGISTRATION FORM ── */}
          {step === 0 && (
            <>
              <Text style={styles.cardTitle}>Register</Text>
              <Text style={styles.cardSub}>Fill in your details below</Text>

              {error && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color="#e74c3c" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Email */}
              <Text style={styles.inputLabel}>Email Address</Text>
              <View style={[styles.inputRow, hasError('email') && styles.inputRowError]}>
                <Ionicons name="mail-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Email Address"
                  placeholderTextColor="#bbb"
                  value={form.email}
                  onChangeText={v => set('email', v)}
                  onBlur={() => touch('email')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {hasError('email') && <Text style={styles.fieldError}>{RULES.email.error}</Text>}

              {/* First Name */}
              <Text style={styles.inputLabel}>First Name</Text>
              <View style={[styles.inputRow, hasError('firstName') && styles.inputRowError]}>
                <Ionicons name="person-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter First Name"
                  placeholderTextColor="#bbb"
                  value={form.firstName}
                  onChangeText={v => set('firstName', v)}
                  onBlur={() => touch('firstName')}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
              </View>
              {hasError('firstName') && <Text style={styles.fieldError}>{RULES.firstName.error}</Text>}

              {/* Last Name */}
              <Text style={styles.inputLabel}>Last Name</Text>
              <View style={[styles.inputRow, hasError('lastName') && styles.inputRowError]}>
                <Ionicons name="person-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Last Name"
                  placeholderTextColor="#bbb"
                  value={form.lastName}
                  onChangeText={v => set('lastName', v)}
                  onBlur={() => touch('lastName')}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
              </View>
              {hasError('lastName') && <Text style={styles.fieldError}>{RULES.lastName.error}</Text>}

              {/* Phone Number */}
              <Text style={styles.inputLabel}>Phone Number</Text>
              <View style={styles.inputRow}>
                <Ionicons name="call-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Optional"
                  placeholderTextColor="#bbb"
                  value={form.phoneNumber}
                  onChangeText={v => set('phoneNumber', v)}
                  keyboardType="phone-pad"
                  autoCorrect={false}
                />
              </View>

              {/* Password */}
              <Text style={styles.inputLabel}>Password</Text>
              <View style={[styles.inputRow, hasError('password') && styles.inputRowError]}>
                <Ionicons name="lock-closed-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Password"
                  placeholderTextColor="#bbb"
                  value={form.password}
                  onChangeText={v => set('password', v)}
                  onBlur={() => touch('password')}
                  secureTextEntry={!showPassword}
                  autoCorrect={false}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={18} color="#bbb" />
                </TouchableOpacity>
              </View>
              {hasError('password') && <Text style={styles.fieldError}>{getError('password')}</Text>}

              {/* Confirm Password */}
              <Text style={styles.inputLabel}>Confirm Password</Text>
              <View style={[styles.inputRow, hasError('confirmPassword') && styles.inputRowError]}>
                <Ionicons name="lock-closed-outline" size={18} color="#bbb" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter Confirm Password"
                  placeholderTextColor="#bbb"
                  value={form.confirmPassword}
                  onChangeText={v => set('confirmPassword', v)}
                  onBlur={() => touch('confirmPassword')}
                  secureTextEntry={!showPassword}
                  autoCorrect={false}
                />
              </View>
              {hasError('confirmPassword') && form.confirmPassword.length > 0 && <Text style={styles.fieldError}>{getError('confirmPassword')}</Text>}

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
                onPress={handleRegisterDirect}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.primaryBtnText}>Create Account</Text>
                }
              </TouchableOpacity>

              {/* Sign In Navigation Link */}
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => { dispatch(clearError()); navigation.navigate('Login'); }}
              >
                <Text style={styles.linkText}>Already have an account? </Text>
                <Text style={styles.linkHighlight}>Sign In</Text>
              </TouchableOpacity>
            </>
          )}

          {/* ── STEP 1: VERIFICATION CODE (Removed) ── */}
          {false && (
            <></>
          )}

          {/* ── STEP 2: SUCCESS ── */}
          {step === 2 && (
            <View style={styles.successWrap}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark" size={40} color="#fff" />
              </View>
              <Text style={styles.successTitle}>Account Created!</Text>
              <Text style={styles.successSub}>Your email has been verified. Sign in to start using MediFirst.</Text>

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 24 }]}
                onPress={() => navigation.navigate('Login')}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Go to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Fill remaining space */}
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
    shadowRadius: 10
  },
  userRow:     { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar:      { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.25)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  userInfo:    { flex: 1 },
  userName:    { fontSize: 17, fontWeight: '900', color: '#fff', marginBottom: 2, letterSpacing: 0.2 },
  userEmail:   { fontSize: 12, color: 'rgba(255,255,255,0.78)', marginBottom: 6 },

  dotsRow:     { flexDirection: 'row', gap: 7, marginTop: 2 },
  dot:         { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive:   { backgroundColor: '#fff' },

  card: {
    backgroundColor: '#fff',
    padding: 24,
    paddingTop: 20,
    flex: 1
  },
  cardTitle: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginBottom: 4, letterSpacing: 0.2 },
  cardSub:   { fontSize: 13, color: '#aaa', marginBottom: 20 },

  errorBox:  { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fdecea', padding: 12, borderRadius: 10, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#e74c3c' },
  errorText: { color: '#c0392b', fontSize: 13, flex: 1 },

  inputLabel: { fontSize: 13, fontWeight: '900', color: '#0f172a', marginBottom: 6, marginLeft: 2, letterSpacing: 0.2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    marginBottom: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#ececec',
    backgroundColor: '#f8f9fa'
  },
  inputRowError: { borderColor: '#ececec' },
  inputIcon:     { marginRight: 10 },
  input:         { flex: 1, paddingVertical: 14, fontSize: 14, color: '#1a1a2e' },
  codeInput:     { letterSpacing: 6, fontWeight: '700' },
  eyeBtn:        { padding: 6 },

  fieldError: { fontSize: 11, color: '#e74c3c', marginTop: -8, marginBottom: 10, paddingLeft: 4 },

  gmailLink:     { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 20, marginTop: -4 },
  gmailLinkText: { fontSize: 13, color: '#e74c3c', fontWeight: '700' },

  primaryBtn: {
    backgroundColor: '#e74c3c',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  btnOff: { opacity: 0.55 },

  backBtn:     { alignItems: 'center', paddingVertical: 8 },
  backBtnText: { fontSize: 14, color: '#888', fontWeight: '600' },

  linkRow:       { flexDirection: 'row', justifyContent: 'center', paddingVertical: 8, marginBottom: 20 },
  linkText:      { fontSize: 14, color: '#aaa' },
  linkHighlight: { fontSize: 14, color: '#e74c3c', fontWeight: '700' },

  successWrap:  { alignItems: 'center', paddingTop: 16 },
  successIcon:  { width: 74, height: 74, borderRadius: 37, backgroundColor: '#27ae60', justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  successTitle: { fontSize: 20, fontWeight: '900', color: '#0f172a', marginBottom: 6, letterSpacing: 0.2 },
  successSub:   { fontSize: 13, color: '#888', textAlign: 'center', lineHeight: 19 },
});
