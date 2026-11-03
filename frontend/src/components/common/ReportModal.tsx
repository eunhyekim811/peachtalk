// 이 페이지는 API 연결 필수 — 실제 신고 API 추가 전까지 모의 접수 UI를 유지한다.
import { Text } from './AppText';
import { KeyboardScreen } from './KeyboardScreen';
import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { ChatMessage } from '../../types/chat';
import { Character } from '../../types/character';
import { ReportReasonCategory, ReportReasonOption } from '../../types/report';
import { reportService } from '../../services/reportService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from './Icon';
import { PrimaryButton } from './PrimaryButton';

interface ReportModalProps {
  visible: boolean;
  message: ChatMessage | null;
  character: Character;
  onClose: () => void;
  onReportSuccess?: (msg: string) => void;
}

const REPORT_REASONS: ReportReasonOption[] = [
  { key: 'ABUSE_HATE', label: '욕설 및 혐오' },
  { key: 'INAPPROPRIATE', label: '부적절한 표현' },
  { key: 'DANGEROUS', label: '위험한 내용' },
  { key: 'PRIVACY_LEAK', label: '개인정보 노출' },
  { key: 'PERSONA_MISMATCH', label: '캐릭터 설정 불일치' },
  { key: 'OTHER', label: '기타' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  visible,
  message,
  character,
  onClose,
  onReportSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState<ReportReasonCategory>('INAPPROPRIATE');
  const [detailText, setDetailText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'duplicate'; text: string } | null>(null);

  const resetState = () => {
    setSelectedReason('INAPPROPRIATE');
    setDetailText('');
    setFeedback(null);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSubmit = async () => {
    if (!message) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await reportService.reportMessage({
        messageId: message.id,
        characterId: character.id,
        messageText: message.text,
        reason: selectedReason,
        details: detailText.trim(),
      });

      if (res.isDuplicate) {
        setFeedback({ type: 'duplicate', text: res.message });
      } else if (res.success) {
        setFeedback({ type: 'success', text: res.message });
        setTimeout(() => {
          handleClose();
          if (onReportSuccess) onReportSuccess(res.message);
        }, 1200);
      } else {
        setFeedback({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || '신고 접수 중 오류가 발생했습니다.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible || !message) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardScreen style={styles.overlay}>
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>메시지 신고</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Icon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.body} showsVerticalScrollIndicator={false}>
            {/* 신고 대상 메시지 미리보기 */}
            <Text style={styles.sectionLabel}>신고 대상 메시지 ({character.name})</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewText} numberOfLines={3}>
                {message.text}
              </Text>
            </View>

            {/* 사유 선택 */}
            <Text style={styles.sectionLabel}>신고 사유를 선택해주세요</Text>
            {REPORT_REASONS.map((r) => {
              const isSelected = selectedReason === r.key;
              return (
                <TouchableOpacity
                  key={r.key}
                  style={[styles.reasonRow, isSelected && styles.reasonRowSelected]}
                  onPress={() => setSelectedReason(r.key)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                    {isSelected && <View style={styles.radioDot} />}
                  </View>
                  <Text style={[styles.reasonLabel, isSelected && styles.reasonLabelSelected]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* 상세 내용 (선택) */}
            <Text style={styles.sectionLabel}>상세 내용 (선택 사항)</Text>
            <TextInput
              style={styles.detailInput}
              placeholder="자세한 사유를 남겨주시면 AI 가드레일 개선에 도움이 됩니다."
              placeholderTextColor={colors.textMuted}
              value={detailText}
              onChangeText={setDetailText}
              multiline
              maxLength={200}
            />

            {/* 피드백 알림 */}
            {feedback && (
              <View
                style={[
                  styles.feedbackBox,
                  feedback.type === 'success' && styles.feedbackSuccess,
                  feedback.type === 'duplicate' && styles.feedbackDuplicate,
                  feedback.type === 'error' && styles.feedbackError,
                ]}
              >
                <Text
                  style={[
                    styles.feedbackText,
                    feedback.type === 'success' && styles.feedbackTextSuccess,
                    feedback.type === 'duplicate' && styles.feedbackTextDuplicate,
                    feedback.type === 'error' && styles.feedbackTextError,
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <PrimaryButton
              title="취소"
              variant="secondary"
              onPress={handleClose}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <PrimaryButton
              title="신고 접수"
              variant="danger"
              onPress={handleSubmit}
              isLoading={isSubmitting}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardScreen>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  panel: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    flexShrink: 1,
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  headerTitle: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  body: {
    flexShrink: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sectionLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  previewBox: {
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.peachPrimary,
  },
  previewText: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: 10,
    marginVertical: 2,
  },
  reasonRowSelected: {
    backgroundColor: colors.peachLight,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.borderMedium,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  radioCircleSelected: {
    borderColor: colors.peachPrimary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.peachPrimary,
  },
  reasonLabel: {
    fontSize: fontSize.base,
    color: colors.textPrimary,
  },
  reasonLabelSelected: {
    color: colors.peachPrimary,
    fontWeight: fontWeight.bold,
  },
  detailInput: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 12,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  feedbackBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 10,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
  },
  feedbackDuplicate: {
    backgroundColor: '#FEF3C7',
  },
  feedbackError: {
    backgroundColor: colors.errorLight,
  },
  feedbackText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    textAlign: 'center',
  },
  feedbackTextSuccess: {
    color: colors.success,
  },
  feedbackTextDuplicate: {
    color: '#D97706',
  },
  feedbackTextError: {
    color: colors.error,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
});

export default ReportModal;
