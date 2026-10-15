import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { CharacterRow } from '../../components/common/CharacterRow';
import { Icon } from '../../components/common/Icon';

export const CharacterListScreen: React.FC = () => {
  const { user, characters } = useApp();
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      {/* 상단 헤더: 목록 + 설정 진입 버튼 */}
      <AppHeader
        title="목록"
        rightActions={[
          {
            icon: 'settings',
            onPress: () => navigation.navigate('Settings'),
            accessibilityLabel: '설정 화면 이동',
          },
        ]}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 사용자 프로필 요약 카드 (참고 이미지 상단) */}
        <TouchableOpacity
          style={styles.userProfileCard}
          onPress={() => navigation.navigate('ProfileEdit')}
          activeOpacity={0.7}
          accessibilityLabel="마이페이지 열기"
        >
          <Avatar
            size={56}
            name={user.name}
            isUserPlaceholder
            imageUrl={user.avatarImageUri}
            backgroundColor={user.avatarPlaceholderColor || '#CBD5E1'}
          />
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userStatus} numberOfLines={1}>
              {user.statusMessage || '상태메시지 미설정'}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* 섹션 구분: 피치걸스 3 */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>피치걸스</Text>
            <Text style={styles.sectionCount}>{characters.length}</Text>
          </View>
        </View>

        {/* 캐릭터 3명 고정 목록 (아야, 코미, 니아) */}
        <View style={styles.characterList}>
          {characters.map((char) => (
            <CharacterRow
              key={char.id}
              character={char}
              onPress={() =>
                navigation.navigate('CharacterProfile', {
                  characterId: char.id,
                })
              }
            />
          ))}
        </View>

        {/* 하단 여백 및 추가 안내 */}
        <View style={styles.footerGuide}>
          <Text style={styles.footerGuideText}>
            피치톡은 피치걸스 멤버 3명과의 공식 1:1 대화만 제공합니다.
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
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  userProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  userInfo: {
    flex: 1,
    marginLeft: spacing.md,
    justifyContent: 'center',
  },
  userName: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  userStatus: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  sectionCount: {
    fontSize: fontSize.sm,
    color: colors.peachPrimary,
    fontWeight: fontWeight.bold,
    marginLeft: 6,
  },
  characterList: {
    marginTop: spacing.xs,
  },
  footerGuide: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  footerGuideText: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

export default CharacterListScreen;
