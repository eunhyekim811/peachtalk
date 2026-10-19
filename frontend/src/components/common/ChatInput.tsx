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

  const dynamicPlaceholder = placeholder || '메시지를 입력하세요…';

  const canSend = text.trim().length > 0 && !isLoading;

  return (
    <View style={styles.container}>
      <View style={styles.quotaRow}>
        <Icon name="heart" size={17} color={colors.peachPrimary} />
        <Text style={styles.quotaText}>메시지 {remainingQuota}회 남음</Text>
      </View>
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
          accessibilityState={{ disabled: !canSend }}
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
