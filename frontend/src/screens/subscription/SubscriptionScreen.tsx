import { Text } from '../../components/common/AppText';
import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SavedCard, SubscriptionPlan } from '../../types/subscription';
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
import { showNotice } from '../../state/noticeStore';

export const SubscriptionScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentPlan, setCurrentPlan } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionPlan | null>(null);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cards, setCards] = useState<SavedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const paymentLock = useRef(false);

  useEffect(() => {
    Promise.all([subscriptionService.getPlans(), subscriptionService.getMySubscription(), subscriptionService.getCards()])
      .then(([list, current, savedCards]) => { setPlans(list); setCurrentPlan(current.planCode); setCards(savedCards); })
      .catch((failure) => setLoadError(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.'));
  }, []);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === currentPlan) {
      showNotice('현재 이용 중인 멤버십 플랜입니다.');
      return;
    }
    if (plan.id !== 'FREE' && !selectedCard) { showNotice('결제할 카드를 선택해주세요. 새 카드 등록은 준비 중입니다.'); return; }
    setSelectedPlanForCheckout(plan);
    setIsConfirmVisible(true);
  };

  const handleConfirmSubscribe = async () => {
    if (!selectedPlanForCheckout || (selectedPlanForCheckout.id !== 'FREE' && !selectedCard) || paymentLock.current) return;
    paymentLock.current = true;
    setIsProcessing(true);

    try {
      const res = await subscriptionService.requestSubscribe(selectedPlanForCheckout.id, selectedCard || undefined);
      setCurrentPlan(res.subscription.planCode);
      setIsConfirmVisible(false);
      showNotice(res.message, { kind: 'success' });
    } catch (err: any) {
      setIsConfirmVisible(false);
      showNotice(err?.message || '결제 처리에 실패했습니다.', { kind: 'error' });
    } finally {
      paymentLock.current = false;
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
          <Text style={styles.introTitle}>피치걸스와 매일 더 가깝게 </Text>
          <Text style={styles.introSubtitle}>
            원하는 멤버십을 선택하여 피치걸스와의 특별한 대화 및 음성 혜택을 누려보세요.
          </Text>
        </View>

        {loadError && <Text accessibilityRole="alert">{loadError}</Text>}
        {cards.map((card) => <TouchableOpacity key={card.cardId} onPress={() => setSelectedCard(card.cardId)} accessibilityRole="radio"
          accessibilityState={{ selected: selectedCard === card.cardId }} style={styles.planCard}>
          <Text>{selectedCard === card.cardId ? '●' : '○'} {card.company} {card.maskedNumber}</Text>
        </TouchableOpacity>)}
        {!cards.length && <Text>새 카드 등록은 준비 중입니다. 등록된 카드가 있으면 선택 후 구독할 수 있습니다.</Text>}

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

      <ConfirmDialog
        visible={isConfirmVisible}
        title="멤버십 변경 확인"
        message={selectedPlanForCheckout?.id === 'FREE'
          ? '자동 갱신을 해지하시겠습니까? 남은 유료 이용 기간에는 기존 플랜이 유지됩니다.'
          : `${selectedPlanForCheckout?.name} (${selectedPlanForCheckout?.priceText})을 선택한 카드로 결제하고 자동 갱신 구독을 시작하시겠습니까?`}
        confirmText="구독 진행"
        cancelText="취소"
        onConfirm={handleConfirmSubscribe}
        isLoading={isProcessing}
        onCancel={() => { if (!isProcessing) setIsConfirmVisible(false); }}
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
