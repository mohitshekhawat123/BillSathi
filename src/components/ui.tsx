import React, { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { AppIcon, type IconName } from '../icons/AppIcon';
import { useColors } from './theme';

export const Large = createContext(false);
export function Txt({ children, size = 16, bold = false, color, maxFontSizeMultiplier }: {
  children: ReactNode; size?: number; bold?: boolean; color?: string; maxFontSizeMultiplier?: number;
}) {
  const large = useContext(Large);
  const colors = useColors();
  return <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={{
    color: color ?? colors.ink, fontSize: size + (large ? 2 : 0), fontWeight: bold ? '700' : '400',
    fontVariant: ['tabular-nums'], letterSpacing: size >= 27 ? -0.9 : 0,
  }}>{children}</Text>;
}
export const Title = ({ children }: { children: ReactNode }) => <Txt size={34} bold>{children}</Txt>;
export const Section = ({ children }: { children: ReactNode }) => <Txt size={21} bold>{children}</Txt>;
export function Muted({ children }: { children: ReactNode }) {
  return <Txt color={useColors().soft}>{children}</Txt>;
}
export const Row = ({ children }: { children: ReactNode }) => <View style={s.row}>{children}</View>;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.line }, style]}>{children}</View>;
}

export function IconTile({ icon, tone = 'green' }: { icon: IconName; tone?: 'green' | 'gold' | 'red' | 'dark' }) {
  const colors = useColors();
  const background = { green: colors.tint, gold: colors.goldTint, red: colors.redTint, dark: colors.forestTile }[tone];
  const foreground = { green: colors.green, gold: colors.amber, red: colors.red, dark: colors.onForest }[tone];
  return <View style={[s.iconTile, { backgroundColor: background }]}><AppIcon name={icon} color={foreground} /></View>;
}

export function Button({ label, onPress, solid = false, disabled = false, danger = false, icon, iconOnly = false }: {
  label: string; onPress: () => void; solid?: boolean; disabled?: boolean; danger?: boolean; icon?: IconName; iconOnly?: boolean;
}) {
  const colors = useColors();
  const color = solid ? colors.onPrimary : danger ? colors.red : colors.green;
  const backgroundColor = solid ? colors.primary : danger ? colors.redTint : colors.tint;
  return <Pressable accessibilityRole="button" accessibilityLabel={iconOnly ? label : undefined} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.button, { backgroundColor }, iconOnly && s.iconButton, (pressed || disabled) && s.dim]}>
    {icon && <AppIcon name={icon} color={color} size={20} />}
    {!iconOnly && <View style={{ flexShrink: 1 }}><Txt bold color={color}>{label}</Txt></View>}
  </Pressable>;
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const large = useContext(Large);
  const colors = useColors();
  const [focused, setFocused] = React.useState(false);
  return <View style={s.field}>
    <Txt bold>{label}</Txt>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.soft} selectionColor={colors.green}
      onFocus={event => { setFocused(true); props.onFocus?.(event); }}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }}
      style={[s.input, { fontSize: large ? 21 : 17, color: colors.ink, backgroundColor: colors.surface,
        borderColor: focused ? colors.green : colors.line }, props.multiline && s.multiline, style]} />
  </View>;
}

export function Choices<T extends string>({ values, value, set }: { values: readonly T[]; value: T; set: (v: T) => void }) {
  const colors = useColors();
  return <Row>{values.map(v => (
    <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => set(v)}
      style={({ pressed }) => [s.choice, { backgroundColor: v === value ? colors.primary : colors.surface,
        borderColor: v === value ? colors.primary : colors.line }, pressed && s.dim]}>
      <Txt bold color={v === value ? colors.onPrimary : colors.green}>{v}</Txt>
    </Pressable>
  ))}</Row>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <View style={s.pageHeader}>
    <View style={s.headerCopy}><Title>{title}</Title>{subtitle && <Muted>{subtitle}</Muted>}</View>
    {action}
  </View>;
}

export function EmptyState({ icon, title, description }: { icon: IconName; title: string; description?: string }) {
  return <Card style={s.empty}>
    <IconTile icon={icon} />
    <View style={s.headerCopy}><Section>{title}</Section>{description && <Muted>{description}</Muted>}</View>
  </Card>;
}

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9 },
  card: { padding: 18, gap: 14, borderRadius: 23, borderWidth: 1 },
  button: { minHeight: 56, minWidth: 56, maxWidth: '100%', justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 8, borderRadius: 16, paddingHorizontal: 16 },
  iconButton: { paddingHorizontal: 0 },
  dim: { opacity: 0.65 },
  field: { gap: 8 },
  input: { minHeight: 56, borderRadius: 15, borderWidth: 1, paddingHorizontal: 15, paddingVertical: 12 },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  choice: { minHeight: 56, borderWidth: 1, borderRadius: 14, justifyContent: 'center', paddingHorizontal: 14 },
  content: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, gap: 20 },
  inline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 2, flexWrap: 'wrap' },
  headerCopy: { flexGrow: 1, flexShrink: 1, gap: 4, minWidth: 0 },
  iconTile: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  empty: { flexDirection: 'row', alignItems: 'center' },
});
