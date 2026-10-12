import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { OutfitType } from '../../types/character';
import { useApp } from '../../state/AppContext';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { Icon } from '../../components/common/Icon';

export const CharacterProfileScreen: React.FC = () => {
  const { characters } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: string }>();

  const characterId = route.params?.characterId || 'komi';
  const character = characters.find((c) => c.id === characterId) || characters[0];

  const [selectedOutfit, setSelectedOutfit] = useState<OutfitType>('profile');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const outfitTabs: { key: OutfitType; label: string }[] = [
    { key: 'profile', label: '프로필' },
    { key: 'default', label: '기본 의상' },
    { key: 'stage', label: '무대 의상' },
  ];

  const handlePlayVoiceSample = () => {
    setIsPlayingAudio(true);
    setTimeout(() => {
      setIsPlayingAudio(false);
      alert(`${character.name}의 음성 샘플 재생이 완료되었습니다. (FastAPI TTS 및 S3 mp3 연결 준비 슬롯)`);
    }, 2000);
  };

  const handleStartChat = () => {
    navigation.navigate('ChatRoom', { characterId: character.id });
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title={character.name}
        onBack={() => navigation.goBack()}
        rightActions={[
          {
            icon: 'chat',
            onPress: handleStartChat,
            accessibilityLabel: '채팅방 바로가기',
          },
        ]}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 의상 팩 & 아바타 영역 */}
        <View style={[styles.avatarBackdrop, { backgroundColor: character.avatarBg }]}>
          <View style={styles.avatarContainer}>
            <Avatar
              size={110}
              name={character.name}
              imageUrl={
                selectedOutfit === 'profile'
                  ? character.outfits.profile
                  : selectedOutfit === 'default'
                  ? character.outfits.defaultOutfit
                  : character.outfits.stageOutfit
              }
              backgroundColor="#FFFFFF"
              textColor={character.themeColor}
            />
          </View>

          <View style={styles.nameHeader}>
            <Text style={styles.charName}>{character.name}</Text>
            <Text style={styles.charEnglish}>{character.englishName}</Text>
            <View style={[styles.rolePill, { borderColor: character.themeColor }]}>
              <Text style={[styles.roleText, { color: character.themeColor }]}>
                {character.role}
              </Text>
            </View>
          </View>

          {/* 의상 슬롯 전환 탭 */}
          <View style={styles.outfitSwitchBar}>
            {outfitTabs.map((tab) => {
              const isSelected = selectedOutfit === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.outfitTab,
                    isSelected && [
                      styles.outfitTabSelected,
                      { backgroundColor: '#FFFFFF' },
                    ],
                  ]}
                  onPress={() => setSelectedOutfit(tab.key)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.outfitTabText,
                      isSelected && {
                        color: character.themeColor,
                        fontWeight: fontWeight.bold,
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 상세 소개 영역 */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>캐릭터 소개</Text>
          <Text style={styles.shortBio}>{character.shortBio}</Text>
          <Text style={styles.fullBio}>{character.bio}</Text>

          {/* 목소리 미리듣기 슬롯 */}
          <View style={styles.voiceSection}>
            <View style={styles.voiceInfo}>
              <Icon name="volume" size={18} color={character.themeColor} />
              <Text style={styles.voiceLabel}>목소리 미리듣기</Text>
            </View>
            <TouchableOpacity
              style={[
                styles.voiceBtn,
                { borderColor: character.themeColor, backgroundColor: character.avatarBg },
              ]}
              onPress={handlePlayVoiceSample}
              disabled={isPlayingAudio}
              activeOpacity={0.7}
            >
              <Text style={[styles.voiceBtnText, { color: character.themeColor }]}>
                {isPlayingAudio ? '재생 중... 🎶' : '음성 샘플 재생 ▶'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* 시스템 아키텍처 연동 안내 슬롯 */}
          <View style={styles.architectureStub}>
            <View style={styles.stubHeader}>
              <Icon name="sparkles" size={14} color={colors.peachPrimary} />
              <Text style={styles.stubTitle}>AI 페르소나 및 기억 연동 슬롯</Text>
            </View>
            <Text style={styles.stubContent}>
              {character.personaPromptStub}
            </Text>
            <Text style={styles.stubNote}>
              * 실제 배포 시 Spring Boot(/api/chats) 및 내부 FastAPI 가드레일/pgvector 장기 기억 모듈과 연동됩니다.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* 하단 고정 대화 시작하기 버튼 */}
      <View style={styles.bottomBar}>
        <PrimaryButton
          title={`${character.name}와 1:1 대화하기`}
          onPress={handleStartChat}
          icon="chat"
          size="lg"
          style={{ width: '100%', backgroundColor: character.themeColor }}
        />
      </View>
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
    paddingBottom: 90,
  },
  avatarBackdrop: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  avatarContainer: {
    padding: 4,
    borderRadius: 60,
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  nameHeader: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  charName: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  charEnglish: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
    marginTop: 2,
    letterSpacing: 1,
  },
  rolePill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
  roleText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
  },
  outfitSwitchBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 20,
    padding: 3,
    marginTop: spacing.lg,
    width: '90%',
  },
  outfitTab: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 18,
  },
  outfitTabSelected: {
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  outfitTabText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
  infoCard: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  shortBio: {
    fontSize: fontSize.sm,
    color: colors.peachPrimary,
    fontWeight: fontWeight.semibold,
    marginBottom: spacing.sm,
  },
  fullBio: {
    fontSize: fontSize.base,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  voiceSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: 14,
    marginBottom: spacing.lg,
  },
  voiceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voiceLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginLeft: spacing.xs,
  },
  voiceBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  voiceBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  architectureStub: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  stubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  stubTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginLeft: 4,
  },
  stubContent: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  stubNote: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 6,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
});

export default CharacterProfileScreen;
