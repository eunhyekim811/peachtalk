import { Text } from '../../components/common/AppText';
import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { chatService } from '../../services/chatService';
import type { CharacterId } from '../../types/character';
import { ChatMessage } from '../../types/chat';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { ChatListItem } from '../../components/common/ChatListItem';

export const ChatListScreen: React.FC = () => {
  const { characters, chatRoomSettings, hiddenChatIds } = useApp();
  const navigation = useNavigation();

  const [lastMessages, setLastMessages] = useState<Record<string, ChatMessage>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const loadLatestMessages = async () => {
    const sessions = await chatService.getChats();
    setLastMessages(Object.fromEntries(sessions.filter(({ lastMessage }) => lastMessage).map((session) => [session.characterId, session.lastMessage!])));
    setUnreadCounts(Object.fromEntries(sessions.map((session) => [session.characterId, session.unreadCount])));
  };

  useFocusEffect(useCallback(() => {
    let active = true;
    chatService.getChats().then((sessions) => {
      if (active) {
        setLastMessages(Object.fromEntries(sessions.filter(({ lastMessage }) => lastMessage).map((session) => [session.characterId, session.lastMessage!])));
        setUnreadCounts(Object.fromEntries(sessions.map((session) => [session.characterId, session.unreadCount])));
        setLoadError(null);
      }
    }).catch(() => {
      if (active) setLoadError('대화 목록을 불러오지 못했어요. 아래로 당겨 다시 시도해주세요.');
    });
    return () => { active = false; };
  }, [characters]));

  const onRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadLatestMessages();
      setLoadError(null);
    } catch {
      setLoadError('대화 목록을 불러오지 못했어요. 아래로 당겨 다시 시도해주세요.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenChat = (charId: CharacterId) => {
    navigation.navigate('ChatRoom', { characterId: charId });
  };

  return (
    <View style={styles.container}>
      <AppHeader title="채팅" />

      <ScrollView
        style={styles.scrollView}
        alwaysBounceVertical
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.peachPrimary}
          />
        }
      >
        {loadError && <Text style={styles.errorText} accessibilityRole="alert">{loadError}</Text>}
        <View style={styles.listContainer}>
          {characters.filter((char) => !hiddenChatIds.includes(char.id)).map((char) => (
            <ChatListItem
              key={char.id}
              character={char}
              roomName={chatRoomSettings[char.id].roomName}
              lastMessage={lastMessages[char.id]}
              unreadCount={unreadCounts[char.id] || 0}
              onPress={() => handleOpenChat(char.id)}
              onProfilePress={() => navigation.navigate('CharacterProfile', { characterId: char.id })}
            />
          ))}
        </View>

        <View style={styles.infoFooter}>
          <Text style={styles.infoFooterText}>
            나간 대화방은 캐릭터 프로필에서 다시 열 수 있습니다.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  listContainer: {
    backgroundColor: colors.background,
  },
  errorText: { padding: spacing.lg, color: colors.error, fontSize: fontSize.sm },
  infoFooter: {
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  infoFooterText: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
});

export default ChatListScreen;
