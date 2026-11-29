import { useHistory } from '@/hooks/useHistory';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ChevronLeft, Search, Trash2, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HistoryScreen() {
    const { historyItems, loading, error, refetch } = useHistory();
    const [search, setSearch] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const router = useRouter();

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, [refetch]);

    const filteredHistory = useMemo(() => {
        if (!search.trim()) return historyItems;
        const query = search.trim().toLowerCase();
        return historyItems.filter((item) =>
            item.stock_batches?.products?.name?.toLowerCase().includes(query)
        );
    }, [historyItems, search]);

    const handleDeleteHistoryItem = (item: (typeof historyItems)[number]) => {
        Alert.alert(
            'حذف هذا السجل؟',
            `سيتم حذف سجل نقل "${item.stock_batches?.products?.name ?? 'هذا الدواء'}" نهائيًا.`,
            [
                { text: 'إلغاء', style: 'cancel' },
                {
                    text: 'حذف',
                    style: 'destructive',
                    onPress: async () => {
                        const { error: deleteError } = await supabase.from('stock_movements').delete().eq('id', item.id);
                        if (deleteError) {
                            Alert.alert('خطأ', deleteError.message);
                        } else {
                            refetch();
                        }
                    },
                },
            ]
        );
    };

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

    return (
        <SafeAreaView style={styles.container}>
            <FlatList
                data={filteredHistory}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                refreshing={refreshing}
                onRefresh={onRefresh}
                ListHeaderComponent={
                    <View style={styles.headerWrap}>
                        <View style={styles.headerBar}>
                            <Text style={styles.headerTitle}>السجل</Text>
                            <Pressable onPress={() => router.back()} style={styles.backBtn}>
                                <ChevronLeft size={28} color="#4338ca" />
                            </Pressable>
                        </View>
                        <View style={styles.searchBar}>
                            <Search size={20} color="#64748b" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="ابحث في السجل..."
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
                    </View>
                }
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <Text style={styles.emptyText}>لا توجد سجلات مطابقة</Text>
                    </View>
                }
                renderItem={({ item }) => (
                    <View style={styles.historyCard}>
                        <Pressable
                            onPress={() => handleDeleteHistoryItem(item)}
                            hitSlop={10}
                            style={styles.deleteBtn}
                        >
                            <Trash2 size={20} color="#dc2626" />
                        </Pressable>
                        <View style={styles.historyInfo}>
                            <Text style={styles.historyName}>
                                {item.stock_batches?.products?.name ?? 'دواء غير معروف'}
                            </Text>
                            <Text style={styles.historyMeta}>
                                {item.to_warehouse?.name ?? 'N/A'}← {item.from_warehouse?.name ?? 'N/A'} · {item.quantity} دواء · {new Date(item.created_at).toLocaleDateString('ar')}
                            </Text>
                            {item.note && (
                                <Text style={styles.historyNote}>{item.note}</Text>
                            )}
                        </View>
                    </View>
                )}
            />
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
    emptyWrap: {
        alignItems: 'center',
        paddingVertical: 28,
    },
    emptyText: {
        color: '#94a3b8',
    },
    historyCard: {
        backgroundColor: '#ffffff',
        paddingHorizontal: 14,
        paddingVertical: 10.5,
        borderRadius: 10.5,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    deleteBtn: {
        padding: 7,
    },
    historyInfo: {
        flex: 1,
    },
    historyName: {
        fontSize: 15.75,
        fontWeight: '500',
        textAlign: 'right',
    },
    historyMeta: {
        color: '#334155',
        fontSize: 14,
        textAlign: 'right',
    },
    historyNote: {
        color: '#334155',
        fontSize: 12.25,
        textAlign: 'right',
        marginTop: 3.5,
    },
});
