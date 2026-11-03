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
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { AppHeader } from '../../components/common/AppHeader';
import { REGISTRATION_TERMS } from '../../services/apiConfig';

export const RegisterScreen: React.FC = () => {
  const { register } = useApp();
  const navigation = useNavigation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [agreements, setAgreements] = useState([false, false]);
  const submitting = useRef(false);
  const termsReady = REGISTRATION_TERMS.every((term) => /^https?:\/\//i.test(term.url) && !!term.version.trim() && term.version.length <= 20);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday);
    const birth = match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (!birth || birth.toISOString().slice(0, 10) !== birthday || birthday >= today) {
      setErrorMessage('생일을 오늘 이전의 실제 날짜로 입력해주세요. (YYYY-MM-DD)');
      return;
    }
    if (!termsReady || !agreements.every(Boolean)) {
      setErrorMessage(termsReady ? '필수 약관을 확인하고 동의해주세요.' : '회원가입 약관을 준비하고 있습니다.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);
    submitting.current = true;

    try {
      await register(email.trim(), password, name.trim(), { birthday,
        agreements: REGISTRATION_TERMS.map((term, index) => ({ termsType: term.termsType, version: term.version, agreed: agreements[index] })) });
    } catch (err: any) {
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
          <View style={styles.inputWrapper}>
            <Icon name="user" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="예: USER"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>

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
          <TextInput value={birthday} onChangeText={setBirthday} placeholder="YYYY-MM-DD" maxLength={10}
            keyboardType="numbers-and-punctuation" accessibilityLabel="생일 입력" style={styles.textInput} />
          {REGISTRATION_TERMS.map((term, index) => (
            <View key={term.termsType} style={styles.inputWrapper}>
              <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: agreements[index] }}
                accessibilityLabel={`${term.label} 필수 동의`} disabled={!termsReady || isLoading}
                onPress={() => setAgreements((previous) => previous.map((value, i) => i === index ? !value : value))}>
                <Text>{agreements[index] ? '☑' : '☐'} {term.label} 동의 (필수)</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={!termsReady} onPress={() => { void Linking.openURL(term.url).catch(() => setErrorMessage('약관을 열지 못했습니다.')); }}>
                <Text>내용 보기</Text>
              </TouchableOpacity>
            </View>
          ))}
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
  textInput: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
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
