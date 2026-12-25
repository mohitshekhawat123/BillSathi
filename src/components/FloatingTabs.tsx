import { DesignIcon, type Artwork } from '../icons/DesignIcon';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon, type IconName } from '../icons/AppIcon';
import { tabs, type Tab } from '../utils/navigation';
import { Txt } from './ui';
import { useColors } from './theme';

const icons: Record<Tab, IconName> = { Home: 'home', Bills: 'bills', Notes: 'notes' };

export function FloatingTabs({ active, onTab }: {
  active: Tab; onTab: (tab: Tab) => void;
}) {
  const c = useColors();
  const art: Record<Tab, Artwork> = active === 'Home'
    ? c.ink === '#16211c' ? { Home: '64HouseIcon', Bills: '64BillsIcon', Notes: '64NotesIcon' } : { Home: '1334HouseIcon', Bills: '1334BillsIcon', Notes: '1334NotesIcon' }
    : active === 'Bills' ? { Home: '79HouseIcon', Bills: '79BillsIcon', Notes: '79NotesIcon' } : { Home: '110HouseIcon', Bills: '110BillsIcon', Notes: '110NotesIcon' };
  return <View style={{ flex: 1, padding: 6, borderRadius: 40, elevation: 6, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>
    <View style={styles.dock}>
      {tabs.map(tab => {
        const selected = tab === active;
        const color = selected ? c.accent : c.soft;
        return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected }}
          onPress={() => onTab(tab)} style={({ pressed }) => [styles.tab, selected && { backgroundColor: c.tint }, pressed && { opacity: 0.55 }]}>
          {active === 'Home' || c.ink === '#16211c' ? <DesignIcon asset={art[tab]} /> : <AppIcon name={icons[tab]} color={color} size={21} />}
          <Txt size={12} bold={selected} maxFontSizeMultiplier={1.25} color={color}>{tab}</Txt>
        </Pressable>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  dock: { width: '100%', maxWidth: 520, alignSelf: 'center', flexDirection: 'row' },
  tab: { flex: 1, minHeight: 47, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 4 },
});
