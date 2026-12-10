import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { AppIcon, type IconName } from '../icons/AppIcon';
import { tabs, type Tab } from '../utils/navigation';
import { Txt } from './ui';
import { useColors } from './theme';

const icons: Record<Tab, IconName> = { Home: 'home', Bills: 'bills', Khata: 'khata', Notes: 'notes' };

export function FloatingTabs({ active, onTab, visible, bottom, onLayout }: {
  active: Tab; onTab: (tab: Tab) => void; visible: boolean; bottom: number; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const colors = useColors();
  const progress = useRef(new Animated.Value(1)).current;
  const reducedMotion = useRef(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) reducedMotion.current = value; }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reducedMotion.current = value; });
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: visible ? 1 : 0, duration: reducedMotion.current ? 0 : 190, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [progress, visible]);
  return <View pointerEvents="box-none" style={[styles.position, { bottom }]}>
    <Animated.View
      onLayout={onLayout}
      pointerEvents={visible ? 'auto' : 'none'}
      importantForAccessibility={visible ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!visible}
      style={[styles.dock, { backgroundColor: colors.surface, borderColor: colors.line, opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [100, 0] }) }] }]}>
      {tabs.map(tab => {
        const selected = tab === active;
        const color = selected ? colors.onForest : colors.soft;
        return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected }}
          onPress={() => onTab(tab)} style={({ pressed }) => [styles.tab, selected && { backgroundColor: colors.forest }, pressed && styles.pressed]}>
          <AppIcon name={icons[tab]} color={color} size={22} />
          <Txt size={13} bold={selected} maxFontSizeMultiplier={1.25} color={color}>{tab}</Txt>
        </Pressable>;
      })}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  dock: { width: '100%', maxWidth: 520, flexDirection: 'row', gap: 3, padding: 6,
    borderWidth: 1, borderRadius: 25, elevation: 9 },
  tab: { flex: 1, minHeight: 57, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 18, paddingVertical: 6 },
  pressed: { opacity: 0.7 },
});
