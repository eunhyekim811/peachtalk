import { Text } from '../../components/common/AppText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { MySubscription, PlanTier, SubscriptionPlan } from '../../types/subscription';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { describeCancelError, formatServerDate, subscriptionService } from '../../services/subscriptionService';
import { clearPaymentPending, hasPendingPayment } from '../../services/paymentPending';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

// 내 구독 정보의 한 줄 (이름 · 값)
const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

// 구독 멤버십: 내 구독 정보와 플랜 목록. 유료 플랜을 고르면 결제 수단 선택 화면(SubscriptionCheckout)으로 이동한다 (S15P31C109-289)
// 해지는 내 구독 정보의 해지 버튼으로만 한다. Free 플랜 선택으로 해지하지 않는다 (S15P31C109-290)
export const SubscriptionScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentPlan, setCurrentPlan } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscription, setSubscription] = useState<MySubscription | null>(null);
  const [isCancelConfirmVisible, setIsCancelConfirmVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPaymentPending, setIsPaymentPending] = useState(hasPendingPayment);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const cancelLock = useRef(false);

  // 현재 플랜을 다시 불러온다. 유료 플랜이 확인되면 "결제 확인 중" 안내를 지운다
  const applySubscription = (current: MySubscription) => {
    setSubscription(current);
    setCurrentPlan(current.planCode);
  };

  const refreshSubscription = async () => {
    const current = await subscriptionService.getMySubscription();
    applySubscription(current);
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
      alert(hasPendingPayment() ? '아직 결제 결과가 반영되지 않았어요. 잠시 후 다시 확인해 주세요.' : '구독 상태를 확인했어요.');
    } catch (failure) {
      alert(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === currentPlan) {
      alert('현재 이용 중인 멤버십 플랜입니다.');
      return;
    }
    if (plan.id === 'FREE') return; // Free 카드에는 버튼이 없다. 해지는 내 구독의 해지 버튼으로
    navigation.navigate('SubscriptionCheckout', { planCode: plan.id });
  };

  const planName = (code: PlanTier) => plans.find((plan) => plan.id === code)?.name ?? code;

  const handleConfirmCancel = async () => {
    if (cancelLock.current) return;
    cancelLock.current = true;
    setIsProcessing(true);
    try {
      const cancelled = await subscriptionService.cancelSubscription();
      applySubscription(cancelled);
      setIsCancelConfirmVisible(false);
      alert(cancelled.planCode === 'FREE'
        ? '자동 갱신을 해지했어요.'
        : `자동 갱신을 해지했어요. ${formatServerDate(cancelled.expiresAt)}까지 ${planName(cancelled.planCode)} 플랜을 이용할 수 있어요.`);
    } catch (failure) {
      const { message, shouldReload } = describeCancelError(failure);
      setIsCancelConfirmVisible(false);
      alert(message);
      if (shouldReload) await refreshSubscription().catch(() => {});
    } finally {
      cancelLock.current = false;
      setIsProcessing(false);
    }
  };

  // 내 구독 정보. 상태별로 안내 문구와 해지 버튼을 정한다
  const renderMySubscription = (current: MySubscription) => {
    const name = planName(current.planCode);
    const period = `${formatServerDate(current.startedAt)} ~ ${formatServerDate(current.expiresAt)}`;
    const card = current.card ? `${current.card.company} ${current.card.maskedNumber}` : '카드 정보 없음';
    // 해지는 자동 결제가 살아 있을 때(ACTIVE)만 할 수 있다. 갱신 대기 중이어도 ACTIVE면 다음 결제를 막을 수 있다
    const canCancel = current.status === 'ACTIVE';

    let title: string;
    let notice: string | null = null;
    const rows: { label: string; value: string }[] = [];
    if (current.renewalPending) {
      title = '갱신 결제를 확인하고 있어요';
      notice = current.planCode === 'FREE'
        ? `${formatServerDate(current.expiresAt)}에 끝난 이용 기간의 갱신 결제가 아직 반영되지 않았어요. 결제가 확인되면 자동으로 이어져요.`
        : `${formatServerDate(current.expiresAt)}에 끝난 이용 기간의 갱신 결제가 아직 반영되지 않았어요. 확인되는 동안 ${name} 플랜을 그대로 이용할 수 있어요.`;
      rows.push({ label: '지난 이용 기간', value: period }, { label: '결제 카드', value: card });
    } else if (current.status === 'ACTIVE') {
      title = `${name} 플랜 이용 중`;
      rows.push({ label: '이용 기간', value: period }, { label: '다음 결제일', value: formatServerDate(current.nextBillingAt) },
        { label: '결제 카드', value: card });
    } else if (current.status === 'CANCEL_SCHEDULED') {
      title = `${name} 플랜 이용 중 · 해지 예약됨`;
      notice = `${formatServerDate(current.expiresAt)}까지 ${name} 플랜을 이용할 수 있고, 이후 Free 플랜으로 바뀌어요. 자동 결제는 더 이상 되지 않아요.`;
      rows.push({ label: '이용 기간', value: period });
    } else if (current.planCode !== 'FREE') {
      // 자동 결제 계약 없이 남은 유료 기간만 있는 경우
      title = `${name} 플랜 이용 중`;
      notice = `${formatServerDate(current.expiresAt)}까지 이용할 수 있고, 이후 Free 플랜으로 바뀌어요.`;
      rows.push({ label: '이용 기간', value: period });
    } else {
      title = 'Free 플랜 이용 중';
      notice = '유료 플랜을 고르면 결제일부터 한 달 단위로 자동 결제돼요.';
    }

    return (
      <View style={styles.myBox}>
        <Text style={styles.myLabel}>내 구독</Text>
        <Text style={styles.myTitle}>{title}</Text>
        {notice && <Text style={styles.myNotice}>{notice}</Text>}
        {rows.map((row) => <InfoRow key={row.label} label={row.label} value={row.value} />)}
        {canCancel && (
          <PrimaryButton title="구독 해지" variant="secondary" size="sm" onPress={() => setIsCancelConfirmVisible(true)}
            disabled={isProcessing} style={styles.cancelButton} />
        )}
      </View>
    );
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
        {subscription && renderMySubscription(subscription)}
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
                plan.id === 'MAX' && styles.planCardMax,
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
                <Text style={styles.freeHint}>구독을 해지하면 이용 기간이 끝난 뒤 Free 플랜으로 바뀌어요.</Text>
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

      <ConfirmDialog
        visible={isCancelConfirmVisible}
        title="구독 해지"
        message={subscription && subscription.planCode !== 'FREE' && !subscription.renewalPending
          ? `자동 갱신을 해지할까요? ${formatServerDate(subscription.expiresAt)}까지 ${planName(subscription.planCode)} 플랜을 이용할 수 있고, 이후 Free 플랜으로 바뀌어요.`
          : '자동 갱신을 해지할까요? 다음 자동 결제가 진행되지 않아요.'}
        confirmText="해지하기"
        isDestructive
        cancelText="취소"
        onConfirm={handleConfirmCancel}
        isLoading={isProcessing}
        onCancel={() => { if (!isProcessing) setIsCancelConfirmVisible(false); }}
      />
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
  planCardMax: {
    borderColor: '#C4B5FD',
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
  myBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
  },
  myLabel: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
  },
  myTitle: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginTop: 4,
  },
  myNotice: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 19,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  infoLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: spacing.md,
  },
  cancelButton: {
    marginTop: spacing.md,
  },
});

export default SubscriptionScreen;
