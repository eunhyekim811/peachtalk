// 결제 내역: 상단의 내 구독 정보·해지(GET /subscriptions/me, POST /subscriptions/me/cancel, S15P31C109-290)와
// 내 결제 내역 목록(GET /payments, S15P31C109-291). 목록은 끝까지 내리면 다음 페이지를 이어 붙인다
import { Text } from '../../components/common/AppText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { MySubscription, PaymentHistoryItem, PlanTier, SubscriptionPlan } from '../../types/subscription';
import { formatServerDateTime, subscriptionService } from '../../services/subscriptionService';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { useNavigation } from '../../navigation/NavigationContext';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/FeedbackStates';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { MySubscriptionCard } from '../../components/subscription/MySubscriptionCard';

const errorMessage = (failure: unknown) => failure instanceof Error && failure.message ? failure.message : '결제 내역을 불러오지 못했어요.';

// 결제 한 건의 카드 표시. 카드 정보가 없으면 null (줄을 생략한다)
const cardText = (card: PaymentHistoryItem['card']) => {
  const text = [card?.company, card?.maskedNumber].filter(Boolean).join(' ');
  return text || null;
};

export const PaymentHistoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { setCurrentPlan } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscription, setSubscription] = useState<MySubscription | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 결제 내역 목록
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [isFirstLoading, setIsFirstLoading] = useState(true);
  const [firstError, setFirstError] = useState<string | null>(null);
  const [isMoreLoading, setIsMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const nextPage = useRef(0);
  const loadingLock = useRef(false);

  // 첫 페이지부터 다시 불러온다
  const loadFirstPage = async () => {
    if (loadingLock.current) return;
    loadingLock.current = true;
    setIsFirstLoading(true);
    setFirstError(null);
    setMoreError(null);
    try {
      const result = await subscriptionService.getPaymentHistory(0);
      setHistory(result.items);
      setHasNext(result.hasNext);
      nextPage.current = 1;
    } catch (failure) {
      setFirstError(errorMessage(failure));
    } finally {
      loadingLock.current = false;
      setIsFirstLoading(false);
    }
  };

  // 다음 페이지를 이어 붙인다. 실패하면 목록 아래에 다시 시도 버튼을 보여 주고,
  // 스크롤로는 다시 부르지 않는다 (retry: 다시 시도 버튼으로 부를 때만 true)
  const loadNextPage = async (retry = false) => {
    if (loadingLock.current || !hasNext || (moreError && !retry)) return;
    loadingLock.current = true;
    setMoreError(null);
    setIsMoreLoading(true);
    try {
      const result = await subscriptionService.getPaymentHistory(nextPage.current);
      // 페이지 사이에 새 결제가 생기면 같은 결제가 다시 올 수 있어 paymentId로 거른다
      setHistory((previous) => {
        const seen = new Set(previous.map((item) => item.paymentId));
        return [...previous, ...result.items.filter((item) => !seen.has(item.paymentId))];
      });
      setHasNext(result.hasNext);
      nextPage.current += 1;
    } catch (failure) {
      setMoreError(errorMessage(failure));
    } finally {
      loadingLock.current = false;
      setIsMoreLoading(false);
    }
  };


  const applySubscription = (current: MySubscription) => {
    setSubscription(current);
    setCurrentPlan(current.planCode);
  };

  const refreshSubscription = async () => {
    applySubscription(await subscriptionService.getMySubscription());
  };

  useEffect(() => {
    loadFirstPage();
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
        keyExtractor={(item) => item.paymentId}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isFirstLoading ? <LoadingState message="결제 내역을 불러오고 있어요." />
            : firstError ? <ErrorState message={firstError} onRetry={loadFirstPage} />
            : (
              <EmptyState
                icon="credit-card"
                title="결제 내역이 없습니다"
                description="구독 멤버십 결제 내역이 여기에 표시됩니다."
              />
            )
        }
        ListFooterComponent={
          isMoreLoading ? <ActivityIndicator style={styles.footer} color={colors.peachPrimary} />
            : moreError ? (
              <View style={styles.footer}>
                <Text style={styles.footerError} accessibilityRole="alert">{moreError}</Text>
                <PrimaryButton title="다시 시도" variant="secondary" size="sm" onPress={() => loadNextPage(true)} />
              </View>
            ) : null
        }
        onEndReached={() => { loadNextPage(); }}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => {
          const card = cardText(item.card);
          return (
            <View style={styles.historyCard}>
              <View style={styles.topRow}>
                <Text style={styles.planName}>{item.orderName}</Text>
                <Text style={[styles.typeBadge, item.type === 'RENEWAL' && styles.typeBadgeRenewal]}>
                  {item.type === 'FIRST' ? '첫 결제' : '정기 결제'}
                </Text>
              </View>
              <View style={styles.bottomRow}>
                <Text style={styles.dateText}>{formatServerDateTime(item.approvedAt)}</Text>
                <Text style={styles.amountText}>{item.amount.toLocaleString('ko-KR')}원</Text>
              </View>
              {card && <Text style={styles.cardText}>{card}</Text>}
            </View>
          );
        }}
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
  typeBadge: {
    fontSize: 11,
    color: colors.success,
    fontWeight: fontWeight.bold,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeRenewal: {
    color: colors.peachPrimary,
    backgroundColor: colors.peachLight,
  },
  cardText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  footer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  footerError: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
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
