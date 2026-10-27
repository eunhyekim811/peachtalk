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
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { Icon } from '../../components/common/Icon';

const isValidBirthday = (value: string) => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return false;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const ProfileEditScreen: React.FC = () => {
  const { user, updateUserProfile } = useApp();
  const navigation = useNavigation();
  const [name, setName] = useState(user.name);
  const [statusMessage, setStatusMessage] = useState(user.statusMessage);
  const [birthday, setBirthday] = useState(user.birthday || '');
  const [avatarImageUri, setAvatarImageUri] = useState(user.avatarImageUri || null);
  const [backgroundImageUri, setBackgroundImageUri] = useState(user.backgroundImageUri || null);
  const [isSaving, setIsSaving] = useState(false);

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
    if (!name.trim()) {
      alert('닉네임을 1자 이상 입력해주세요.');
      return;
    }
    const birthdayValue = birthday.trim();
    if (birthdayValue && !isValidBirthday(birthdayValue)) {
      alert('생일을 YYYY-MM-DD 형식의 실제 날짜로 입력해주세요.');
      return;
    }
    setIsSaving(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        statusMessage: statusMessage.trim(),
        birthday: birthdayValue,
        avatarImageUri,
        backgroundImageUri,
      });
      navigation.goBack();
    } catch (err: any) {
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
                onChangeText={setName}
                placeholder="닉네임을 입력해주세요."
                placeholderTextColor={colors.textMuted}
                maxLength={20}
                accessibilityLabel="닉네임 입력"
              />
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>상태 메시지</Text>
              <TextInput
                style={styles.fieldInput}
                value={statusMessage}
                onChangeText={setStatusMessage}
                placeholder="상태 메시지를 입력해주세요."
                placeholderTextColor={colors.textMuted}
                maxLength={40}
                accessibilityLabel="상태 메시지 입력"
              />
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>e-mail 계정</Text>
              <Text style={styles.fieldValue}>{user.email}</Text>
            </View>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>생일 (선택)</Text>
              <TextInput
                style={styles.fieldInput}
                value={birthday}
                onChangeText={setBirthday}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                accessibilityLabel="생일 입력"
              />
              <Text style={styles.fieldHint}>생일을 입력하면 추후 개인화 대화에 활용할 수 있습니다.</Text>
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
});

export default ProfileEditScreen;
