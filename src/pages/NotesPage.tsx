import React, { useContext, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { ActionMenu } from '../components/ActionMenu';
import { playbackHeight, VoicePlayback } from '../components/FormFields';
import { EmptyState, IconButton, Large, PageHeader, Row, Txt } from '../components/ui';
import { useColors } from '../components/theme';
import { mediaFile } from '../services/device';
import { AppIcon } from '../icons/AppIcon';
import { clockLabel, shortDate } from '../utils/shortDate';
import { addDays, at, type Note } from '../utils/model';

const filters = { 'All notes': 'notes', Reminders: 'bell', Photos: 'image', Voice: 'voice' } as const;
type Filter = keyof typeof filters;

function sectionFor(note: Note, today: string, startOfWeek: string) {
  if (note.pinned) return 'Pinned';
  if (note.date >= startOfWeek && note.date <= today) return 'This week';
  if (note.date.slice(0, 7) === today.slice(0, 7)) return 'This month';
  return at(note.date).toLocaleDateString('en-IN', {
    month: 'long', year: note.date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

function NoteTile({ note, onOpen, width, fontScale }: { note: Note; onOpen: () => void; width: number; fontScale: number }) {
  const c = useColors();
  const title = note.title || (note.voice ? 'Voice note' : note.photo ? 'Photo note' : 'Text note');
  const date = note.reminder?.slice(0, 10) ?? note.date;
  const textHeight = width - styles.previewText.margin * 2 - (note.voice ? playbackHeight : 0);
  const lines = Math.max(1, Math.floor(textHeight / (styles.previewText.lineHeight * fontScale)));
  return <View style={{ width, gap: 7 }}>
    <View style={[styles.preview, { backgroundColor: c.surface }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Open note, ' + title + ', ' + shortDate(date)}
        onPress={onOpen} style={({ pressed }) => [styles.open, pressed && { opacity: 0.6 }]}>
        {note.photo ? <Image source={{ uri: mediaFile(note.photo).uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> :
          note.body.trim() ? <Txt size={13} lines={lines} style={styles.previewText}>{note.body.trim()}</Txt> :
          <View style={styles.symbol}><AppIcon name={note.voice ? 'voice' : 'notes'} color={c.soft} size={27} /></View>}
      </Pressable>
      {note.voice && <View style={styles.playback}><VoicePlayback file={note.voice} /></View>}
    </View>
    <Pressable onPress={onOpen} accessible={false} style={styles.caption}>
      <Txt size={14} bold lines={2} style={styles.center}>{title}</Txt>
      {note.reminder ? <View style={styles.reminder}>
        <AppIcon name="bell" size={12} color={c.amber} />
        <Txt size={12} color={c.amber} style={[styles.center, { flexShrink: 1 }]}>{shortDate(date)} · {clockLabel(note.reminder.slice(11))}</Txt>
      </View> : <Txt size={12} color={c.soft}>{shortDate(date)}</Txt>}
    </Pressable>
  </View>;
}

export function NotesPage({ notes, query, onQuery, onOpen, today }: {
  notes: Note[]; query: string; onQuery: (value: string) => void; onOpen: (id: string) => void; today: string;
}) {
  const c = useColors();
  const [search, show] = useState(!!query);
  const [filter, setFilter] = useState<Filter>('All notes');
  const large = useContext(Large);
  const { width, fontScale } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const available = measured || Math.min(width, 740) - 32;
  const columns = Math.max(1, Math.min(5, Math.floor((available + 12) / ((large ? 164 : 123) * Math.max(1, fontScale)))));
  const cell = Math.floor((available - 12 * (columns - 1)) / columns);
  const startOfWeek = addDays(today, -((at(today).getDay() + 6) % 7));
  const term = query.trim().toLowerCase();
  const matches = notes.filter(n => (n.title + ' ' + n.body).toLowerCase().includes(term)
    && (filter === 'All notes' || (filter === 'Reminders' ? n.reminder : filter === 'Voice' ? n.voice : n.photo)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));
  const sections = new Map<string, Note[]>();
  for (const note of matches) {
    const label = sectionFor(note, today, startOfWeek);
    if (!sections.has(label)) sections.set(label, []);
    sections.get(label)!.push(note);
  }
  return <>
    <PageHeader title="Notes" subtitle={filter === 'All notes' ? matches.length + (matches.length === 1 ? ' note' : ' notes') : filter + ' · ' + matches.length}
      action={<Row>
        <IconButton label={search ? 'Close search' : 'Search notes'} icon={search ? 'close' : 'search'} onPress={() => { onQuery(''); show(!search); }} />
        {(notes.length > 0 || filter !== 'All notes') && <ActionMenu label="Filter notes" actions={(Object.keys(filters) as Filter[]).map(label => ({
          label, icon: filter === label ? 'check' : filters[label], onPress: () => setFilter(label),
        }))} />}
      </Row>} />
    {search && <View style={[styles.search, { backgroundColor: c.inset }]}>
      <AppIcon name="search" size={18} color={c.soft} />
      <TextInput autoFocus accessibilityLabel="Search notes" placeholder="Search notes" value={query} onChangeText={onQuery}
        placeholderTextColor={c.soft} selectionColor={c.accent} style={{ flex: 1, color: c.ink, fontSize: large ? 19 : 16, fontFamily: 'Jakarta' }} />
    </View>}
    <View onLayout={e => setMeasured(e.nativeEvent.layout.width)} style={{ gap: 22 }}>
      {Array.from(sections, ([label, items]) => <View key={label} style={{ gap: 10 }}>
        <View style={styles.section}>
          {label === 'Pinned' && <AppIcon name="pin" color={c.accent} size={16} />}
          <Txt bold size={16}>{label}</Txt>
        </View>
        <View style={styles.grid}>{items.map(note =>
          <NoteTile key={note.id} note={note} width={cell} fontScale={fontScale} onOpen={() => onOpen(note.id)} />)}
        </View>
      </View>)}
      {!matches.length && <EmptyState icon="notes" title={notes.length ? 'No matching notes' : 'No notes yet'}
        description={notes.length ? 'Try another search or filter.' : 'Tap the pencil to write, record or add a photo.'} />}
    </View>
  </>;
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingLeft: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 18 },
  preview: { aspectRatio: 1, overflow: 'hidden', borderRadius: 15 },
  open: { flex: 1, overflow: 'hidden' },
  symbol: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  previewText: { margin: 11, lineHeight: 19 },
  playback: { paddingHorizontal: 9 },
  caption: { alignItems: 'center', gap: 3, minHeight: 42 },
  center: { textAlign: 'center' },
  search: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 14, minHeight: 46, borderRadius: 24 },
  reminder: { flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
});
