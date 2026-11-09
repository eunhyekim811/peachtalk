import { Text } from '../../components/common/AppText';
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { SubscriptionPlan } from '../../types/subscription';
import { useApp } from '../../state/AppContext';
import { useNotice } from '../../state/NoticeContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { subscriptionService } from '../../services/subscriptionService';
import { clearPaymentPending, hasPendingPayment } from '../../services/paymentPending';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { showNotice } from '../../state/noticeStore';

// 구독 멤버십: 플랜 목록. 유료 플랜을 고르면 결제 수단 선택 화면(SubscriptionCheckout)으로 이동한다 (S15P31C109-289)
// 내 구독 정보와 해지 버튼은 결제 내역 화면 상단에 있다. Free 플랜 선택으로 해지하지 않는다 (S15P31C109-290)
export const SubscriptionScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentPlan, setCurrentPlan } = useApp();
  // 실패는 앱 테마 안내창, 가벼운 확인은 짧은 안내로 띄운다 (S15P31C109-307)
  const notice = useNotice();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPaymentPending, setIsPaymentPending] = useState(hasPendingPayment);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 현재 플랜을 다시 불러온다. 유료 플랜이 확인되면 "결제 확인 중" 안내를 지운다
  const refreshSubscription = async () => {
    const current = await subscriptionService.getMySubscription();
    setCurrentPlan(current.planCode);
    if (current.planCode !== 'FREE') clearPaymentPending();
    setIsPaymentPending(hasPendingPayment());
  };

  useEffect(() => {
    subscriptionService.getPlans()
      .then(setPlans)
      .catch((failure) => setLoadError(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.'));
  }, []);

  // 처음 들어올 때와 결제 수단 선택 화면에서 돌아올 때마다 현재 플랜을 다시 불러온다
  useFocusEffect(useCallback(() => {
    refreshSubscription().catch((failure) => setLoadError(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.'));
  }, []));

  const handleCheckStatus = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshSubscription();
      showNotice(hasPendingPayment() ? '아직 결제 결과가 반영되지 않았어요. 잠시 후 다시 확인해 주세요.' : '구독 상태를 확인했어요.');
    } catch (failure) {
      showNotice(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.', { kind: 'error' });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === currentPlan) {
      showNotice('현재 이용 중인 멤버십 플랜입니다.');
      return;
    }
    if (plan.id === 'FREE') return; // Free 카드에는 버튼이 없다. 해지는 결제 내역 화면의 해지 버튼으로
    navigation.navigate('SubscriptionCheckout', { planCode: plan.id });
  };

  return (
    <View style={styles.container}>
      <AppHeader title="구독 멤버십" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introBox}>
          <Text style={styles.introTitle}>피치걸스와 매일 더 가깝게 </Text>
          <Text style={styles.introSubtitle}>
            원하는 멤버십을 선택하여 피치걸스와의 특별한 대화 및 음성 혜택을 누려보세요.
          </Text>
        </View>

        {loadError && <Text accessibilityRole="alert">{loadError}</Text>}
        {isPaymentPending && (
          <View style={styles.pendingBox} accessibilityRole="alert">
            <Text style={styles.pendingTitle}>결제 결과를 확인하고 있어요</Text>
            <Text style={styles.pendingText}>
              결제가 승인됐다면 최대 1시간 안에 구독에 자동으로 반영돼요. 중복 결제를 막기 위해 다시 결제하기 전에 상태를 먼저 확인해 주세요.
            </Text>
            <PrimaryButton title="구독 상태 다시 확인" variant="secondary" size="sm" isLoading={isRefreshing}
              onPress={handleCheckStatus} style={styles.pendingButton} />
          </View>
        )}

        {/* 플랜 카드 목록 (Free, Pro, Max) */}
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlan;

          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                isCurrent && styles.planCardActive,
              ]}
            >
              <View style={styles.planHeader}>
                <View style={styles.planTitleRow}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  {plan.badge && (
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  )}
                  {isCurrent && (
                    <View style={styles.currentPill}>
                      <Text style={styles.currentPillText}>이용 중</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.priceText}>{plan.priceText}</Text>
              </View>

              <Text style={styles.policyBadge}>{plan.policyNotice}</Text>

              <View style={styles.benefitsList}>
                {plan.benefits.map((benefit, bIdx) => (
                  <View key={bIdx} style={styles.benefitRow}>
                    <Icon name="check" size={14} color={colors.peachPrimary} strokeWidth={2.2} />
                    <Text style={styles.benefitText}>{benefit}</Text>
                  </View>
                ))}
              </View>

              {plan.id === 'FREE' && !isCurrent ? (
                <Text style={styles.freeHint}>구독 해지는 설정 &gt; 결제 내역에서 할 수 있어요. 해지하면 이용 기간이 끝난 뒤 Free 플랜으로 바뀌어요.</Text>
              ) : (
                <PrimaryButton
                  title={isCurrent ? '현재 이용 중인 플랜' : `${plan.name} 선택`}
                  variant={isCurrent ? 'secondary' : 'primary'}
                  disabled={isCurrent}
                  onPress={() => handleSelectPlan(plan)}
                  style={styles.planButton}
                />
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  introBox: {
    marginBottom: spacing.md,
  },
  introTitle: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  introSubtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 4,
  },
  pendingBox: {
    backgroundColor: colors.peachLight,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  pendingTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  pendingText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 19,
  },
  pendingButton: {
    marginTop: spacing.sm,
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
  },
  planCardActive: {
    borderColor: colors.peachPrimary,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  planName: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  badgePill: {
    backgroundColor: colors.peachLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  badgeText: {
    color: colors.peachPrimary,
    fontSize: 10,
    fontWeight: '800',
  },
  currentPill: {
    backgroundColor: colors.charcoalDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  currentPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  priceText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  policyBadge: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  benefitsList: {
    marginVertical: spacing.sm,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  benefitText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  planButton: {
    marginTop: spacing.md,
  },
  freeHint: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

export default SubscriptionScreen;
