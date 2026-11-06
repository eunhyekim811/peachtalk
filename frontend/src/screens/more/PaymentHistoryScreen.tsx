// 이 페이지는 API 연결 필수 — 결제 내역은 backend API가 없어 기존 목업 동작을 유지한다 (S15P31C109-291에서 연결)
// 상단의 내 구독 정보·해지는 실제 API(GET /subscriptions/me, POST /subscriptions/me/cancel)를 쓴다 (S15P31C109-290)
import { Text } from '../../components/common/AppText';
import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { MySubscription, PaymentHistoryItem, PlanTier, SubscriptionPlan } from '../../types/subscription';
import { subscriptionService } from '../../services/subscriptionService';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { useNavigation } from '../../navigation/NavigationContext';
import { EmptyState } from '../../components/common/FeedbackStates';
import { MySubscriptionCard } from '../../components/subscription/MySubscriptionCard';

export const PaymentHistoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { setCurrentPlan } = useApp();
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscription, setSubscription] = useState<MySubscription | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const applySubscription = (current: MySubscription) => {
    setSubscription(current);
    setCurrentPlan(current.planCode);
  };

  const refreshSubscription = async () => {
    applySubscription(await subscriptionService.getMySubscription());
  };

  useEffect(() => {
    subscriptionService.getPaymentHistory().then(setHistory);
    // 플랜 이름 표시용. 못 불러와도 플랜 코드로 보여 준다
    subscriptionService.getPlans().then(setPlans).catch(() => {});
  }, []);

  // 들어올 때마다 내 구독 정보를 다시 불러온다
  useFocusEffect(useCallback(() => {
    refreshSubscription()
      .then(() => setLoadError(null))
      .catch((failure) => setLoadError(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.'));
  }, []));

  const planName = (code: PlanTier) => plans.find((plan) => plan.id === code)?.name ?? code;

  const header = (
    <>
      {loadError && <Text style={styles.errorText} accessibilityRole="alert">{loadError}</Text>}
      {subscription && (
        <MySubscriptionCard subscription={subscription} planName={planName}
          onChanged={applySubscription} onReload={refreshSubscription} />
      )}
      <Text style={styles.sectionLabel}>결제 내역</Text>
    </>
  );

  return (
    <View style={styles.container}>
      <AppHeader
        title="결제 내역"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={header}
        ListEmptyComponent={(
          <EmptyState
            icon="credit-card"
            title="결제 내역이 없습니다"
            description="구독 멤버십 결제 내역이 여기에 표시됩니다."
          />
        )}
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
    flexGrow: 1,
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  // 내 구독 정보 아래, 결제 내역 목록이 시작됨을 알리는 구분 글씨
  sectionLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textMuted,
    marginBottom: spacing.sm,
    marginLeft: 2,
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
