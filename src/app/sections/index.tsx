import { useWarehouseContext } from '@/context/warehouseContext';
import { COLOR_OPTIONS, resolveSectionColor } from '@/lib/sectionColors';
import { supabase } from '@/lib/supabase';
import { Link, useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ChevronLeft, Layers, Package, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableHighlight, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Sections() {
  const { selectedWarehouse, loading, error, refresh } = useWarehouseContext();
  const router = useRouter();

  const [addVisible, setAddVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(COLOR_OPTIONS[0].value);
  const [submitting, setSubmitting] = useState(false);

  const [editVisible, setEditVisible] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(COLOR_OPTIONS[0].value);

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

  const sections = selectedWarehouse?.sections ?? [];

  const totalProducts = new Set(
    sections.flatMap((section) =>
      (section.floors ?? []).flatMap((floor) =>
        (floor.stock_batches ?? []).map((batch) => batch.products?.name)
      )
    )
  ).size;

  const openAddModal = () => {
    setNewName('');
    setNewColor(COLOR_OPTIONS[0].value);
    setAddVisible(true);
  };

  const handleAddSection = async () => {
    if (!newName.trim()) {
      Alert.alert('اسم مفقود', 'يرجى إدخال اسم القسم.');
      return;
    }
    if (!selectedWarehouse) return;

    setSubmitting(true);
    const { error: insertError } = await supabase.from('sections').insert({
      warehouse_id: selectedWarehouse.id,
      name: newName.trim(),
      color: newColor,
    });
    setSubmitting(false);

    if (insertError) {
      Alert.alert('خطأ', insertError.message);
      return;
    }

    setAddVisible(false);
    refresh();
  };

  const openEditModal = (item: (typeof sections)[number]) => {
    setEditingSectionId(item.id);
    setEditName(item.name);
    setEditColor(item.color ?? COLOR_OPTIONS[0].value);
    setEditVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editName.trim() || !editingSectionId) {
      Alert.alert('اسم مفقود', 'يرجى إدخال اسم القسم.');
      return;
    }

    setSubmitting(true);
    const { error: updateError } = await supabase
      .from('sections')
      .update({ name: editName.trim(), color: editColor })
      .eq('id', editingSectionId);
    setSubmitting(false);

    if (updateError) {
      Alert.alert('خطأ', updateError.message);
      return;
    }

    setEditVisible(false);
    refresh();
  };

  const handleDeleteSection = (item: (typeof sections)[number]) => {
    Alert.alert(
      'حذف هذا القسم؟',
      `سيتم حذف "${item.name}" وجميع الطوابق و الادوية الموجودة بداخله نهائيًا.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            const { error: deleteError } = await supabase.from('sections').delete().eq('id', item.id);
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
        data={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.headerBar}>
              <Text style={styles.headerTitle}>الأقسام</Text>
              <Pressable onPress={() => router.back()} style={styles.backBtn}>
                <ChevronLeft size={28} color="#4338ca" />
              </Pressable>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Package size={20} color="#4338ca" />
                <Text style={styles.statValue}>{totalProducts}</Text>
                <Text style={styles.statLabel}>إجمالي الأدوية</Text>
              </View>
              <View style={styles.statCard}>
                <Layers size={20} color="#4338ca" />
                <Text style={styles.statValue}>{sections.length}</Text>
                <Text style={styles.statLabel}>الأقسام</Text>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const distinctProductCount = new Set(
            (item.floors ?? []).flatMap((floor) =>
              (floor.stock_batches ?? []).map((batch) => batch.products?.name)
            )
          ).size;

          return (
            <View style={[styles.sectionCard, { backgroundColor: resolveSectionColor(item.color) }]}>
              <Link href={`/sections/${item.id}`} asChild>
                <Pressable style={styles.sectionCardPressable}>
                  <View style={styles.sectionCardMain}>
                    <View style={styles.sectionCardTitles}>
                      <Text style={styles.sectionCardName}>{item.name}</Text>
                      <Text style={styles.sectionCardSubtitle}>اضغط لمزيد من المعلومات</Text>
                    </View>
                    <View style={styles.sectionCardCountWrap}>
                      <Text style={styles.sectionCardCount}>{distinctProductCount} أدوية</Text>
                    </View>
                  </View>
                  <View style={styles.sectionCardChevron}>
                    <ChevronLeft size={26} color="#4338ca" />
                  </View>
                </Pressable>
              </Link>

              <View style={styles.sectionActionsRow}>
                <Pressable onPress={() => openEditModal(item)} style={styles.actionBtn}>
                  <Pencil size={14} color="#4338ca" />
                  <Text style={styles.editActionText}>تعديل</Text>
                </Pressable>
                <Pressable onPress={() => handleDeleteSection(item)} style={styles.actionBtn}>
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
                  <Text style={styles.modalTitle}>قسم جديد</Text>
                  <Pressable onPress={() => setAddVisible(false)}>
                    <X size={22} color="#64748b" />
                  </Pressable>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>اسم القسم</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={newName}
                      onChangeText={setNewName}
                      placeholder="..."
                    />
                    {newName.length > 0 && (
                      <Pressable onPress={() => setNewName('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <View style={styles.colorFieldWrap}>
                  <Text style={styles.fieldLabel}> اللون ( اختياري ) </Text>
                  <View style={styles.swatchGrid}>
                    {COLOR_OPTIONS.map((c) => (
                      <Pressable
                        key={c.value}
                        onPress={() => setNewColor(c.value)}
                        style={[
                          styles.swatch,
                          { backgroundColor: resolveSectionColor(c.value) },
                          newColor === c.value ? styles.swatchSelected : styles.swatchUnselected,
                        ]}
                      />
                    ))}
                  </View>
                </View>

                <Pressable onPress={handleAddSection} disabled={submitting} style={styles.submitBtn}>
                  <Text style={styles.submitBtnText}>{submitting ? 'جارٍ الإضافة...' : 'إضافة قسم'}</Text>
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
                  <Text style={styles.modalTitle}>تعديل القسم</Text>
                  <Pressable onPress={() => setEditVisible(false)}>
                    <X size={22} color="#64748b" />
                  </Pressable>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>اسم القسم</Text>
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

                <View style={styles.colorFieldWrap}>
                  <Text style={styles.fieldLabel}>اللون ( اختياري ) </Text>
                  <View style={styles.swatchGrid}>
                    {COLOR_OPTIONS.map((c) => (
                      <Pressable
                        key={c.value}
                        onPress={() => setEditColor(c.value)}
                        style={[
                          styles.swatch,
                          { backgroundColor: resolveSectionColor(c.value) },
                          editColor === c.value ? styles.swatchSelected : styles.swatchUnselected,
                        ]}
                      />
                    ))}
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
    paddingVertical: 14,
    paddingHorizontal: 21,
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
  sectionCard: {
    borderRadius: 10.5,
    overflow: 'hidden',
  },
  sectionCardPressable: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 17.5,
  },
  sectionCardMain: {
    width: '90%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 7,
  },
  sectionCardTitles: {
    width: '50%',
    flexDirection: 'column',
  },
  sectionCardName: {
    fontSize: 15.75,
    fontWeight: '500',
    textAlign: 'left',
  },
  sectionCardSubtitle: {
    fontSize: 14,
    color: '#334155',
    textAlign: 'left',
  },
  sectionCardCountWrap: {
    width: '50%',
    justifyContent: 'flex-end',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionCardCount: {
    flex: 1,
    color: '#1e293b',
    textAlign: 'right',
  },
  sectionCardChevron: {
    width: '10%',
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sectionActionsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 14,
    paddingBottom: 10.5,
    justifyContent: 'flex-end',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 10.5,
  },
  editActionText: {
    color: '#4338ca',
    fontSize: 12.25,
    fontWeight: '600',
  },
  deleteActionText: {
    color: '#dc2626',
    fontSize: 12.25,
    fontWeight: '600',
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
    fontSize: 17.5,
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
  colorFieldWrap: {
    gap: 7,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  swatch: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: 2,
  },
  swatchSelected: {
    borderColor: '#4f46e5',
  },
  swatchUnselected: {
    borderColor: 'transparent',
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
