// 이 페이지는 API 연결 필수 — 기본 정보는 캐릭터 API, 상세 소개·갤러리는 기존 로컬 콘텐츠를 유지한다.
import { Text } from '../../components/common/AppText';
import React, { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Megaphone } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CharacterImage } from '../../components/common/CharacterImage';
import { Icon } from '../../components/common/Icon';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import type { CharacterId, CharacterIntroductionSection } from '../../types/character';
import { colors } from '../../theme/colors';
import { MOCK_CHARACTER_INTRODUCTIONS } from '../../mocks/characterIntroductions';
import { getCharacterGallery } from '../../assets/characterGallery';

export const CharacterChannelScreen: React.FC = () => {
  const { characters } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId);
  const [photoChoice, setPhotoChoice] = useState({ characterId: '', id: '' });
  const [sectionChoice, setSectionChoice] = useState({ characterId: '', id: '' });
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const [scrollHeight, setScrollHeight] = useState(0);
  const [tabBarHeight, setTabBarHeight] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const tabsTop = useRef(0);
  const compact = width < 350 || fontScale > 1.3;

  if (!character) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.emptyBack} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="돌아가기">
          <Icon name="back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.emptyText}>캐릭터 정보를 찾을 수 없습니다.</Text>
      </View>
    );
  }

  const contentCode = character.code || character.id;
  const localIntroduction = Object.prototype.hasOwnProperty.call(MOCK_CHARACTER_INTRODUCTIONS, contentCode)
    ? MOCK_CHARACTER_INTRODUCTIONS[contentCode] : undefined;
  const introduction = character.introduction || localIntroduction;
  const localPhotos = getCharacterGallery(contentCode);
  const photos = localPhotos.length ? localPhotos
    : character.profileImageUrl ? [{ id: 'profile', label: '대표', source: { uri: character.profileImageUrl } }] : [];
  const photo = photos.find((item) => photoChoice.characterId === character.id && item.id === photoChoice.id) || photos[0];
  const photoKey = photo ? `${character.id}:${photo.id}` : '';
  const photoSize = photo ? Image.resolveAssetSource(photo.source) : undefined;
  const photoAspectRatio = photoSize && photoSize.width > 0 && photoSize.height > 0 ? photoSize.width / photoSize.height : 3 / 4;
  const sections: CharacterIntroductionSection[] = introduction?.sections?.length ? introduction.sections : [
    {
      id: 'introduction', title: '소개',
      paragraphs: [introduction?.description || character.bio],
      facts: introduction?.details || [],
    },
    {
      id: 'profile', title: '프로필', paragraphs: [],
      facts: [
        { label: '이름', value: character.name },
        { label: '영문 이름', value: character.englishName },
        { label: '포지션', value: character.role },
      ],
    },
  ];
  const section = sections.find((item) => sectionChoice.characterId === character.id && item.id === sectionChoice.id) || sections[0];
  const markPhotoFailed = (key: string) => setFailedPhotos((previous) => previous.includes(key) ? previous : [...previous, key]);
  const openOfficialChannel = () => navigation.navigate('MainTabs', {
    screen: 'CharactersTab',
    params: { screen: 'PeachGirls', initial: false },
  }, { pop: true });

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scroll}
        onLayout={({ nativeEvent }) => setScrollHeight(nativeEvent.layout.height)}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[2]}
      >
        <View style={[styles.gallery, { aspectRatio: photoAspectRatio }]}>
          {photo && !failedPhotos.includes(photoKey) ? (
            <Image
              key={photoKey}
              source={photo.source}
              style={styles.mainPhoto}
              resizeMode="contain"
              fadeDuration={120}
              onError={() => markPhotoFailed(photoKey)}
              accessibilityLabel={`${character.name} ${photo.label} 사진`}
            />
          ) : (
            <CharacterImage character={character} style={styles.mainPhoto} resizeMode="contain" accessibilityLabel={`${character.name} 대표 사진`} />
          )}
          <Svg width="100%" height={200} viewBox="0 0 100 100" preserveAspectRatio="none" style={styles.photoFade} pointerEvents="none" accessible={false}>
            <Defs>
              <LinearGradient id="characterGalleryFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.background} stopOpacity="0" />
                <Stop offset="0.35" stopColor={colors.background} stopOpacity="0.2" />
                <Stop offset="0.75" stopColor={colors.background} stopOpacity="0.9" />
                <Stop offset="1" stopColor={colors.background} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100" height="100" fill="url(#characterGalleryFade)" />
          </Svg>
          <View style={styles.photoHeader}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="캐릭터 프로필로 돌아가기"
            >
              <Icon name="back" size={25} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <View style={styles.thumbnailStrip}>
            {photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnailTrack} accessibilityLabel="캐릭터 사진 선택">
                {photos.map((item) => {
                  const selected = item.id === photo?.id;
                  const key = `${character.id}:${item.id}`;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.thumbnailButton}
                      onPress={() => setPhotoChoice({ characterId: character.id, id: item.id })}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`${character.name} ${item.label} 사진 보기`}
                      accessibilityState={{ selected }}
                    >
                      <View style={[styles.thumbnailFrame, selected && styles.thumbnailSelected]}>
                        {failedPhotos.includes(key) ? (
                          <Icon name="image" size={24} color={colors.textMuted} />
                        ) : (
                          <Image source={item.source} style={styles.thumbnailImage} resizeMode="cover" accessible={false} onError={() => markPhotoFailed(key)} />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>

        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={styles.name} accessibilityRole="header">{character.name}</Text>
            <Text style={styles.englishName}>{character.englishName}</Text>
          </View>
          <Text style={styles.headline}>{introduction?.headline || character.shortBio}</Text>
          {!!introduction?.tags.length && (
            <View style={styles.tags}>
              {introduction.tags.map((tag, index) => <Text key={`${index}-${tag}`} style={styles.tag}>#{tag}</Text>)}
            </View>
          )}
        </View>

        <View
          style={styles.tabBar}
          onLayout={({ nativeEvent }) => {
            tabsTop.current = nativeEvent.layout.y;
            setTabBarHeight(nativeEvent.layout.height);
          }}
          accessibilityRole="tablist"
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabTrack}>
            {sections.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.tab, item.id === section.id && styles.tabSelected]}
                onPress={() => {
                  setSectionChoice({ characterId: character.id, id: item.id });
                  scroll.current?.scrollTo({ y: tabsTop.current, animated: true });
                }}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityLabel={item.title}
                accessibilityState={{ selected: item.id === section.id }}
              >
                <Text style={[styles.tabText, item.id === section.id && styles.tabTextSelected]}>{item.title}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.section, { minHeight: Math.max(260, scrollHeight - tabBarHeight) }]} key={`${character.id}:${section.id}`}>
          {section.id === sections[0].id && !!introduction?.quote && (
            <View style={styles.quoteBox}>
              <Text style={styles.quoteMark} accessible={false}>“</Text>
              <Text style={styles.quote}>{introduction.quote}</Text>
              <Text style={styles.quoteMark} accessible={false}>”</Text>
            </View>
          )}
          {!!section.tags?.length && (
            <View style={styles.sectionTags}>
              {section.tags.map((tag, index) => (
                <View key={`${index}-${tag}`} style={styles.sectionTag}>
                  <Text style={styles.sectionTagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
          {section.paragraphs.map((paragraph, index) => <Text key={index} style={styles.paragraph}>{paragraph}</Text>)}
          {!!section.facts.length && (
            <View style={styles.facts}>
              {section.facts.map(({ label, value }, index) => (
                <View key={`${index}-${label}`} style={[styles.factRow, compact && styles.factRowCompact]}>
                  <Text style={styles.factLabel}>{label}</Text>
                  <Text style={[styles.factValue, compact && styles.factValueCompact]}>{value}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.officialButton} onPress={openOfficialChannel} accessibilityRole="button" accessibilityLabel="피치걸스 공식 채널 열기">
          <Megaphone size={24} color={colors.peachPrimary} strokeWidth={1.8} />
          <Text style={styles.officialButtonText}>공식 채널</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.chatButton}
          onPress={() => navigation.navigate('ChatRoom', { characterId: character.id })}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${character.name}와 대화 시작`}
        >
          <Icon name="chat" size={20} color={colors.white} />
          <Text style={styles.chatButtonText}>대화 시작하기</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', paddingBottom: 32 },
  gallery: { width: '100%', backgroundColor: colors.backgroundTertiary, overflow: 'hidden' },
  mainPhoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  photoFade: { position: 'absolute', left: 0, right: 0, bottom: -1 },
  photoHeader: { position: 'absolute', top: 12, left: 16 },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceGlass, alignItems: 'center', justifyContent: 'center' },
  thumbnailStrip: { position: 'absolute', bottom: 18, left: 0, right: 0 },
  thumbnailTrack: { paddingHorizontal: 18, gap: 8 },
  thumbnailButton: { width: 44, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  thumbnailFrame: { width: 44, height: 52, borderRadius: 7, borderWidth: 1.5, borderColor: colors.borderLight, overflow: 'hidden', backgroundColor: colors.backgroundSecondary, alignItems: 'center', justifyContent: 'center' },
  thumbnailSelected: { borderColor: colors.peachPrimary },
  thumbnailImage: { width: '100%', height: '100%', borderRadius: 5 },
  identity: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  name: { color: colors.textPrimary, fontSize: 30, fontWeight: '800' },
  englishName: { color: colors.textSecondary, fontSize: 15, fontWeight: '600', letterSpacing: 1.5 },
  headline: { color: colors.textPrimary, fontSize: 16, lineHeight: 25, marginTop: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 6, marginTop: 14 },
  tag: { color: colors.textSecondary, fontSize: 13, lineHeight: 21 },
  tabBar: { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  tabTrack: { paddingHorizontal: 20, gap: 24 },
  tab: { minHeight: 50, justifyContent: 'center', paddingHorizontal: 2, paddingVertical: 13, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabSelected: { borderBottomColor: colors.peachPrimary },
  tabText: { color: colors.textSecondary, fontSize: 15, fontWeight: '600' },
  tabTextSelected: { color: colors.textPrimary, fontWeight: '700' },
  section: { paddingHorizontal: 22, paddingTop: 14, minHeight: 260 },
  sectionTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  sectionTag: { maxWidth: '100%', borderRadius: 9, borderWidth: 1, borderColor: colors.peachBorder, backgroundColor: colors.peachLight, paddingHorizontal: 12, paddingVertical: 8 },
  sectionTagText: { color: colors.textPrimary, fontSize: 14, lineHeight: 21 },
  quoteBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.peachLight, borderRadius: 16, padding: 18, marginBottom: 12 },
  quoteMark: { width: 24, textAlign: 'center', color: colors.peachPrimary, fontSize: 34, lineHeight: 34, fontWeight: '700' },
  quote: { flex: 1, textAlign: 'center', color: colors.textPrimary, fontSize: 17, lineHeight: 27, fontWeight: '600' },
  paragraph: { color: colors.textPrimary, fontSize: 15, lineHeight: 25, marginBottom: 10 },
  facts: { marginTop: 0 },
  factRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: 16, rowGap: 6, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  factRowCompact: { flexDirection: 'column' },
  factLabel: { width: 88, color: colors.textSecondary, fontSize: 14, lineHeight: 25 },
  factValue: { flex: 1, color: colors.textPrimary, fontSize: 15, lineHeight: 25 },
  factValueCompact: { flex: 0, alignSelf: 'stretch' },
  footer: { width: '100%', maxWidth: 700, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.borderLight, backgroundColor: colors.background },
  officialButton: { width: 62, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 5 },
  officialButtonText: { color: colors.textSecondary, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  chatButton: { flex: 1, minHeight: 54, borderRadius: 14, backgroundColor: colors.peachPrimary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 9 },
  chatButtonText: { color: colors.white, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  emptyBack: { width: 48, height: 48, margin: 12, justifyContent: 'center', alignItems: 'center' },
  emptyText: { padding: 24, color: colors.textSecondary, fontSize: 16 },
});

export default CharacterChannelScreen;
