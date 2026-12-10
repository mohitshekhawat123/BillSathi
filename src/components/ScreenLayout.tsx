import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, StatusBar, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Tab } from '../utils/navigation';
import { FloatingTabs } from './FloatingTabs';
import { Button, s, Txt } from './ui';
import { useTheme } from './theme';

export function ScreenLayout({ children, pageKey, header, dock, notice }: {
  children: ReactNode; pageKey: string;
  header?: ReactNode;
  dock?: { active: Tab; onTab: (tab: Tab) => void };
  notice?: { message: string; onUndo?: () => void };
}) {
  const { colors, isDark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [footerShown, setFooterShown] = useState(true);
  const [footerHeight, setFooterHeight] = useState(72);
  const [keyboard, setKeyboard] = useState(false);
  const track = useRef({ last: 0, anchor: 0, direction: 0 });
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => { setKeyboard(false); setFooterShown(true); });
    return () => { show.remove(); hide.remove(); };
  }, []);

  function handleScroll({ nativeEvent: event }: NativeSyntheticEvent<NativeScrollEvent>) {
    const maxOffset = Math.max(0, event.contentSize.height - event.layoutMeasurement.height);
    const y = Math.max(0, Math.min(maxOffset, event.contentOffset.y));
    const state = track.current;
    if (y <= 20 || maxOffset < 50) {
      track.current = { last: y, anchor: y, direction: 0 };
      setFooterShown(true);
      return;
    }
    const direction = Math.sign(y - state.last);
    if (!direction) return;
    if (direction !== state.direction) {
      state.anchor = state.last;
      state.direction = direction;
    }
    state.last = y;
    if (y - state.anchor >= 26) setFooterShown(false);
    if (state.anchor - y >= 18) setFooterShown(true);
  }

  const dockSpace = dock && !keyboard ? footerHeight + 12 : 0;
  return <SafeAreaView edges={['left', 'right', 'top']} style={[styles.screen, { backgroundColor: colors.paper }]}>
    <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
    {header ? <View style={[styles.header, { borderBottomColor: colors.line }]}>{header}</View> : null}
    <ScrollView key={pageKey} keyboardShouldPersistTaps="handled" onScroll={dock ? handleScroll : undefined}
      scrollEventThrottle={16} contentContainerStyle={[s.content, header ? styles.belowHeader : null,
        { paddingBottom: bottom + dockSpace + 28 + (notice ? 76 : 0) }]}>
      {children}
    </ScrollView>
    {notice && <View style={[styles.notice, { bottom: bottom + dockSpace + 10, backgroundColor: colors.forest }]} accessibilityLiveRegion="polite">
      <View style={styles.noticeText}><Txt color={colors.onForest}>{notice.message}</Txt></View>
      {notice.onUndo && <Button label="Undo" onPress={notice.onUndo} />}
    </View>}
    {dock && <FloatingTabs active={dock.active} onTab={dock.onTab} visible={footerShown && !keyboard}
      bottom={bottom + 10} onLayout={event => setFooterHeight(event.nativeEvent.layout.height)} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14,
    paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  belowHeader: { paddingTop: 16 },
  notice: { position: 'absolute', left: 20, right: 20, padding: 13, borderRadius: 17,
    flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 10 },
  noticeText: { flex: 1 },
});
