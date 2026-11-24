import React from 'react';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import { useDispatch } from 'react-redux';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LoginScreen          from '../screens/auth/LoginScreen';
import RegisterScreen       from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import { setGuestMode }     from '../store/authSlice';

const Stack = createStackNavigator();

export default function AuthNavigator({ initialRouteName = 'Login' }) {
  const dispatch = useDispatch();

  const handleBackToGuest = () => dispatch(setGuestMode());

  return (
    <Stack.Navigator 
      initialRouteName={initialRouteName} 
      screenOptions={{ 
        headerShown: false,
        animationEnabled: false,
        cardStyle: { backgroundColor: '#fff' }
      }}
    >

      {/* Login — no native header (screen has its own red header) */}
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{
          headerShown: true,
          title: '',
          headerTransparent: true,
          headerLeft: () => null,
        }}
      />

      {/* Register */}
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{
          headerShown: true,
          title: '',
          headerTransparent: true,
          headerLeft: () => null,
        }}
      />

      {/* Forgot Password */}
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
        options={{
          headerShown: true,
          title: '',
          headerTransparent: true,
          headerLeft: () => null,
        }}
      />

    </Stack.Navigator>
  );
}