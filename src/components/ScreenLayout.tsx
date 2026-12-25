import React, { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Tab } from '../utils/navigation';
import { AppIcon } from '../icons/AppIcon';
import { FloatingTabs } from './FloatingTabs';
import { ActionMenu } from './ActionMenu';
import { Button, s, Txt } from './ui';
import { useTheme } from './theme';

type Dock = { active: Tab; onTab: (tab: Tab) => void; addBill: () => void; addNote: () => void };

function Compose({ dock }: { dock: Dock }) {
  const { colors: c, isDark } = useTheme();
  const composeNote = dock.active === 'Notes';
  const label = dock.active === 'Notes' ? 'Add note' : dock.active === 'Bills' ? 'Add bill' : 'Add';
  const trigger = (onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label}
    style={({ pressed }) => [styles.fab, { backgroundColor: composeNote && isDark ? c.inset : c.primary, opacity: pressed ? 0.7 : 1 }]} onPress={onPress}>
    <AppIcon name={composeNote ? 'edit' : 'add'} color={composeNote && isDark ? c.compose : c.onPrimary} size={composeNote ? 23 : 26} />
  </Pressable>;
  return dock.active === 'Home' ? <ActionMenu label={label} trigger={trigger} actions={[
    { label: 'Add bill', icon: 'bills', onPress: dock.addBill },
    { label: 'Add note', icon: 'edit', onPress: dock.addNote },
  ]} /> : trigger(dock.active === 'Notes' ? dock.addNote : dock.addBill);
}

export function ScreenLayout({ children, footer, header, editor, dock, notice }: {
  children: ReactNode; footer?: ReactNode; header?: ReactNode; editor?: boolean; dock?: Dock;
  notice?: { message: string; onUndo?: () => void };
}) {
  const { colors, isDark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const tabs = dock && !keyboard;
  return <SafeAreaView edges={['left', 'right', 'top']} style={{ flex: 1, backgroundColor: editor ? colors.canvas : colors.paper }}>
    <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
    {header && <View style={styles.header}>{header}</View>}
    <View style={{ flex: 1 }}>
      {editor ? children : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content,
        { paddingTop: 8, paddingBottom: tabs || footer ? 8 : bottom + 22 }]}>
        {children}
      </ScrollView>}
    </View>
    {footer && <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.line, padding: 16, gap: 10, paddingBottom: bottom + 12 }}>{footer}</View>}
    {notice && <View style={[styles.notice, { backgroundColor: colors.toast, marginBottom: tabs || keyboard ? 8 : bottom + 6 }]} accessibilityLiveRegion="polite">
      <Txt color={colors.toastText} size={14} style={{ flex: 1 }}>{notice.message}</Txt>
      {notice.onUndo && <Button label="Undo" onPress={notice.onUndo} />}
    </View>}
    {tabs && <View style={[styles.compose, { paddingBottom: bottom + 8 }]}>
      <FloatingTabs active={dock.active} onTab={dock.onTab} /><Compose dock={dock} />
    </View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  compose: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, width: '100%', maxWidth: 740, alignSelf: 'center' },
  fab: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  notice: { marginHorizontal: 16, paddingHorizontal: 16, minHeight: 46, borderRadius: 18,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
});
