import { Text } from '../common/AppText';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import type { Character } from '../../types/character';
import type { ChatMessage } from '../../types/chat';
import type { ChatRoomSettings } from '../../types/chatRoomSettings';
import type { UserProfile } from '../../types/user';
import { colors } from '../../theme/colors';
import { Avatar } from '../common/Avatar';
import { CharacterImage } from '../common/CharacterImage';
import { ReplyPendingIndicator } from './ReplyPendingIndicator';
import { CinemaSceneFade } from './CinemaSceneFade';
import { CinemaCharacterPortrait } from './CinemaCharacterPortrait';
import { getCinemaPresentation, CINEMA_EXPRESSIONS } from '../../assets/cinemaCharacters';
import { Icon } from '../common/Icon';
// API 연결 시 삭제 필요: 시작
import { characterImages } from '../../assets/characterImages';
// API 연결 시 삭제 필요: 끝

interface CinemaChatViewProps {
  character: Character;
  user: UserProfile;
  messages: ChatMessage[];
  settings: ChatRoomSettings;
  isLoading: boolean;
  isReplyDelayed?: boolean;
  onPlayAudio: (message: ChatMessage) => void;
  onLongPress: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
}

export const CinemaChatView: React.FC<CinemaChatViewProps> = ({ character, user, messages, settings, isLoading, isReplyDelayed, onPlayAudio, onLongPress, onRetry }) => {
  // Keep a message ID so returning to this view and newly arriving replies show the latest dialogue.
  const latestId = messages[messages.length - 1]?.id;
  const [activeId, setActiveId] = useState(latestId);
  const presentation = getCinemaPresentation(character.id);
  const backgroundSource = settings.backgroundImageUri ? { uri: settings.backgroundImageUri } : presentation?.roomBackground;
  const [expression, setExpression] = useState(0);
  const [showExpressions, setShowExpressions] = useState(false);
  const [sceneWidth, setSceneWidth] = useState(0);
  const [sceneHeight, setSceneHeight] = useState(600);
  useEffect(() => { setExpression(0); setShowExpressions(false); }, [character.id]);
  useEffect(() => { setActiveId(latestId); }, [latestId]);

  const foundIndex = messages.findIndex((message) => message.id === activeId);
  const index = foundIndex >= 0 ? foundIndex : messages.length - 1;
  const message = messages[index];
  const isAi = isLoading || message?.sender !== 'user';
  const canGoBack = index > 0;
  const canGoNext = index >= 0 && index < messages.length - 1;
  const isVoicePending = message?.voiceState === 'generating';
  const hasVoice = isAi && message && message.voiceState !== 'none';
  const compact = sceneHeight < 260;
  const tiny = sceneHeight < 160;

  return (
    <View style={[styles.scene, { backgroundColor: settings.backgroundColor }]} onLayout={(event) => { setSceneHeight(event.nativeEvent.layout.height); setSceneWidth(event.nativeEvent.layout.width); }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {backgroundSource && <Image source={backgroundSource} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        {presentation ? <CinemaCharacterPortrait key={character.id} characterId={character.id} characterName={character.name}
          expression={expression} reactionKey={message?.sender === 'ai' ? message.id : undefined} />
          : <CharacterImage character={character} style={styles.portrait} accessibilityLabel={`${character.name} 시네마 이미지`} />}
        <CinemaSceneFade width={sceneWidth} height={sceneHeight} />
      </View>

      {presentation && !compact && (
        <View style={styles.expressionPanel}>
          <TouchableOpacity onPress={() => setShowExpressions(!showExpressions)}
            style={styles.expressionToggle} accessibilityRole="button"
            accessibilityState={{ expanded: showExpressions }}>
            <Text style={styles.expressionTitle}>표정 · {CINEMA_EXPRESSIONS[expression]} {showExpressions ? '접기' : '표정 선택'}</Text>
          </TouchableOpacity>
          {showExpressions && <View style={styles.expressionOptions}>
            <Text style={styles.expressionNote}>표정 수동 선택 · 미세 대기 동작</Text>
            {CINEMA_EXPRESSIONS.map((label, index) => (
              <TouchableOpacity key={label} onPress={() => setExpression(index)}
                style={[styles.expressionButton, expression === index && [styles.expressionSelected, { backgroundColor: colors.peachPrimary }]]}
                accessibilityRole="button" accessibilityLabel={`${label} 표정`}
                accessibilityState={{ selected: expression === index }}>
                <Text style={styles.expressionLabel}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>}
        </View>
      )}

      <View style={[styles.dialogueWrap, compact && styles.dialogueWrapCompact]}>
        <View style={styles.speaker}>
          <Avatar
            size={compact ? 30 : 42}
            // API 연결 시 복원: imageUrl={isAi ? character.profileImageUrl : user.avatarImageUri}
            // API 연결 시 삭제 필요: 시작
            imageSource={isAi ? characterImages[character.id] : undefined}
            // API 연결 시 삭제 필요: 끝
            imageUrl={isAi ? undefined : user.avatarImageUri}
            textColor={isAi ? character.themeColor : colors.textPrimary}
            isUserPlaceholder={!isAi}
            backgroundColor={colors.avatarPlaceholder}
            name={isAi ? character.name : user.name}
          />
          <Text style={styles.speakerName}>{isAi ? character.name : user.name}</Text>
        </View>
        <View style={[styles.dialogueCard, !isAi && styles.userDialogueCard, compact && styles.dialogueCardCompact]}>
          <ScrollView
            key={message?.id || 'empty'}
            style={{ maxHeight: compact ? Math.max(24, sceneHeight - (tiny ? 64 : 120)) : sceneHeight * 0.3 }}
            contentContainerStyle={styles.dialogueContent}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
          >
            {isLoading ? <ReplyPendingIndicator characterName={character.name} delayed={isReplyDelayed} /> : <Pressable onLongPress={() => message && onLongPress(message)} delayLongPress={350} accessibilityLabel="시네마 대사">
              <Text style={styles.dialogueText} accessibilityLiveRegion="polite">
                {message?.text || '대화를 시작해 보세요.'}
              </Text>
            </Pressable>}
          </ScrollView>
          {message?.status === 'failed' && (
            <TouchableOpacity style={styles.retry} onPress={() => onRetry(message)} accessibilityRole="button" accessibilityLabel="메시지 재전송">
              <Icon name="refresh" color={colors.error} size={15} />
              <Text style={styles.retryText}>전송 실패 · 다시 보내기</Text>
            </TouchableOpacity>
          )}
          {!tiny && <View style={styles.controls}>
            {/* 정책 확정 전 임시 숨김. 확정 후 주석을 해제합니다.
{hasVoice ? (
              <TouchableOpacity
                style={styles.audioButton}
                onPress={() => onPlayAudio(message)}
                disabled={isVoicePending}
                accessibilityRole="button"
                accessibilityLabel="시네마 대사 음성 듣기"
              >
                {isVoicePending ? <ActivityIndicator size="small" color={colors.peachPrimary} /> : <Icon name={message.voiceState === 'failed' ? 'volume-mute' : 'volume'} size={18} color={colors.peachPrimary} />}
                <Text style={styles.audioText}>
                  {isVoicePending ? '음성 준비 중' : message.voiceState === 'failed' ? '음성 다시 시도' : `음성 듣기${message.audioDurationSec ? ` (${message.audioDurationSec}초)` : ''}`}
                </Text>
              </TouchableOpacity>
            ) : <View style={styles.controlsSpacer} />}
            */}
            <View style={styles.paging}>
              <TouchableOpacity
                style={styles.previous}
                disabled={!canGoBack}
                onPress={() => setActiveId(messages[index - 1].id)}
                accessibilityRole="button"
                accessibilityLabel="이전 대사"
                accessibilityState={{ disabled: !canGoBack }}
              >
                <Icon name="back" size={20} color={canGoBack ? colors.textSecondary : colors.textDisabled} />
              </TouchableOpacity>
              <Text style={styles.pageNumber}>{messages.length ? index + 1 : 0}/{messages.length}</Text>
              <TouchableOpacity
                style={[styles.next, !canGoNext && styles.nextDisabled]}
                disabled={!canGoNext}
                onPress={() => setActiveId(messages[index + 1].id)}
                accessibilityRole="button"
                accessibilityLabel="다음 대사"
                accessibilityState={{ disabled: !canGoNext }}
              >
                <Icon name="play" size={19} color={colors.white} />
              </TouchableOpacity>
            </View>
          </View>}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  expressionPanel: { position: 'absolute', top: 12, left: 12, right: 12, zIndex: 2, alignItems: 'flex-start' },
  expressionToggle: { minHeight: 44, justifyContent: 'center', backgroundColor: 'rgba(28, 20, 48, 0.85)', borderRadius: 18, paddingHorizontal: 14 },
  expressionTitle: { color: '#fff', fontSize: 12, fontWeight: '600' },
  expressionOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: 'rgba(28, 20, 48, 0.9)', borderRadius: 16, padding: 10, marginTop: 6, maxWidth: '100%' },
  expressionNote: { width: '100%', color: '#e8dff6', fontSize: 12, paddingBottom: 4 },
  expressionButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: '#9e8cb7' },
  expressionSelected: { backgroundColor: '#69528c', borderColor: '#fff' },
  expressionLabel: { color: '#fff', fontSize: 13 },
  scene: { flex: 1, minHeight: 0, justifyContent: 'flex-end', overflow: 'hidden' },
  portrait: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  dialogueWrap: { marginHorizontal: 12, marginBottom: 14, paddingTop: 22 },
  dialogueWrapCompact: { marginBottom: 6, paddingTop: 16 },
  speaker: {
    position: 'absolute', zIndex: 1, top: 0, left: 18, flexDirection: 'row', alignItems: 'center',
    borderRadius: 24, backgroundColor: colors.peachPrimary, paddingRight: 20, gap: 10,
    borderWidth: 1.5, borderColor: colors.white,
  },
  speakerName: { color: colors.white, fontSize: 16, fontWeight: '700', maxWidth: 140 },
  dialogueCard: { backgroundColor: colors.surfaceGlass, borderRadius: 26, borderWidth: 1.5, borderColor: colors.white, paddingHorizontal: 18, paddingTop: 32, paddingBottom: 18 },
  userDialogueCard: { borderWidth: 0, borderColor: 'transparent' },
  dialogueCardCompact: { paddingTop: 18, paddingBottom: 6 },
  dialogueContent: { paddingBottom: 8 },
  dialogueText: { color: colors.textPrimary, fontSize: 18, lineHeight: 29, letterSpacing: -0.3 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 8 },
  controlsSpacer: { flex: 1 },
  audioButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, minHeight: 36, borderWidth: 1, borderColor: colors.peachBorder, backgroundColor: colors.peachLight, borderRadius: 20 },
  audioText: { color: colors.peachPrimary, fontSize: 12, fontWeight: '600' },
  paging: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 'auto' },
  previous: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  pageNumber: { fontSize: 10, color: colors.textSecondary, minWidth: 24, textAlign: 'center' },
  next: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.peachPrimary },
  nextDisabled: { backgroundColor: colors.peachBorder },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  retryText: { color: colors.error, fontSize: 12 },
});
