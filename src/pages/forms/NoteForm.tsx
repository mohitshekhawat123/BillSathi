import React, { useState } from 'react';
import { DateField, Photos, Voice } from '../../components/FormFields';
import { Button, Card, Choices, Field, Muted } from '../../components/ui';
import { invalid } from '../../utils/errors';
import { at, day, id, type Note, type Repeat } from '../../utils/model';

export function NoteForm({ item, save }: { item?: Note; save: (v: Note) => void }) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [body, setBody] = useState(item?.body ?? '');
  const [voice, setVoice] = useState(item?.voice);
  const [photo, setPhoto] = useState(item?.photo);
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [remind, setRemind] = useState(!!item?.reminder);
  const [date, setDate] = useState(item?.reminder?.slice(0, 10) ?? day());
  const [time, setTime] = useState(item?.reminder?.slice(11) ?? '09:00');
  const [repeat, setRepeat] = useState<Repeat>(item?.repeat ?? 'Once');
  const [capture, selectCapture] = useState(item?.voice ? 'Voice' : item?.photo ? 'Photo' : 'Text');
  return <>
    <Card><Field label="Title (optional)" value={title} onChangeText={setTitle} />
    <Choices values={['Text', 'Voice', 'Photo']} value={capture} set={selectCapture} />
    {capture === 'Text' && <Field label="Your note" value={body} onChangeText={setBody} multiline />}
    {capture === 'Voice' && <Voice value={voice} set={setVoice} />}
    {capture === 'Photo' && <Photos value={photo} set={setPhoto} />}
    <Choices values={['Unpinned', 'Pinned']} value={pinned ? 'Pinned' : 'Unpinned'} set={v => setPinned(v === 'Pinned')} />
    </Card>
    <Button icon="bell" label={remind ? 'Remove reminder' : 'Remind me'} onPress={() => setRemind(v => !v)} />
    {remind && <Card><DateField label="Reminder date" value={date} set={setDate} /><DateField label="Reminder time" time value={time} set={setTime} /><Choices values={['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly']} value={repeat} set={setRepeat} /><Muted>Tap the reminder to open this note.</Muted></Card>}
    <Button label="Save note" icon="check" solid onPress={() => {
      if (!title.trim() && !body.trim() && !voice && !photo) return invalid('Write, record or attach something first.');
      if (remind && repeat === 'Once' && +at(date, time) <= Date.now() && item?.reminder !== date + 'T' + time) return invalid('Choose a future reminder time.');
      save({ id: item?.id ?? id(), title: title.trim(), body, photo, voice, pinned, date: item?.date ?? day(), reminder: remind ? date + 'T' + time : undefined, repeat });
    }} />
  </>;
}
