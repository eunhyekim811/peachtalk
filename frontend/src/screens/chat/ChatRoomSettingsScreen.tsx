import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import { View, TextInput, Image, Keyboard, Modal, Pressable, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { useApp } from '../../state/AppContext';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import type { CharacterId } from '../../types/character';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { Icon } from '../../components/common/Icon';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { showNotice } from '../../state/noticeStore';

const BACKGROUNDS = [colors.chatBackground, colors.background, colors.peachLight, colors.backgroundTertiary, '#EEF3F8'];

export const ChatRoomSettingsScreen: React.FC = () => {
  const { characters, chatRoomSettings, updateChatRoomSettings, leaveChatRoom } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  const settings = chatRoomSettings[character.id];
  const defaultRoomName = `${character.name}와의 대화방`;
  const [roomName, setRoomName] = useState(settings.roomName);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const [backgroundVisible, setBackgroundVisible] = useState(false);

  const saveName = () => {
    const value = roomName.trim() || defaultRoomName;
    setRoomName(value);
    updateChatRoomSettings(character.id, { roomName: value });
    Keyboard.dismiss();
    showNotice('채팅방 이름이 저장되었습니다.', { kind: 'success' });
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
      showNotice('사진을 불러오지 못했습니다. 다시 시도해주세요.', { kind: 'error' });
    }
  };

  return (
    <KeyboardScreen style={styles.container}>
      <AppHeader title="채팅방 설정" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <SectionCard title="채팅방 이름">
          <View style={styles.nameRow}>
            <View style={styles.nameField}>
              <TextInput
                style={styles.nameInput}
                value={roomName}
                onChangeText={setRoomName}
                maxLength={30}
                placeholder={defaultRoomName}
                returnKeyType="done"
                onSubmitEditing={saveName}
                accessibilityLabel="채팅방 이름 입력"
              />
              {!!roomName.length && <TouchableOpacity style={styles.clearInputButton}
                onPress={() => setRoomName('')}
                accessibilityRole="button" accessibilityLabel="채팅방 이름 지우기">
                <View style={styles.clearInputCircle}>
                  <Icon name="close" size={12} color={colors.white} strokeWidth={2} />
                </View>
              </TouchableOpacity>}
            </View>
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
              <View style={styles.nicknameField}>
                <TextInput
                  style={styles.nicknameInput}
                  value={settings.nickname}
                  onChangeText={(value) => updateChatRoomSettings(character.id, { nickname: value })}
                  placeholder="애칭을 입력하세요"
                  placeholderTextColor={colors.textMuted}
                  maxLength={20}
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                  accessibilityLabel="애칭 입력"
                />
                {!!settings.nickname.length && <TouchableOpacity style={styles.clearInputButton}
                  onPress={() => updateChatRoomSettings(character.id, { nickname: '' })}
                  accessibilityRole="button" accessibilityLabel="애칭 지우기">
                  <View style={styles.clearInputCircle}>
                    <Icon name="close" size={12} color={colors.white} strokeWidth={2} />
                  </View>
                </TouchableOpacity>}
              </View>
            </View>
          )}
          <SettingsRow label="배경 설정" valueText={settings.backgroundImageUri ? '사진' : '색상'}
            borderBottom={false} onPress={() => { Keyboard.dismiss(); setBackgroundVisible(true); }} />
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
      {backgroundVisible && <Modal visible transparent animationType="fade" onRequestClose={() => setBackgroundVisible(false)}>
        <View style={styles.backgroundOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setBackgroundVisible(false)}
            accessibilityRole="button" accessibilityLabel="배경 설정 창 닫기" />
          <View style={styles.backgroundDialog} accessibilityViewIsModal>
            <View style={styles.backgroundHeader}>
              <Text style={styles.backgroundTitle} accessibilityRole="header">배경 설정</Text>
              <TouchableOpacity style={styles.dialogCloseButton} onPress={() => setBackgroundVisible(false)}
                accessibilityRole="button" accessibilityLabel="배경 설정 닫기">
                <Icon name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.backgroundContent} style={styles.backgroundScroll}>
              <Text style={styles.sectionText}>색상 선택</Text>
              <View style={styles.swatches}>
                {BACKGROUNDS.map((color) => (
                  <TouchableOpacity key={color}
                    style={[styles.swatch, { backgroundColor: color }, !settings.backgroundImageUri && settings.backgroundColor === color && styles.selectedSwatch]}
                    onPress={() => {
                      updateChatRoomSettings(character.id, { backgroundColor: color, backgroundImageUri: null });
                      setBackgroundVisible(false);
                    }}
                    accessibilityRole="button" accessibilityLabel={`${color} 배경 선택`}
                    accessibilityState={{ selected: !settings.backgroundImageUri && settings.backgroundColor === color }} />
                ))}
              </View>
              <View style={styles.photoSection}>
                <Text style={styles.sectionText}>사진 선택</Text>
                <View style={styles.photoRow}>
                  <TouchableOpacity style={styles.photoButton} onPress={() => {
                    setBackgroundVisible(false);
                    void chooseBackgroundImage();
                  }} accessibilityRole="button" accessibilityLabel={settings.backgroundImageUri ? '배경 사진 변경' : '휴대폰 사진 선택'}>
                    {settings.backgroundImageUri ? <Image source={{ uri: settings.backgroundImageUri }} style={styles.photoPreview} />
                      : <Icon name="image" size={24} color={colors.peachPrimary} />}
                    <Text style={styles.photoButtonText}>{settings.backgroundImageUri ? '배경 사진 변경' : '휴대폰 사진 선택'}</Text>
                  </TouchableOpacity>
                  {settings.backgroundImageUri && <TouchableOpacity style={styles.removePhotoButton}
                    onPress={() => {
                      updateChatRoomSettings(character.id, { backgroundImageUri: null });
                      setBackgroundVisible(false);
                    }} accessibilityRole="button" accessibilityLabel="배경 사진 삭제">
                    <Icon name="close" size={16} color={colors.error} />
                    <Text style={styles.removePhotoText}>삭제</Text>
                  </TouchableOpacity>}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>}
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
  nameRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  nameField: { flex: 1, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderMedium },
  nameInput: { flex: 1, minWidth: 0, padding: spacing.sm, color: colors.textPrimary, fontSize: fontSize.base },
  nameSave: { backgroundColor: colors.peachPrimary, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: 44 },
  nameSaveText: { color: '#FFFFFF', fontWeight: fontWeight.bold },
  nicknameSection: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  nicknameField: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.borderMedium, borderRadius: 10 },
  nicknameInput: { flex: 1, minWidth: 0, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.textPrimary, fontSize: fontSize.base },
  clearInputButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  clearInputCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  backgroundOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  backgroundDialog: { width: '100%', maxWidth: 360, maxHeight: '80%', borderRadius: 20, backgroundColor: colors.card, overflow: 'hidden' },
  backgroundHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  backgroundTitle: { flex: 1, color: colors.textPrimary, fontSize: fontSize.title, fontWeight: fontWeight.bold },
  dialogCloseButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  backgroundScroll: { flexShrink: 1 },
  backgroundContent: { padding: spacing.lg },
  photoSection: { marginTop: spacing.lg, paddingTop: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderLight },
  sectionText: { fontSize: fontSize.base, color: colors.textPrimary, fontWeight: fontWeight.medium },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.borderMedium },
  selectedSwatch: { borderWidth: 3, borderColor: colors.peachPrimary },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  photoButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  photoPreview: { width: 48, height: 48, borderRadius: 8 },
  photoButtonText: { flexShrink: 1, color: colors.peachPrimary, fontSize: fontSize.base, fontWeight: fontWeight.medium },
  removePhotoButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.sm },
  removePhotoText: { color: colors.error, fontSize: fontSize.sm },
});

export default ChatRoomSettingsScreen;
