import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useRef, useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { AppHeader } from '../../components/common/AppHeader';
import { REGISTRATION_TERMS } from '../../services/apiConfig';
import { ApiError } from '../../services/apiClient';

// 달력이 돌려주는 Date는 기기 시간대 기준이므로 연·월·일도 기기 시간대로 꺼낸다.
const toDateString = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const fromDateString = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
};

const BIRTHDAY_MIN = new Date(1900, 0, 1);
const BIRTHDAY_DEFAULT = new Date(2000, 0, 1);

export const RegisterScreen: React.FC = () => {
  const { register } = useApp();
  const navigation = useNavigation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [showBirthdayPicker, setShowBirthdayPicker] = useState(false);
  const [agreements, setAgreements] = useState([false, false]);
  const submitting = useRef(false);
  const termsReady = REGISTRATION_TERMS.every((term) => /^https?:\/\//i.test(term.url) && !!term.version.trim() && term.version.length <= 20);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  // 서버가 닉네임을 거부한 경우(가드레일 차단 NICKNAME_NOT_ALLOWED) 닉네임 칸 아래에 따로 보여 준다. S15P31C109-303
  const [nicknameError, setNicknameError] = useState('');

  const handleNameChange = (value: string) => {
    setName(value);
    if (nicknameError) setNicknameError('');
  };

  // 생일은 오늘 이전 날짜만 고를 수 있다 (서버 규칙과 같음).
  const now = new Date();
  const birthdayMax = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const selectedBirthday = fromDateString(birthday);

  const handleBirthdayChange = (event: DateTimePickerEvent, date?: Date) => {
    // Android 달력은 날짜를 고르거나 닫으면 바로 사라지는 대화상자라 상태도 함께 닫는다.
    if (Platform.OS === 'android') setShowBirthdayPicker(false);
    if (event.type === 'set' && date) setBirthday(toDateString(date));
  };

  const toggleAgreement = (index: number) =>
    setAgreements((previous) => previous.map((value, i) => i === index ? !value : value));

  const handleRegister = async () => {
    if (submitting.current) return;
    if (!name.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('모든 항목을 입력해주세요.');
      return;
    }
    if (!email.includes('@')) {
      setErrorMessage('올바른 이메일 주소를 입력해주세요.');
      return;
    }
    if (name.trim().length < 2 || name.trim().length > 12) {
      setErrorMessage('닉네임은 2~12자로 입력해주세요.');
      return;
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d)\S{8,64}$/.test(password)) {
      setErrorMessage('비밀번호는 영문과 숫자를 포함한 8~64자로 입력해주세요.');
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMessage('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    if (!birthday) {
      setErrorMessage('생일을 선택해주세요.');
      return;
    }
    if (birthday >= toDateString(new Date())) {
      setErrorMessage('생일은 오늘 이전 날짜로 선택해주세요.');
      return;
    }
    if (!termsReady || !agreements.every(Boolean)) {
      setErrorMessage(termsReady ? '필수 약관을 확인하고 동의해주세요.' : '회원가입 약관을 준비하고 있습니다.');
      return;
    }

    setErrorMessage('');
    setNicknameError('');
    setIsLoading(true);
    submitting.current = true;

    try {
      await register(email.trim(), password, name.trim(), { birthday,
        agreements: REGISTRATION_TERMS.map((term, index) => ({ termsType: term.termsType, version: term.version, agreed: agreements[index] })) });
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'NICKNAME_NOT_ALLOWED') {
        setNicknameError(err.message);
        return;
      }
      setErrorMessage(err?.message || '회원가입에 실패했습니다.');
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <KeyboardScreen
      style={styles.container}
    >
      <AppHeader
        title="회원가입"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      >
        <Text style={styles.introTitle}>피치톡에 오신 것을 환영해요 </Text>
        <Text style={styles.introSubtitle}>
          피치걸스와 소통할 대화명과 계정 정보를 설정해주세요.
        </Text>

        <View style={styles.formContainer}>
          <Text style={styles.inputLabel}>대화명 (닉네임)</Text>
          <View style={[styles.inputWrapper, nicknameError ? styles.inputWrapperError : null]}>
            <Icon name="user" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="예: USER"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={handleNameChange}
            />
          </View>
          {nicknameError ? (
            <View style={styles.errorContainer}>
              <Icon name="alert" size={14} color={colors.error} />
              <Text style={styles.errorText}>{nicknameError}</Text>
            </View>
          ) : null}

          <Text style={styles.inputLabel}>이메일 주소</Text>
          <View style={styles.inputWrapper}>
            <Icon name="mail" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="user@example.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <Text style={styles.inputLabel}>비밀번호 (영문·숫자 포함 8~64자)</Text>
          <View style={styles.inputWrapper}>
            <Icon name="lock" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="비밀번호"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <Text style={styles.inputLabel}>비밀번호 확인</Text>
          <View style={styles.inputWrapper}>
            <Icon name="check" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="비밀번호 다시 입력"
              placeholderTextColor={colors.textMuted}
              value={passwordConfirm}
              onChangeText={setPasswordConfirm}
              secureTextEntry
            />
          </View>

          <Text style={styles.inputLabel}>생일</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            accessibilityRole="button"
            accessibilityLabel={selectedBirthday ? `생일 ${birthday}, 눌러서 변경` : '생일 선택'}
            disabled={isLoading}
            onPress={() => setShowBirthdayPicker((open) => Platform.OS === 'ios' ? !open : true)}
          >
            <Icon name="calendar" size={18} color={colors.textSecondary} />
            <Text style={[styles.dateText, !selectedBirthday && styles.datePlaceholder]}>
              {selectedBirthday
                ? `${selectedBirthday.getFullYear()}년 ${selectedBirthday.getMonth() + 1}월 ${selectedBirthday.getDate()}일`
                : '생일을 선택해주세요'}
            </Text>
            <Icon name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          {showBirthdayPicker && (
            <View style={Platform.OS === 'ios' ? styles.iosPickerContainer : undefined}>
              <DateTimePicker
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
                value={selectedBirthday ?? BIRTHDAY_DEFAULT}
                minimumDate={BIRTHDAY_MIN}
                maximumDate={birthdayMax}
                locale="ko-KR"
                accentColor={colors.peachPrimary}
                onChange={handleBirthdayChange}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity style={styles.iosPickerDone} onPress={() => setShowBirthdayPicker(false)}>
                  <Text style={styles.termsLink}>완료</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <Text style={styles.inputLabel}>약관 동의</Text>
          {REGISTRATION_TERMS.map((term, index) => {
            const checked = agreements[index];
            return (
              <View key={term.termsType} style={styles.termsRow}>
                <TouchableOpacity
                  style={styles.termsCheck}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked, disabled: !termsReady || isLoading }}
                  accessibilityLabel={`${term.label} 필수 동의`}
                  disabled={!termsReady || isLoading}
                  hitSlop={{ top: 8, bottom: 8 }}
                  onPress={() => toggleAgreement(index)}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked, !termsReady && styles.checkboxDisabled]}>
                    {checked && <Icon name="check" size={14} color={colors.white} strokeWidth={3} />}
                  </View>
                  <Text style={styles.termsLabel}>
                    {term.label} 동의 <Text style={styles.termsRequired}>(필수)</Text>
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={!termsReady}
                  hitSlop={{ top: 8, bottom: 8, left: 8 }}
                  onPress={() => { void Linking.openURL(term.url).catch(() => setErrorMessage('약관을 열지 못했습니다.')); }}
                >
                  <Text style={styles.termsLink}>내용 보기</Text>
                </TouchableOpacity>
              </View>
            );
          })}
          {!termsReady && <Text style={styles.errorText}>회원가입 약관을 준비하고 있습니다.</Text>}
          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Icon name="alert" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <PrimaryButton
            title="회원가입 완료"
            onPress={handleRegister}
            isLoading={isLoading}
            disabled={!termsReady}
            size="lg"
            style={styles.submitBtn}
          />

          <TouchableOpacity
            style={styles.backToLogin}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backToLoginText}>이미 계정이 있으신가요? 로그인</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
  },
  introTitle: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  introSubtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  formContainer: {
    width: '100%',
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: spacing.md,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    height: 50,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  inputWrapperError: {
    borderColor: colors.error,
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  dateText: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  datePlaceholder: {
    color: colors.textMuted,
  },
  iosPickerContainer: {
    marginTop: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingBottom: spacing.sm,
  },
  iosPickerDone: {
    alignSelf: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  termsCheck: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderDark,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.peachPrimary,
    borderColor: colors.peachPrimary,
  },
  checkboxDisabled: {
    backgroundColor: colors.backgroundTertiary,
    borderColor: colors.borderMedium,
  },
  termsLabel: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  termsRequired: {
    color: colors.peachPrimary,
    fontWeight: fontWeight.semibold,
  },
  termsLink: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontSize: fontSize.xs,
    marginLeft: 4,
  },
  submitBtn: {
    marginTop: spacing.xl,
  },
  backToLogin: {
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backToLoginText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
});

export default RegisterScreen;
