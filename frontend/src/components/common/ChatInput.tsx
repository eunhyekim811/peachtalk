import { Text } from './AppText';
import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from './Icon';

// Keep unfinished drafts per room for this app session; do not write conversations to storage.
const roomDrafts = new Map<string, string>();

interface ChatInputProps {
  draftKey?: string;
  onComposerActivity?: () => void;
  onSend: (text: string) => boolean | void;
  isLoading?: boolean;
  disabled?: boolean;
  sendDisabled?: boolean;
  onSendBlocked?: () => void;
  remainingQuota?: number; // 남은 무료 대화 횟수 등
  placeholder?: string;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  draftKey,
  onComposerActivity,
  isLoading = false,
  disabled = false,
  sendDisabled = false,
  onSendBlocked,
  remainingQuota = 30,
  placeholder,
}) => {
  const [text, setText] = useState(draftKey ? roomDrafts.get(draftKey) || '' : '');
  const updateDraft = (value: string) => {
    setText(value);
    onComposerActivity?.();
    if (draftKey) {
      if (value) roomDrafts.set(draftKey, value);
      else roomDrafts.delete(draftKey);
    }
  };

  const handleSend = () => {
    if (disabled || sendDisabled) return;
    if (isLoading) { onSendBlocked?.(); return; }
    if (!text.trim()) return;
    const toSend = text.trim();
    // 동기 승인 결과를 보고 지운다. 렌더 전 연속 클릭도 초안을 잃지 않는다.
    if (onSend(toSend) !== false) updateDraft('');
  };

  const dynamicPlaceholder = placeholder || '메시지를 입력하세요…';

  const canSend = text.trim().length > 0 && !isLoading && !disabled && !sendDisabled;

  return (
    <View style={styles.container}>
      {/* 정책 확정 전 임시 숨김. 확정 후 주석을 해제합니다.
<View style={styles.quotaRow}>
        <Icon name="heart" size={17} color={colors.peachPrimary} />
        <Text style={styles.quotaText}>메시지 {remainingQuota}회 남음</Text>
      </View>
            */}
      {text.length >= 400 && <Text style={[styles.characterCount, text.length >= 500 && styles.characterLimit]}
        accessibilityLabel={`메시지 ${text.length}자, 최대 500자`}>
        {text.length}/500{text.length >= 500 ? ' · 최대 길이에 도달했어요' : ''}
      </Text>}
      <View style={styles.capsule}>
        <TextInput
          style={styles.input}
          placeholder={dynamicPlaceholder}
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={updateDraft}
          onFocus={onComposerActivity}
          onContentSizeChange={onComposerActivity}
          multiline
          maxLength={500}
          editable={!disabled}
          returnKeyType="default"
          submitBehavior="newline"
          accessibilityLabel="메시지 입력창"
        />

        <TouchableOpacity
          style={[styles.sendButton, canSend && styles.sendButtonActive]}
          onPress={handleSend}
          disabled={disabled || sendDisabled || (!isLoading && !text.trim())}
          activeOpacity={0.7}
          accessibilityLabel="메시지 전송"
          accessibilityRole="button"
          accessibilityState={{ disabled: disabled || sendDisabled || (!isLoading && !text.trim()), busy: isLoading || sendDisabled }}
        >
          <Icon
            name="send"
            size={22}
            color={colors.white}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
  },
  characterCount: { textAlign: 'right', color: colors.textSecondary, fontSize: fontSize.xs, marginBottom: 4, paddingHorizontal: spacing.sm },
  characterLimit: { color: colors.peachHover },
  quotaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: spacing.sm, marginBottom: 8 },
  quotaText: { color: colors.textSecondary, fontSize: fontSize.xs },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.white,
    borderRadius: 30,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.xs : 2,
    minHeight: 58,
  },
  input: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
    maxHeight: 100,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.peachBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  sendButtonActive: {
    backgroundColor: colors.peachPrimary,
  },
});

export default ChatInput;
