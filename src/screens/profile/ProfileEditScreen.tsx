import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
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
  const [avatarColor, setAvatarColor] = useState(user.avatarPlaceholderColor || '#CBD5E1');
  const [backdropColor, setBackdropColor] = useState(user.avatarBgColor || '#374151');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      alert('대화명을 1자 이상 입력해주세요.');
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
        avatarPlaceholderColor: avatarColor,
        avatarBgColor: backdropColor,
      });
      alert('프로필이 성공적으로 저장되었습니다.');
      navigation.goBack();
    } catch (err: any) {
      alert(err?.message || '프로필 저장에 실패했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickAvatarColor = () => {
    const palette = ['#CBD5E1', '#FF6E53', '#8B5CF6', '#10B981', '#3B82F6', '#F59E0B'];
    const nextIdx = (palette.indexOf(avatarColor) + 1) % palette.length;
    setAvatarColor(palette[nextIdx]);
  };

  const handlePickBackdropColor = () => {
    const palette = ['#374151', '#1E2024', '#475569', '#581C87', '#9A3412', '#065F46'];
    const nextIdx = (palette.indexOf(backdropColor) + 1) % palette.length;
    setBackdropColor(palette[nextIdx]);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* 상단 배경 영역 (참고 이미지 상단 반투명/그라데이션 영역) */}
        <View style={[styles.topBackdrop, { backgroundColor: backdropColor }]}>
          <AppHeader
            title="프로필 편집"
            onBack={() => navigation.goBack()}
            transparent
            textColor="#FFFFFF"
            rightActions={[
              {
                text: isSaving ? '저장 중...' : '저장',
                color: colors.peachPrimary,
                onPress: handleSave,
                accessibilityLabel: '프로필 저장',
              },
            ]}
          />

          <View style={styles.avatarCenterSection}>
            <View style={styles.avatarShadow}>
              <Avatar
                size={96}
                name={name}
                isUserPlaceholder
                backgroundColor={avatarColor}
              />
            </View>
            <Text style={styles.emailText}>{user.email}</Text>

            {/* 원형 아이콘 버튼 2개: 내 사진 설정 / 배경 설정 */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.actionBtnItem}
                onPress={handlePickAvatarColor}
                activeOpacity={0.7}
              >
                <View style={styles.iconCircle}>
                  <Icon name="camera" size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.actionBtnLabel}>아바타 색상</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.actionBtnItem}
                onPress={handlePickBackdropColor}
                activeOpacity={0.7}
              >
                <View style={styles.iconCircle}>
                  <Icon name="image" size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.actionBtnLabel}>배경 색상</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* 하단 흰색 정보 카드 (대화명, 상태메시지) */}
        <View style={styles.bottomCardWrapper}>
          <View style={styles.infoCard}>
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>대화명</Text>
              <TextInput
                style={styles.fieldInput}
                value={name}
                onChangeText={setName}
                placeholder="대화명을 입력하세요"
                placeholderTextColor={colors.textMuted}
                maxLength={20}
              />
            </View>

            <View style={styles.fieldSeparator} />

            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>상태메시지</Text>
              <TextInput
                style={styles.fieldInput}
                value={statusMessage}
                onChangeText={setStatusMessage}
                placeholder="상태메시지를 입력하세요"
                placeholderTextColor={colors.textMuted}
                maxLength={40}
              />
            </View>

            <View style={styles.fieldSeparator} />

            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>생일</Text>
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
            </View>
          </View>

          <View style={styles.guideBox}>
            <Text style={styles.guideText}>
              💡 대화명과 상태메시지는 프로필 요약 카드에 반영됩니다. 생일은 향후 개인화 대화에 활용할 수 있습니다.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  topBackdrop: {
    paddingBottom: spacing.xxl,
  },
  avatarCenterSection: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  avatarShadow: {
    padding: 3,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  emailText: {
    fontSize: fontSize.base,
    color: '#FFFFFF',
    fontWeight: fontWeight.semibold,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '75%',
    justifyContent: 'space-around',
    marginTop: spacing.xs,
  },
  actionBtnItem: {
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  actionBtnLabel: {
    fontSize: fontSize.xs,
    color: '#FFFFFF',
    fontWeight: fontWeight.medium,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  bottomCardWrapper: {
    paddingHorizontal: spacing.lg,
    marginTop: -spacing.md,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  fieldRow: {
    paddingVertical: spacing.md,
  },
  fieldLabel: {
    fontSize: fontSize.caption,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  fieldInput: {
    fontSize: fontSize.base,
    color: colors.textPrimary,
    fontWeight: fontWeight.bold,
    paddingVertical: 2,
  },
  fieldSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderLight,
  },
  guideBox: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  guideText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});

export default ProfileEditScreen;
