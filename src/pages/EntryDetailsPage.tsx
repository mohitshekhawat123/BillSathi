import React from 'react';
import { Photos } from '../components/FormFields';
import { Button, Card, IconTile, Muted, Row, Section, Txt } from '../components/ui';
import { dateLabel } from '../utils/format';
import { money, type Account, type Entry } from '../utils/model';

export function EntryDetailsPage({ entry, accounts, onEdit, onDelete }: {
  entry: Entry; accounts: Account[]; onEdit: () => void; onDelete: () => void;
}) {
  const account = accounts.find(item => item.id === entry.account)?.name;
  return <>
    <Card>
      <Row><IconTile icon="khata" /><Txt size={31} bold>{money(entry.amount)}</Txt></Row>
      <Section>{entry.kind} · {entry.category}</Section>
      <Muted>{dateLabel(entry.date)} · {account} · {entry.mode}</Muted>
      {!!entry.note && <Txt>{entry.note}</Txt>}
      {!!entry.photo && <Photos value={entry.photo} set={() => {}} readOnly />}
    </Card>
    {!!entry.bill && <Card><Muted>This entry is linked to a bill. Deleting it marks the bill unpaid.</Muted></Card>}
    <Row><Button label="Edit" onPress={onEdit} /><Button label="Delete" danger onPress={onDelete} /></Row>
  </>;
}
