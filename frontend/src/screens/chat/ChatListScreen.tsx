import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { chatService } from '../../services/chatService';
import { ChatMessage } from '../../types/chat';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { ChatListItem } from '../../components/common/ChatListItem';

export const ChatListScreen: React.FC = () => {
  const { characters, markCharacterRead, chatRoomSettings, hiddenChatIds } = useApp();
  const navigation = useNavigation();

  const [lastMessages, setLastMessages] = useState<Record<string, ChatMessage>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadLatestMessages = async () => {
    const results: Record<string, ChatMessage> = {};
    for (const char of characters) {
      const msgs = await chatService.getMessages(char.id);
      if (msgs.length > 0) {
        results[char.id] = msgs[msgs.length - 1];
      }
    }
    setLastMessages(results);
  };

  useEffect(() => {
    loadLatestMessages();
  }, [characters]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadLatestMessages();
    setIsRefreshing(false);
  };

  const handleOpenChat = (charId: any) => {
    markCharacterRead(charId);
    navigation.navigate('ChatRoom', { characterId: charId });
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="채팅"
        rightActions={[
          {
            icon: 'settings',
            onPress: () => navigation.navigate('Settings'),
            accessibilityLabel: '설정 바로가기',
          },
        ]}
      />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.peachPrimary}
          />
        }
      >
        <View style={styles.listContainer}>
          {characters.filter((char) => !hiddenChatIds.includes(char.id)).map((char) => (
            <ChatListItem
              key={char.id}
              character={char}
              roomName={chatRoomSettings[char.id].roomName}
              lastMessage={lastMessages[char.id]}
              unreadCount={char.unreadCount}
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
