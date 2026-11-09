import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import { Image as RemoteImage } from 'expo-image';
import {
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
import { showNotice } from '../../state/noticeStore';
import { useAuthImageSource } from '../../state/useAuthImageSource';
import type { RemoteImageSource } from '../../services/authImage';
import { FieldError } from '../../components/common/FieldError';
import { AUTH_LIMITS, validateNickname } from '../../utils/authValidation';

export const ProfileEditScreen: React.FC = () => {
  const { user, updateUserProfile } = useApp();
  const navigation = useNavigation();
  const [name, setName] = useState(user.name);
  const [statusMessage, setStatusMessage] = useState(user.statusMessage);
  const [avatarImageUri, setAvatarImageUri] = useState(user.avatarImageUri || null);
  const [backgroundImageUri, setBackgroundImageUri] = useState(user.backgroundImageUri || null);
  // 서버 배경 이미지면 로그인 토큰이 붙는다. 새로 고른 기기 사진(file://)은 그대로 (S15P31C109-319)
  const backgroundSource = useAuthImageSource(backgroundImageUri);
  // 불러오지 못하면 기본 배경색을 보여 준다. 토큰이 재발급되면 다시 시도한다
  const [failedBackground, setFailedBackground] = useState<RemoteImageSource>();
  const [isSaving, setIsSaving] = useState(false);
  // 닉네임 칸을 한 번이라도 고친 뒤부터 규칙 오류를 보여 준다 (S15P31C109-300)
  const [nameTouched, setNameTouched] = useState(false);
  // 서버가 닉네임을 거부한 경우 닉네임 칸 아래에 보여 준다. 닉네임을 다시 고치면 지운다
  // NICKNAME_ALREADY_EXISTS(중복), NICKNAME_NOT_ALLOWED(가드레일 차단, 303)
  const [nicknameServerError, setNicknameServerError] = useState('');

  const nicknameRuleError = validateNickname(name);
  const nicknameError = (nameTouched && nicknameRuleError) || nicknameServerError;

  const handleNameChange = (value: string) => {
    setName(value);
    setNameTouched(true);
    setNicknameServerError('');
  };

  const choosePhoto = async (kind: ProfileImageKind) => {
    try {
      const uri = await pickProfileImage(kind);
      if (!uri) return;
      if (kind === 'avatar') setAvatarImageUri(uri);
      else setBackgroundImageUri(uri);
    } catch {
      showNotice('사진을 불러오지 못했습니다. 다시 시도해주세요.', { kind: 'error' });
    }
  };

  const handleSave = async () => {
    // 저장 버튼은 닉네임이 맞을 때만 켜지지만, 혹시 눌리면 닉네임 오류를 보여 주고 멈춘다
    if (isSaving) return;
    if (nicknameRuleError) {
      setNameTouched(true);
      return;
    }
    setNicknameServerError('');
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
      if (err instanceof ApiError && (err.code === 'NICKNAME_ALREADY_EXISTS' || err.code === 'NICKNAME_NOT_ALLOWED')) {
        setNicknameServerError(err.message);
        return;
      }
      showNotice(err?.message || '프로필 저장에 실패했습니다.', { kind: 'error' });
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
          disabled: isSaving || !!nicknameRuleError,
          accessibilityLabel: '프로필 저장',
        }]}
      />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={[styles.cover, { backgroundColor: user.avatarBgColor || colors.backgroundTertiary }]}>
          {backgroundSource && backgroundSource !== failedBackground ? (
            // expo-image: 서버 배경 이미지에 로그인 헤더를 실어 보낸다 (react-native Image는 Expo Go Android에서 헤더를 싣지 않음)
            <RemoteImage source={backgroundSource} style={StyleSheet.absoluteFill} contentFit="cover"
              onError={() => setFailedBackground(backgroundSource)} />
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
                maxLength={AUTH_LIMITS.nicknameMax}
                accessibilityLabel="닉네임 입력"
              />
              <FieldError message={nicknameError} style={styles.fieldErrorRow} />
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>상태 메시지</Text>
              <TextInput
                style={styles.fieldInput}
                value={statusMessage}
                onChangeText={setStatusMessage}
                placeholder="상태 메시지를 입력해주세요."
                placeholderTextColor={colors.textMuted}
                maxLength={AUTH_LIMITS.statusMessageMax}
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
  fieldErrorRow: { marginTop: 12 },
});

export default ProfileEditScreen;
