import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Text,
  Platform,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from './Icon';

interface ChatInputProps {
  onSend: (text: string) => void;
  isLoading?: boolean;
  remainingQuota?: number; // 남은 무료 대화 횟수 등
  placeholder?: string;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  isLoading = false,
  remainingQuota = 30,
  placeholder,
}) => {
  const [text, setText] = useState('');

  const handleSend = () => {
    if (!text.trim() || isLoading) return;
    const toSend = text.trim();
    setText('');
    onSend(toSend);
  };

  const dynamicPlaceholder =
    placeholder || (remainingQuota !== undefined
      ? `메시지 입력 ${remainingQuota}회 가능`
      : '메시지를 입력하세요');

  const canSend = text.trim().length > 0 && !isLoading;

  return (
    <View style={styles.container}>
      <View style={styles.capsule}>
        <TextInput
          style={styles.input}
          placeholder={dynamicPlaceholder}
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={500}
          editable={!isLoading}
          returnKeyType={Platform.OS === 'web' ? 'default' : 'send'}
          onSubmitEditing={() => {
            if (Platform.OS !== 'web') {
              handleSend();
            }
          }}
          accessibilityLabel="메시지 입력창"
        />

        <TouchableOpacity
          style={[styles.sendButton, canSend && styles.sendButtonActive]}
          onPress={handleSend}
          disabled={!canSend}
          activeOpacity={0.7}
          accessibilityLabel="메시지 전송"
          accessibilityRole="button"
        >
          <Icon
            name="send"
            size={18}
            color={canSend ? '#FFFFFF' : colors.textMuted}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 24,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.xs : 2,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
    maxHeight: 100,
  },
  sendButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  sendButtonActive: {
    backgroundColor: colors.peachPrimary,
  },
});

export default ChatInput;
