import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { apiService } from '../services/api';
import { CurrentRenderContext } from '@react-navigation/native';

export default function ForgotPasswordScreen({ navigation }: any) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPass, setNewPass] = useState('');
  const [warning, setWarning] = useState('');

  const handleReset = () => {
    Alert.alert('Reset Verification Request Sent', `A recovery link has been dispatched to ${email || 'your email'}.`);
    navigation.navigate('Login');
  };

  async function sendEmail() {
    if (!email.trim()) {
      setWarning('Please enter a valid email!');
      return;
    }

    const res = await apiService.forgotPassword(email);

    if (!res.message) {
      setWarning('Something went wrong. Please try again...');
    } else {
      setWarning('');
      setStep(2);
    }
  }

  async function resetPassword() {
    if (!code || !newPass) {
      setWarning('Please enter your code and new password!');
      return;
    }

    const res = apiService.resetPassword(email, code, newPass);

    if (!res) {
      setWarning('Something went wrong. Please try again!');
    } else {
      setWarning('');
      setStep(3);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Account Password Recovery</Text>
      <Text style={styles.warning}>{warning}</Text>
      {step === 1 && (
        <View>
          <Text style={styles.desc}>Provide the email conntected to your registered account:</Text>
          <TextInput style={styles.field} placeholder="Enter your email address" placeholderTextColor="#a4b0be" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <TouchableOpacity style={styles.btn} onPress={() => sendEmail()}>
            <Text style={styles.btnText}>Send Reset Notification</Text>
          </TouchableOpacity>
        </View>
      )}
      {step === 2 && (
        <View>
          <Text style={styles.desc}>Enter the code sent to your email along with your new password:</Text>
          <TextInput style={styles.field} placeholder="Enter your code" placeholderTextColor="#a4b0be" value={code} onChangeText={setCode} autoCapitalize="none"/>
          <TextInput style={styles.field} placeholder="Enter your new password" placeholderTextColor="#a4b0be" value={newPass} onChangeText={setNewPass} autoCapitalize="none" autoCorrect={false} secureTextEntry={true}/>
          <TouchableOpacity style={styles.btn} onPress={() => resetPassword()}>
            <Text style={styles.btnText}>Reset Password</Text>
          </TouchableOpacity>
        </View>
      )}
      {step === 3 && (
        <View>
          <Text style={styles.desc}>Success! You can now log in to your account with your new password!</Text>
          <TouchableOpacity style={styles.btn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.btnText}>Go to Login Page</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 25, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', backgroundColor: '#fff', width: '100%', maxWidth: 1080 },
  heading: { fontSize: 22, fontWeight: 'bold', color: '#2c3e50', marginBottom: 10 },
  desc: { fontSize: 14, color: '#57606f', marginBottom: 20, lineHeight: 20 },
  field: { backgroundColor: '#f1f2f6', padding: 15, borderRadius: 10, fontSize: 15, marginBottom: 15 },
  btn: { backgroundColor: '#4A90E2', padding: 15, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold' },
  warning: { color: '#ff0000', fontWeight: 'bold', padding: 15, alignSelf: 'center', margin: 15, fontSize: 14}
});
