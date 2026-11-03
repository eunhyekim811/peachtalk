// 이 페이지는 API 연결 필수 — 현재 backend API가 없어 기존 목업 동작을 유지한다.
import { Text } from '../../components/common/AppText';
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { PaymentHistoryItem } from '../../types/subscription';
import { subscriptionService } from '../../services/subscriptionService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { useNavigation } from '../../navigation/NavigationContext';
import { EmptyState } from '../../components/common/FeedbackStates';

export const PaymentHistoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);

  useEffect(() => {
    subscriptionService.getPaymentHistory().then(setHistory);
  }, []);

  return (
    <View style={styles.container}>
      <AppHeader
        title="결제 내역"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      {history.length === 0 ? (
        <EmptyState
          icon="credit-card"
          title="결제 내역이 없습니다"
          description="구독 멤버십 결제 내역이 여기에 표시됩니다."
        />
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.historyCard}>
              <View style={styles.topRow}>
                <Text style={styles.planName}>{item.planName}</Text>
                <Text style={styles.statusBadge}>결제완료</Text>
              </View>
              <View style={styles.bottomRow}>
                <Text style={styles.dateText}>{item.date}</Text>
                <Text style={styles.amountText}>{item.amount}</Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  listContent: {
    padding: spacing.lg,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  planName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  statusBadge: {
    fontSize: 11,
    color: colors.success,
    fontWeight: fontWeight.bold,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  amountText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
});

export default PaymentHistoryScreen;
