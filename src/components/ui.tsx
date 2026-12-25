import React, { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { AppIcon, type IconName } from '../icons/AppIcon';
import { useColors } from './theme';

export const Large = createContext(false);
export function Txt({ children, size = 15, bold = false, color, maxFontSizeMultiplier, lines, style }: {
  children: ReactNode; size?: number; bold?: boolean; color?: string; maxFontSizeMultiplier?: number;
  lines?: number; style?: StyleProp<TextStyle>;
}) {
  const large = useContext(Large);
  const colors = useColors();
  return <Text numberOfLines={lines} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[{
    color: color ?? colors.ink, fontSize: size + (large ? 3 : 0), fontFamily: bold ? (size >= 32 ? 'JakartaExtra' : size >= 17 ? 'JakartaBold' : 'JakartaSemi') : 'Jakarta', includeFontPadding: false,
    fontVariant: ['tabular-nums'], letterSpacing: size >= 22 ? -0.65 : -0.1,
  }, style]}>{children}</Text>;
}
export const Title = ({ children }: { children: ReactNode }) => <Txt size={26} bold>{children}</Txt>;
export const Section = ({ children }: { children: ReactNode }) => <Txt size={17} bold>{children}</Txt>;
export function Muted({ children }: { children: ReactNode }) {
  return <Txt size={13} color={useColors().soft}>{children}</Txt>;
}
export const Row = ({ children }: { children: ReactNode }) => <View style={s.row}>{children}</View>;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth }, style]}>{children}</View>;
}

export function Group({ title, children, color }: { title?: string; children: ReactNode; color?: string }) {
  const c = useColors();
  return <View style={{ gap: 8 }}>
    {title && <Txt bold size={16} color={color} style={{ paddingHorizontal: 5 }}>{title}</Txt>}
    <View style={{ backgroundColor: c.surface, borderRadius: 20, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
      {React.Children.toArray(children).map((child, index) => <React.Fragment key={React.isValidElement(child) ? child.key : index}>
        {index > 0 && <View style={{ marginHorizontal: 16, height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />}
        {child}
      </React.Fragment>)}
    </View>
  </View>;
}

export function IconTile({ icon, tone = 'blue' }: { icon: IconName; tone?: 'green' | 'gold' | 'red' | 'blue' }) {
  const c = useColors();
  const [backgroundColor, color] = { green: [c.greenTint, c.green], gold: [c.goldTint, c.amber], red: [c.redTint, c.red], blue: [c.inset, c.ink] }[tone];
  return <View style={[s.iconTile, { backgroundColor }]}><AppIcon name={icon} color={color} size={19} /></View>;
}

export function IconButton({ label, icon, onPress, color, size = 20, disabled }: {
  label: string; icon: IconName; onPress: () => void; color?: string; size?: number; disabled?: boolean;
}) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.iconButton, icon === 'search' || icon === 'settings' ? { backgroundColor: c.surface, borderColor: c.line, borderWidth: 1 } : null, pressed && { backgroundColor: c.inset }, disabled && s.dim]}>
    <AppIcon name={icon} color={color ?? c.ink} size={size} />
  </Pressable>;
}

export type Action = { label: string; icon: IconName; onPress: () => void; danger?: boolean };
export function ActionRow({ label, icon, onPress, danger, detail }: Action & { detail?: string }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [s.action, pressed && { backgroundColor: c.inset }]}>
    <AppIcon name={icon} size={20} color={danger ? c.red : c.soft} />
    <Txt style={{ flex: 1 }} color={danger ? c.red : c.ink}>{label}</Txt>
    {detail && <Txt color={c.accent} bold>{detail}</Txt>}
    <AppIcon name="right" color={c.soft} size={17} />
  </Pressable>;
}

export function Button({ label, onPress, solid = false, disabled = false, danger = false, icon }: {
  label: string; onPress: () => void; solid?: boolean; disabled?: boolean; danger?: boolean; icon?: IconName;
}) {
  const c = useColors();
  const color = solid ? c.onPrimary : danger ? c.red : c.accent;
  const backgroundColor = solid ? c.primary : danger ? c.redTint : c.inset;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.button, { backgroundColor }, solid && s.solid, (pressed || disabled) && s.dim]}>
    {icon && <AppIcon name={icon} color={color} size={18} />}
    <Txt bold size={solid ? 16 : 14} style={{ flexShrink: 1, textAlign: 'center' }} color={color}>{label}</Txt>
  </Pressable>;
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const large = useContext(Large);
  const c = useColors();
  const [focused, setFocused] = React.useState(false);
  return <View style={{ gap: 5 }}>
    <Txt size={13} bold color={c.soft}>{label}</Txt>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={c.soft} selectionColor={c.accent}
      onFocus={event => { setFocused(true); props.onFocus?.(event); }}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }}
      style={[s.input, { fontSize: large ? 19 : 16, color: c.ink, backgroundColor: c.inset,
        borderColor: focused ? c.accent : 'transparent' }, props.multiline && s.multiline, style]} />
  </View>;
}

export function Choices<T extends string>({ values, value, set }: { values: readonly T[]; value: T; set: (v: T) => void }) {
  const c = useColors();
  return <View style={s.choices}>{values.map(v => (
    <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => set(v)}
      style={({ pressed }) => [s.choice, { backgroundColor: v === value ? c.tint : c.inset }, pressed && s.dim]}>
      {v === value && <AppIcon name="check" color={c.accent} size={15} />}
      <Txt size={14} bold={v === value} color={v === value ? c.accent : c.ink} style={{ flexShrink: 1 }}>{v}</Txt>
    </Pressable>
  ))}</View>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <View style={s.inline}>
    <View style={s.headerCopy}><Title>{title}</Title>{subtitle && <Muted>{subtitle}</Muted>}</View>
    {action}
  </View>;
}

export function EmptyState({ icon, title, description }: { icon: IconName; title: string; description?: string }) {
  const c = useColors();
  return <View style={s.empty}>
    <AppIcon name={icon} size={34} color={c.soft} />
    <Section>{title}</Section>
    {description && <Txt color={c.soft} size={14} style={{ textAlign: 'center' }}>{description}</Txt>}
  </View>;
}

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  card: { padding: 16, gap: 13, borderRadius: 20 },
  button: { minHeight: 44, maxWidth: '100%', justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 6, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 8 },
  solid: { alignSelf: 'stretch', minHeight: 48 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dim: { opacity: 0.5 },
  input: { minHeight: 46, fontFamily: 'Jakarta', borderRadius: 12, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 9 },
  multiline: { minHeight: 95, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { minHeight: 44, maxWidth: '100%', flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 22 },
  content: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 16, flexGrow: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerCopy: { flex: 1, gap: 3, minWidth: 0 },
  iconTile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 44 },
});
