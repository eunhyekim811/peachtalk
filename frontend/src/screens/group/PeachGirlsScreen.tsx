import { Text } from '../../components/common/AppText';
import React, { useState } from 'react';
import { useNavigation as useStackNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CharacterStackParamList } from '../../types/navigation';
import { Image, ImageBackground, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Avatar } from '../../components/common/Avatar';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
// API 연결 시 삭제 필요: 시작
import { characterImages } from '../../assets/characterImages';
// API 연결 시 삭제 필요: 끝

const SOCIAL_LINKS = [
  { label: 'YouTube', url: 'https://youtube.com/@peach_girls?si=1sHGXSREb-FbnSJd' },
  { label: 'Instagram', url: 'https://instagram.com/peachgirls.official?cplk=ZWhqeXdpZDNvODJv' },
] as const;

const SocialLogo: React.FC<{ brand: 'YouTube' | 'Instagram' }> = ({ brand }) => {
  if (brand === 'YouTube') {
    return (
      <Svg width={25} height={25} viewBox="0 0 24 24">
        <Path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z" fill="#FF0033" />
        <Path d="M9.545 8.432v7.136L15.818 12z" fill="#FFFFFF" />
      </Svg>
    );
  }
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24" fill="none">
      <Rect x={2} y={2} width={20} height={20} rx={5} stroke={colors.peachPrimary} strokeWidth={2.3} />
      <Circle cx={12} cy={12} r={4.2} stroke={colors.peachPrimary} strokeWidth={2.3} />
      <Circle cx={18} cy={6} r={1.3} fill={colors.peachPrimary} />
    </Svg>
  );
};

const FEATURED_VIDEO = {
  title: 'Peach Girls 피치걸스 ‘사랑의 핑크 빔 (Komi Solo)’ Official Lyric Video (Minipeach ver.)',
  thumbnail: 'https://i.ytimg.com/vi/szWLX0z7eDk/maxresdefault.jpg',
  url: 'https://www.youtube.com/watch?v=szWLX0z7eDk',
};

const POSTS = [
  {
    id: 'hello',
    title: '피치걸스의 첫 인사',
    preview: '아야, 코미, 니아가 여러분을 기다리고 있어요.',
    body: '피치톡에서 피치걸스 세 멤버의 프로필을 만나고, 마음에 드는 멤버와 1:1 대화를 시작해 보세요.',
  },
  {
    id: 'meet',
    title: '오늘은 누구와 이야기할까요?',
    preview: '세 멤버의 서로 다른 매력을 알아보세요.',
    body: '멤버 사진을 누르면 각자의 소개 화면으로 이동합니다. 프로필에서 바로 채팅을 시작할 수 있어요.',
  },
];

export const PeachGirlsScreen: React.FC = () => {
  const { characters } = useApp();
  const navigation = useNavigation();
  const characterNavigation = useStackNavigation<NativeStackNavigationProp<CharacterStackParamList>>();
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  const openLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      alert('링크를 열 수 없습니다. 잠시 후 다시 시도해주세요.');
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="피치걸스" onBack={() => characterNavigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ImageBackground
          source={require('../../../assets/group/peach-girls.png')}
          style={styles.hero}
          imageStyle={styles.heroImage}
          resizeMode="cover"
        >
          <View style={styles.heroShade} />
          <View style={styles.heroText}>
            <Text style={styles.eyebrow}>PEACH GIRLS</Text>
            <Text style={styles.heroTitle}>피치걸스</Text>
            <Text style={styles.heroSubtitle}>아야 · 코미 · 니아</Text>
          </View>
        </ImageBackground>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>피치걸스를 소개합니다</Text>
          <Text style={styles.description}>
            서로 다른 매력을 가진 세 멤버와 피치톡에서 이야기해 보세요. 멤버를 선택하면 프로필과 1:1 채팅으로 이어집니다.
          </Text>
          <View style={styles.members}>
            {characters.map((character) => (
              <TouchableOpacity
                key={character.id}
                style={styles.member}
                onPress={() => navigation.navigate('CharacterProfile', { characterId: character.id })}
                accessibilityRole="button"
                accessibilityLabel={`${character.name} 프로필 보기`}
              >
                <Avatar
                  size={72}
                  name={character.name}
                  // API 연결 시 복원: imageUrl={character.profileImageUrl}
                  // API 연결 시 삭제 필요: 시작
                  imageSource={characterImages[character.id]}
                  // API 연결 시 삭제 필요: 끝
                  textColor={character.themeColor}
                />
                <Text style={[styles.memberName, { color: character.themeColor }]}>{character.name}</Text>
                <Text style={styles.memberEnglish}>{character.englishName}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={styles.allMembersButton}
            onPress={() => characterNavigation.popTo('CharacterList')}
            accessibilityRole="button"
          >
            <Text style={styles.allMembersText}>멤버 목록 보기</Text>
            <Icon name="chevron-right" size={18} color={colors.peachPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>피치걸스 채널</Text>
          <View style={styles.socialLinks}>
            {SOCIAL_LINKS.map((link) => (
              <TouchableOpacity
                key={link.label}
                style={styles.socialButton}
                onPress={() => openLink(link.url)}
                accessibilityRole="link"
                accessibilityLabel={`${link.label} 열기`}
              >
                <Text style={styles.socialText}>{link.label}</Text>
                <SocialLogo brand={link.label} />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={styles.videoPreview}
            onPress={() => openLink(FEATURED_VIDEO.url)}
            accessibilityRole="link"
            accessibilityLabel={`${FEATURED_VIDEO.title} 영상 보기`}
          >
            <View style={styles.thumbnailWrap}>
              <Image source={{ uri: FEATURED_VIDEO.thumbnail }} style={styles.thumbnail} resizeMode="cover" />
            </View>
            <Text style={styles.videoTitle} numberOfLines={2}>{FEATURED_VIDEO.title}</Text>
            <Text style={styles.videoHint}>YouTube에서 영상 보기</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>게시글</Text>
          <Text style={styles.mockLabel}>목업 게시글 · 실제 채널과 연동 전</Text>
          {POSTS.map((post) => {
            const expanded = expandedPostId === post.id;
            return (
              <TouchableOpacity
                key={post.id}
                style={styles.post}
                onPress={() => setExpandedPostId(expanded ? null : post.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
              >
                <View style={styles.postHeader}>
                  <Text style={styles.postTitle}>{post.title}</Text>
                  <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
                </View>
                <Text style={styles.postText}>{expanded ? post.body : post.preview}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 36 },
  hero: { height: 300, justifyContent: 'flex-end', backgroundColor: '#22242A' },
  heroImage: { width: '100%' },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.28)' },
  heroText: { paddingHorizontal: 24, paddingBottom: 26 },
  eyebrow: { color: '#FFD2DA', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  heroTitle: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', marginTop: 4 },
  heroSubtitle: { color: '#FFFFFF', fontSize: 15, marginTop: 6 },
  section: { paddingHorizontal: 22, paddingTop: 28 },
  sectionTitle: { color: colors.textPrimary, fontSize: 21, fontWeight: '700' },
  description: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 10 },
  members: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 24 },
  member: { alignItems: 'center', minWidth: 86 },
  memberName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 9 },
  memberEnglish: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  allMembersButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 13, marginTop: 22, borderWidth: 1,
    borderColor: colors.peachBorder, borderRadius: 12,
  },
  allMembersText: { color: colors.peachPrimary, fontSize: 14, fontWeight: '700', marginRight: 3 },
  socialLinks: { flexDirection: 'row', gap: 10, marginTop: 16 },
  socialButton: {
    flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, borderWidth: 1, borderColor: colors.peachBorder, borderRadius: 12,
  },
  socialText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  videoPreview: { marginTop: 18 },
  thumbnailWrap: { aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#1E2024' },
  thumbnail: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  videoTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600', lineHeight: 21, marginTop: 10 },
  videoHint: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  mockLabel: { color: colors.textMuted, fontSize: 12, marginTop: 5, marginBottom: 12 },
  post: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderLight, paddingVertical: 17 },
  postHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  postTitle: { flex: 1, color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  postText: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, marginTop: 8 },
});

export default PeachGirlsScreen;
