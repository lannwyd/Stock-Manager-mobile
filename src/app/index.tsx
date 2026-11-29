import DropdownComponent from '@/components/shared/dropdowncomp';
import { useWarehouseContext } from '@/context/warehouseContext';
import { useHistory } from '@/hooks/useHistory';
import { resolveSectionColor } from '@/lib/sectionColors';
import { Link } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ChevronLeft, ChevronRight, Dot, Layers, MapPin, Package, Search, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Home() {
  const { warehouses, loading: warehousesLoading, error: warehousesError, selectedWarehouseId, setSelectedWarehouseId, selectedWarehouse, refresh } = useWarehouseContext();
  const { historyItems, loading: historyLoading, error: historyError, refetch: refetchHistory } = useHistory();

  const [search, setsearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refresh(), refetchHistory()]);
    setRefreshing(false);
  }, [refresh, refetchHistory]);

  const allBatches = useMemo(() => {
    const sections = selectedWarehouse?.sections ?? [];
    return sections.flatMap((section) =>
      (section.floors ?? []).flatMap((floor) =>
        (floor.stock_batches ?? []).map((batch) => ({
          ...batch,
          sectionId: section.id,
          floorId: floor.id,
        }))
      )
    );
  }, [selectedWarehouse]);

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const query = search.trim().toLowerCase();
    return allBatches.filter(
      (b) =>
        b.products?.name?.toLowerCase().includes(query) ||
        b.products?.dci?.toLowerCase().includes(query)
    );
  }, [allBatches, search]);

  function SearchResultRow({ item, sections, warehouseName }: { item: any; sections: any[]; warehouseName?: string }) {
    const section = sections.find((s) => s.id === item.sectionId);
    const floor = section?.floors.find((f: any) => f.id === item.floorId);

    return (
      <Link href={`/sections/${item.sectionId}/${item.floorId}/${item.id}`} asChild>
        <Pressable style={styles.searchResultRow}>
          <View style={styles.searchResultQtyCol}>
            <ChevronRight size={20} color="#4338ca" />
            <Text style={styles.searchResultQtyText}>{item.quantity} دواء</Text>
          </View>
          <View style={styles.searchResultInfoCol}>
            <View style={styles.searchResultHeaderRow}>
              <View style={styles.dciBadge}>
                <Text style={styles.dciBadgeText}>{item.products?.dci}</Text>
              </View>
              <Text style={styles.searchResultName}>{item.products?.name}</Text>
            </View>
            <View>
              {section && floor && (
                <View style={styles.locationRow}>
                  <Text style={styles.locationText}>
                    {warehouseName} · {section.name} · {floor.name}
                  </Text>
                  <MapPin size={14} color="#4338ca" />
                </View>
              )}
            </View>
          </View>
        </Pressable>
      </Link>
    );
  }

  if (warehousesLoading || historyLoading) {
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

  if (warehousesError || historyError) {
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

  const dropdownOptions = warehouses.map((w) => ({ label: w.name, value: w.id }));
  const sections = selectedWarehouse?.sections ?? [];

  const totalProducts = new Set(
    sections.flatMap((section) =>
      (section.floors ?? []).flatMap((floor) =>
        (floor.stock_batches ?? []).map((batch) => batch.products?.name)
      )
    )
  ).size;

  const isSearching = search.trim().length > 0;

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={isSearching ? searchResults : historyItems.slice(0, 3)}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            <DropdownComponent
              options={dropdownOptions}
              value={selectedWarehouse?.id}
              onChange={(value: any) => setSelectedWarehouseId(value)}
            />

            <View style={styles.searchBar}>
              <Search size={20} color="#64748b" />
              <TextInput
                style={styles.searchInput}
                value={search}
                placeholder="ابحث عن دواء أو DCI..."
                placeholderTextColor="#888"
                onChangeText={setsearch}
                autoCorrect={false}
                clearButtonMode="while-editing"
              />
              {search.length > 0 && (
                <Pressable onPress={() => setsearch('')} hitSlop={10} style={styles.clearBtn}>
                  <X size={24} color="#64748b" />
                </Pressable>
              )}
            </View>

            {!isSearching && (
              <>
                <View style={styles.statsRow}>
                  <View style={styles.statCard}>
                    <Package size={20} color="#4338ca" />
                    <Text style={styles.statValue}>{totalProducts}</Text>
                    <Text style={styles.statLabel}>إجمالي الادوية</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Layers size={20} color="#4338ca" />
                    <Text style={styles.statValue}>{sections.length}</Text>
                    <Text style={styles.statLabel}>الأقسام</Text>
                  </View>
                </View>

                <View style={styles.sectionsCard}>
                  <View style={styles.rowBetweenCenter}>
                    <Text style={styles.sectionHeaderTitle}>الأقسام</Text>
                    <Link href="/sections" asChild>
                      <Pressable style={styles.rowCenter}>
                        <Text style={styles.viewAllText}>عرض الكل</Text>
                        <ChevronLeft size={16} color="#4338ca" />
                      </Pressable>
                    </Link>
                  </View>

                  <View style={styles.sectionsList}>
                    {sections.slice(0, 2).map((item) => {
                      const distinctProductCount = new Set(
                        (item.floors ?? []).flatMap((floor) =>
                          (floor.stock_batches ?? []).map((batch) => batch.products?.name)
                        )
                      ).size;

                      return (
                        <Link key={item.id} href={`/sections/${item.id}`} asChild>
                          <Pressable
                            style={StyleSheet.flatten([
                              styles.sectionItem,
                              { backgroundColor: resolveSectionColor(item.color) },
                            ])}
                          >
                            <View style={styles.sectionItemMain}>
                              <View style={styles.sectionItemTitles}>
                                <Text style={styles.sectionItemName}>{item.name}</Text>
                                <Text style={styles.sectionItemSubtitle}>اضغط لمزيد من المعلومات</Text>
                              </View>
                              <View style={styles.sectionItemCountWrap}>
                                <Text style={styles.sectionItemCount}>{distinctProductCount} أدوية</Text>
                              </View>
                            </View>
                            <View style={styles.sectionItemChevron}>
                              <ChevronLeft size={26} color="#4338ca" />
                            </View>
                          </Pressable>
                        </Link>
                      );
                    })}

                    {sections.length > 2 ? (
                      <View style={styles.dotsRow}>
                        <Dot size={15} />
                        <Dot size={15} />
                        <Dot size={15} />
                      </View>
                    ) : null}
                  </View>
                </View>

                <View style={styles.historyHeaderRow}>
                  <Text style={styles.sectionHeaderTitle}>السجل</Text>
                  <Pressable style={styles.rowCenter}>
                    <Link href={"/sections/history"} asChild>
                      <Text style={styles.viewAllText}>عرض الكل</Text>
                    </Link>
                    <ChevronLeft size={16} color="#4338ca" />
                  </Pressable>
                </View>
              </>
            )}

            {isSearching && (
              <Text style={styles.searchResultsCount}>
                {searchResults.length} نتائج البحث
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          isSearching ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>لا توجد ادوية مطابقة</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) =>
          isSearching ? (
            <SearchResultRow item={item} sections={sections} warehouseName={selectedWarehouse?.name} />
          ) : (
            <View style={styles.historyRow}>
              <View>
                <Text style={styles.historyQty}>{item.quantity} علب</Text>
              </View>
              <View>
                <Text style={styles.historyName}>
                  {item.stock_batches?.products?.name ?? 'دواء غير معروف'}
                </Text>
                <Text style={styles.historyMeta}>
                  {item.to_warehouse?.name ?? 'N/A'} ← {item.from_warehouse?.name ?? 'N/A'} · {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          )
        }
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
  },
  listContent: {
    padding: 14,
    gap: 14,
  },
  headerContainer: {
    gap: 14,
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
  sectionsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 10.5,
  },
  rowBetweenCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderTitle: {
    fontWeight: '600',
    fontSize: 15.75,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    color: '#4338ca',
    fontWeight: '500',
    marginLeft: 3.5,
  },
  sectionsList: {
    gap: 10.5,
  },
  sectionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 10.5,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 17.5,
  },
  sectionItemMain: {
    width: '90%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 7,
  },
  sectionItemTitles: {
    width: '50%',
    gap: 7,
    flexDirection: 'column',
  },
  sectionItemName: {
    fontSize: 15.75,
    fontWeight: '500',
    textAlign: 'left',
  },
  sectionItemSubtitle: {
    fontSize: 12.25,
    color: '#334155',
    textAlign: 'left',
  },
  sectionItemCountWrap: {
    flexDirection: 'row',
    width: '50%',
    alignItems: 'center',
  },
  sectionItemCount: {
    flex: 1,
    color: '#475569',
    textAlign: 'right',
  },
  sectionItemChevron: {
    width: '10%',
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dotsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
    paddingHorizontal: 3.5,
  },
  searchResultsCount: {
    fontWeight: '600',
    fontSize: 15.75,
    paddingHorizontal: 3.5,
    textAlign: 'right',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyText: {
    color: '#94a3b8',
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  searchResultQtyCol: {
    flexDirection: 'row',
    width: '30%',
    alignItems: 'center',
    gap: 7,
  },
  searchResultQtyText: {
    flex: 1,
    color: '#475569',
    textAlign: 'left',
  },
  searchResultInfoCol: {
    width: '70%',
    gap: 5.25,
  },
  searchResultHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dciBadge: {
    width: '50%',
    padding: 7,
    backgroundColor: '#eef2ff',
    borderRadius: 7,
  },
  dciBadgeText: {
    width: '100%',
    fontSize: 12.25,
    textAlign: 'center',
    color: '#4f46e5',
  },
  searchResultName: {
    width: '45%',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5.25,
    gap: 7,
    borderRadius: 7,
  },
  locationText: {
    width: '100%',
    fontSize: 12.25,
    color: '#4f46e5',
    textAlign: 'right',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 10.5,
    borderRadius: 10.5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  historyQty: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
  },
  historyName: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
  },
  historyMeta: {
    fontSize: 12.25,
    textAlign: 'right',
  },
});
