import { AppIcon } from '../icons/AppIcon';
import { DesignIcon, type Artwork } from '../icons/DesignIcon';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { billIcon } from '../icons/billIcons';
import { templates } from '../utils/bills';
import { Txt } from './ui';
import { useColors } from './theme';

export function BillTemplates({ selected, picks, onSelect }: { selected?: string; picks?: string[]; onSelect: (category: string) => void }) {
  const colors = useColors();
  const art: Artwork[] = ['34ZapIcon', '34SmartphoneIcon', '34WifiIcon1', '34FlameIcon', '34DropletIcon', '34TvIcon', '34CardIcon', '34KeyIcon', '34ShieldIcon', '34BuildingIcon', '34LandmarkIcon', '34CapIcon'];
  const labels: Record<string, string> = { 'Wi-Fi': 'Broadband', Gas: 'Cooking gas', DTH: 'DTH / TV' };
  return <View style={styles.grid}>
    {(picks ? templates.slice(0, 12) : templates).map((category, index) => {
      const active = picks ? picks.includes(category) : selected === category;
      const color = active ? colors.accent : colors.ink;
      return <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onSelect(category)}
        style={({ pressed }) => [styles.tile, { backgroundColor: active ? colors.tint : colors.surface, borderColor: active ? colors.accent : colors.line, borderWidth: active ? 1.5 : 1 }, pressed && styles.pressed]}>
        {active && <View style={{ position: 'absolute', top: 7, right: 7, padding: 4, backgroundColor: colors.primary, borderRadius: 12 }}><DesignIcon asset="34CheckIcon" /></View>}
        {art[index] ? <DesignIcon asset={art[index]} stroke={color} /> : <AppIcon name={billIcon(category)} color={color} />}
        <Txt size={13} color={color} bold style={{ textAlign: 'center' }}>{labels[category] || category}</Txt>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { width: '31.5%', minHeight: 80, padding: 7, gap: 5, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});
