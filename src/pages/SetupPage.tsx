import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { BillTemplates } from '../components/BillTemplates';
import { Button, Card, IconTile, Muted, PageHeader, Row, Section, Txt } from '../components/ui';
import { billIcon } from '../icons/billIcons';
import { money, type Data } from '../utils/model';
import type { Screen } from '../utils/navigation';
import { useColors } from '../components/theme';

export function SetupPage({ step, data, allowed, hasLock, backupOptions, open, onContinue, onAllow, onPhoneSettings }: {
  step: number; data: Data; allowed: boolean; hasLock: boolean; backupOptions: ReactNode;
  open: (screen: Screen) => void; onContinue: () => void; onAllow: () => void; onPhoneSettings: () => void;
}) {
  const colors = useColors();
  if (step === 0) return <>
    <View style={[styles.welcome, { backgroundColor: colors.forest }]}>
      <IconTile icon="receipt" tone="dark" />
      <Txt size={38} bold color={colors.onForest}>Welcome to BillSaathi</Txt>
      <Txt color={colors.inverseSoft}>Set up your accounts and recurring bills. BillSaathi will remind you when a payment is due.</Txt>
    </View>
    <Button label="Start setup" icon="next" solid onPress={onContinue} />
    <Button label="Restore a backup" onPress={() => open({ name: 'backup' })} />
  </>;
  let body: ReactNode;
  switch (step) {
    case 1:
      body = <>
        <PageHeader title="Set up your accounts" subtitle="Enter the money you have now as your starting balance." />
        {data.accounts.map(a => <Card key={a.id}>
          <Row><IconTile icon="khata" /><Section>{a.name}</Section></Row><Txt size={28} bold>{money(a.opening)}</Txt>
          <Button label="Set opening balance" onPress={() => open({ name: 'account', key: a.id })} />
        </Card>)}
        <Button label="Add another account" icon="add" onPress={() => open({ name: 'account' })} />
      </>;
      break;
    case 2:
      body = <>
        <PageHeader title="Add your regular bills" subtitle="Choose a bill to start. You can add more any time." />
        <BillTemplates onSelect={template => open({ name: 'billForm', template })} />
        {data.bills.map(b => <Card key={b.id} style={styles.bill}><IconTile icon={billIcon(b.category)} /><View style={{ flex: 1 }}><Section>{b.name}</Section><Muted>{money(b.amount)}</Muted></View></Card>)}
      </>;
      break;
    case 3:
      body = <>
        <PageHeader title="Turn on reminders" subtitle="Allow notifications to hear when your bills are due." />
        <Button label={allowed ? 'Notifications allowed' : 'Allow notifications'} icon={allowed ? 'check' : 'bell'} onPress={onAllow} />
        <Card><Section>Keep reminders working</Section><Muted>In phone settings, choose Unrestricted under Battery for BillSaathi. If your phone offers Alarms &amp; reminders, allow BillSaathi there too.</Muted>
          <Button label="Open phone settings" icon="settings" onPress={onPhoneSettings} />
        </Card>
      </>;
      break;
    case 4:
      body = <><PageHeader title="Protect your app" subtitle="You can use a PIN or fingerprint to open BillSaathi." /><Button label="Set app lock" icon="lock" onPress={() => open({ name: 'lock' })} /></>;
      break;
    default:
      body = <><PageHeader title="Save your first backup" subtitle="Keep a copy you can restore on a new phone." /><Card>{backupOptions}</Card></>;
  }
  return <>
    <View accessibilityLabel={'Setup step ' + step + ' of 5'} style={styles.progress}>
      {[1, 2, 3, 4, 5].map(i => <View key={i} style={[styles.segment, { backgroundColor: i <= step ? colors.green : colors.line }]} />)}
    </View>
    {body}
    <Button label={step === 5 ? 'Finish setup' : step === 4 && !hasLock ? 'Skip for now' : 'Continue'} icon="next" solid onPress={onContinue} />
  </>;
}
const styles = StyleSheet.create({
  welcome: { padding: 26, borderRadius: 27, gap: 20, marginTop: 12 },
  progress: { flexDirection: 'row', gap: 5, marginBottom: 4 },
  segment: { flex: 1, height: 4, borderRadius: 3 },
  bill: { flexDirection: 'row', alignItems: 'center' },
});
