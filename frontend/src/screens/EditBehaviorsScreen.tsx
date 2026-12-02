import React, { useEffect, useState } from 'react';
import { View, ScrollView, Text, FlatList, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { apiService } from '../services/api';
import { showAlert, errorMessage } from '../utils/notify';
import { Behavior } from '../types';

export default function EditBehaviorsScreen({ route, navigation }: any) {
  const { studentId } = route.params;
  const [behaviors, setBehaviors] = useState<Behavior[]>([]);
  const [form, setForm] = useState({ name: '', code: '', description: '', color: '#4A90E2' });
  const [presets, setPresets] = useState<({name: string, code: string, description: string, color: string})[]>([
    {name: 'Aggression', code: 'A', description: 'Physical Violence, Yelling, and/or Throwing Objects', color: '#ca0404'},
    {name: 'Depression', code: 'D', description: 'Chronic Sadness or Feeling Very Down', color: '#0000ff'},
    {name: 'Eloping', code: 'E', description: 'Wandering Away from Designated Area or Seating', color: '#804a30'},
    {name: 'Disruptive', code: 'R', description: 'Making Noises and Causing General Disruption', color: '#000000'},
    {name: 'Unwanted Contact', code: 'U', description: 'Not Keeping Their Hands to Themselves', color: '#006600'},
    {name: 'Anxiety', code: 'X', description: 'Fidgeting, Sweating, or Any Other Displays of Anxiety', color: '#999900'},
  ]);

  useEffect(() => {
    loadBehaviors();
  }, []);

  const loadBehaviors = async () => {
    try {
      const list = await apiService.getBehaviorsByStudent(studentId);
      setBehaviors(list);
    } catch (err) {
      showAlert('Could Not Load Behaviors', errorMessage(err));
    }
  };

  // shows the API's reason (like "code already in use") instead of failing silently
  const saveBehavior = async (data: any) => {
    try {
      await apiService.addOrUpdateBehavior({ ...data, studentId: studentId });
      return true;
    } catch (err) {
      showAlert('Could Not Add Behavior', errorMessage(err));
      return false;
    }
  };

  const handleAddOrUpdate = async () => {
    if (!form.name.trim() || !form.code.trim()) return showAlert('Missing Information', 'Please enter a behavior name and letter code.');
    if (await saveBehavior(form)) setForm({ name: '', code: '', description: '', color: '#4A90E2' });
    loadBehaviors();
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteBehavior(id);
    } catch (err) {
      showAlert('Could Not Delete Behavior', errorMessage(err));
    }
    loadBehaviors();
  };

  const addPreset = async (preset: any) => {
    await saveBehavior(preset);
    loadBehaviors();
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Add Behaviors</Text>
      <TextInput style={styles.input} placeholder="Name" placeholderTextColor="#a4b0be" value={form.name} onChangeText={t => setForm({...form, name: t})} />
      <TextInput style={styles.input} placeholder="Code" placeholderTextColor="#a4b0be" value={form.code} onChangeText={t => setForm({...form, code: t})} />
      <TextInput style={styles.input} placeholder="Description" placeholderTextColor="#a4b0be" value={form.description} onChangeText={t => setForm({...form, description: t})} />
      
      <TouchableOpacity style={styles.save} onPress={handleAddOrUpdate}><Text style={styles.saveTxt}>+ Add Behavior</Text></TouchableOpacity>

      <View style={[{backgroundColor: '#aaaaaa', padding: 25, margin: 25, borderRadius: 12}]}>
        <Text style={[{color: '#ffffff', fontSize: 24, fontWeight: 'bold', justifyContent: 'center', alignSelf: 'center'}]}>Behavior Presets</Text>

        <ScrollView style={[{height: '100%', maxHeight: 180, marginVertical: 15}]}>
          <View style={styles.presetList}>
            {presets.map((item) => (
              <TouchableOpacity
                style={[styles.tile, {backgroundColor: item.color}]}
                onPress={() => addPreset(item)}
              >
              
              <Text style={styles.tileCode}>[{item.code}]</Text>
              <Text style={styles.tileName}>{item.name}</Text>
              <Text style={styles.tileDesc}>({item.description})</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      <FlatList
        data={behaviors}
        keyExtractor={(item) => item._id}
        style={{ marginTop: 20 }}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View>
              <Text style={{ fontWeight: 'bold', color: item.color }}>[{item.code}] {item.name}</Text>
              <Text style={{ fontSize: 12, color: '#57606f' }}>{item.description}</Text>
            </View>
            <TouchableOpacity style={styles.del} onPress={() => handleDelete(item._id)}>
              <Text style={styles.delTxt}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 16, fontWeight: '700', color: '#2c3e50', marginBottom: 15 },
  input: { backgroundColor: '#f1f2f6', padding: 12, borderRadius: 8, marginBottom: 10 },
  save: { backgroundColor: '#4A90E2', padding: 14, borderRadius: 8, alignItems: 'center' },
  saveTxt: { color: '#fff', fontWeight: 'bold' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#f1f2f6' },
  del: { backgroundColor: '#ff4757', padding: 8, borderRadius: 4 },
  delTxt: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  tile: { width: '48%', height: 90, borderRadius: 12, padding: 10, justifyContent: 'center', alignItems: 'center', marginVertical: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
  tileCode: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  tileName: { fontSize: 12, fontWeight: '600', color: '#fff', textAlign: 'center' },
  tileDesc: { fontSize: 12, fontWeight: '600', color: '#fff', textAlign: 'center'},
  presetList: {flexDirection: 'row', flexWrap: 'wrap', padding: 25, justifyContent: 'space-between'}
});
