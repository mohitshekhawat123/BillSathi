import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { billIcon } from '../icons/billIcons';
import { templates } from '../utils/bills';
import { IconTile, Txt } from './ui';
import { useColors } from './theme';

export function BillTemplates({ selected, onSelect }: { selected?: string; onSelect: (category: string) => void }) {
  const colors = useColors();
  return <View style={styles.grid}>
    {templates.map(category => (
      <Pressable key={category} accessibilityRole="button" accessibilityState={selected ? { selected: selected === category } : undefined}
        onPress={() => onSelect(category)} style={({ pressed }) => [styles.tile, { backgroundColor: selected === category ? colors.tint : colors.surface, borderColor: selected === category ? colors.green : colors.line }, pressed && styles.pressed]}>
        <IconTile icon={billIcon(category)} tone={selected === category ? 'dark' : 'green'} />
        <Txt size={14} bold>{category}</Txt>
      </Pressable>
    ))}
  </View>;
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', minHeight: 88, padding: 7, gap: 5, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});
