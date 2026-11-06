import { Text } from '../../components/common/AppText';
import React from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { characterMiniImages, characterProfileImageScales } from '../../assets/characterImages';
import { CharacterImage } from '../../components/common/CharacterImage';
import { Icon } from '../../components/common/Icon';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import type { CharacterId } from '../../types/character';
import { colors } from '../../theme/colors';

const PROFILE_STARS = Array.from({ length: 72 }, (_, index) => ({
  x: (index * 127.7 + 19) % 400,
  y: (index * 211.3 + 43) % 900,
  radius: index % 5 === 0 ? 1 : 0.5,
  opacity: 0.12 + (index % 4) * 0.08,
}));

export const CharacterProfileScreen: React.FC = () => {
  const { characters } = useApp();
  const { width } = useWindowDimensions();
  const portraitSize = Math.min(160, Math.max(112, width * 0.34));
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
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 900" preserveAspectRatio="xMidYMid slice"
        pointerEvents="none" accessible={false}>
        <Defs>
          <LinearGradient id="profileBackground" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#05080D" />
            <Stop offset="0.55" stopColor="#121B27" />
            <Stop offset="1" stopColor="#05080D" />
          </LinearGradient>
          <LinearGradient id="profileTint" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={character.themeColor} stopOpacity="0.06" />
            <Stop offset="1" stopColor={character.themeColor} stopOpacity="0.14" />
          </LinearGradient>
        </Defs>
        <Rect width="400" height="900" fill="url(#profileBackground)" />
        <Rect width="400" height="900" fill="url(#profileTint)" />
        {PROFILE_STARS.map((star, index) => <Circle key={index} cx={star.x} cy={star.y}
          r={star.radius} fill={colors.white} opacity={star.opacity} />)}
      </Svg>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="캐릭터 목록으로 돌아가기"
        >
          <Icon name="chevron-down" size={28} color={colors.white} />
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.introduction}>
          <Text style={styles.bio}>{character.shortBio}</Text>
          {!!character.role && <Text style={styles.role}>{character.role}</Text>}
        </View>
        <View style={styles.profile}>
          <CharacterImage character={character} resizeMode="cover"
            imageScale={characterProfileImageScales[contentCode] ?? 1}
            style={[styles.portrait, { width: portraitSize, height: portraitSize, borderRadius: portraitSize / 2 }]}
            accessibilityLabel={`${character.name} 프로필 사진`} />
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
        <View style={styles.bottomSpace} />
      </ScrollView>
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05080D' },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  introduction: { flexGrow: 1, minHeight: 130, paddingVertical: 24, alignItems: 'center', justifyContent: 'center', gap: 10 },
  portrait: { backgroundColor: colors.backgroundTertiary },
  header: {
    paddingTop: 8, paddingHorizontal: 16,
  },
  headerButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  nameRow: { alignItems: 'center', gap: 4, marginTop: 18 },
  channelPreview: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', minHeight: 60, marginTop: 18 },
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
    color: colors.white,
    fontSize: 28,
    fontWeight: '700',
  },
  englishName: {
    color: '#C7CBD2',
    fontSize: 15,
    fontWeight: '600',
  },
  bio: {
    color: colors.white,
    fontSize: 18,
    lineHeight: 28,
    textAlign: 'center',
  },
  role: { color: '#C7CBD2', fontSize: 14, lineHeight: 22, textAlign: 'center' },
  bottomSpace: { flexGrow: 0.45, minHeight: 24 },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
  },
  actionButton: {
    flex: 1,
    minHeight: 62,
    borderRadius: 10,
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
