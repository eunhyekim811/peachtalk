// 이 페이지는 API 연결 필수 — 그룹 소개·게시글은 기존 정적 콘텐츠이며 멤버 기본 정보만 API로 받는다.
import { Text } from '../../components/common/AppText';
import React, { useState } from 'react';
import { useNavigation as useStackNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CharacterStackParamList } from '../../types/navigation';
import { Image, ImageBackground, Keyboard, Linking, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Avatar } from '../../components/common/Avatar';
import { AppHeader } from '../../components/common/AppHeader';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import { Icon } from '../../components/common/Icon';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
import { showNotice } from '../../state/noticeStore';

const SOCIAL_LINKS = [
  { label: 'YouTube', url: 'https://youtube.com/@peach_girls?si=1sHGXSREb-FbnSJd' },
  { label: 'Instagram', url: 'https://instagram.com/peachgirls.official?cplk=ZWhqeXdpZDNvODJv' },
] as const;

const CHANNEL_TABS = ['artist', 'video', 'media'] as const;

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

// 공식 채널의 공개 영상 목록. 2026-11-09 확인, 영상 목록 API 연동 시 교체한다.
const CHANNEL_VIDEOS = [
  { id: 'szWLX0z7eDk', title: '사랑의 핑크 빔 (Komi Solo) · Official Lyric Video (Minipeach ver.)' },
  { id: 'Fo5tAfZkV6w', title: '사랑의 핑크 빔 (Komi Solo) · Official Lyric Video' },
  { id: '3nzz-mGpaL4', title: '사랑의 핑크 빔 (Komi Solo) · Official Lyric Video Teaser' },
  { id: 'k9VBTycamFY', title: '너에게 닿는 계절 (Niah Solo) · Official Lyric Video (Minipeach ver.)' },
  { id: 'kuFie2hothg', title: '너에게 닿는 계절 (Niah Solo) · Official MV' },
  { id: 'R1v1UiltqjA', title: '너에게 닿는 계절 (Niah Solo) · Official MV Teaser' },
  { id: 'es0rLoZ3Z4I', title: '이름 없는 밤 (Ayaa Solo) · Official Lyric Video' },
  { id: 'eij_uboyVrs', title: '이름 없는 밤 (Ayaa Solo) · Official MV' },
  { id: 'p_Md5uAXZq4', title: '이름 없는 밤 (Ayaa Solo) · Official MV Teaser' },
  { id: '2Vctee7Z07I', title: '기억해 모두, 반짝거릴 내일을 · Official Lyric Video (Minipeach ver.)' },
  { id: 'R0tFd4w6ios', title: '기억해 모두, 반짝거릴 내일을 · Official MV' },
];

const GROUP_PHOTO = require('../../../assets/group/peach-girls.png');
const WELCOME_POST = {
  author: '피치걸스',
  title: '피치톡에 오신 걸 환영해요!',
  body: '우리의 일상이 조금 더 가까워지는 곳, 피치톡에 오신 여러분을 환영해요.\n멤버들과 이야기하고 새로운 소식도 함께 만나보세요. 댓글로 첫인사를 남겨주세요!',
};

export const PeachGirlsScreen: React.FC = () => {
  const { characters, user } = useApp();
  const navigation = useNavigation();
  const characterNavigation = useStackNavigation<NativeStackNavigationProp<CharacterStackParamList>>();
  const [selectedTab, setSelectedTab] = useState<typeof CHANNEL_TABS[number]>('artist');
  // 게시글 API 연동 전 화면 내에서만 사용하는 반응·댓글 상태.
  const [reaction, setReaction] = useState<'like' | 'dislike' | null>(null);
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [comments, setComments] = useState<{ id: number; author: string; avatarImageUri?: string | null; text: string }[]>([]);

  const submitComment = () => {
    const text = commentDraft.trim();
    if (!text) return;
    setComments((previous) => [...previous, {
      id: previous.length + 1, author: user.name || '사용자', avatarImageUri: user.avatarImageUri, text,
    }]);
    setCommentDraft('');
    Keyboard.dismiss();
  };

  const openLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      showNotice('링크를 열 수 없습니다. 잠시 후 다시 시도해주세요.', { kind: 'error' });
    }
  };

  return (
    <KeyboardScreen style={styles.container}>
      <AppHeader title="피치걸스" onBack={() => characterNavigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <ImageBackground
          source={GROUP_PHOTO}
          style={styles.hero}
          imageStyle={styles.heroImage}
          resizeMode="cover"
        >
          <View style={styles.heroShade} />
          <View style={styles.heroText}>
            <Text style={styles.eyebrow}>PEACH GIRLS</Text>
            <Text style={styles.heroTitle}>피치걸스</Text>
          </View>
        </ImageBackground>

        <View style={styles.tabBar} accessibilityRole="tablist">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabTrack}>
            {CHANNEL_TABS.map((tab) => (
              <TouchableOpacity key={tab}
                style={[styles.tab, selectedTab === tab && styles.selectedTab]}
                onPress={() => setSelectedTab(tab)}
                accessibilityRole="tab" accessibilityLabel={tab}
                accessibilityState={{ selected: selectedTab === tab }}>
                <Text style={[styles.tabText, selectedTab === tab && styles.selectedTabText]}>{tab}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {selectedTab === 'artist' && <View style={styles.section}>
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
                  imageUrl={character.profileImageUrl}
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
        </View>}

        {selectedTab === 'video' && <View style={styles.section}>
          <Text style={styles.sectionTitle}>영상</Text>
          {CHANNEL_VIDEOS.map((video) => (
            <TouchableOpacity
              key={video.id}
              style={styles.videoPreview}
              onPress={() => openLink(`https://www.youtube.com/watch?v=${video.id}`)}
              accessibilityRole="link"
              accessibilityLabel={`${video.title} 영상 보기`}
            >
              <View style={styles.thumbnailWrap}>
                <Image source={{ uri: `https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg` }} style={styles.thumbnail} resizeMode="cover" />
                <View style={styles.videoPlatform} pointerEvents="none">
                  <SocialLogo brand="YouTube" />
                </View>
              </View>
              <Text style={styles.videoTitle} numberOfLines={2}>{video.title}</Text>
            </TouchableOpacity>
          ))}
        </View>}

        {selectedTab === 'media' && <View style={styles.section}>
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
          <Text style={[styles.sectionTitle, styles.postsTitle]}>게시글</Text>
          <View style={styles.post}>
            <View style={styles.postHeader}>
              <Avatar size={42} name={WELCOME_POST.author} imageSource={GROUP_PHOTO} />
              <View style={styles.authorDetails}>
                <Text style={styles.authorName}>{WELCOME_POST.author}</Text>
                <Text style={styles.authorLabel}>공식 채널</Text>
              </View>
            </View>
            <Text style={styles.postTitle}>{WELCOME_POST.title}</Text>
            <Text style={styles.postText}>{WELCOME_POST.body}</Text>
            <Image source={GROUP_PHOTO} style={styles.postImage} resizeMode="contain" accessibilityLabel="피치걸스 단체사진" />
            <View style={styles.postActions}>
              <TouchableOpacity style={styles.postAction}
                onPress={() => setReaction((previous) => previous === 'like' ? null : 'like')}
                accessibilityRole="button" accessibilityLabel="좋아요" accessibilityState={{ selected: reaction === 'like' }}>
                <ThumbsUp size={20} color={reaction === 'like' ? colors.peachPrimary : colors.textSecondary} />
                <Text style={[styles.postActionText, reaction === 'like' && styles.selectedAction]}>좋아요 {reaction === 'like' ? 1 : 0}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.postAction}
                onPress={() => setReaction((previous) => previous === 'dislike' ? null : 'dislike')}
                accessibilityRole="button" accessibilityLabel="싫어요" accessibilityState={{ selected: reaction === 'dislike' }}>
                <ThumbsDown size={20} color={reaction === 'dislike' ? colors.peachPrimary : colors.textSecondary} />
                <Text style={[styles.postActionText, reaction === 'dislike' && styles.selectedAction]}>싫어요 {reaction === 'dislike' ? 1 : 0}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.postAction} onPress={() => setCommentsVisible((visible) => !visible)}
                accessibilityRole="button" accessibilityLabel="댓글" accessibilityState={{ expanded: commentsVisible }}>
                <Icon name="chat" size={20} color={commentsVisible ? colors.peachPrimary : colors.textSecondary} />
                <Text style={styles.postActionText}>댓글 {comments.length}</Text>
              </TouchableOpacity>
            </View>
            {commentsVisible && <View style={styles.comments}>
              {comments.length === 0 && <Text style={styles.emptyComments}>첫 번째 인사를 남겨주세요.</Text>}
              {comments.map((comment) => <View key={comment.id} style={styles.comment}>
                <Avatar size={30} name={comment.author} imageUrl={comment.avatarImageUri} isUserPlaceholder />
                <View style={styles.commentBody}>
                  <Text style={styles.commentAuthor}>{comment.author}</Text>
                  <Text preserveEmoji style={styles.commentText}>{comment.text}</Text>
                </View>
              </View>)}
              <View style={styles.commentComposer}>
                <TextInput style={styles.commentInput} value={commentDraft} onChangeText={setCommentDraft}
                  placeholder="댓글을 입력하세요" placeholderTextColor={colors.textMuted} multiline accessibilityLabel="댓글 입력" />
                <TouchableOpacity style={styles.commentSubmit} onPress={submitComment} disabled={!commentDraft.trim()}
                  accessibilityRole="button" accessibilityLabel="댓글 등록" accessibilityState={{ disabled: !commentDraft.trim() }}>
                  <Icon name="send" size={20} color={commentDraft.trim() ? colors.peachPrimary : colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>}
          </View>
        </View>}
      </ScrollView>
    </KeyboardScreen>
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
  tabBar: { flexDirection: 'row', backgroundColor: colors.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  tabTrack: { flexGrow: 1, flexDirection: 'row' },
  tab: { flex: 1, minWidth: 96, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  selectedTab: { borderBottomColor: colors.peachPrimary },
  tabText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  selectedTabText: { color: colors.peachPrimary, fontWeight: '700' },
  section: { paddingHorizontal: 22, paddingTop: 28 },
  sectionTitle: { color: colors.textPrimary, fontSize: 21, fontWeight: '700' },
  description: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 10 },
  members: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 24 },
  member: { alignItems: 'center', minWidth: 86 },
  memberName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 9 },
  memberEnglish: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  allMembersButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 13, marginTop: 22,
  },
  allMembersText: { color: colors.peachPrimary, fontSize: 14, fontWeight: '700', marginRight: 3 },
  socialLinks: { flexDirection: 'row', gap: 10, marginTop: 16 },
  socialButton: {
    flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, borderWidth: 1, borderColor: colors.peachBorder, borderRadius: 12,
  },
  socialText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  videoPreview: { marginTop: 18 },
  thumbnailWrap: { aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.backgroundTertiary },
  thumbnail: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  videoTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '600', lineHeight: 21, marginTop: 10 },
  videoPlatform: { position: 'absolute', bottom: 8, right: 8 },
  postsTitle: { marginTop: 24 },
  post: { marginTop: 14, padding: 16, borderRadius: 18, backgroundColor: colors.card },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorDetails: { flex: 1 },
  authorName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  authorLabel: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  postTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 16 },
  postText: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 10 },
  postImage: { width: '100%', aspectRatio: 1144 / 712, borderRadius: 12, marginTop: 16 },
  postActions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, gap: 8 },
  postAction: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44 },
  postActionText: { color: colors.textSecondary, fontSize: 12 },
  selectedAction: { color: colors.peachPrimary },
  comments: { marginTop: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderLight },
  emptyComments: { color: colors.textMuted, fontSize: 13, marginBottom: 12 },
  comment: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  commentBody: { flex: 1 },
  commentAuthor: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
  commentText: { color: colors.textPrimary, fontSize: 14, lineHeight: 21, marginTop: 4 },
  commentComposer: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, backgroundColor: colors.background },
  commentInput: { flex: 1, minWidth: 0, minHeight: 44, maxHeight: 100, paddingHorizontal: 12, paddingVertical: 10, color: colors.textPrimary, fontSize: 14 },
  commentSubmit: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});

export default PeachGirlsScreen;
