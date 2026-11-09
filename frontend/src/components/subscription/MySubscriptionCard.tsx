import { Text } from '../common/AppText';
import React, { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import type { MySubscription, PlanTier } from '../../types/subscription';
import { describeCancelError, formatServerDate, subscriptionService } from '../../services/subscriptionService';
import { useNotice } from '../../state/NoticeContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { PrimaryButton } from '../common/PrimaryButton';
import { ConfirmDialog } from '../common/ConfirmDialog';

// 내 구독 정보의 한 줄 (이름 · 값)
const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

interface Props {
  subscription: MySubscription;
  // 플랜 코드 → 표시 이름 (플랜 목록을 못 불러오면 코드를 그대로 쓴다)
  planName: (code: PlanTier) => string;
  // 해지 성공 시 서버가 돌려준 구독 정보
  onChanged: (subscription: MySubscription) => void;
  // 서버 상태가 화면과 달라졌을 때 다시 불러온다
  onReload: () => Promise<void>;
}

// 내 구독 정보와 해지 버튼 (S15P31C109-290). 결제 내역 화면 상단에 둔다
// 상태별로 안내 문구를 정하고, 해지는 자동 결제가 살아 있을 때(ACTIVE)만 할 수 있다
export const MySubscriptionCard: React.FC<Props> = ({ subscription: current, planName, onChanged, onReload }) => {
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const cancelLock = useRef(false);
  // 해지 결과는 앱 테마 안내창으로 띄운다 (S15P31C109-307). 아래 notice(카드 안내 문구)와 이름이 겹치지 않게 appNotice
  const appNotice = useNotice();

  const handleConfirmCancel = async () => {
    if (cancelLock.current) return;
    cancelLock.current = true;
    setIsProcessing(true);
    try {
      const cancelled = await subscriptionService.cancelSubscription();
      onChanged(cancelled);
      setIsConfirmVisible(false);
      void appNotice.alert(cancelled.planCode === 'FREE'
        ? '자동 갱신을 해지했어요.'
        : `자동 갱신을 해지했어요. ${formatServerDate(cancelled.expiresAt)}까지 ${planName(cancelled.planCode)} 플랜을 이용할 수 있어요.`);
    } catch (failure) {
      const { message, shouldReload } = describeCancelError(failure);
      setIsConfirmVisible(false);
      void appNotice.alert(message);
      if (shouldReload) await onReload().catch(() => {});
    } finally {
      cancelLock.current = false;
      setIsProcessing(false);
    }
  };

  const name = planName(current.planCode);
  const period = `${formatServerDate(current.startedAt)} ~ ${formatServerDate(current.expiresAt)}`;
  const card = current.card ? `${current.card.company} ${current.card.maskedNumber}` : '카드 정보 없음';
  // 갱신 대기 중이어도 ACTIVE면 해지로 다음 결제를 막을 수 있다
  const canCancel = current.status === 'ACTIVE';

  let title: string;
  let notice: string | null = null;
  let badge: string | null = null;   // 제목 오른쪽 상태 표시
  let subNote: string | null = null; // 안내 아래 작은 보조 문구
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
    // 해지 여부가 먼저 보이도록 배지로 표시하고, 남은 기간과 이후 변화만 짧게 안내한다
    title = `${name} 플랜`;
    badge = '해지 예약';
    notice = `${formatServerDate(current.expiresAt)}까지 이용 가능`;
    subNote = '종료 후 Free 전환 · 추가 결제 없음';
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
      <View style={styles.titleRow}>
        <Text style={styles.myTitle}>{title}</Text>
        {badge && <Text style={styles.badge}>{badge}</Text>}
      </View>
      {notice && <Text style={styles.myNotice}>{notice}</Text>}
      {subNote && <Text style={styles.subNote}>{subNote}</Text>}
      {rows.map((row) => <InfoRow key={row.label} label={row.label} value={row.value} />)}
      {canCancel && (
        <PrimaryButton title="구독 해지" variant="secondary" size="sm" onPress={() => setIsConfirmVisible(true)}
          disabled={isProcessing} style={styles.cancelButton} />
      )}

      <ConfirmDialog
        visible={isConfirmVisible}
        title="구독 해지"
        message={current.planCode !== 'FREE' && !current.renewalPending
          ? `자동 갱신을 해지할까요? ${formatServerDate(current.expiresAt)}까지 ${name} 플랜을 이용할 수 있고, 이후 Free 플랜으로 바뀌어요.`
          : '자동 갱신을 해지할까요? 다음 자동 결제가 진행되지 않아요.'}
        confirmText="해지하기"
        isDestructive
        cancelText="취소"
        onConfirm={handleConfirmCancel}
        isLoading={isProcessing}
        onCancel={() => { if (!isProcessing) setIsConfirmVisible(false); }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  myTitle: {
    flexShrink: 1,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  badge: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: '#9A3412',
    backgroundColor: '#FCE9DF',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    overflow: 'hidden',
    marginLeft: spacing.sm,
  },
  subNote: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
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
