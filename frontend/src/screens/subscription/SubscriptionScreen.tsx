import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { PlanTier, SubscriptionPlan } from '../../types/subscription';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { subscriptionService } from '../../services/subscriptionService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

export const SubscriptionScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentPlan, setCurrentPlan } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionPlan | null>(null);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    subscriptionService.getPlans().then(setPlans);
  }, []);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === currentPlan) {
      alert('현재 이용 중인 멤버십 플랜입니다.');
      return;
    }
    setSelectedPlanForCheckout(plan);
    setIsConfirmVisible(true);
  };

  const handleConfirmSubscribe = async () => {
    if (!selectedPlanForCheckout) return;
    setIsProcessing(true);

    try {
      const res = await subscriptionService.requestSubscribe(selectedPlanForCheckout.id);
      setCurrentPlan(selectedPlanForCheckout.id);
      const updated = await subscriptionService.getPlans();
      setPlans(updated);
      setIsConfirmVisible(false);
      alert(res.message);
    } catch (err: any) {
      alert(err?.message || '결제 처리에 실패했습니다.');
    } finally {
      setIsProcessing(false);
    }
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
          <Text style={styles.introTitle}>피치걸스와 매일 더 가깝게 🍑</Text>
          <Text style={styles.introSubtitle}>
            원하는 멤버십을 선택하여 피치걸스와의 특별한 대화 및 음성 혜택을 누려보세요.
          </Text>
        </View>

        {/* 정책 확정 예정 안내 배지 */}
        <View style={styles.policyNoticeCard}>
          <Icon name="alert" size={16} color={colors.peachPrimary} />
          <Text style={styles.policyNoticeText}>
            [안내] 모든 멤버십 요금 및 세부 혜택은 정식 론칭 전 『정책 확정 예정』입니다. 현재 화면에서는 Mock 결제 플로우만 지원됩니다.
          </Text>
        </View>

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

              <PrimaryButton
                title={isCurrent ? '현재 이용 중인 플랜' : `${plan.name} 선택`}
                variant={isCurrent ? 'secondary' : 'primary'}
                disabled={isCurrent}
                onPress={() => handleSelectPlan(plan)}
                style={styles.planButton}
              />
            </View>
          );
        })}
      </ScrollView>

      {/* 결제 확인 Mock 다이얼로그 */}
      <ConfirmDialog
        visible={isConfirmVisible}
        title="멤버십 변경 확인"
        message={`${selectedPlanForCheckout?.name} (${selectedPlanForCheckout?.priceText})으로 구독을 진행하시겠습니까?\n\n* 실제 인앱결제 연동 전의 Mock 테스트 결제입니다.`}
        confirmText="구독 진행"
        cancelText="취소"
        onConfirm={handleConfirmSubscribe}
        onCancel={() => setIsConfirmVisible(false)}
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
  policyNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.peachLight,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.peachBorder,
    marginBottom: spacing.lg,
  },
  policyNoticeText: {
    flex: 1,
    fontSize: fontSize.xs,
    color: colors.textPrimary,
    lineHeight: 16,
    marginLeft: spacing.xs,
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
});

export default SubscriptionScreen;
