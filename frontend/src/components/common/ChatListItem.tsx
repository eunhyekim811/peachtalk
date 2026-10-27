import { Text } from './AppText';
import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Character } from '../../types/character';
import { ChatMessage } from '../../types/chat';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Avatar } from './Avatar';
// API 연결 시 삭제 필요: 시작
import { characterImages } from '../../assets/characterImages';
// API 연결 시 삭제 필요: 끝

interface ChatListItemProps {
  character: Character;
  roomName?: string;
  lastMessage?: ChatMessage;
  unreadCount?: number;
  onPress: () => void;
  onProfilePress: () => void;
}

const formatChatTime = (isoString?: string): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const period = hours < 12 ? '오전' : '오후';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${period} ${displayHours}:${minutes}`;
};

export const ChatListItem: React.FC<ChatListItemProps> = ({
  character,
  roomName,
  lastMessage,
  unreadCount = 0,
  onPress,
  onProfilePress,
}) => {
  const previewText = lastMessage?.text || character.initialMessage;
  const timeText = lastMessage?.createdAt
    ? formatChatTime(lastMessage.createdAt)
    : '오늘';

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={onProfilePress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${character.name} 프로필 보기`}
      >
        <Avatar
          size={60}
          name={character.name}
          // API 연결 시 복원: imageUrl={character.profileImageUrl}
          // API 연결 시 삭제 필요: 시작
          imageSource={characterImages[character.id]}
          // API 연결 시 삭제 필요: 끝
          backgroundColor={colors.backgroundTertiary}
          textColor={character.themeColor}
        />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.contentContainer}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${character.name} 대화방 열기`}
      >
        <View style={styles.topRow}>
          <Text style={[styles.characterName, { color: character.themeColor }]} numberOfLines={1}>{roomName || character.name}</Text>
          <Text style={styles.timeText}>{timeText}</Text>
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.previewText} numberOfLines={1}>
            {previewText}
          </Text>
          {unreadCount > 0 && (
            <View style={styles.unreadPill}>
              <Text style={styles.unreadText}>{unreadCount}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 108,
    paddingVertical: spacing.xl + 2,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  contentContainer: {
    flex: 1,
    marginLeft: spacing.lg,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  characterName: {
    flex: 1,
    marginRight: spacing.sm,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  timeText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  unreadPill: {
    backgroundColor: colors.peachPrimary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default ChatListItem;
