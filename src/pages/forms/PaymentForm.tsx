import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignIcon } from '../../icons/DesignIcon';
import { useColors } from '../../components/theme';
import { IconButton, Muted, Row } from '../../components/ui';
import { addDays } from '../../utils/model';
import React, { useState } from 'react';
import { DateField, Photos } from '../../components/FormFields';
import { Button, Choices, Field, Txt } from '../../components/ui';
import { invalid } from '../../utils/errors';
import { amountOf, day, type Mode, type Payment } from '../../utils/model';

export function PaymentForm({ amount: initialAmount, save, close, description }: { close: () => void; description: string; amount: number; save: (payment: Payment) => void }) {
  const [amount, setAmount] = useState(String(initialAmount / 100));
  const [date, setDate] = useState(day);
  const [mode, setMode] = useState<Mode | 'None'>('None');
  const [receipt, setReceipt] = useState<string>();

  function submit() {
    const cents = amountOf(amount);
    if (!Number.isSafeInteger(cents) || cents < 0) return invalid('Enter a valid amount.');
    if (date > day()) return invalid('Choose today or an earlier date.');
    save({ amount: cents, date, mode: mode === 'None' ? undefined : mode, receipt });
  }

  const c = useColors();
  const insets = useSafeAreaInsets();
  return <Modal visible transparent animationType="slide" onRequestClose={close}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0f14127a', paddingTop: insets.top + 24 }}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 18 }}>
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: c.line, alignSelf: 'center' }} />
        <Row><View style={{ flex: 1 }}><Txt bold size={21}>Record payment</Txt><Muted>{description}</Muted></View>
          <IconButton label="Close" icon="close" onPress={close} /></Row>
        <View style={{ gap: 6 }}><Field label="Amount paid (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
          style={{ backgroundColor: c.surface, borderWidth: 2, borderColor: c.accent, minHeight: 60, fontSize: 25, fontFamily: 'JakartaBold', borderRadius: 16 }} />
          <Muted>Change it if you paid a different amount.</Muted></View>
        <View style={{ gap: 8 }}><DateField label="Paid on" value={date} set={setDate} />
          <Choices values={['Today', 'Yesterday']} value={date === day() ? 'Today' : date === addDays(day(), -1) ? 'Yesterday' : ''}
            set={v => setDate(addDays(day(), v === 'Today' ? 0 : -1))} /></View>
        <View style={{ gap: 8 }}><Muted>Paid using (optional)</Muted>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['UPI','593SmartphoneIcon'], ['Card','593CardIcon'], ['Bank','593LandmarkIcon'], ['Cash','593BanknoteIcon']] as const).map(([v, icon]) =>
              <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: mode === v }} onPress={() => setMode(mode === v ? 'None' : v)}
                style={{ flex: 1, borderWidth: 1, borderColor: mode === v ? c.accent : c.line, backgroundColor: mode === v ? c.tint : c.paper,
                  borderRadius: 14, gap: 7, alignItems: 'center', paddingVertical: 12 }}>
                <DesignIcon asset={icon} stroke={mode === v ? c.accent : c.ink} />
                <Txt size={12} bold>{v}</Txt>
              </Pressable>)}
          </View>
        </View>
        <View style={{ gap: 8 }}><Muted>Receipt (optional)</Muted><Photos value={receipt} set={setReceipt} /></View>
        <Button label="Save payment" solid onPress={submit} />
      </ScrollView>
    </View>
  </Modal>;
}
