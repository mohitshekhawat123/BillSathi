import { Pressable, View } from 'react-native';
import { DesignIcon } from '../icons/DesignIcon';
import { DateField } from '../components/FormFields';
import { Row, Group, IconButton } from '../components/ui';
import React, { type ReactNode } from 'react';
import { BillTemplates } from '../components/BillTemplates';
import { Button, Card, Muted, PageHeader, Txt } from '../components/ui';
import { money, type Data } from '../utils/model';
import type { Screen } from '../utils/navigation';
import { useColors } from '../components/theme';

export function SetupPage({ step: raw, data, allowed, hasLock, backupOptions, open, onContinue, onAllow, onPhoneSettings, onAlarmSettings, onBack, onPick, onTime, onDays, exact }: {
  onBack: () => void; onPick: (items: string[]) => void; onTime: (time: string) => void;
  onDays: (from: number[], to: number[]) => void; exact?: boolean;
  step: number; data: Data; allowed: boolean; hasLock: boolean; backupOptions: ReactNode;
  open: (screen: Screen) => void; onContinue: () => void; onAllow: () => void; onPhoneSettings: () => void;
  onAlarmSettings?: () => void;
}) {
  const colors = useColors();
  const step = Math.max(1, raw);
  const [picks, set] = React.useState<string[]>([]);
  const offsets = data.bills.find(b => b.offsets.every(d => [0, 1, 3].includes(d)))?.offsets;
  const affected = data.bills.filter(b => offsets && b.offsets.join() === offsets.join()).map(b => b.name);
  let body: ReactNode;
  switch (step) {
    case 1:
      body = <>
        <PageHeader title="Which bills do you pay?" subtitle="Pick the ones you want reminders for. You’ll add amounts and due dates next." />
        <BillTemplates picks={picks} onSelect={v => set(picks.includes(v) ? picks.filter(i => i !== v) : [...picks, v])} />
        <Pressable onPress={() => open({ name: 'billForm' })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', borderStyle: 'dashed', backgroundColor: colors.paper, padding: 12 }}>
            <DesignIcon asset="34PlusIcon" stroke={colors.ink} /><View style={{ flex: 1 }}><Txt bold>Add another bill</Txt><Muted>Newspaper, tuition, house help and more</Muted></View>
          </Card>
        </Pressable>
        {data.bills.map(b => <Pressable key={b.id} onPress={() => open({ name: 'billForm', key: b.id })}><Txt>{b.name} · {money(b.amount)}</Txt></Pressable>)}
        <Pressable onPress={() => open({ name: 'backup' })}><Txt size={13} color={colors.accent}>Restore a backup</Txt></Pressable>
      </>;
      break;
    case 2:
      body = <>
        <PageHeader title="Get reminders on time" subtitle="BillSaathi reminds you even when the app is closed." />
        <Card><DateField time label="Remind me at" value={data.settings.time} set={onTime} />
          {offsets && <><Row>{[3,1,0].map(d => <Pressable key={d} onPress={() => onDays(offsets, offsets.includes(d) ? offsets.filter(v => v !== d) : [...offsets, d].sort((a,b) => b-a))}
            style={{ padding: 8, borderRadius: 12, borderWidth: 1, borderColor: offsets.includes(d) ? colors.accent : colors.line, backgroundColor: offsets.includes(d) ? colors.tint : colors.surface }}>
            <Txt size={12}>{d === 3 ? '3 days before' : d ? '1 day before' : 'On the day'}</Txt>
          </Pressable>)}</Row><Muted>Applies to {affected.join(', ')}.</Muted></>}
        </Card>
        <Txt bold>Allow these for on-time delivery</Txt>
        <Delivery allowed={allowed} exact={exact} notify={onAllow} alarm={onAlarmSettings ?? onPhoneSettings} settings={onPhoneSettings} />
      </>;
      break;
    case 3:
      body = <><PageHeader title="Protect your app" subtitle="You can use a PIN or fingerprint to open BillSaathi." /><Button label="Set app lock" icon="lock" onPress={() => open({ name: 'lock' })} /></>;
      break;
    default:
      body = <><PageHeader title="Save your first backup" subtitle="Keep a copy you can restore on a new phone." /><Card>{backupOptions}</Card></>;
  }
  return <>

    {step === 1 ? <Row>
      <View style={{ backgroundColor: colors.primary, borderRadius: 10, padding: 7 }}><DesignIcon asset="34BillsIcon" /></View>
      <Txt bold size={17} style={{ flex: 1 }}>BillSaathi</Txt>
      <Pressable onPress={onContinue} hitSlop={12}><Txt color={colors.soft}>Skip</Txt></Pressable>
    </Row> : <IconButton label="Back" icon="back" onPress={onBack} />}
    <View style={{ gap: 8 }}>
      <Txt size={12} bold color={colors.accent}>Step {step} of 4 · {['', 'Your bills', 'Reminders', 'Security', 'Backup'][step]}</Txt>
      <Row>{[1,2,3,4].map(i => <View key={i} style={{ flex: 1, height: 4, borderRadius: 3, backgroundColor: i <= step ? colors.primary : colors.line }} />)}</Row>
    </View>
    {body}
    <View style={{ marginTop: 'auto', gap: 12 }}>
      {step === 1 && <Txt size={12} color={colors.soft} style={{ textAlign: 'center' }}>Stays on this phone. No account or sign-up.</Txt>}
      <Button solid label={step === 4 ? 'Finish setup' : step === 3 && !hasLock ? 'Skip for now' : step === 1 && picks.length ? 'Continue with ' + picks.length + (picks.length === 1 ? ' bill' : ' bills') : 'Continue'}
        onPress={step === 1 && picks.length ? () => onPick(picks) : onContinue} />
      {step === 2 && <Pressable onPress={onContinue}><Txt color={colors.soft} style={{ textAlign: 'center' }}>I’ll do this later</Txt></Pressable>}
    </View>
  </>;
}

export function Delivery({ allowed, exact, notify, alarm, settings }: {
  allowed: boolean; exact?: boolean; notify: () => void; alarm: () => void; settings: () => void;
}) {
  const c = useColors();
  return <Group>
    {([
      ['Notifications', 'Shows bill and note reminders', '49BellIcon', allowed, notify],
      ['Alarms & reminders', 'Helps reminders arrive on time', '49AlarmIcon', exact, alarm],
      ['Unrestricted battery', 'Choose Unrestricted under Battery', '49BatteryIcon1', undefined, settings],
    ] as const).map(([title, detail, icon, ready, action]) => <Pressable key={title} onPress={ready ? settings : action}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 11 }}>
      <View style={{ padding: 9, borderRadius: 10, backgroundColor: ready ? c.tint : c.inset }}>
        <DesignIcon asset={icon} stroke={ready ? c.accent : c.ink} />
      </View>
      <View style={{ flex: 1 }}><Txt bold size={14}>{title}</Txt><Txt size={12} color={c.soft}>{detail}</Txt></View>
      <Txt size={13} bold color={ready ? c.green : 'white'} style={{ backgroundColor: ready ? c.tint : c.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 11 }}>
        {ready ? 'Allowed' : ready === false ? 'Allow' : 'Check'}
      </Txt>
    </Pressable>)}
  </Group>;
}
