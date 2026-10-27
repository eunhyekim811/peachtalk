import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { AppHeader } from '../../components/common/AppHeader';

export const RegisterScreen: React.FC = () => {
  const { register } = useApp();
  const navigation = useNavigation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('모든 항목을 입력해주세요.');
      return;
    }
    if (!email.includes('@')) {
      setErrorMessage('올바른 이메일 주소를 입력해주세요.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('비밀번호는 최소 6자 이상이어야 합니다.');
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMessage('비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      await register(email.trim(), password, name.trim());
    } catch (err: any) {
      setErrorMessage(err?.message || '회원가입에 실패했습니다.');
    } finally {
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

          <Text style={styles.inputLabel}>비밀번호 (6자 이상)</Text>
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
