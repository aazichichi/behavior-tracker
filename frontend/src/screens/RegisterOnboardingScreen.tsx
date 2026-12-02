import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { apiService } from '../services/api';

export default function RegisterOnboardingScreen({ navigation }: any) {
  const [step, setStep] = useState(1);
  const [teacher, setTeacher] = useState({ firstName: '', lastName: '', email: '', username: '', password: '' });
  const [student, setStudent] = useState({ firstName: '', lastName: '', gradeLevel: '', notes: '' });
  const [behavior, setBehavior] = useState({ name: '', code: '', description: '', color: '#E4572E' });
  const [behaviorsList, setBehaviorsList] = useState<any[]>([
    { name: 'Elopement', code: 'E', description: 'Leaves seat space', color: '#E4572E' }
  ]);
  const [code, setCode] = useState('');

  const addBehaviorItem = () => {
    if (!behavior.name || !behavior.code) return Alert.alert('Required Fields Missing', 'Please fill in Name and Code flags.');
    setBehaviorsList([...behaviorsList, behavior]);
    setBehavior({ name: '', code: '', description: '', color: '#2EC4B6' });
  };

  // const handleFinalSubmit = async () => {
  //   try {
  //     const freshUser = await apiService.registerTeacher(teacher, student, behaviorsList);
  //     Alert.alert('Success', 'Account created successfully! Directing to live monitoring deck.');
  //     navigation.navigate('Dashboard', { user: freshUser });
  //   } catch (error: any) {
  //     console.error("API Registration Error Caught:", error);
      
  //     const serverErrorMessage = error.response?.data?.error 
  //       || error.message 
  //       || 'Server rejected registration';
        
  //     Alert.alert('Registration Failed', serverErrorMessage);
  //   }
  // };

  const checkCode = async () => {
    try {
      const verifiedUser = await apiService.verifyEmail(teacher.email, code);
      Alert.alert('Success', 'Email successfully verified! Directing to live monitoring deck.');
      navigation.navigate('Dashboard', {user: verifiedUser});
    } catch (error: any) {
      console.error("API Registration Error Caught:", error);
      
      const serverErrorMessage = error.response?.data?.error 
        || error.message 
        || 'Server rejected verification';
        
      Alert.alert('Verification Failed', serverErrorMessage);
    }
  };

  const sendVerification = async () => {
    try {
      const freshUser = await apiService.registerTeacher(teacher, student, behaviorsList);
      Alert.alert('Success', 'Successfully created account. Sending verification email');
      await apiService.sendVerification(freshUser.email);
      setStep(2);
    } catch (error: any) {
      console.error("API Registration Error Caught:", error);
      
      const serverErrorMessage = error.response?.data?.error 
        || error.message 
        || 'Server rejected registration';
        
      Alert.alert('Registration Failed', serverErrorMessage);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.formWrapper}>
        {step === 1 && (
          <View>
            <Text style={styles.title}>Step 1: Teacher Identity Registration</Text>
            <TextInput style={styles.input} placeholder="First Name" placeholderTextColor="#a4b0be" value={teacher.firstName} onChangeText={t => setTeacher({...teacher, firstName: t})} />
            <TextInput style={styles.input} placeholder="Last Name" placeholderTextColor="#a4b0be" value={teacher.lastName} onChangeText={t => setTeacher({...teacher, lastName: t})} />
            <TextInput style={styles.input} placeholder="Email" placeholderTextColor="#a4b0be" value={teacher.email} onChangeText={t => setTeacher({...teacher, email: t})} autoCapitalize="none" keyboardType="email-address" />
            <TextInput style={styles.input} placeholder="Username" placeholderTextColor="#a4b0be" value={teacher.username} onChangeText={t => setTeacher({...teacher, username: t})} autoCapitalize="none" />
            <TextInput style={styles.input} placeholder="Password" placeholderTextColor="#a4b0be" value={teacher.password} onChangeText={t => setTeacher({...teacher, password: t})} secureTextEntry={true} autoCapitalize="none"/>
            <TouchableOpacity style={styles.btn} onPress={() => sendVerification()}><Text style={styles.btnTxt}>Register Account</Text></TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.title}>Step 2: Email verification</Text>
            <Text style={[{padding: 25, margin: 25, fontSize: 14, textAlign: 'center'}]}>A verification email was sent. Enter the code in the email to verify your email.</Text>
            <TextInput style={styles.input} placeholder="Code" placeholderTextColor="#a4b0be" value={code} onChangeText={setCode} autoCapitalize="none" />
            <TouchableOpacity style={styles.btn} onPress={() => checkCode()}><Text style={styles.btnTxt}>Submit Code</Text></TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 25, backgroundColor: '#fff', flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  formWrapper: {width: '100%', maxWidth: 420},
  title: { fontSize: 20, fontWeight: 'bold', color: '#2c3e50', marginBottom: 20, textAlign: 'center' },
  input: { backgroundColor: '#f1f2f6', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 12 },
  btn: { backgroundColor: '#4A90E2', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  secondaryBtn: { backgroundColor: '#f1f2f6', padding: 12, borderRadius: 10, alignItems: 'center', marginVertical: 8, borderWidth: 1, borderColor: '#4A90E2' },
  submitBtn: { backgroundColor: '#2ed573', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 25 },
  btnTxt: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  secBtnTxt: { color: '#4A90E2', fontWeight: 'bold' },
  listHeader: { fontWeight: '700', marginTop: 15, color: '#747d8c', fontSize: 13, textTransform: 'uppercase' },
  listItem: { fontSize: 14, color: '#2c3e50', marginVertical: 4, paddingLeft: 5 }
});
