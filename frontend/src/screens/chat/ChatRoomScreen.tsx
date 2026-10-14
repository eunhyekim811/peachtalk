import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { ChatMessage } from '../../types/chat';
import { useApp } from '../../state/AppContext';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { chatService } from '../../services/chatService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { MessageBubble } from '../../components/common/MessageBubble';
import { ChatInput } from '../../components/common/ChatInput';
import { ReportModal } from '../../components/common/ReportModal';
import { ActionSheet, ActionSheetOption } from '../../components/common/ActionSheet';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

export const ChatRoomScreen: React.FC = () => {
  const { characters, chatRoomSettings, reopenChatRoom } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: string }>();

  const characterId = (route.params?.characterId as any) || 'komi';
  const character = characters.find((c) => c.id === characterId) || characters[0];
  const roomSettings = chatRoomSettings[character.id];

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 모달 및 시트 상태
  const [selectedMessageForAction, setSelectedMessageForAction] = useState<ChatMessage | null>(null);
  const [isActionSheetVisible, setIsActionSheetVisible] = useState(false);
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [isResetConfirmVisible, setIsResetConfirmVisible] = useState(false);
  const [isRoomMenuVisible, setIsRoomMenuVisible] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // 메시지 로드
  const loadMessages = async () => {
    const list = await chatService.getMessages(character.id);
    setMessages(list);
  };

  useEffect(() => {
    reopenChatRoom(character.id);
    loadMessages();
  }, [character.id]);

  // 메시지 전송
  const handleSendMessage = async (text: string) => {
    const clientMessageId = `msg-user-${Date.now()}`;
    setIsLoading(true);

    try {
      await chatService.sendMessage({
        characterId: character.id,
        text,
        clientMessageId,
      });
      await loadMessages();
      // 스크롤 최하단 이동
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (err: any) {
      await loadMessages();
    } finally {
      setIsLoading(false);
    }
  };

  // 재전송 핸들러
  const handleRetry = async (failedMsg: ChatMessage) => {
    try {
      await chatService.retryMessage(character.id, failedMsg.id);
      await loadMessages();
    } catch (err: any) {
      alert(err?.message || '재전송에 실패했습니다.');
    }
  };

  // 메시지 롱프레스 액션 시트 열기
  const handleLongPressMessage = (msg: ChatMessage) => {
    setSelectedMessageForAction(msg);
    setIsActionSheetVisible(true);
  };

  // 음성 듣기 요청
  const handlePlayAudio = async (msg: ChatMessage) => {
    const res = await chatService.requestAudioUrl(character.id, msg.id);
    if (res.state === 'ready') {
      alert(`[음성 재생] "${msg.text}"\n(FastAPI TTS 및 S3 mp3 연결 슬롯 - 재생 준비 완료)`);
    } else {
      alert('음성 파일 생성 또는 로딩에 실패했습니다. (Dev Scenario: 실패)');
    }
  };

  // 액션 시트 메뉴 옵션
  const actionSheetOptions: ActionSheetOption[] = [
    {
      key: 'copy',
      label: '텍스트 복사',
      icon: 'file-text',
      onPress: () => {
        if (selectedMessageForAction) {
          alert(`클립보드에 복사되었습니다:\n"${selectedMessageForAction.text}"`);
        }
      },
    },
    ...(selectedMessageForAction?.sender === 'ai'
      ? [
          {
            key: 'audio',
            label: '캐릭터 음성으로 듣기',
            icon: 'volume' as const,
            onPress: () => {
              if (selectedMessageForAction) handlePlayAudio(selectedMessageForAction);
            },
          },
          {
            key: 'report',
            label: '메시지 신고하기',
            icon: 'shield-alert' as const,
            isDestructive: true,
            onPress: () => {
              setIsReportModalVisible(true);
            },
          },
        ]
      : []),
  ];

  // 상단 우측 메뉴 옵션
  const roomMenuOptions: ActionSheetOption[] = [
    {
      key: 'settings',
      label: '채팅방 설정',
      icon: 'settings',
      onPress: () => navigation.navigate('ChatRoomSettings', { characterId: character.id }),
    },
    {
      key: 'profile',
      label: `${character.name} 프로필 보기`,
      icon: 'user',
      onPress: () => navigation.navigate('CharacterProfile', { characterId: character.id }),
    },
    {
      key: 'memory',
      label: '기억 목록 및 관리 (팀원 연동용)',
      icon: 'sparkles',
      onPress: () =>
        alert(
          '💡 [Spring Boot / PostgreSQL pgvector 연동 예정]\n캐릭터가 기억하고 있는 팬의 관심사/대화 히스토리를 정정 및 삭제하는 모듈 진입점입니다.'
        ),
    },
    {
      key: 'reset',
      label: '대화 내역 초기화',
      icon: 'refresh',
      isDestructive: true,
      onPress: () => setIsResetConfirmVisible(true),
    },
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <AppHeader
        title={roomSettings.roomName}
        onBack={() => navigation.goBack()}
        rightActions={[
          {
            icon: 'settings',
            onPress: () => navigation.navigate('ChatRoomSettings', { characterId: character.id }),
            accessibilityLabel: '채팅방 설정',
          },
          {
            icon: 'menu',
            onPress: () => setIsRoomMenuVisible(true),
            accessibilityLabel: '채팅방 메뉴',
          },
        ]}
      />

      <View style={[styles.messageArea, { backgroundColor: roomSettings.backgroundColor }]}>
        {roomSettings.backgroundImageUri ? (
          <Image
            source={{ uri: roomSettings.backgroundImageUri }}
            style={StyleSheet.absoluteFillObject}
            resizeMode="cover"
            pointerEvents="none"
          />
        ) : null}
        {/* 날짜 구분선 */}
        <View style={styles.dateHeader}>
          <View style={styles.datePill}>
            <Text style={styles.dateText}>2026년 10월 12일 월요일</Text>
          </View>
        </View>

        {/* 대화 메시지 목록 FlatList */}
        <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            character={character}
            onLongPress={handleLongPressMessage}
            onRetry={handleRetry}
            onPlayAudio={handlePlayAudio}
            onProfilePress={() => navigation.navigate('CharacterProfile', { characterId: character.id })}
          />
        )}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />
      </View>

      {/* 둥근 Capsule 형태의 입력창 */}
      <ChatInput
        onSend={handleSendMessage}
        isLoading={isLoading}
        remainingQuota={30}
      />

      {/* 메시지 롱프레스 옵션 시트 */}
      <ActionSheet
        visible={isActionSheetVisible}
        title="메시지 메뉴"
        subtitle={selectedMessageForAction?.text}
        options={actionSheetOptions}
        onClose={() => setIsActionSheetVisible(false)}
      />

      {/* 상단 햄버거 채팅방 메뉴 시트 */}
      <ActionSheet
        visible={isRoomMenuVisible}
        title={`${character.name} 대화방 메뉴`}
        options={roomMenuOptions}
        onClose={() => setIsRoomMenuVisible(false)}
      />

      {/* 메시지 신고 모달 */}
      <ReportModal
        visible={isReportModalVisible}
        message={selectedMessageForAction}
        character={character}
        onClose={() => setIsReportModalVisible(false)}
        onReportSuccess={(msg) => alert(msg)}
      />

      {/* 대화 초기화 확인 다이얼로그 */}
      <ConfirmDialog
        visible={isResetConfirmVisible}
        title="대화 내역 초기화"
        message={`${character.name}와의 모든 대화 내역을 초기 Mock 상태로 복원하시겠습니까?`}
        confirmText="초기화"
        isDestructive
        onConfirm={() => {
          chatService.resetChat(character.id);
          loadMessages();
          setIsResetConfirmVisible(false);
        }}
        onCancel={() => setIsResetConfirmVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  messageArea: { flex: 1 },
  dateHeader: {
    alignItems: 'center',
    marginVertical: spacing.sm,
  },
  datePill: {
    backgroundColor: colors.backgroundSecondary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dateText: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
  listContent: {
    paddingVertical: spacing.sm,
  },
});

export default ChatRoomScreen;
