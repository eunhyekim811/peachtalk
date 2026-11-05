import { Text } from '../../components/common/AppText';
import React, { useRef, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Modal,
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { PaymentOrder, SavedCard, SubscriptionPlan } from '../../types/subscription';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { describeSubscribeError, subscriptionService } from '../../services/subscriptionService';
import { TOSS_CLIENT_KEY } from '../../services/apiConfig';
import type { BillingResult } from '../../services/tossBilling';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { TossBillingAuthModal } from '../../components/subscription/TossBillingAuthModal';

// 카드 선택값 중 "새 카드로 결제" (저장 카드 ID와 겹치지 않는 값)
const NEW_CARD = 'NEW_CARD';
// 토스 클라이언트 키가 없으면 새 카드 등록을 막는다 (.env의 EXPO_PUBLIC_TOSS_CLIENT_KEY)
const canRegisterCard = TOSS_CLIENT_KEY.length > 0;

// 결과를 모르는 결제(502·시간 초과)가 있었던 시각. 화면을 나갔다 와도 앱이 켜져 있는 동안은 기억한다.
// 서버가 40분 뒤부터 10분마다 결과를 반영하므로(233) 50분 동안 안내하고, 유료 플랜이 확인되면 지운다
const PENDING_NOTICE_MS = 50 * 60 * 1000;
let pendingPaymentAt: number | null = null;
const hasPendingPayment = () => pendingPaymentAt !== null && Date.now() - pendingPaymentAt < PENDING_NOTICE_MS;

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
  // 카드 등록창을 연 주문. 값이 있으면 등록창이 열려 있다
  const [billingOrder, setBillingOrder] = useState<PaymentOrder | null>(null);
  const [isPaymentPending, setIsPaymentPending] = useState(hasPendingPayment);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const paymentLock = useRef(false);

  // 현재 플랜·저장 카드를 다시 불러온다. 선택돼 있던 카드가 사라졌으면 선택을 고친다
  const refreshSubscription = async () => {
    const [current, savedCards] = await Promise.all([subscriptionService.getMySubscription(), subscriptionService.getCards()]);
    setCurrentPlan(current.planCode);
    if (current.planCode !== 'FREE' || !hasPendingPayment()) pendingPaymentAt = null;
    setIsPaymentPending(hasPendingPayment());
    setCards(savedCards);
    setSelectedCard((selected) => {
      if (selected && selected !== NEW_CARD && savedCards.some((card) => card.cardId === selected)) return selected;
      return savedCards.length ? savedCards[0].cardId : canRegisterCard ? NEW_CARD : null;
    });
  };

  useEffect(() => {
    Promise.all([subscriptionService.getPlans(), refreshSubscription()])
      .then(([list]) => setPlans(list))
      .catch((failure) => setLoadError(failure instanceof Error ? failure.message : '구독 정보를 불러오지 못했습니다.'));
  }, []);

  const finishPayment = () => {
    paymentLock.current = false;
    setIsProcessing(false);
  };

  // 결제 실패 안내. 결과를 모르거나 이미 구독 중이면 화면의 구독 상태도 다시 불러온다
  const handlePaymentError = (failure: unknown) => {
    const { kind, message } = describeSubscribeError(failure);
    if (kind === 'pending') { pendingPaymentAt = Date.now(); setIsPaymentPending(true); }
    alert(message);
    if (kind === 'pending' || kind === 'alreadySubscribed') void refreshSubscription().catch(() => {});
  };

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

  // 결제 처리 중(등록창·구독 시작 대기)에는 화면을 떠나지 않게 한다
  const handleBack = () => {
    if (paymentLock.current) { alert('결제를 처리하는 중이에요. 잠시만 기다려 주세요.'); return; }
    navigation.goBack();
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.id === currentPlan) {
      alert('현재 이용 중인 멤버십 플랜입니다.');
      return;
    }
    if (plan.id !== 'FREE' && !selectedCard) {
      alert(canRegisterCard ? '결제할 카드를 선택해주세요.' : '등록된 카드가 없어요. 새 카드 등록은 준비 중입니다.');
      return;
    }
    setSelectedPlanForCheckout(plan);
    setIsConfirmVisible(true);
  };

  const handleConfirmSubscribe = async () => {
    if (!selectedPlanForCheckout || (selectedPlanForCheckout.id !== 'FREE' && !selectedCard) || paymentLock.current) return;
    paymentLock.current = true;
    setIsProcessing(true);
    const plan = selectedPlanForCheckout;

    // 새 카드: 주문을 만들고 카드 등록창을 연다. 결제는 등록창 결과(handleBillingResult)에서 이어진다
    if (plan.id !== 'FREE' && selectedCard === NEW_CARD) {
      try {
        const order = await subscriptionService.createOrder(plan.id);
        setIsConfirmVisible(false);
        setBillingOrder(order);
      } catch (failure) {
        handlePaymentError(failure);
        finishPayment();
      }
      return;
    }

    // 저장 카드 결제, 또는 FREE 선택(해지. 290에서 별도 버튼으로 분리 예정)
    try {
      const res = await subscriptionService.requestSubscribe(plan.id, selectedCard || undefined);
      setCurrentPlan(res.subscription.planCode);
      setIsConfirmVisible(false);
      alert(res.message);
    } catch (failure) {
      handlePaymentError(failure);
    } finally {
      finishPayment();
    }
  };

  // 카드 등록창 결과. 성공이면 받은 authKey로 바로 구독을 시작한다 (authKey는 한 번만 쓸 수 있다)
  const handleBillingResult = async (result: BillingResult) => {
    const order = billingOrder;
    setBillingOrder(null);
    if (!order || result.type === 'cancel') { finishPayment(); return; }
    if (result.type === 'fail') {
      alert(result.message);
      finishPayment();
      return;
    }
    try {
      const subscription = await subscriptionService.subscribeWithNewCard(order, result.authKey);
      setCurrentPlan(subscription.planCode);
      alert(`${order.orderName} 구독이 시작되었습니다. 등록한 카드는 다음 결제에도 쓸 수 있어요.`);
      await refreshSubscription().catch(() => {});
    } catch (failure) {
      handlePaymentError(failure);
    } finally {
      finishPayment();
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="구독 멤버십" onBack={handleBack} />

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
        <Text style={styles.sectionTitle}>결제 카드</Text>
        {cards.map((card) => <TouchableOpacity key={card.cardId} onPress={() => setSelectedCard(card.cardId)} accessibilityRole="radio"
          accessibilityState={{ selected: selectedCard === card.cardId }} style={[styles.cardOption, selectedCard === card.cardId && styles.cardOptionSelected]}>
          <Text>{selectedCard === card.cardId ? '●' : '○'} {card.company} {card.maskedNumber}</Text>
        </TouchableOpacity>)}
        {canRegisterCard ? (
          <TouchableOpacity onPress={() => setSelectedCard(NEW_CARD)} accessibilityRole="radio"
            accessibilityState={{ selected: selectedCard === NEW_CARD }} style={[styles.cardOption, selectedCard === NEW_CARD && styles.cardOptionSelected]}>
            <Text>{selectedCard === NEW_CARD ? '●' : '○'} 새 카드로 결제</Text>
            <Text style={styles.cardHint}>결제할 때 카드 등록창이 열려요. 등록한 카드는 다음 결제에도 쓸 수 있어요.</Text>
          </TouchableOpacity>
        ) : (
          !cards.length && <Text style={styles.cardHint}>새 카드 등록은 준비 중입니다. 등록된 카드가 있으면 선택 후 구독할 수 있습니다.</Text>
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
          : selectedCard === NEW_CARD
            ? `${selectedPlanForCheckout?.name} (${selectedPlanForCheckout?.priceText})을 새 카드로 결제하고 자동 갱신 구독을 시작하시겠습니까? 다음 화면에서 카드를 등록해요.`
            : `${selectedPlanForCheckout?.name} (${selectedPlanForCheckout?.priceText})을 선택한 카드로 결제하고 자동 갱신 구독을 시작하시겠습니까?`}
        children={isPaymentPending && selectedPlanForCheckout?.id !== 'FREE'
          ? <Text style={styles.pendingWarning}>확인 중인 이전 결제가 있어요. 새로 결제하면 이전 결제는 나중에 승인되더라도 자동으로 취소돼요.</Text>
          : undefined}
        confirmText="구독 진행"
        cancelText="취소"
        onConfirm={handleConfirmSubscribe}
        isLoading={isProcessing}
        onCancel={() => { if (!isProcessing) setIsConfirmVisible(false); }}
      />

      {billingOrder && (
        <TossBillingAuthModal visible customerKey={billingOrder.customerKey} onResult={handleBillingResult} />
      )}

      {/* 등록창이 닫힌 뒤 구독 시작을 기다리는 동안(최대 60초) 진행 표시. 확인 창이 떠 있으면 그쪽 버튼이 로딩을 보여 준다 */}
      <Modal visible={isProcessing && !isConfirmVisible && !billingOrder} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={styles.processingOverlay}>
          <View style={styles.processingBox}>
            <ActivityIndicator color={colors.peachPrimary} />
            <Text style={styles.processingText}>결제를 처리하는 중이에요. 앱을 닫지 말고 잠시만 기다려 주세요.</Text>
          </View>
        </View>
      </Modal>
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
  pendingWarning: {
    fontSize: fontSize.sm,
    color: colors.peachPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  processingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  processingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: spacing.xl,
    alignItems: 'center',
    maxWidth: 300,
  },
  processingText: {
    marginTop: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  cardOption: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
  },
  cardOptionSelected: {
    borderColor: colors.peachPrimary,
  },
  cardHint: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.sm,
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
