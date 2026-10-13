import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';

export const LoginScreen: React.FC = () => {
  const { login } = useApp();
  const navigation = useNavigation();

  const [email, setEmail] = useState('user@example.com');
  const [password, setPassword] = useState('peachtalk123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setErrorMessage('이메일과 비밀번호를 모두 입력해주세요.');
      return;
    }

    if (!email.includes('@')) {
      setErrorMessage('올바른 이메일 형식을 입력해주세요.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      await login(email.trim(), password);
    } catch (err: any) {
      setErrorMessage(err?.message || '로그인에 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandContainer}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoEmoji}>🍑</Text>
          </View>
          <Text style={styles.brandTitle}>피치톡</Text>
          <Text style={styles.brandSubtitle}>PeachTalk Fan Chat</Text>
          <Text style={styles.brandDescription}>
            피치걸스(아야 · 코미 · 니아)와 함께하는{'\n'}특별한 1:1 AI 팬채팅 서비스
          </Text>
        </View>

        <View style={styles.formContainer}>
          {/* 이메일 입력 */}
          <Text style={styles.inputLabel}>이메일 주소</Text>
          <View style={styles.inputWrapper}>
            <Icon name="mail" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="user@example.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (errorMessage) setErrorMessage('');
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* 비밀번호 입력 */}
          <Text style={styles.inputLabel}>비밀번호</Text>
          <View style={styles.inputWrapper}>
            <Icon name="lock" size={18} color={colors.textSecondary} />
            <TextInput
              style={styles.textInput}
              placeholder="비밀번호를 입력하세요"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                if (errorMessage) setErrorMessage('');
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeBtn}
              accessibilityLabel={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
            >
              <Icon
                name={showPassword ? 'eye-off' : 'eye'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Icon name="alert" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <PrimaryButton
            title="로그인"
            onPress={handleLogin}
            isLoading={isLoading}
            size="lg"
            style={styles.loginBtn}
          />

          <View style={styles.signupPrompt}>
            <Text style={styles.promptText}>아직 피치톡 계정이 없으신가요?</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Register')}
              style={styles.signupLink}
            >
              <Text style={styles.signupLinkText}>회원가입</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.mockNoticeBox}>
            <Text style={styles.mockNoticeText}>
              💡 개발 테스트용 Mock 계정 정보가 미리 입력되어 있습니다. [로그인] 버튼을 누르면 즉시 캐릭터 화면으로 이동합니다.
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
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xxxl,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.peachLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.peachBorder,
  },
  logoEmoji: {
    fontSize: 34,
  },
  brandTitle: {
    fontSize: fontSize.largeHeading,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: fontSize.xs,
    color: colors.peachPrimary,
    fontWeight: fontWeight.bold,
    marginTop: 2,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  brandDescription: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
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
  eyeBtn: {
    padding: spacing.xs,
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
  loginBtn: {
    marginTop: spacing.xl,
  },
  signupPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  promptText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  signupLink: {
    marginLeft: spacing.xs,
    paddingVertical: 2,
  },
  signupLinkText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.peachPrimary,
  },
  mockNoticeBox: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 10,
    padding: spacing.md,
    marginTop: spacing.xl,
  },
  mockNoticeText: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    lineHeight: 16,
  },
});

export default LoginScreen;
