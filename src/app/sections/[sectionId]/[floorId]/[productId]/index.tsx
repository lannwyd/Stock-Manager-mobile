import { useWarehouseContext } from '@/context/warehouseContext';
import { useProduct } from '@/hooks/useProduct';
import { supabase } from '@/lib/supabase';
import { useLocalSearchParams, useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ArrowLeftRight, Calendar, ChevronLeft, Hash, Layers, MapPin, Pencil, Trash2, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableWithoutFeedback,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProductDetail() {
    const { productId } = useLocalSearchParams();
    const { product: batch, loading, error, refetch } = useProduct(productId as string);
    const { warehouses, selectedWarehouse, refresh } = useWarehouseContext();
    const router = useRouter();

    const [editVisible, setEditVisible] = useState(false);
    const [transferVisible, setTransferVisible] = useState(false);

    const [editName, setEditName] = useState('');
    const [editDci, setEditDci] = useState('');
    const [editQuantity, setEditQuantity] = useState('');
    const [editLot, setEditLot] = useState('');
    const [editExpiryMonth, setEditExpiryMonth] = useState('');
    const [editExpiryYear, setEditExpiryYear] = useState('');
    const [transferQuantity, setTransferQuantity] = useState('');
    const [transferNote, setTransferNote] = useState('');
    const [transferTargetWarehouseId, setTransferTargetWarehouseId] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([refetch(), refresh()]);
        setRefreshing(false);
    }, [refetch, refresh]);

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

    if (!batch) {
        return (
            <SafeAreaView style={styles.centeredScreen}>
                <Text>الدواء غير موجود</Text>
            </SafeAreaView>
        );
    }

    function formatMonthYear(isoDate: string) {
        const [year, month] = isoDate.split('-');
        return `${month}/${year}`;
    }

    let location: { warehouseName: string; sectionName: string; floorName: string } | null = null;
    for (const warehouse of warehouses) {
        for (const section of warehouse.sections ?? []) {
            for (const floor of section.floors ?? []) {
                if ((floor.stock_batches ?? []).some((b) => b.id === batch.id)) {
                    location = { warehouseName: warehouse.name, sectionName: section.name, floorName: floor.name };
                }
            }
        }
    }

    const handleDelete = () => {
        Alert.alert('حذف هذه الدفعة؟', `سيتم حذف ${batch.products?.name} (${batch.lot}) نهائيًا من المخزون.`, [
            { text: 'إلغاء', style: 'cancel' },
            {
                text: 'حذف',
                style: 'destructive',
                onPress: async () => {
                    const { error } = await supabase.from('stock_batches').delete().eq('id', batch.id);
                    if (error) {
                        Alert.alert('خطأ', error.message);
                    } else {
                        router.back();
                    }
                },
            },
        ]);
    };

    const openEditModal = () => {
        setEditName(batch.products?.name ?? '');
        setEditDci(batch.products?.dci ?? '');
        setEditQuantity(String(batch.quantity));
        setEditLot(batch.lot);
        const [year, month] = batch.expiry_date.split('-');
        setEditExpiryMonth(month);
        setEditExpiryYear(year);
        setEditVisible(true);
    };

    const handleSaveEdit = async () => {
        if (!editName.trim() || !editDci.trim()) {
            Alert.alert('معلومات ناقصة', 'يرجى إدخال اسم الدواء والـ DCI.');
            return;
        }

        const month = editExpiryMonth.padStart(2, '0');
        const year = editExpiryYear;
        if (!/^\d{2}$/.test(month) || !/^\d{4}$/.test(year)) {
            Alert.alert('تاريخ غير صالح', 'يرجى إدخال شهر وسنة صحيحين.');
            return;
        }
        const reconstructedExpiry = `${year}-${month}-01`;

        setSubmitting(true);

        if (batch.products?.id) {
            const { error: productError } = await supabase
                .from('products')
                .update({ name: editName.trim(), dci: editDci.trim() })
                .eq('id', batch.products.id);

            if (productError) {
                setSubmitting(false);
                Alert.alert('خطأ', productError.message);
                return;
            }
        }

        const { error } = await supabase
            .from('stock_batches')
            .update({
                quantity: parseInt(editQuantity, 10) || 0,
                lot: editLot,
                expiry_date: reconstructedExpiry,
            })
            .eq('id', batch.id);
        setSubmitting(false);

        if (error) {
            Alert.alert('خطأ', error.message);
            return;
        }
        setEditVisible(false);
        refetch();
        refresh();
    };

    const otherWarehouses = warehouses.filter((w) => w.id !== selectedWarehouse?.id);

    const openTransferModal = () => {
        setTransferQuantity(String(batch.quantity));
        setTransferNote('');
        setTransferTargetWarehouseId(otherWarehouses[0]?.id ?? null);
        setTransferVisible(true);
    };

    const handleConfirmTransfer = async () => {
        if (!transferTargetWarehouseId || !selectedWarehouse) return;

        const qty = parseInt(transferQuantity, 10) || 0;
        if (qty <= 0 || qty > batch.quantity) {
            Alert.alert('كمية غير صالحة', `أدخل رقمًا بين 1 و ${batch.quantity}.`);
            return;
        }

        setSubmitting(true);

        const { error: movementError } = await supabase.from('stock_movements').insert({
            batch_id: batch.id,
            quantity: qty,
            movement_type: 'transfer',
            from_warehouse_id: selectedWarehouse.id,
            to_warehouse_id: transferTargetWarehouseId,
            note: transferNote.trim() || null,
        });

        if (movementError) {
            setSubmitting(false);
            Alert.alert('خطأ', movementError.message);
            return;
        }

        const remaining = batch.quantity - qty;
        if (remaining <= 0) {
            await supabase.from('stock_batches').delete().eq('id', batch.id);
        } else {
            await supabase.from('stock_batches').update({ quantity: remaining }).eq('id', batch.id);
        }

        setSubmitting(false);
        setTransferVisible(false);
        router.back();
    };

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <View style={styles.detailCard}>
                    <View style={styles.headerBar}>
                        <Text style={styles.productTitle}>{batch.products?.name}</Text>
                        <Pressable onPress={() => router.back()} style={styles.backBtn}>
                            <ChevronLeft size={28} color="#4338ca" />
                        </Pressable>
                    </View>

                    {location && (
                        <View style={styles.locationBadge}>
                            <MapPin size={20} color="#4338ca" />
                            <Text style={styles.locationText}>
                                {location.warehouseName} · {location.sectionName} · {location.floorName}
                            </Text>
                        </View>
                    )}

                    <View style={styles.metaGrid}>
                        <View style={styles.metaLeftCol}>
                            <View style={styles.metaRow}>
                                <Layers size={18} color="#4338ca" />
                                <View>
                                    <Text style={styles.metaLabelXs}>DCI</Text>
                                    <Text style={styles.metaValue}>{batch.products?.dci}</Text>
                                </View>
                            </View>

                            <View style={styles.metaRow}>
                                <Hash size={18} color="#4338ca" />
                                <View>
                                    <Text style={styles.metaLabelXs}>LOT</Text>
                                    <Text style={styles.metaValue}>{batch.lot}</Text>
                                </View>
                            </View>

                            <View style={styles.metaRow}>
                                <Calendar size={18} color="#4338ca" />
                                <View>
                                    <Text style={styles.metaLabelSm}>تاريخ نهاية الصلاحية </Text>
                                    <Text style={styles.metaValue}>{formatMonthYear(batch.expiry_date)}</Text>
                                </View>
                            </View>
                        </View>

                        <View style={styles.qtyColumn}>
                            <Text style={styles.qtyHeading}>الكمية</Text>
                            <Text style={styles.qtyNumber}>{batch.quantity}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.actionsStack}>
                    <Pressable onPress={openEditModal} style={styles.secondaryActionBtn}>
                        <Pencil size={18} color="#4338ca" />
                        <Text style={styles.secondaryActionText}>تعديل</Text>
                    </Pressable>

                    <Pressable onPress={openTransferModal} style={styles.secondaryActionBtn}>
                        <ArrowLeftRight size={18} color="#4338ca" />
                        <Text style={styles.secondaryActionText}>نقل</Text>
                    </Pressable>

                    <Pressable onPress={handleDelete} style={styles.deleteActionBtn}>
                        <Trash2 size={18} color="#dc2626" />
                        <Text style={styles.deleteActionText}>حذف</Text>
                    </Pressable>
                </View>
            </ScrollView>

            <Modal visible={editVisible} animationType="slide" transparent onRequestClose={() => setEditVisible(false)}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.modalBackdrop}
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View style={styles.modalSheet}>
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScrollContent}>
                                <View style={styles.modalHeader}>
                                    <Text style={styles.modalTitle}>تعديل الدواء</Text>
                                    <Pressable onPress={() => setEditVisible(false)}>
                                        <X size={22} color="#64748b" />
                                    </Pressable>
                                </View>

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>اسم الدواء</Text>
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

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>DCI</Text>
                                    <View style={styles.inputBox}>
                                        <TextInput
                                            style={styles.textInput}
                                            value={editDci}
                                            onChangeText={setEditDci}
                                        />
                                        {editDci.length > 0 && (
                                            <Pressable onPress={() => setEditDci('')} hitSlop={10} style={styles.clearBtn}>
                                                <X size={18} color="#64748b" />
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>الكمية</Text>
                                    <View style={styles.inputBox}>
                                        <TextInput
                                            style={styles.textInput}
                                            keyboardType="numeric"
                                            value={editQuantity}
                                            onChangeText={setEditQuantity}
                                        />
                                        {editQuantity.length > 0 && (
                                            <Pressable onPress={() => setEditQuantity('')} hitSlop={10} style={styles.clearBtn}>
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
                                            value={editLot}
                                            onChangeText={setEditLot}
                                        />
                                        {editLot.length > 0 && (
                                            <Pressable onPress={() => setEditLot('')} hitSlop={10} style={styles.clearBtn}>
                                                <X size={18} color="#64748b" />
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>تاريخ نهاية الصلاحية (شهر/سنة)</Text>
                                    <View style={styles.expiryRow}>
                                        <View style={styles.expiryInputBox}>
                                            <TextInput
                                                style={styles.expiryTextInput}
                                                keyboardType="numeric"
                                                maxLength={2}
                                                placeholder="شهر"
                                                value={editExpiryMonth}
                                                onChangeText={setEditExpiryMonth}
                                            />
                                            {editExpiryMonth.length > 0 && (
                                                <Pressable onPress={() => setEditExpiryMonth('')} hitSlop={10} style={styles.clearBtn}>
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
                                                value={editExpiryYear}
                                                onChangeText={setEditExpiryYear}
                                            />
                                            {editExpiryYear.length > 0 && (
                                                <Pressable onPress={() => setEditExpiryYear('')} hitSlop={10} style={styles.clearBtn}>
                                                    <X size={18} color="#64748b" />
                                                </Pressable>
                                            )}
                                        </View>
                                    </View>
                                </View>

                                <Pressable onPress={handleSaveEdit} disabled={submitting} style={styles.submitBtn}>
                                    <Text style={styles.submitBtnText}>
                                        {submitting ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
                                    </Text>
                                </Pressable>
                            </ScrollView>
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </Modal>

            <Modal visible={transferVisible} animationType="slide" transparent onRequestClose={() => setTransferVisible(false)}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.modalBackdrop}
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View style={styles.modalSheet}>
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScrollContent}>
                                <View style={styles.modalHeader}>
                                    <Text style={styles.modalTitle}>نقل الدفعة</Text>
                                    <Pressable onPress={() => setTransferVisible(false)}>
                                        <X size={22} color="#64748b" />
                                    </Pressable>
                                </View>

                                <Text style={styles.fieldLabel}>
                                    المتاح: {batch.quantity} وحدة
                                </Text>

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>الكمية المراد نقلها</Text>
                                    <View style={styles.inputBox}>
                                        <TextInput
                                            style={styles.textInput}
                                            keyboardType="numeric"
                                            value={transferQuantity}
                                            onChangeText={setTransferQuantity}
                                        />
                                        {transferQuantity.length > 0 && (
                                            <Pressable onPress={() => setTransferQuantity('')} hitSlop={10} style={styles.clearBtn}>
                                                <X size={18} color="#64748b" />
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <View style={styles.warehouseListWrap}>
                                    <Text style={styles.fieldLabel}>المستودع الوجهة</Text>
                                    {otherWarehouses.map((w) => (
                                        <Pressable
                                            key={w.id}
                                            onPress={() => setTransferTargetWarehouseId(w.id)}
                                            style={[
                                                styles.warehouseOption,
                                                transferTargetWarehouseId === w.id
                                                    ? styles.warehouseOptionSelected
                                                    : styles.warehouseOptionUnselected,
                                            ]}
                                        >
                                            <Text style={styles.warehouseOptionText}>{w.name}</Text>
                                        </Pressable>
                                    ))}
                                </View>

                                <View style={styles.fieldWrap}>
                                    <Text style={styles.fieldLabel}>ملاحظة (اختياري)</Text>
                                    <View style={styles.inputBox}>
                                        <TextInput
                                            style={styles.textInput}
                                            value={transferNote}
                                            onChangeText={setTransferNote}
                                            placeholder=""
                                            multiline
                                        />
                                        {transferNote.length > 0 && (
                                            <Pressable onPress={() => setTransferNote('')} hitSlop={10} style={styles.clearBtn}>
                                                <X size={18} color="#64748b" />
                                            </Pressable>
                                        )}
                                    </View>
                                </View>

                                <Pressable
                                    onPress={handleConfirmTransfer}
                                    disabled={submitting || !transferTargetWarehouseId}
                                    style={styles.submitBtn}
                                >
                                    <Text style={styles.submitBtnText}>
                                        {submitting ? 'جارٍ النقل...' : 'تأكيد النقل'}
                                    </Text>
                                </Pressable>
                            </ScrollView>
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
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
    },
    scrollContent: {
        padding: 14,
        gap: 14,
    },
    detailCard: {
        backgroundColor: '#ffffff',
        borderRadius: 10.5,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        padding: 17.5,
        gap: 14,
    },
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 7,
        paddingHorizontal: 3.5,
    },
    productTitle: {
        fontWeight: '600',
        fontSize: 21,
        textAlign: 'left',
    },
    backBtn: {
        padding: 7,
    },
    locationBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#eef2ff',
        borderRadius: 7,
        paddingHorizontal: 10.5,
        paddingVertical: 7,
    },
    locationText: {
        flex: 1,
        fontSize: 12.25,
        color: '#3730a3',
        textAlign: 'right',
    },
    metaGrid: {
        flexDirection: 'row',
    },
    metaLeftCol: {
        flex: 1,
        gap: 10.5,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10.5,
    },
    metaLabelXs: {
        color: '#1e293b',
        fontSize: 10.5,
        textAlign: 'left',
    },
    metaLabelSm: {
        color: '#1e293b',
        fontSize: 12.25,
        textAlign: 'left',
    },
    metaValue: {
        fontSize: 14,
        color: '#1e293b',
        textAlign: 'left',
    },
    qtyColumn: {
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
        borderLeftWidth: 1,
        borderLeftColor: '#cbd5e1',
    },
    qtyHeading: {
        width: '30%',
        color: '#475569',
        fontSize: 17.5,
        textAlign: 'center',
    },
    qtyNumber: {
        fontSize: 42,
        fontWeight: '700',
        color: '#4338ca',
        textAlign: 'left',
    },
    actionsStack: {
        gap: 10.5,
    },
    secondaryActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 10.5,
        paddingVertical: 14,
    },
    secondaryActionText: {
        color: '#4338ca',
        fontWeight: '500',
        fontSize: 14,
    },
    deleteActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        borderRadius: 10.5,
        paddingVertical: 14,
    },
    deleteActionText: {
        color: '#dc2626',
        fontWeight: '500',
        fontSize: 14,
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
        padding: 17.5,
        maxHeight: '90%',
    },
    modalScrollContent: {
        gap: 14,
        paddingBottom: 21,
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
    warehouseListWrap: {
        gap: 7,
    },
    warehouseOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderRadius: 7,
        paddingHorizontal: 10.5,
        paddingVertical: 10.5,
    },
    warehouseOptionSelected: {
        borderColor: '#4f46e5',
        backgroundColor: '#eef2ff',
    },
    warehouseOptionUnselected: {
        borderColor: '#cbd5e1',
    },
    warehouseOptionText: {
        fontSize: 14,
        textAlign: 'right',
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
