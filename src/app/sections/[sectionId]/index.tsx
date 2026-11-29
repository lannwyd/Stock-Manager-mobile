import { useWarehouseContext } from '@/context/warehouseContext';
import { supabase } from '@/lib/supabase';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ChevronLeft, Layers, Package, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableHighlight, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SectionDetail() {
  const router = useRouter();

  const { sectionId } = useLocalSearchParams();
  const { selectedWarehouse, loading, error, refresh } = useWarehouseContext();

  const [addVisible, setAddVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editVisible, setEditVisible] = useState(false);
  const [editingFloorId, setEditingFloorId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <LottieView
          source={require('@/assets/animations/chatbot.json')}
          autoPlay
          loop
          style={{ width: 200, height: 200 }}
        />
        <Text style={styles.loadingText}>يتم التحميل ...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <LottieView
          source={require('@/assets/animations/Error.json')}
          autoPlay
          loop
          style={{ width: 200, height: 200 }}
        />
      </SafeAreaView>
    );
  }

  const section = selectedWarehouse?.sections.find((s) => s.id === sectionId);

  if (!section) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <Text>القسم غير موجود</Text>
      </SafeAreaView>
    );
  }

  const totalItems = (section.floors ?? []).reduce((fSum, floor) => {
    return fSum + (floor.stock_batches ?? []).reduce((bSum, batch) => bSum + (batch.quantity ?? 0), 0);
  }, 0);

  const openAddModal = () => {
    setNewName('');
    setAddVisible(true);
  };

  const handleAddFloor = async () => {
    if (!newName.trim()) {
      Alert.alert('اسم مفقود', 'يرجى إدخال اسم الطابق.');
      return;
    }

    setSubmitting(true);
    const { error: insertError } = await supabase.from('floors').insert({
      section_id: sectionId,
      name: newName.trim(),
    });
    setSubmitting(false);

    if (insertError) {
      Alert.alert('خطأ', insertError.message);
      return;
    }

    setAddVisible(false);
    refresh();
  };

  const openEditModal = (floor: (typeof section.floors)[number]) => {
    setEditingFloorId(floor.id);
    setEditName(floor.name);
    setEditVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editName.trim() || !editingFloorId) {
      Alert.alert('اسم مفقود', 'يرجى إدخال اسم الطابق.');
      return;
    }

    setSubmitting(true);
    const { error: updateError } = await supabase
      .from('floors')
      .update({ name: editName.trim() })
      .eq('id', editingFloorId);
    setSubmitting(false);

    if (updateError) {
      Alert.alert('خطأ', updateError.message);
      return;
    }

    setEditVisible(false);
    refresh();
  };

  const handleDeleteFloor = (floor: (typeof section.floors)[number]) => {
    Alert.alert(
      'حذف هذا الطابق؟',
      `سيتم حذف "${floor.name}" وجميع  الادوية الموجودة فيه نهائيًا.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            const { error: deleteError } = await supabase.from('floors').delete().eq('id', floor.id);
            if (deleteError) {
              Alert.alert('خطأ', deleteError.message);
            } else {
              refresh();
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={section.floors}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.headerBar}>
              <Text style={styles.headerTitle}>الطوابق</Text>
              <Pressable onPress={() => router.back()} style={styles.backBtn}>
                <ChevronLeft size={28} color="#4338ca" />
              </Pressable>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Package size={20} color="#4338ca" />
                <Text style={styles.statValue}>{totalItems}</Text>
                <Text style={styles.statLabel}>إجمالي الادوية</Text>
              </View>
              <View style={styles.statCard}>
                <Layers size={20} color="#4338ca" />
                <Text style={styles.statValue}>{section.floors.length}</Text>
                <Text style={styles.statLabel}>الطوابق</Text>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const distinctProductCount = new Set(
            (item.stock_batches ?? []).map((batch) => batch.products?.name)
          ).size;

          return (
            <View style={styles.floorCard}>
              <Link href={`/sections/${sectionId}/${item.id}`} asChild>
                <Pressable style={styles.floorCardPressable}>
                  <View style={styles.floorCardMain}>
                    <View style={styles.floorCardTitles}>
                      <Text style={styles.floorCardName}>{item.name}</Text>
                      <Text style={styles.floorCardSubtitle}>اضغط لمزيد من المعلومات</Text>
                    </View>
                    <View style={styles.floorCardCountWrap}>
                      <Text style={styles.floorCardCount}>{distinctProductCount} أدوية</Text>
                    </View>
                  </View>
                  <View style={styles.floorCardChevron}>
                    <ChevronLeft size={26} color="#4338ca" />
                  </View>
                </Pressable>
              </Link>

              <View style={styles.floorActionsRow}>
                <Pressable onPress={() => openEditModal(item)} style={styles.actionBtn}>
                  <Pencil size={14} color="#4338ca" />
                  <Text style={styles.editActionText}>تعديل</Text>
                </Pressable>
                <Pressable onPress={() => handleDeleteFloor(item)} style={styles.actionBtn}>
                  <Trash2 size={14} color="#dc2626" />
                  <Text style={styles.deleteActionText}>حذف</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />

      <TouchableHighlight onPress={openAddModal} style={styles.addFabBar}>
        <Plus size={36} color="#FFFFFF" />
      </TouchableHighlight>

      <Modal visible={addVisible} animationType="slide" transparent onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.modalSheet}>
              <View style={styles.modalBody}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>طابق جديد</Text>
                  <Pressable onPress={() => setAddVisible(false)}>
                    <X size={22} color="#64748b" />
                  </Pressable>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>اسم الطابق</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={newName}
                      onChangeText={setNewName}
                      placeholder="الطابق 4"
                    />
                    {newName.length > 0 && (
                      <Pressable onPress={() => setNewName('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <Pressable onPress={handleAddFloor} disabled={submitting} style={styles.submitBtn}>
                  <Text style={styles.submitBtnText}>{submitting ? 'جارٍ الإضافة...' : 'إضافة طابق'}</Text>
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal visible={editVisible} animationType="slide" transparent onRequestClose={() => setEditVisible(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.modalSheet}>
              <View style={styles.modalBody}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>تعديل الطابق</Text>
                  <Pressable onPress={() => setEditVisible(false)}>
                    <X size={22} color="#64748b" />
                  </Pressable>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>اسم الطابق</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={editName}
                      onChangeText={setEditName}
                    />
                    {editName.length > 0 && (
                      <Pressable onPress={() => setEditName('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <Pressable onPress={handleSaveEdit} disabled={submitting} style={styles.submitBtn}>
                  <Text style={styles.submitBtnText}>{submitting ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</Text>
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontWeight: '700',
    fontSize: 17.5,
  },
  container: {
    flex: 1,
    backgroundColor: '#eef2ff',
    padding: 14,
  },
  listContent: {
    gap: 14,
  },
  headerWrap: {
    gap: 14,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
    paddingHorizontal: 3.5,
  },
  headerTitle: {
    fontWeight: '600',
    fontSize: 21,
    textAlign: 'left',
  },
  backBtn: {
    padding: 7,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 14,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  statValue: {
    fontSize: 21,
    fontWeight: '700',
    marginTop: 7,
    textAlign: 'left',
  },
  statLabel: {
    color: '#334155',
    fontSize: 14,
    textAlign: 'left',
  },
  floorCard: {
    borderRadius: 10.5,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  floorCardPressable: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 17.5,
  },
  floorCardMain: {
    width: '90%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 7,
  },
  floorCardTitles: {
    width: '50%',
    flexDirection: 'column',
  },
  floorCardName: {
    fontSize: 15.75,
    fontWeight: '500',
    textAlign: 'left',
  },
  floorCardSubtitle: {
    fontSize: 12.25,
    color: '#334155',
    textAlign: 'left',
  },
  floorCardCountWrap: {
    width: '50%',
    justifyContent: 'flex-end',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  floorCardCount: {
    flex: 1,
    textAlign: 'right',
    color: '#334155',
  },
  floorCardChevron: {
    width: '10%',
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  floorActionsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 14,
    paddingBottom: 10.5,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#f1f5f9',
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 10.5,
  },
  editActionText: {
    color: '#4338ca',
    fontSize: 12.25,
    fontWeight: '500',
  },
  deleteActionText: {
    color: '#dc2626',
    fontSize: 12.25,
    fontWeight: '500',
  },
  addFabBar: {
    width: '100%',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6366f1',
    height: 70,
    borderRadius: 5.25,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  modalBody: {
    padding: 17.5,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 15.75,
    fontWeight: '700',
  },
  fieldWrap: {
    gap: 3.5,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 14,
    textAlign: 'left',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 7,
    paddingHorizontal: 10.5,
  },
  textInput: {
    flex: 1,
    paddingVertical: 7,
    fontSize: 14,
    textAlign: 'right',
  },
  clearBtn: {
    padding: 3.5,
  },
  submitBtn: {
    backgroundColor: '#4338ca',
    borderRadius: 10.5,
    paddingVertical: 10.5,
    alignItems: 'center',
    marginTop: 7,
  },
  submitBtnText: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
