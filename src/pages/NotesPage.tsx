import React from 'react';
import { View } from 'react-native';
import { Button, Card, EmptyState, Field, IconTile, Muted, PageHeader, Row, Section, Txt } from '../components/ui';
import { dateLabel } from '../utils/format';
import type { Note } from '../utils/model';

export function NotesPage({ notes, query, onQuery, onAdd, onOpen }: {
  notes: Note[]; query: string; onQuery: (value: string) => void; onAdd: () => void; onOpen: (id: string) => void;
}) {
  const matches = notes.filter(n => (n.title + ' ' + n.body).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));
  return <>
    <PageHeader title="Notes" action={<Button label="Add note" solid icon="add" onPress={onAdd} />} />
    <Field label="Search notes" value={query} onChangeText={onQuery} />
    {matches.map(n => <Card key={n.id}>
      <Row>
        <IconTile icon={n.voice ? 'voice' : n.photo ? 'image' : 'notes'} tone={n.pinned ? 'gold' : 'green'} />
        <View style={{ flex: 1, minWidth: 100, gap: 3 }}><Section>{n.title || (n.voice ? 'Voice note' : n.photo ? 'Photo note' : 'Note')}</Section>{n.pinned && <Muted>Pinned</Muted>}</View>
      </Row>
      {!!n.body && <Txt>{n.body}</Txt>}
      {(n.photo || n.voice) && <Muted>{[n.photo && 'Photo attached', n.voice && 'Voice recording'].filter(Boolean).join(' · ')}</Muted>}
      {n.reminder && <Row><IconTile icon="bell" /><View style={{ flex: 1 }}><Muted>{dateLabel(n.reminder.slice(0, 10))} · {n.reminder.slice(11)} · {n.repeat}</Muted></View></Row>}
      <Button label="Open note" onPress={() => onOpen(n.id)} />
    </Card>)}
    {!matches.length && <EmptyState icon="notes" title={notes.length ? 'No matching notes' : 'No notes yet'}
      description={notes.length ? undefined : 'Save a thought, photo or voice note.'} />}
  </>;
}
