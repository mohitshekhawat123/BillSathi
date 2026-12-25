import React, { useRef, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type IconName } from '../icons/AppIcon';
import { type Action, IconButton, Txt } from './ui';
import { useColors } from './theme';

type Anchor = { x: number; y: number; width: number; height: number };

export function ActionMenu({ label, actions, icon = 'more', trigger }: {
  label: string; actions: Action[]; icon?: IconName; trigger?: (open: () => void) => ReactNode;
}) {
  const c = useColors();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  function open() {
    Keyboard.dismiss();
    ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  }
  const close = () => setAnchor(undefined);
  const above = anchor && anchor.y > height / 2;
  const edge = anchor ? Math.max(0, above ? height - anchor.y : anchor.y + anchor.height) : 0;
  return <View ref={ref} collapsable={false}>
    {trigger ? trigger(open) : <IconButton label={label} icon={icon} onPress={open} size={icon === 'add' ? 26 : 21} />}
    {anchor && <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={styles.shade} onPress={close} />
      <View accessibilityViewIsModal style={[styles.menu, {
        width: Math.min(256, width - 24), backgroundColor: c.raised,
        right: Math.max(12, Math.min(width - 268, width - anchor.x - anchor.width)),
        maxHeight: height - edge - (above ? insets.top : insets.bottom) - 14,
      }, above ? { bottom: edge } : { top: edge }]}>
        <ScrollView keyboardShouldPersistTaps="always">
          {actions.map(({ label, icon, danger, onPress }) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
              onPress={() => { close(); onPress(); }}
              style={({ pressed }) => [styles.item, danger && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }, pressed && { backgroundColor: c.inset }]}>
              <AppIcon name={icon} size={20} color={danger ? c.red : c.ink} />
              <Txt size={16} color={danger ? c.red : c.ink} style={{ flex: 1 }}>{label}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#00000033' },
  menu: { position: 'absolute', paddingVertical: 8, overflow: 'hidden', borderRadius: 23, elevation: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 15, minHeight: 49, paddingHorizontal: 20, paddingVertical: 10 },
});
