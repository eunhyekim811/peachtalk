import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Platform,
  Image,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import { ErrorState, LoadingState } from '../../components/common/FeedbackStates';
import { ChatMessage } from '../../types/chat';
import { useApp } from '../../state/AppContext';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { chatService } from '../../services/chatService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { MessageBubble } from '../../components/common/MessageBubble';
import { SlideDownNotice } from '../../components/common/SlideDownNotice';
import { ChatInput } from '../../components/common/ChatInput';
import { ReportModal } from '../../components/common/ReportModal';
import { ActionSheet, ActionSheetOption } from '../../components/common/ActionSheet';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Avatar } from '../../components/common/Avatar';
import { characterImages } from '../../assets/characterImages';
import { PopupMenu } from '../../components/common/PopupMenu';
import { CinemaChatView } from '../../components/chat/CinemaChatView';
import { ChatSearchModal } from '../../components/chat/ChatSearchModal';

// A route change starts a separate screen state, so a delayed response from the
// previous character cannot replace this room's messages.
export const ChatRoomScreen: React.FC = () => {
  const route = useRoute<{ characterId: string }>();
  return <ChatRoomContent key={route.params?.characterId} />;
};

const ChatRoomContent: React.FC = () => {
  const { characters, user, chatRoomSettings, reopenChatRoom } = useApp();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const route = useRoute<{ characterId: string }>();

  const characterId = route.params?.characterId;
  const character = characters.find((c) => c.id === characterId) || characters[0];
  const roomSettings = chatRoomSettings[character.id];

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const sendLock = useRef(false);
  const [showSendNotice, setShowSendNotice] = useState(false);
  const [viewMode, setViewMode] = useState<'chat' | 'cinema'>('chat');
  const isCinema = viewMode === 'cinema';

  // 모달 및 시트 상태
  const [selectedMessageForAction, setSelectedMessageForAction] = useState<ChatMessage | null>(null);
  const [isActionSheetVisible, setIsActionSheetVisible] = useState(false);
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [isResetConfirmVisible, setIsResetConfirmVisible] = useState(false);
  const [isRoomMenuVisible, setIsRoomMenuVisible] = useState(false);
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const flatListRef = useRef<FlatList>(null);
  const headerRef = useRef<View>(null);
  const [menuTop, setMenuTop] = useState(64);
  const searchScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSearch = useRef<{ id: string; attempts: number } | null>(null);
  const refreshLock = useRef(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const scrollToSearchResult = () => {
    if (!pendingSearch.current) return;
    const index = messages.findIndex((message) => message.id === pendingSearch.current?.id);
    if (index >= 0) flatListRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.45 });
  };

  useEffect(() => {
    if (!isCinema && !isSearchVisible && highlightedMessageId) {
      searchScrollTimer.current = setTimeout(scrollToSearchResult, 120);
    }
    return () => {
      if (searchScrollTimer.current) clearTimeout(searchScrollTimer.current);
    };
  }, [viewMode, highlightedMessageId, messages, isSearchVisible]);

  const selectSearchResult = (message: ChatMessage) => {
    pendingSearch.current = { id: message.id, attempts: 0 };
    setHighlightedMessageId(message.id);
    setIsSearchVisible(false);
    setViewMode('chat');
  };

  const openRoomMenu = () => {
    Keyboard.dismiss();
    if (headerRef.current) {
      headerRef.current.measureInWindow((_x, y, _width, height) => {
        setMenuTop(y + height + 4);
        setIsRoomMenuVisible(true);
      });
    } else {
      setIsRoomMenuVisible(true);
    }
  };

  // 메시지 로드
  const loadMessages = async () => {
    const list = await chatService.getMessages(character.id);
    setMessages(list);
  };

  // 목록 조회 실패는 이미 성공한 전송을 실패로 바꾸지 않는다.
  const refreshMessages = async () => {
    if (refreshLock.current) return;
    refreshLock.current = true;
    setIsRefreshing(true);
    try {
      await loadMessages();
      setRefreshError(null);
    } catch {
      setRefreshError('최신 대화를 불러오지 못했어요.');
    } finally {
      refreshLock.current = false;
      setIsRefreshing(false);
    }
  };

  const retryRefresh = () => {
    if (!sendLock.current) void refreshMessages();
  };

  const showSentReply = (clientMessageId: string, reply: ChatMessage) => {
    setMessages((previous) => {
      const sent = previous.map((message) => message.id === clientMessageId
        ? { ...message, status: 'sent' as const } : message);
      return sent.some((message) => message.id === reply.id) ? sent : [...sent, reply];
    });
  };

  const reloadHistory = async () => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      await loadMessages();
    } catch {
      setHistoryError('대화를 불러오지 못했어요. 다시 시도해주세요.');
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    reopenChatRoom(character.id);
    setMessages([]);
    setIsHistoryLoading(true);
    setHistoryError(null);
    chatService.getMessages(character.id).then((list) => {
      if (active) setMessages(list);
    }).catch(() => {
      if (active) setHistoryError('대화를 불러오지 못했어요. 다시 시도해주세요.');
    }).finally(() => {
      if (active) setIsHistoryLoading(false);
    });
    return () => { active = false; };
  }, [character.id]);

  // 메시지 전송
  const sendAcceptedMessage = async (text: string) => {
    setSendError(null);
    const clientMessageId = `msg-user-${Date.now()}`;
    pendingSearch.current = null;
    setHighlightedMessageId(null);
    setIsLoading(true);
    setMessages((previous) => [...previous, {
      id: clientMessageId, characterId: character.id, sender: 'user', text,
      createdAt: new Date().toISOString(), status: 'sending', voiceState: 'none',
    }]);

    try {
      const reply = await chatService.sendMessage({
        characterId: character.id,
        text,
        clientMessageId,
      });
      showSentReply(clientMessageId, reply);
      await refreshMessages();
      // 스크롤 최하단 이동
      setTimeout(() => {
        if (!pendingSearch.current) flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch {
      setMessages((previous) => previous.map((message) =>
        message.id === clientMessageId ? { ...message, status: 'failed' } : message));
      setSendError('메시지를 보내지 못했어요. 말풍선 옆 재시도를 눌러주세요.');
    } finally {
      sendLock.current = false;
      setIsLoading(false);
    }
  };

  // state 반영을 기다리지 않고 첫 클릭에서 잠근다. 후속 입력은 큐에 넣지 않는다.
  const handleSendMessage = (text: string): boolean => {
    if (sendLock.current) { setShowSendNotice(true); return false; }
    if (isHistoryLoading || historyError || refreshLock.current || !text.trim()) return false;
    sendLock.current = true;
    void sendAcceptedMessage(text);
    return true;
  };

  // 재전송 핸들러
  const handleRetry = async (failedMsg: ChatMessage) => {
    if (sendLock.current) { setShowSendNotice(true); return; }
    if (refreshLock.current) return;
    sendLock.current = true;
    setIsLoading(true);
    setSendError(null);
    setMessages((previous) => previous.map((message) =>
      message.id === failedMsg.id ? { ...message, status: 'sending' } : message));
    try {
      const reply = await chatService.retryMessage(character.id, failedMsg.id);
      showSentReply(failedMsg.id, reply);
      await refreshMessages();
    } catch (err: any) {
      setMessages((previous) => previous.map((message) =>
        message.id === failedMsg.id ? { ...message, status: 'failed' } : message));
      setSendError(err?.message || '재전송에 실패했습니다. 다시 시도해주세요.');
    } finally {
      sendLock.current = false;
      setIsLoading(false);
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
          /* 음성 기능 정책 확정 전 임시 숨김
          {
            key: 'audio',
            label: '캐릭터 음성으로 듣기',
            icon: 'volume' as const,
            onPress: () => {
              if (selectedMessageForAction) handlePlayAudio(selectedMessageForAction);
            },
          },
          */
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
      key: 'view-mode',
      label: isCinema ? '채팅 버전으로 전환' : '시네마 버전으로 전환',
      icon: isCinema ? 'chat' : 'film',
      onPress: () => setViewMode(isCinema ? 'chat' : 'cinema'),
    },
    {
      key: 'settings',
      label: '채팅방 설정',
      icon: 'settings',
      onPress: () => navigation.navigate('ChatRoomSettings', { characterId: character.id }),
    },
    {
      key: 'memory',
      label: '기억 목록 및 관리',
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
    <KeyboardScreen
      style={styles.container}
    >
      <View ref={headerRef} collapsable={false}>
        <AppHeader
        title={roomSettings.roomName}
        subtitle="● 대화 중"
        subtitleColor={colors.peachPrimary}
        leading={isCinema ? undefined : <Avatar size={42} imageSource={characterImages[character.id]} name={character.name} />}
        backgroundColor={colors.backgroundSecondary}
        onBack={() => navigation.goBack()}
        rightActions={[
          ...(isCinema ? [{
            icon: 'history' as const,
            text: width < 420 ? undefined : '이전 대화',
            onPress: () => setViewMode('chat'),
            accessibilityLabel: '이전 대화를 채팅 버전에서 보기',
            color: colors.textSecondary,
          }] : []),
          {
            icon: 'search',
            onPress: () => setIsSearchVisible(true),
            accessibilityLabel: '대화 검색',
          },
          {
            icon: 'more-vertical',
            onPress: openRoomMenu,
            accessibilityLabel: '채팅방 메뉴',
          },
        ]}
      />
      </View>

      {isHistoryLoading ? <LoadingState message="대화를 불러오고 있어요…" /> : historyError ? (
        <ErrorState message={historyError} onRetry={reloadHistory} />
      ) : isCinema ? (
        <CinemaChatView
          key={`cinema-${character.id}`}
          character={character}
          user={user}
          messages={messages}
          settings={roomSettings}
          isLoading={isLoading}
          onPlayAudio={handlePlayAudio}
          onLongPress={handleLongPressMessage}
          onRetry={handleRetry}
        />
      ) : (
        <View style={[styles.messageArea, { backgroundColor: roomSettings.backgroundColor }]}>
        {roomSettings.backgroundImageUri ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Image
              source={{ uri: roomSettings.backgroundImageUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          </View>
        ) : null}
        {/* 대화 메시지 목록 FlatList */}
        <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View>
          {(index === 0 || new Date(messages[index - 1].createdAt).toDateString() !== new Date(item.createdAt).toDateString()) && (
            <View style={styles.dateHeader}><View style={styles.datePill}>
              <Text style={styles.dateText}>{new Date(item.createdAt).toLocaleDateString('ko-KR', {
                year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
              })}</Text>
            </View></View>
          )}
          <MessageBubble
            message={item}
            character={character}
            onLongPress={handleLongPressMessage}
            onRetry={handleRetry}
            onPlayAudio={handlePlayAudio}
            onProfilePress={() => navigation.navigate('CharacterProfile', { characterId: character.id })}
            isHighlighted={item.id === highlightedMessageId}
          />
          </View>
        )}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={<Text style={styles.emptyText}>첫 메시지를 보내 대화를 시작해보세요.</Text>}
        ListFooterComponent={isLoading ? <Text style={styles.typingText}>{character.name}가 입력하고 있어요…</Text> : null}
        onLayout={() => {
          // 키보드로 보이는 높이가 줄어도 마지막 메시지가 입력창 위에 오게 한다.
          if (!pendingSearch.current && !highlightedMessageId) {
            flatListRef.current?.scrollToEnd({ animated: false });
          }
        }}
        onContentSizeChange={() => {
          if (pendingSearch.current) scrollToSearchResult();
          else if (!highlightedMessageId) flatListRef.current?.scrollToEnd({ animated: false });
        }}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          const request = pendingSearch.current;
          if (!request || request.attempts >= 4) return;
          request.attempts += 1;
          flatListRef.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          if (searchScrollTimer.current) clearTimeout(searchScrollTimer.current);
          searchScrollTimer.current = setTimeout(scrollToSearchResult, 150);
        }}
        />
      </View>
      )}

      {refreshError && (
        <View style={styles.refreshNotice}>
          <Text style={styles.refreshText} accessibilityRole="alert">{refreshError}</Text>
          <TouchableOpacity
            onPress={retryRefresh}
            disabled={isRefreshing || isLoading}
            accessibilityRole="button"
            accessibilityLabel="다시 불러오기"
            accessibilityState={{ disabled: isRefreshing || isLoading, busy: isRefreshing }}
            style={styles.refreshButton}
          >
            <Text style={styles.refreshButtonText}>{isRefreshing ? '불러오는 중…' : '다시 불러오기'}</Text>
          </TouchableOpacity>
        </View>
      )}
      {sendError && <Text style={styles.sendError} accessibilityRole="alert">{sendError}</Text>}
      {/* 둥근 Capsule 형태의 입력창 */}
      <ChatInput
        onSend={handleSendMessage}
        isLoading={isLoading}
        disabled={isHistoryLoading || !!historyError || isRefreshing}
        onSendBlocked={() => setShowSendNotice(true)}
        remainingQuota={30}
      />

      <SlideDownNotice
        visible={showSendNotice}
        onHidden={() => setShowSendNotice(false)}
        message="잠시 후에 이용해주세요."
      />

      <ChatSearchModal
        key={`search-${character.id}`}
        visible={isSearchVisible}
        roomName={roomSettings.roomName}
        characterName={character.name}
        userName={user.name}
        messages={messages}
        onSelect={selectSearchResult}
        onClose={() => setIsSearchVisible(false)}
      />

      {/* 메시지 롱프레스 옵션 시트 */}
      <ActionSheet
        visible={isActionSheetVisible}
        title="메시지 메뉴"
        subtitle={selectedMessageForAction?.text}
        options={actionSheetOptions}
        onClose={() => setIsActionSheetVisible(false)}
      />

      {/* 헤더 바로 아래 오른쪽에 표시되는 작은 더보기 메뉴 */}
      <PopupMenu
        visible={isRoomMenuVisible}
        top={menuTop}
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
          pendingSearch.current = null;
          setHighlightedMessageId(null);
          loadMessages();
          setIsResetConfirmVisible(false);
        }}
        onCancel={() => setIsResetConfirmVisible(false)}
      />
    </KeyboardScreen>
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
    backgroundColor: colors.surfaceGlass,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 18,
  },
  dateText: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
  listContent: {
    paddingVertical: spacing.sm,
  },
  emptyText: { padding: spacing.xxl, textAlign: 'center', color: colors.textSecondary },
  refreshNotice: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
    paddingHorizontal: spacing.lg, backgroundColor: colors.backgroundSecondary },
  refreshText: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  refreshButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  refreshButtonText: { color: colors.peachPrimary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  sendError: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, color: colors.error, backgroundColor: colors.backgroundSecondary, fontSize: fontSize.xs },
  typingText: { padding: spacing.lg, color: colors.textSecondary, fontSize: fontSize.xs },
});

export default ChatRoomScreen;
