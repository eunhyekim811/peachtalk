import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { characterImages } from '../../assets/characterImages';
import { Avatar } from '../../components/common/Avatar';
import { Icon } from '../../components/common/Icon';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import type { CharacterId } from '../../types/character';

const profileBackgrounds: Record<CharacterId, string> = {
  aya: '#604A68',
  komi: '#A34451',
  nia: '#35446F',
};

export const CharacterProfileScreen: React.FC = () => {
  const { characters } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  const image = characterImages[character.id];
  const backgroundColor = profileBackgrounds[character.id];

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <StatusBar style="light" backgroundColor={backgroundColor} />
      <View style={styles.background}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="캐릭터 목록으로 돌아가기"
          >
            <Icon name="chevron-down" size={30} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.profile}>
          <View style={styles.avatarFrame}>
            <Avatar size={138} imageSource={image} name={character.name} />
          </View>
          <Text style={styles.name}>{character.name}</Text>
          <Text style={styles.englishName}>{character.englishName}</Text>
          <Text style={styles.bio} numberOfLines={2}>{character.shortBio}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.channelButton]}
            onPress={() => navigation.navigate('CharacterChannel', { characterId: character.id })}
            accessibilityRole="button"
            accessibilityLabel={`${character.name} 채널 바로가기`}
          >
            <Text style={styles.actionText}>채널 바로가기</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.chatButton]}
            onPress={() => navigation.navigate('ChatRoom', { characterId: character.id })}
            accessibilityRole="button"
            accessibilityLabel={`${character.name}와 1:1 대화하기`}
          >
            <Text style={styles.actionText}>1:1 대화하기</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  headerButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  avatarFrame: {
    borderRadius: 74,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    overflow: 'hidden',
  },
  name: {
    marginTop: 18,
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
  },
  englishName: {
    marginTop: 5,
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 13,
  },
  bio: {
    marginTop: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 30,
  },
  actionButton: {
    flex: 1,
    minHeight: 62,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelButton: {
    backgroundColor: '#4A4A54',
  },
  chatButton: {
    backgroundColor: '#FA4669',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});

export default CharacterProfileScreen;
