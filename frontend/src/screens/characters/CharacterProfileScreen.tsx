import { Text } from '../../components/common/AppText';
import React from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { characterMiniImages, characterProfileImageScales } from '../../assets/characterImages';
import { CharacterImage } from '../../components/common/CharacterImage';
import { Icon } from '../../components/common/Icon';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import type { CharacterId } from '../../types/character';
import { colors } from '../../theme/colors';

export const CharacterProfileScreen: React.FC = () => {
  const { characters } = useApp();
  const { width } = useWindowDimensions();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  // 이 페이지는 API 연결 필수 — 기본 프로필은 API, 미니 이미지 API가 없어 로컬 이미지를 유지한다.
  const contentCode = character.code || character.id;
  const miniUrl = character.miniImageUrl || character.profileImageUrl;
  const localMini = Object.prototype.hasOwnProperty.call(characterMiniImages, contentCode) ? characterMiniImages[contentCode] : undefined;
  const miniImage = localMini || (miniUrl ? { uri: miniUrl } : undefined);
  const openOfficialChannel = () => navigation.navigate('MainTabs', {
    screen: 'CharactersTab',
    params: { screen: 'PeachGirls', initial: false },
  }, { pop: true });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <CharacterImage character={character} resizeMode="contain" imageScale={characterProfileImageScales[character.code || character.id] ?? 1} style={[styles.portrait, { height: width / 0.88 }]} accessibilityLabel={`${character.name} 프로필 사진`} />
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="캐릭터 목록으로 돌아가기"
          >
            <Icon name="chevron-down" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.profile}>
          <View style={[styles.profileHeading, width < 360 && styles.profileHeadingCompact]}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{character.name}</Text>
              <Text style={styles.englishName}>{character.englishName}</Text>
            </View>
            <TouchableOpacity
              style={styles.channelPreview}
              onPress={() => navigation.navigate('CharacterChannel', { characterId: character.id })}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`${character.name} 미니 캐릭터와 말풍선으로 소개 보기`}
              accessibilityHint={`${character.name}의 소개 페이지로 이동합니다`}
            >
              <View style={styles.speechBubble}>
                <Text style={styles.speechText}>{character.channelPreviewText || '새로운 소식\n보러 와요!'}</Text>
                <View style={styles.speechTail} />
              </View>
              <View style={styles.miniFrame}>
                {miniImage ? (
                  <Image source={miniImage} style={styles.miniCharacter} resizeMode="contain" accessibilityLabel={`${character.name} 미니 캐릭터`} />
                ) : (
                  <CharacterImage character={character} style={styles.miniCharacter} />
                )}
              </View>
            </TouchableOpacity>
          </View>
          <Text style={styles.bio}>{character.shortBio}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.channelButton]}
            onPress={openOfficialChannel}
            accessibilityRole="button"
            accessibilityLabel={`${character.name} 프로필에서 피치걸스 공식 채널 바로가기`}
          >
            <Text style={styles.actionText}>채널 바로가기</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.chatButton]}
            onPress={() => navigation.navigate('ChatRoom', { characterId: character.id })}
            accessibilityRole="button"
            accessibilityLabel={`${character.name}와 1:1 대화하기`}
          >
            <Text style={styles.actionText}>1:1 대화하기</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingBottom: 16 },
  portrait: { width: '100%', flexGrow: 1, backgroundColor: colors.backgroundTertiary },
  header: {
    position: 'absolute', top: 12, left: 16,
  },
  headerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceGlass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 24,
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
  },
  profileHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  profileHeadingCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  nameRow: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  channelPreview: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-end', minHeight: 60 },
  speechBubble: {
    borderWidth: 1.5, borderColor: colors.peachPrimary, backgroundColor: colors.card,
    borderRadius: 22, paddingHorizontal: 12, paddingVertical: 8,
  },
  speechText: { fontSize: 12, lineHeight: 16, color: colors.peachPrimary, fontWeight: '700', textAlign: 'center' },
  speechTail: {
    position: 'absolute', right: -5, top: '50%', width: 8, height: 8,
    backgroundColor: colors.card, borderTopWidth: 1.5, borderRightWidth: 1.5,
    borderColor: colors.peachPrimary, transform: [{ rotate: '45deg' }],
  },
  miniFrame: {
    width: 58, height: 58, borderRadius: 29, backgroundColor: colors.peachLight,
    borderWidth: 1, borderColor: colors.peachBorder, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  miniCharacter: { width: 54, height: 54 },
  name: {
    color: colors.textPrimary,
    fontSize: 32,
    fontWeight: '700',
  },
  englishName: {
    color: colors.textSecondary,
    fontSize: 20,
    fontWeight: '600',
  },
  bio: {
    marginTop: 12,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  actionButton: {
    flex: 1,
    minHeight: 62,
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelButton: {
    backgroundColor: colors.charcoalCard,
  },
  chatButton: {
    backgroundColor: colors.peachPrimary,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});

export default CharacterProfileScreen;
