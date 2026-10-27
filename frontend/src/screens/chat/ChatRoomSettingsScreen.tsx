import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import { View, TextInput, Image, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { useApp } from '../../state/AppContext';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import type { CharacterId } from '../../types/character';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

const BACKGROUNDS = [colors.chatBackground, colors.background, colors.peachLight, colors.backgroundTertiary, '#EEF3F8'];

export const ChatRoomSettingsScreen: React.FC = () => {
  const { characters, chatRoomSettings, updateChatRoomSettings, leaveChatRoom } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  const settings = chatRoomSettings[character.id];
  const [roomName, setRoomName] = useState(settings.roomName);
  const [leaveVisible, setLeaveVisible] = useState(false);

  const saveName = () => {
    const value = roomName.trim();
    if (!value) {
      alert('채팅방 이름을 입력해주세요.');
      return;
    }
    updateChatRoomSettings(character.id, { roomName: value });
    alert('채팅방 이름이 저장되었습니다.');
  };

  const chooseBackgroundImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (result.canceled || !result.assets[0]) return;

      const source = result.assets[0];
      const directory = new Directory(Paths.document, 'chat-backgrounds');
      directory.create({ idempotent: true, intermediates: true });
      const extension = source.mimeType === 'image/png' ? 'png' : 'jpg';
      const saved = new File(directory, `${character.id}-${Date.now()}.${extension}`);
      await new File(source.uri).copy(saved);
      updateChatRoomSettings(character.id, { backgroundImageUri: saved.uri });
    } catch {
      alert('사진을 불러오지 못했습니다. 다시 시도해주세요.');
    }
  };

  return (
    <KeyboardScreen style={styles.container}>
      <AppHeader title="채팅방 설정" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Text style={styles.intro}>{character.name}와의 대화방</Text>
        <SectionCard title="채팅방 이름">
          <View style={styles.nameRow}>
            <TextInput
              style={styles.nameInput}
              value={roomName}
              onChangeText={setRoomName}
              maxLength={30}
              placeholder="채팅방 이름"
              accessibilityLabel="채팅방 이름 입력"
            />
            <TouchableOpacity style={styles.nameSave} onPress={saveName} accessibilityRole="button">
              <Text style={styles.nameSaveText}>저장</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>

        <SectionCard title="대화 설정">
          <SettingsRow
            label="애칭 설정"
            subLabel="캐릭터가 나를 부를 이름"
            hasSwitch
            switchValue={settings.nicknameEnabled}
            onSwitchChange={(value) => updateChatRoomSettings(character.id, { nicknameEnabled: value })}
          />
          {settings.nicknameEnabled && (
            <View style={styles.nicknameSection}>
              <TextInput
                style={styles.nicknameInput}
                value={settings.nickname}
                onChangeText={(value) => updateChatRoomSettings(character.id, { nickname: value })}
                placeholder="애칭을 입력하세요"
                placeholderTextColor={colors.textMuted}
                maxLength={20}
                accessibilityLabel="애칭 입력"
              />
            </View>
          )}
          <View style={styles.backgroundSection}>
            <Text style={styles.sectionText}>배경 설정</Text>
            <View style={styles.swatches}>
              {BACKGROUNDS.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[styles.swatch, { backgroundColor: color }, !settings.backgroundImageUri && settings.backgroundColor === color && styles.selectedSwatch]}
                  onPress={() => updateChatRoomSettings(character.id, { backgroundColor: color, backgroundImageUri: null })}
                  accessibilityRole="button"
                  accessibilityLabel={`${color} 배경 선택`}
                  accessibilityState={{ selected: !settings.backgroundImageUri && settings.backgroundColor === color }}
                />
              ))}
            </View>
            <TouchableOpacity style={styles.photoButton} onPress={chooseBackgroundImage} accessibilityRole="button">
              {settings.backgroundImageUri ? (
                <Image source={{ uri: settings.backgroundImageUri }} style={styles.photoPreview} />
              ) : null}
              <Text style={styles.photoButtonText}>{settings.backgroundImageUri ? '배경 사진 변경' : '휴대폰 사진 선택'}</Text>
            </TouchableOpacity>
            {settings.backgroundImageUri ? (
              <TouchableOpacity
                style={styles.removePhotoButton}
                onPress={() => updateChatRoomSettings(character.id, { backgroundImageUri: null })}
                accessibilityRole="button"
              >
                <Text style={styles.removePhotoText}>사진 배경 해제</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </SectionCard>

        <SectionCard>
          <SettingsRow
            label="채팅방 나가기"
            subLabel="채팅 목록에서 숨깁니다. 캐릭터 프로필에서 다시 열 수 있습니다"
            isDestructive
            borderBottom={false}
            onPress={() => setLeaveVisible(true)}
          />
        </SectionCard>
      </ScrollView>
      <ConfirmDialog
        visible={leaveVisible}
        title="채팅방 나가기"
        message="이 채팅방을 목록에서 숨기시겠습니까? 캐릭터 프로필에서 다시 열 수 있습니다."
        confirmText="나가기"
        isDestructive
        onCancel={() => setLeaveVisible(false)}
        onConfirm={() => {
          setLeaveVisible(false);
          leaveChatRoom(character.id);
          navigation.switchTab('ChatTab');
        }}
      />
    </KeyboardScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  content: { paddingVertical: spacing.lg, paddingBottom: spacing.xxl },
  intro: { marginHorizontal: spacing.lg, marginBottom: spacing.md, color: colors.textSecondary, fontSize: fontSize.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  nameInput: { flex: 1, padding: spacing.sm, color: colors.textPrimary, borderBottomWidth: 1, borderBottomColor: colors.borderMedium, fontSize: fontSize.base },
  nameSave: { backgroundColor: colors.peachPrimary, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: 44 },
  nameSaveText: { color: '#FFFFFF', fontWeight: fontWeight.bold },
  nicknameSection: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  nicknameInput: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderColor: colors.borderMedium, borderRadius: 10, color: colors.textPrimary, fontSize: fontSize.base },
  backgroundSection: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  sectionText: { fontSize: fontSize.base, color: colors.textPrimary, fontWeight: fontWeight.medium },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.borderMedium },
  selectedSwatch: { borderWidth: 3, borderColor: colors.peachPrimary },
  photoButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, minHeight: 48 },
  photoPreview: { width: 48, height: 48, borderRadius: 8 },
  photoButtonText: { color: colors.peachPrimary, fontSize: fontSize.base, fontWeight: fontWeight.medium },
  removePhotoButton: { alignSelf: 'flex-start', paddingVertical: spacing.sm },
  removePhotoText: { color: colors.textSecondary, fontSize: fontSize.sm },
});

export default ChatRoomSettingsScreen;
