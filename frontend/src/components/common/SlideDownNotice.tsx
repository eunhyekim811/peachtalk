import { Text } from './AppText';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet} from 'react-native';
import { colors } from '../../theme/colors';

/** 모달 없이 위에서 내려오는 안내. 반복 요청은 시간을 연장하지 않는다. */
export const SlideDownNotice: React.FC<{
  visible: boolean; message: string; onHidden: () => void;
}> = ({ visible, message, onHidden }) => {
  const progress = useRef(new Animated.Value(0)).current;
  const hiddenCallback = useRef(onHidden);
  hiddenCallback.current = onHidden;
  useEffect(() => {
    if (!visible) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const enter = Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true });
    enter.start(({ finished }) => {
      if (!finished || !active) return;
      timer = setTimeout(() => {
        Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true })
          .start(({ finished: exited }) => { if (active && exited) hiddenCallback.current(); });
      }, 3000);
    });
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      progress.stopAnimation();
      progress.setValue(0);
    };
  }, [visible, progress]);
  if (!visible) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.notice, {
      opacity: progress,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] }) }],
    }]}>
      <Text style={styles.text} accessibilityRole="alert" accessibilityLiveRegion="polite">{message}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  notice: { position: 'absolute', top: 8, left: 20, right: 20, zIndex: 100,
    elevation: 8, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: colors.peachPrimary },
  text: { color: colors.white, textAlign: 'center', fontSize: 14 },
});
