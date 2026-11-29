import { useWarehouseContext } from '@/context/warehouseContext';
import { supabase } from '@/lib/supabase';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ChevronLeft, Layers, Package, Plus, Search, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableHighlight, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function formatMonthYear(isoDate: string) {
  const [year, month] = isoDate.split('-');
  return `${month}/${year}`;
}

export default function FloorDetail() {
  const router = useRouter();
  const { sectionId, floorId } = useLocalSearchParams();
  const [search, setSearch] = useState('');
  const { selectedWarehouse, loading, error, refresh } = useWarehouseContext();

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const section = selectedWarehouse?.sections.find((s) => s.id === sectionId);
  const floor = section?.floors.find((f) => f.id === floorId);

  const [addVisible, setAddVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDci, setNewDci] = useState('');
  const [newLot, setNewLot] = useState('');
  const [newExpiryMonth, setNewExpiryMonth] = useState('');
  const [newExpiryYear, setNewExpiryYear] = useState('');
  const [newQuantity, setNewQuantity] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredBatches = useMemo(() => {
    if (!floor) return [];
    const batches = floor.stock_batches ?? [];
    if (!search.trim()) return batches;

    const query = search.trim().toLowerCase();
    return batches.filter(
      (b) =>
        b.products?.name.toLowerCase().includes(query) ||
        b.products?.dci.toLowerCase().includes(query)
    );
  }, [floor, search]);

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

  if (!floor) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <Text>الطابق غير موجود</Text>
      </SafeAreaView>
    );
  }

  const totalItems = (floor.stock_batches ?? []).reduce((sum, b) => sum + (b.quantity ?? 0), 0);
  const totalProducts = floor.stock_batches?.length ?? 0;

  const resetForm = () => {
    setNewName('');
    setNewDci('');
    setNewLot('');
    setNewExpiryMonth('');
    setNewExpiryYear('');
    setNewQuantity('');
  };

  const openAddModal = () => {
    resetForm();
    setAddVisible(true);
  };

  const handleAddition = async () => {
    if (!newName.trim() || !newDci.trim() || !newLot.trim()) {
      Alert.alert('معلومات ناقصة', 'يرجى إدخال الاسم، الـ DCI، ورقم اللوت.');
      return;
    }

    const month = newExpiryMonth.padStart(2, '0');
    const year = newExpiryYear;
    if (!/^\d{2}$/.test(month) || !/^\d{4}$/.test(year)) {
      Alert.alert('تاريخ غير صالح', 'يرجى إدخال شهر وسنة صحيحين.');
      return;
    }
    const expiryDate = `${year}-${month}-01`;

    const qty = parseInt(newQuantity, 10);
    if (isNaN(qty) || qty <= 0) {
      Alert.alert('كمية غير صالحة', 'أدخل كمية أكبر من 0.');
      return;
    }

    setSubmitting(true);

    let productId: string;
    const { data: existingProduct } = await supabase
      .from('products')
      .select('id')
      .eq('name', newName.trim())
      .eq('dci', newDci.trim())
      .maybeSingle();

    if (existingProduct) {
      productId = existingProduct.id;
    } else {
      const { data: createdProduct, error: productError } = await supabase
        .from('products')
        .insert({ name: newName.trim(), dci: newDci.trim() })
        .select('id')
        .single();

      if (productError || !createdProduct) {
        setSubmitting(false);
        Alert.alert('خطأ', productError?.message ?? 'تعذر إنشاء الدواء');
        return;
      }
      productId = createdProduct.id;
    }

    const { error: batchError } = await supabase.from('stock_batches').insert({
      product_id: productId,
      floor_id: floorId,
      lot: newLot.trim(),
      expiry_date: expiryDate,
      quantity: qty,
    });

    setSubmitting(false);

    if (batchError) {
      Alert.alert('خطأ', batchError.message);
      return;
    }

    setAddVisible(false);
    resetForm();
    refresh();
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={filteredBatches}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.headerBar}>
              <Text style={styles.headerTitle}>{floor.name}</Text>
              <Pressable onPress={() => router.back()} style={styles.backBtn}>
                <ChevronLeft size={28} color="#4338ca" />
              </Pressable>
            </View>

            <View style={styles.searchBar}>
              <Search size={20} color="#64748b" />
              <TextInput
                style={styles.searchInput}
                placeholder="ابحث عن دواء أو DCI..."
                placeholderTextColor="#888"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                clearButtonMode="while-editing"
              />
              {search.length > 0 && (
                <Pressable onPress={() => setSearch('')} hitSlop={10} style={styles.clearBtn}>
                  <X size={24} color="#64748b" />
                </Pressable>
              )}
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Package size={20} color="#4338ca" />
                <Text style={styles.statValue}>{totalItems}</Text>
                <Text style={styles.statLabel}>إجمالي الادوية</Text>
              </View>
              <View style={styles.statCard}>
                <Layers size={20} color="#4338ca" />
                <Text style={styles.statValue}>{totalProducts}</Text>
                <Text style={styles.statLabel}>الأدوية</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>الأدوية</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>لا توجد ادوية مطابقة</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Link href={`/sections/${sectionId}/${floorId}/${item.id}`} asChild>
            <Pressable style={styles.batchCard}>
              <View style={styles.batchInfoCol}>
                <Text style={styles.batchName}>{item.products?.name}</Text>
                <Text style={styles.batchDci}>{item.products?.dci}</Text>
                <Text style={styles.batchExpiry}>{formatMonthYear(item.expiry_date)}</Text>
              </View>
              <View style={styles.batchQtyCol}>
                <Text style={styles.batchQty}>{item.quantity}   علبة</Text>
                <ChevronLeft size={32} color="#4338ca" />
              </View>
            </Pressable>
          </Link>
        )}
      />
      <View style={styles.fabContainer}>
        <TouchableHighlight onPress={openAddModal} style={styles.fabButton}>
          <Plus size={32} color="#FFFFFF" />
        </TouchableHighlight>
      </View>

      <Modal visible={addVisible} animationType="slide" transparent onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.modalSheet}>
              <View style={styles.modalBody}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>إضافة دواء إلى {floor.name}</Text>
                  <Pressable onPress={() => setAddVisible(false)}>
                    <X size={22} color="#64748b" />
                  </Pressable>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>اسم الدواء</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={newName}
                      onChangeText={setNewName}
                    />
                    {newName.length > 0 && (
                      <Pressable onPress={() => setNewName('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>DCI</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={newDci}
                      onChangeText={setNewDci}
                    />
                    {newDci.length > 0 && (
                      <Pressable onPress={() => setNewDci('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>LOT</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      value={newLot}
                      onChangeText={setNewLot}
                    />
                    {newLot.length > 0 && (
                      <Pressable onPress={() => setNewLot('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>تاريخ الانتهاء (شهر/سنة)</Text>
                  <View style={styles.expiryRow}>
                    <View style={styles.expiryInputBox}>
                      <TextInput
                        style={styles.expiryTextInput}
                        keyboardType="numeric"
                        maxLength={2}
                        placeholder="شهر"
                        value={newExpiryMonth}
                        onChangeText={setNewExpiryMonth}
                      />
                      {newExpiryMonth.length > 0 && (
                        <Pressable onPress={() => setNewExpiryMonth('')} hitSlop={10} style={styles.clearBtn}>
                          <X size={18} color="#64748b" />
                        </Pressable>
                      )}
                    </View>
                    <View style={styles.expiryInputBox}>
                      <TextInput
                        style={styles.expiryTextInput}
                        keyboardType="numeric"
                        maxLength={4}
                        placeholder="سنة"
                        value={newExpiryYear}
                        onChangeText={setNewExpiryYear}
                      />
                      {newExpiryYear.length > 0 && (
                        <Pressable onPress={() => setNewExpiryYear('')} hitSlop={10} style={styles.clearBtn}>
                          <X size={18} color="#64748b" />
                        </Pressable>
                      )}
                    </View>
                  </View>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>الكمية</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      keyboardType="numeric"
                      value={newQuantity}
                      onChangeText={setNewQuantity}
                    />
                    {newQuantity.length > 0 && (
                      <Pressable onPress={() => setNewQuantity('')} hitSlop={10} style={styles.clearBtn}>
                        <X size={18} color="#64748b" />
                      </Pressable>
                    )}
                  </View>
                </View>

                <Pressable onPress={handleAddition} disabled={submitting} style={styles.submitBtn}>
                  <Text style={styles.submitBtnText}>{submitting ? 'جارٍ الإضافة...' : 'إضافة دواء'}</Text>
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
    position: 'relative',
  },
  listContent: {
    gap: 14,
    padding: 14,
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    width: '100%',
    height: 56,
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#94a3b8',
    paddingHorizontal: 10.5,
  },
  searchInput: {
    flex: 1,
    marginRight: 7,
    height: '100%',
    fontSize: 14,
    color: '#1e293b',
    textAlign: 'right',
  },
  clearBtn: {
    padding: 3.5,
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
  sectionTitle: {
    fontWeight: '600',
    fontSize: 15.75,
    marginTop: 7,
    paddingHorizontal: 3.5,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyText: {
    color: '#94a3b8',
  },
  batchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  batchInfoCol: {
    width: '70%',
  },
  batchName: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'left',
  },
  batchDci: {
    fontSize: 12.25,
    color: '#64748b',
    textAlign: 'left',
  },
  batchExpiry: {
    fontSize: 10.5,
    color: '#334155',
    textAlign: 'left',
    marginTop: 1.75,
  },
  batchQtyCol: {
    width: '30%',
    justifyContent: 'flex-end',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  batchQty: {
    flex: 1,
    textAlign: 'right',
    color: '#1e293b',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 35,
    right: 28,
    zIndex: 10,
  },
  fabButton: {
    flexDirection: 'column',
    height: 70,
    width: 70,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6366f1',
    borderRadius: 9999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 8,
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
  expiryRow: {
    flexDirection: 'row',
    gap: 7,
  },
  expiryInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 7,
    paddingHorizontal: 10.5,
  },
  expiryTextInput: {
    flex: 1,
    paddingVertical: 7,
    fontSize: 14,
    textAlign: 'center',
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
