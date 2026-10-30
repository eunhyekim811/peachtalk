import { Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { ChatMessage } from '../../types/chat';
import { Character } from '../../types/character';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { ReplyPendingIndicator } from '../chat/ReplyPendingIndicator';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
// API 연결 시 삭제 필요: 시작
import { characterImages } from '../../assets/characterImages';
// API 연결 시 삭제 필요: 끝

interface MessageBubbleProps {
  message: ChatMessage;
  character: Character;
  onLongPress?: (message: ChatMessage) => void;
  onRetry?: (message: ChatMessage) => void;
  onPlayAudio?: (message: ChatMessage) => void;
  onProfilePress?: () => void;
  isHighlighted?: boolean;
  isPending?: boolean;
  isReplyDelayed?: boolean;
}

const formatBubbleTime = (isoString: string): string => {
  try {
    const date = new Date(isoString);
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const period = hours < 12 ? '오전' : '오후';
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    return `${period} ${displayHours}:${minutes}`;
  } catch {
    return '';
  }
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  character,
  onLongPress,
  onRetry,
  onPlayAudio,
  onProfilePress,
  isHighlighted = false,
  isPending = false,
  isReplyDelayed = false,
}) => {
  const isAi = message.sender === 'ai';
  const { width } = useWindowDimensions();
  // Both senders get the same text width, reserving avatar and timestamp space explicitly.
  const bubbleMaxWidth = Math.max(80, width - spacing.lg - spacing.sm - 42 - spacing.sm - 48);
  const wrapperMaxWidth = width - spacing.lg - spacing.sm - (isAi ? 42 + spacing.sm : 0);
  const timeText = formatBubbleTime(message.createdAt);

  return (
    <View
      style={[
        styles.rowContainer,
        isAi ? styles.rowAi : styles.rowUser,
      ]}
    >
      {/* AI 아바타 */}
      {isAi && (
        <TouchableOpacity
          style={styles.avatarWrapper}
          onPress={onProfilePress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`${character.name} 프로필 보기`}
        >
          <Avatar
            size={42}
            name={character.name}
            // API 연결 시 복원: imageUrl={character.profileImageUrl}
            // API 연결 시 삭제 필요: 시작
            imageSource={characterImages[character.id]}
            // API 연결 시 삭제 필요: 끝
            backgroundColor={colors.backgroundTertiary}
            textColor={character.themeColor}
          />
        </TouchableOpacity>
      )}

      {/* 메시지 영역 */}
      <View style={[styles.bubbleWrapper, { maxWidth: wrapperMaxWidth }, isAi ? styles.bubbleWrapperAi : styles.bubbleWrapperUser]}>
        {isAi && (
          <Text style={[styles.aiSenderName, { color: character.themeColor }]}>
            {character.name}
          </Text>
        )}

        <View style={styles.bubbleRow}>
          {/* 유저 메시지 타임스탬프 및 전송 실패 안내 (좌측) */}
          {!isAi && (
            <View style={styles.userMetaContainer}>
              {message.status === 'failed' && (
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => onRetry && onRetry(message)}
                  activeOpacity={0.7}
                >
                  <Icon name="refresh" size={12} color={colors.error} />
                  <Text style={styles.retryText}>재시도</Text>
                </TouchableOpacity>
              )}
              {message.status === 'sending' && (
                <ActivityIndicator size="small" color={colors.peachPrimary} style={{ marginBottom: 2 }} />
              )}
              {message.status === 'sent' && (
                <Text style={styles.timeText}>{timeText}</Text>
              )}
            </View>
          )}

          {/* 말풍선 본문 */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={isPending}
            onLongPress={() => !isPending && onLongPress && onLongPress(message)}
            delayLongPress={300}
            style={[
              styles.bubble,
              { maxWidth: bubbleMaxWidth },
              isAi ? styles.bubbleAi : styles.bubbleUser,
              message.status === 'failed' && styles.bubbleFailed,
              isHighlighted && styles.bubbleHighlighted,
            ]}
          >
            {isPending ? <ReplyPendingIndicator characterName={character.name} delayed={isReplyDelayed} /> : <Text
              textBreakStrategy="simple"
              lineBreakStrategyIOS="none"
              android_hyphenationFrequency="none"
              style={[
                styles.messageText,
                isAi ? styles.messageTextAi : styles.messageTextUser,
              ]}
            >
              {message.text}
            </Text>}

            {/* 음성 메시지 플레이어 슬롯 (AI 메시지일 때) */}
            {/* 정책 확정 전 임시 숨김. 확정 후 주석을 해제합니다.
{isAi && message.voiceState !== 'none' && (
              <TouchableOpacity
                style={[
                  styles.audioPill,
                  message.voiceState === 'ready' && styles.audioPillReady,
                  message.voiceState === 'failed' && styles.audioPillFailed,
                ]}
                onPress={() => onPlayAudio && onPlayAudio(message)}
                disabled={message.voiceState === 'generating'}
                activeOpacity={0.7}
              >
                {message.voiceState === 'generating' && (
                  <>
                    <ActivityIndicator size="small" color={colors.peachPrimary} style={{ marginRight: 6 }} />
                    <Text style={styles.audioTextGenerating}>음성 생성 중...</Text>
                  </>
                )}
                {message.voiceState === 'ready' && (
                  <>
                    <Icon name="volume" size={15} color={colors.peachPrimary} />
                    <Text style={styles.audioTextReady}>
                      음성 듣기 {message.audioDurationSec ? `(${message.audioDurationSec}초)` : ''}
                    </Text>
                  </>
                )}
                {message.voiceState === 'failed' && (
                  <>
                    <Icon name="volume-mute" size={14} color={colors.error} />
                    <Text style={styles.audioTextFailed}>음성 준비 실패</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            */}
          </TouchableOpacity>

          {/* AI 메시지 타임스탬프 (우측) */}
          {isAi && !isPending && (
            <View style={styles.aiMetaContainer}>
              <Text style={styles.timeText}>{timeText}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rowContainer: {
    marginVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    flexDirection: 'row',
  },
  rowAi: {
    justifyContent: 'flex-start',
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  avatarWrapper: {
    marginRight: spacing.sm,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  bubbleWrapper: {
    flexShrink: 1,
  },
  bubbleWrapperAi: {
    alignItems: 'flex-start',
  },
  bubbleWrapperUser: {
    alignItems: 'flex-end',
  },
  aiSenderName: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    fontWeight: fontWeight.semibold,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    maxWidth: '100%',
  },
  bubble: {
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md + 2,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'transparent',
    flexShrink: 1,
  },
  bubbleAi: {
    backgroundColor: colors.bubbleAiBg,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.white,
  },
  bubbleUser: {
    backgroundColor: colors.bubbleUserBg,
    borderWidth: 0,
    borderColor: 'transparent',
    borderTopRightRadius: 24,
  },
  bubbleFailed: {
    borderColor: colors.error,
    borderWidth: 1,
  },
  bubbleHighlighted: { borderWidth: 2, borderColor: colors.peachPrimary, backgroundColor: colors.peachLight },
  messageText: {
    fontSize: fontSize.base,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  messageTextAi: {
    color: colors.bubbleAiText,
  },
  messageTextUser: {
    color: colors.bubbleUserText,
  },
  aiMetaContainer: {
    flexShrink: 0,
    marginLeft: spacing.xs,
    marginBottom: 2,
  },
  userMetaContainer: {
    flexShrink: 0,
    marginRight: spacing.xs,
    alignItems: 'flex-end',
    marginBottom: 2,
  },
  timeText: {
    fontSize: 10,
    color: colors.textSecondary,
    minWidth: 44,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    backgroundColor: colors.errorLight,
    borderRadius: 4,
  },
  retryText: {
    fontSize: 10,
    color: colors.error,
    fontWeight: fontWeight.bold,
    marginLeft: 2,
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    minHeight: 36,
    backgroundColor: colors.card,
    borderRadius: 20,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  audioPillReady: {
    borderColor: colors.peachBorder,
    backgroundColor: colors.peachLight,
  },
  audioPillFailed: {
    borderColor: colors.errorLight,
    backgroundColor: colors.errorLight,
  },
  audioTextReady: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.peachPrimary,
    marginLeft: 4,
  },
  audioTextGenerating: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  audioTextFailed: {
    fontSize: fontSize.xs,
    color: colors.error,
    marginLeft: 4,
  },
});

export default MessageBubble;
