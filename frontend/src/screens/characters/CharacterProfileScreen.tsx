import { Text } from '../../components/common/AppText';
import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { CharacterImage } from '../../components/common/CharacterImage';
import { Icon } from '../../components/common/Icon';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import type { CharacterId } from '../../types/character';
import { colors } from '../../theme/colors';

export const CharacterProfileScreen: React.FC = () => {
  const { characters } = useApp();
  const { width } = useWindowDimensions();
  const portraitSize = Math.min(160, Math.max(112, width * 0.34));
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  const openOfficialChannel = () => navigation.navigate('MainTabs', {
    screen: 'CharactersTab',
    params: { screen: 'PeachGirls', initial: false },
  }, { pop: true });

  return (
    <View style={styles.container}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none"
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <CharacterImage character={character} resizeMode="cover" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.backgroundShade]} />
      </View>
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
        <View style={styles.topSpace} />
        <View style={styles.profile}>
          <TouchableOpacity
            onPress={() => navigation.navigate('CharacterChannel', { characterId: character.id })}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${character.name} 소개 보기`}
            accessibilityHint={`${character.name}의 소개 페이지로 이동합니다`}
          >
            <CharacterImage character={character} resizeMode="cover"
              style={[styles.portrait, { width: portraitSize, height: portraitSize, borderRadius: portraitSize / 2 }]}
              accessibilityLabel={`${character.name} 프로필 사진`} />
          </TouchableOpacity>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{character.name}</Text>
            <Text style={styles.bio}>{character.shortBio}</Text>
            {!!character.role && <Text style={styles.role}>{character.role}</Text>}
          </View>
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
  backgroundShade: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  topSpace: { flexGrow: 1, minHeight: 96 },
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
  nameRow: { alignItems: 'center', gap: 8, marginTop: 18, width: '100%' },
  name: {
    color: colors.white,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  bio: {
    color: colors.white,
    fontSize: 14,
    lineHeight: 21,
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
