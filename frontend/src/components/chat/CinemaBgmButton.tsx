import React, { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { colors } from '../../theme/colors';
import type { CharacterId } from '../../types/character';
import { Text } from '../common/AppText';
import { Icon } from '../common/Icon';
import { PopupMenu } from '../common/PopupMenu';

const cinemaBgm: Partial<Record<CharacterId, number>> = {
  ayaa: require('../../../assets/cinema/bgm/ayaa.wav'),
  komi: require('../../../assets/cinema/bgm/komi.wav'),
  niah: require('../../../assets/cinema/bgm/niah.wav'),
};
function useSavedVolume(key: string, defaultVolume: number) {
  const [volume, setVolume] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then((saved) => {
      if (!active) return;
      const value = saved === null ? defaultVolume : Number(saved);
      setVolume(Number.isInteger(value) && value >= 0 && value <= 100 ? value : defaultVolume);
    }).catch(() => {
      if (active) setVolume(defaultVolume);
    });
    return () => { active = false; };
  }, [key, defaultVolume]);

  function saveVolume(next: number) {
    setVolume(next);
    void AsyncStorage.setItem(key, String(next)).catch(() => {});
  }

  return { volume, saveVolume };
}

interface MenuProps {
  menuVisible: boolean;
  menuTop: number;
  onCloseMenu: () => void;
  onOpenRoomSettings: () => void;
}

export function CinemaBgmButton({ characterId, ...menu }: MenuProps & { characterId: CharacterId }) {
  const isFocused = useIsFocused();
  const source = Object.prototype.hasOwnProperty.call(cinemaBgm, characterId)
    ? cinemaBgm[characterId]
    : undefined;
  if (!isFocused) return null;
  if (source === undefined) {
    return <PopupMenu visible={menu.menuVisible} top={menu.menuTop} onClose={menu.onCloseMenu}
      options={[{ key: 'settings', label: '채팅방 설정', icon: 'settings', onPress: menu.onOpenRoomSettings }]} />;
  }
  return <BgmToggle key={source} source={source} {...menu} />;
}

function BgmToggle({ source, menuVisible, menuTop, onCloseMenu, onOpenRoomSettings }: MenuProps & { source: number }) {
  const player = useAudioPlayer(source);
  const { playing, isLoaded } = useAudioPlayerStatus(player);
  const bgm = useSavedVolume('cinema-bgm-volume', 60);

  function setPlaying(enabled: boolean) {
    if (enabled && bgm.volume !== null) {
      player.volume = bgm.volume / 100;
      player.loop = true;
      player.play();
    } else {
      player.pause();
    }
  }

  const ready = isLoaded && bgm.volume !== null;
  return (
    <>
      <TouchableOpacity
        style={styles.button}
        onPress={() => setPlaying(!player.playing)}
        disabled={!ready}
        accessibilityRole="switch"
        accessibilityLabel="시네마 배경음악"
        accessibilityState={{ checked: playing, disabled: !ready }}
      >
        <Icon name={playing ? 'volume' : 'volume-mute'} size={19}
          color={playing ? colors.peachPrimary : colors.textSecondary} />
      </TouchableOpacity>
      <PopupMenu visible={menuVisible} top={menuTop} onClose={onCloseMenu}
        options={[{ key: 'settings', label: '채팅방 설정', icon: 'settings', onPress: onOpenRoomSettings }]}>
        <View style={styles.settings}>
          <View style={styles.row}>
            <Text style={styles.label}>배경음악</Text>
            <Switch value={playing} disabled={!ready} onValueChange={setPlaying} accessibilityLabel="배경음악 켜기 또는 끄기" />
          </View>
          <VolumeRow label="BGM 음량" volume={bgm.volume} onChange={(next) => {
            player.volume = next / 100;
            bgm.saveVolume(next);
          }} />
        </View>
      </PopupMenu>
    </>
  );
}

function VolumeRow({ label, volume, onChange }: { label: string; volume: number | null; onChange: (value: number) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.button} accessibilityRole="button" accessibilityLabel={`${label} 줄이기`}
        disabled={volume === null || volume === 0} onPress={() => volume !== null && onChange(Math.max(0, volume - 10))}>
        <Text style={styles.control}>−</Text>
      </TouchableOpacity>
      <Text style={styles.value} accessibilityLiveRegion="polite">{volume === null ? '…' : `${volume}%`}</Text>
      <TouchableOpacity style={styles.button} accessibilityRole="button" accessibilityLabel={`${label} 높이기`}
        disabled={volume === null || volume === 100} onPress={() => volume !== null && onChange(Math.min(100, volume + 10))}>
        <Text style={styles.control}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  settings: { paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  label: { flex: 1, color: colors.textPrimary, fontSize: 14 },
  control: { color: colors.peachPrimary, fontSize: 21 },
  value: { minWidth: 42, textAlign: 'center', color: colors.textPrimary, fontSize: 14 },
});
