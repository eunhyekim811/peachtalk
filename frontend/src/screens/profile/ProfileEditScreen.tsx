import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { pickProfileImage } from '../../services/profileImageService';
import type { ProfileImageKind } from '../../services/profileImageService';
import { ApiError } from '../../services/apiClient';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { Icon } from '../../components/common/Icon';

export const ProfileEditScreen: React.FC = () => {
  const { user, updateUserProfile } = useApp();
  const navigation = useNavigation();
  const [name, setName] = useState(user.name);
  const [statusMessage, setStatusMessage] = useState(user.statusMessage);
  const [avatarImageUri, setAvatarImageUri] = useState(user.avatarImageUri || null);
  const [backgroundImageUri, setBackgroundImageUri] = useState(user.backgroundImageUri || null);
  const [isSaving, setIsSaving] = useState(false);
  // 서버가 닉네임을 거부한 경우(가드레일 차단 NICKNAME_NOT_ALLOWED) 닉네임 칸 아래에 따로 보여 준다. S15P31C109-303
  const [nicknameError, setNicknameError] = useState('');

  const handleNameChange = (value: string) => {
    setName(value);
    if (nicknameError) setNicknameError('');
  };

  const choosePhoto = async (kind: ProfileImageKind) => {
    try {
      const uri = await pickProfileImage(kind);
      if (!uri) return;
      if (kind === 'avatar') setAvatarImageUri(uri);
      else setBackgroundImageUri(uri);
    } catch {
      alert('사진을 불러오지 못했습니다. 다시 시도해주세요.');
    }
  };

  const handleSave = async () => {
    if (name.trim().length < 2 || name.trim().length > 12) {
      alert('닉네임은 2~12자로 입력해주세요.');
      return;
    }
    setNicknameError('');
    setIsSaving(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        statusMessage: statusMessage.trim(),
        avatarImageUri,
        backgroundImageUri,
      });
      navigation.goBack();
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'NICKNAME_NOT_ALLOWED') {
        setNicknameError(err.message);
        return;
      }
      alert(err?.message || '프로필 저장에 실패했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardScreen style={styles.container}>
      <AppHeader
        title="프로필 편집"
        onBack={() => navigation.goBack()}
        rightActions={[{
          text: isSaving ? '저장 중' : '저장',
          onPress: handleSave,
          accessibilityLabel: '프로필 저장',
        }]}
      />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={[styles.cover, { backgroundColor: user.avatarBgColor || colors.backgroundTertiary }]}>
          {backgroundImageUri ? (
            <Image source={{ uri: backgroundImageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : null}
          <TouchableOpacity
            style={styles.coverCamera}
            onPress={() => choosePhoto('background')}
            accessibilityRole="button"
            accessibilityLabel="프로필 배경 사진 변경"
          >
            <Icon name="camera" size={23} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.details}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarBorder}>
              <Avatar
                size={132}
                name={name}
                imageUrl={avatarImageUri}
                isUserPlaceholder
                backgroundColor={user.avatarPlaceholderColor || colors.avatarPlaceholder}
              />
            </View>
            <TouchableOpacity
              style={styles.avatarCamera}
              onPress={() => choosePhoto('avatar')}
              accessibilityRole="button"
              accessibilityLabel="프로필 사진 변경"
            >
              <Icon name="camera" size={21} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.fields}>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>닉네임</Text>
              <TextInput
                style={styles.fieldInput}
                value={name}
                onChangeText={handleNameChange}
                placeholder="닉네임을 입력해주세요."
                placeholderTextColor={colors.textMuted}
                maxLength={12}
                accessibilityLabel="닉네임 입력"
              />
              {nicknameError ? (
                <View style={styles.fieldErrorRow}>
                  <Icon name="alert" size={14} color={colors.error} />
                  <Text style={styles.fieldError}>{nicknameError}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>상태 메시지</Text>
              <TextInput
                style={styles.fieldInput}
                value={statusMessage}
                onChangeText={setStatusMessage}
                placeholder="상태 메시지를 입력해주세요."
                placeholderTextColor={colors.textMuted}
                maxLength={60}
                accessibilityLabel="상태 메시지 입력"
              />
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>e-mail 계정</Text>
              <Text style={styles.fieldValue}>{user.email}</Text>
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>생일</Text>
              <TextInput
                style={styles.fieldInput}
                value={user.birthday || ''}
                editable={false}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                accessibilityLabel="가입 시 등록한 생일"
              />
              <Text style={styles.fieldHint}>생일은 가입 시 등록한 정보이며 변경할 수 없습니다.</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: spacing.xxl },
  cover: { height: 220 },
  coverCamera: {
    position: 'absolute', top: 18, right: 18,
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.7)',
  },
  details: {
    marginTop: -20, backgroundColor: colors.background,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    minHeight: 620,
  },
  avatarWrapper: { alignSelf: 'center', marginTop: -70, marginBottom: spacing.md },
  avatarBorder: { padding: 4, borderRadius: 70, backgroundColor: '#FFFFFF' },
  avatarCamera: {
    position: 'absolute', right: 2, bottom: 8,
    width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.peachPrimary, borderWidth: 2, borderColor: colors.background,
  },
  fields: { paddingHorizontal: spacing.xl },
  fieldRow: {
    minHeight: 92, paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  fieldLabel: { color: colors.textMuted, fontSize: fontSize.sm, marginBottom: 10 },
  fieldInput: { color: colors.textPrimary, fontSize: fontSize.base, fontWeight: fontWeight.medium, paddingVertical: 0 },
  fieldValue: { color: colors.textPrimary, fontSize: fontSize.base, fontWeight: fontWeight.medium },
  fieldHint: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: 12 },
  fieldErrorRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  fieldError: { color: colors.error, fontSize: fontSize.xs, marginLeft: 4 },
});

export default ProfileEditScreen;
