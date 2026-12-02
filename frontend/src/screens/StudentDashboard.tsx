// frontend/src/screens/StudentDashboard.tsx
import React, { useEffect, useState } from 'react';
import { View, ScrollView, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { apiService } from '../services/api';
import { Student } from '../types';
import { showAlert, confirmAction, errorMessage } from '../utils/notify';
import { resetToLogin } from '../navigation';

export default function StudentDashboard({ route, navigation }: any) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const activeTeacherId = 'u1'; // Default linked demo ID matching MOCK_USER container mapping

  useEffect(() => {
    loadData();
  }, [route.params]);

  const [loadError, setLoadError] = useState('');

  const loadData = async () => {
    try {
      const data = await apiService.getStudents(activeTeacherId);
      setStudents(data);
      setLoadError('');
    } catch (err) {
      // a 401 already sends the user to Login; anything else is shown here instead of spinning forever
      setLoadError(errorMessage(err, 'Could not load your students.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudentCard = async (student: Student) => {
    const ok = await confirmAction(
      'Delete Student?',
      `This permanently deletes ${student.firstName} ${student.lastName} and all of their behaviors, sessions and recorded data. This cannot be undone.`
    );
    if (!ok) return;
    try {
      await apiService.deleteStudent(student._id);
    } catch (err) {
      showAlert('Could Not Delete Student', errorMessage(err));
    }
    loadData();
  };

  const handleSignOut = async () => {
    // forget the saved login so the next person on this device can't use it
    await apiService.logout();
    resetToLogin();
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#4A90E2" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.dashboardHeader}>
        <TouchableOpacity style={styles.logout} onPress={handleSignOut}><Text style={styles.controlText}>Sign Out</Text></TouchableOpacity>
        <TouchableOpacity style={styles.addStudentBtn} onPress={() => navigation.navigate('AddStudent', { userId: activeTeacherId })}><Text style={styles.controlText}>+ Add Student</Text></TouchableOpacity>
      </View>

      {loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{loadError}</Text>
          <TouchableOpacity onPress={() => { setLoading(true); loadData(); }}><Text style={styles.retryText}>Try again</Text></TouchableOpacity>
        </View>
      ) : null}

      <ScrollView style={styles.studentList}>
        <View style={styles.cardList}>
          {students.map((item) => (
            <View key={item._id} style={styles.card}>
              <TouchableOpacity 
                style={styles.drillZone} 
                onPress={() => navigation.navigate('SessionInstructions', { 
                  studentId: item._id, 
                  firstName: item.firstName 
                })}
              >
                <Text style={styles.name}>{item.firstName} {item.lastName}</Text>
                <Text style={styles.sub}>Grade Level: {item.gradeLevel}</Text>
                <Text style={styles.notes} numberOfLines={1}>{item.notes}</Text>
              </TouchableOpacity>

              <View style={styles.actionsBar}>
                <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('EditBehaviors', { studentId: item._id })}><Text style={styles.btnText}>Edit Behaviors</Text></TouchableOpacity>
                <TouchableOpacity style={styles.delBtn} onPress={() => handleDeleteStudentCard(item)}><Text style={styles.btnText}>Delete</Text></TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
        
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', padding: 15 },
  dashboardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  logout: { backgroundColor: '#747d8c', padding: 12, borderRadius: 8 },
  addStudentBtn: { backgroundColor: '#2ed573', padding: 12, borderRadius: 8 },
  controlText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  card: { backgroundColor: '#fff', borderRadius: 12, margin: 12, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, width: '100%', maxWidth: 540 },
  drillZone: { marginBottom: 12 },
  name: { fontSize: 18, fontWeight: 'bold', color: '#2c3e50' },
  sub: { fontSize: 13, color: '#7f8c8d', marginTop: 2 },
  notes: { fontSize: 12, color: '#95a5a6', fontStyle: 'italic', marginTop: 4 },
  actionsBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#f1f2f6', paddingTop: 10, justifyContent: 'flex-end' },
  editBtn: { backgroundColor: '#4A90E2', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6, marginRight: 8 },
  delBtn: { backgroundColor: '#ff4757', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  btnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorBox: { backgroundColor: '#ffeaea', borderRadius: 8, padding: 12, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  errorText: { color: '#c0392b', fontWeight: '600', flex: 1 },
  retryText: { color: '#4A90E2', fontWeight: 'bold', marginLeft: 10 },
  studentList: { padding: 25, marginVertical: 15, height: '100%', maxHeight: 800},
  cardList: {padding: 15, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center'}
});
