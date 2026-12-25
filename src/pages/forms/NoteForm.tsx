import React, { useContext, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { DateField, durationLabel, Photos, VoicePlayback } from '../../components/FormFields';
import { ActionMenu } from '../../components/ActionMenu';
import { type Action, Button, Card, Choices, IconButton, Large, Txt } from '../../components/ui';
import { useColors } from '../../components/theme';
import { AppIcon } from '../../icons/AppIcon';
import { keepMedia, pickPhoto } from '../../services/device';
import { invalid, report } from '../../utils/errors';
import { at, day, id, type Note, type Repeat } from '../../utils/model';
import { clockLabel, shortDate } from '../../utils/shortDate';

type Props = { item?: Note; save: (v: Note) => void; back: () => void; remove?: () => void };

export function NoteForm({ item, save, back, remove }: Props) {
  const c = useColors();
  const large = useContext(Large);
  const { bottom } = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [title, setTitle] = useState(item?.title ?? '');
  const [body, setBody] = useState(item?.body ?? '');
  const [voice, setVoice] = useState(item?.voice);
  const [photo, setPhoto] = useState(item?.photo);
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [remind, setRemind] = useState(!!item?.reminder);
  const [editingTime, setEditingTime] = useState(false);
  const [date, setDate] = useState(item?.reminder?.slice(0, 10) ?? day());
  const [time, setTime] = useState(item?.reminder?.slice(11) ?? '09:00');
  const [repeat, setRepeat] = useState<Repeat>(item?.repeat ?? 'Once');
  const [noteId] = useState(() => item?.id ?? id());
  const [busy, setBusy] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const { isRecording, durationMillis } = useAudioRecorderState(recorder, 250);
  const reminder = remind ? date + 'T' + time : undefined;
  const changed = title !== (item?.title ?? '') || body !== (item?.body ?? '') ||
    pinned !== (item?.pinned ?? false) || reminder !== item?.reminder || (remind && repeat !== (item?.repeat ?? 'Once')) ||
    photo !== item?.photo || voice !== item?.voice;

  function submit() {
    if (busy || recorder.isRecording) return;
    if (!title.trim() && !body.trim() && !voice && !photo) return invalid('Write, record or attach something first.');
    if (remind && repeat === 'Once' && +at(date, time) <= Date.now() && item?.reminder !== reminder) {
      editReminder();
      return invalid('Choose a future reminder time.');
    }
    save({ id: noteId, title: title.trim(), body, photo, voice, pinned, date: item?.date ?? day(), reminder, repeat });
  }
  function leave() {
    if (busy) return;
    if (recorder.isRecording) return invalid('Stop recording before leaving this note.');
    if (!changed) return back();
    Alert.alert('Save changes?', 'Your note has unsaved edits.', [
      { text: 'Discard', style: 'destructive', onPress: back },
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Save', onPress: submit },
    ]);
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => subscription.remove();
  });

  function editReminder() {
    setRemind(true);
    setEditingTime(true);
    scroll.current?.scrollTo({ y: 0 });
  }
  async function choosePhoto(camera: boolean) {
    try {
      const file = await pickPhoto(camera);
      if (file) {
        setPhoto(file);
        scroll.current?.scrollTo({ y: 0 });
      }
    } catch (error) { report(error); }
  }
  async function record() {
    if (busy) return;
    setBusy(true);
    try {
      if (recorder.isRecording) {
        await recorder.stop();
        if (recorder.uri) setVoice(keepMedia(recorder.uri, 'm4a'));
      } else {
        if (!(await requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access in your phone settings.');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        scroll.current?.scrollTo({ y: 0 });
      }
    } catch (error) { report(error); }
    finally { setBusy(false); }
  }
  const options: Action[] = [
    { label: pinned ? 'Unpin note' : 'Pin note', icon: pinned ? 'unpin' : 'pin', onPress: () => setPinned(!pinned) },
    { label: remind ? 'Edit reminder' : 'Remind me', icon: 'bell', onPress: editReminder },
  ];
  if (remind) options.push({ label: 'Remove reminder', icon: 'clock', onPress: () => setRemind(false) });
  if (remove) options.push({ label: 'Delete note', icon: 'delete', danger: true, onPress: remove });

  return <View style={styles.editor}>
    <View style={[styles.bar, { borderColor: c.line }]}>
      <IconButton label="Back" icon="back" size={25} onPress={leave} />
      <TextInput accessibilityLabel="Title (optional)" placeholder="Title" placeholderTextColor={c.soft} selectionColor={c.accent}
        value={title} onChangeText={setTitle} returnKeyType="next" onSubmitEditing={() => input.current?.focus()}
        style={[styles.title, { color: c.ink, fontSize: large ? 23 : 20 }]} />
      {isRecording || busy ? <IconButton icon="stop" label="Stop recording" color={c.red} disabled={busy} onPress={record} /> : <>
        <IconButton icon="check" color={c.accent} label="Save note" size={24} onPress={submit} />
        <ActionMenu label="Add attachment" icon="add" actions={[
          { label: voice ? 'Replace recording' : 'Voice recording', icon: 'voice', onPress: record },
          { label: 'Choose photo', icon: 'image', onPress: () => void choosePhoto(false) },
          { label: 'Camera', icon: 'camera', onPress: () => void choosePhoto(true) },
        ]} />
        <ActionMenu label="Note options" actions={options} />
      </>}
    </View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingBottom: bottom + 16 }]}>
      {(pinned || (remind && !editingTime)) && <View style={styles.tags}>
        {pinned && <Pressable accessibilityRole="button" accessibilityLabel="Unpin note" onPress={() => setPinned(false)} style={styles.tag}>
          <AppIcon name="pin" size={15} color={c.accent} /><Txt size={13} color={c.accent}>Pinned</Txt>
        </Pressable>}
        {remind && !editingTime && <Pressable accessibilityRole="button" onPress={editReminder} style={styles.tag}>
          <AppIcon name="bell" size={16} color={c.amber} />
          <Txt size={13} color={c.amber} style={{ flexShrink: 1 }}>{shortDate(date)} · {clockLabel(time)}{repeat !== 'Once' ? ' · ' + repeat : ''}</Txt>
        </Pressable>}
      </View>}
      {remind && editingTime && <Card style={{ gap: 9 }}>
        <DateField label="Reminder date" value={date} set={setDate} />
        <DateField label="Reminder time" time value={time} set={setTime} />
        <Choices values={['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly']} value={repeat} set={setRepeat} />
        <View style={styles.tags}>
          <IconButton label="Remove reminder" icon="delete" color={c.red} onPress={() => setRemind(false)} />
          <Button label="Done" icon="check" onPress={() => setEditingTime(false)} />
        </View>
      </Card>}
      {isRecording ? <View style={[styles.media, { backgroundColor: c.redTint }]}>
        <AppIcon name="voice" color={c.red} size={20} />
        <Txt bold color={c.red} style={{ flex: 1 }}>Recording · {durationLabel(durationMillis / 1000)}</Txt>
        <Button danger label="Stop" icon="stop" onPress={record} disabled={busy} />
      </View> : voice && <View style={[styles.media, { backgroundColor: c.surface }]}>
        <View style={{ flex: 1 }}><VoicePlayback file={voice} /></View>
        <IconButton label="Remove voice" icon="close" color={c.soft} onPress={() => setVoice(undefined)} />
      </View>}
      {photo && <View style={[styles.photo, { backgroundColor: c.surface }]}>
        <Photos value={photo} />
        <View style={[styles.remove, { backgroundColor: c.raised }]}>
          <IconButton label="Remove photo" icon="close" onPress={() => setPhoto(undefined)} />
        </View>
      </View>}
      <TextInput ref={input} accessibilityLabel="Your note" placeholder="Write a note…" placeholderTextColor={c.soft}
        value={body} onChangeText={setBody} multiline scrollEnabled={false} selectionColor={c.accent}
        style={[styles.body, { color: c.ink, fontSize: large ? 20 : 17, lineHeight: large ? 31 : 27 }]} />
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  editor: { width: '100%', maxWidth: 740, flex: 1, alignSelf: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, minHeight: 44, fontFamily: 'JakartaBold', paddingHorizontal: 5, paddingVertical: 4 },
  page: { flexGrow: 1, paddingHorizontal: 19, paddingTop: 12, gap: 9 },
  body: { flexGrow: 1, minHeight: 190, padding: 0, paddingTop: 3, fontFamily: 'Jakarta', textAlignVertical: 'top' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, maxWidth: '100%' },
  photo: { borderRadius: 17, overflow: 'hidden' },
  remove: { position: 'absolute', top: 6, right: 6, borderRadius: 22 },
  media: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, gap: 10, paddingVertical: 6, paddingLeft: 12, paddingRight: 4 },
});
