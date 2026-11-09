import { Text } from './AppText';
import React from 'react';
import { Modal, View, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { PrimaryButton } from './PrimaryButton';

interface ConfirmDialogProps {
  visible: boolean;
  // 비우면 제목 없이 문구만 보여 준다 (안내창, S15P31C109-307)
  title?: string;
  message: string;
  confirmText?: string;
  // null이면 취소 버튼 없이 확인 버튼 하나만 보여 준다 (안내창)
  cancelText?: string | null;
  isDestructive?: boolean;
  onConfirm: () => void;
  // 취소 버튼과 Android 뒤로가기에 쓴다. 버튼 하나일 때는 뒤로가기로 닫을 때만 쓴다
  onCancel: () => void;
  children?: React.ReactNode;
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  confirmText = '확인',
  cancelText = '취소',
  isDestructive = false,
  onConfirm,
  onCancel,
  children,
  isLoading = false,
}) => {
  if (!visible) return null;
  const hasCancel = cancelText !== null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal accessibilityLiveRegion="polite">
          {title ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : null}
          <Text style={[styles.message, !title && styles.messageOnly]}>{message}</Text>
          {children}

          <View style={styles.btnRow}>
            {hasCancel && (
              <PrimaryButton
                title={cancelText}
                variant="secondary"
                size="sm"
                onPress={onCancel}
                disabled={isLoading}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
            )}
            <PrimaryButton
              title={confirmText}
              variant={isDestructive ? 'danger' : 'primary'}
              size="sm"
              onPress={onConfirm}
              isLoading={isLoading}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  message: {
    fontSize: fontSize.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  // 제목이 없을 때는 문구가 본문이므로 진하게, 줄 간격을 넉넉하게
  messageOnly: {
    color: colors.textPrimary,
    lineHeight: 22,
  },
  btnRow: {
    flexDirection: 'row',
    width: '100%',
  },
});

export default ConfirmDialog;
