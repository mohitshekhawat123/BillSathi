import React, { useState } from 'react';
import DatePicker from '@react-native-community/datetimepicker';
import { Image, View } from 'react-native';
import { RecordingPresets, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { keepMedia, mediaFile, pickPhoto } from '../services/device';
import { at, day, type Account } from '../utils/model';
import { report } from '../utils/errors';
import { Button, Row, Txt } from './ui';

export function DateField({ label, value, set, time = false }: { label: string; value: string; set: (v: string) => void; time?: boolean }) {
  const [open, show] = useState(false);
  return <View style={{ gap: 8 }}><Txt bold>{label}</Txt><Button label={time ? value : at(value).toLocaleDateString('en-IN', { dateStyle: 'medium' })} onPress={() => show(true)} />
    {open && <DatePicker value={time ? at(day(), value) : at(value)} mode={time ? 'time' : 'date'} onChange={(event, d) => {
      show(false);
      if (event.type === 'set' && d) set(time ? [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, '0')).join(':') : day(d));
    }} />}</View>;
}
export function Photos({ value, set, readOnly = false }: { value?: string; set: (v?: string) => void; readOnly?: boolean }) {
  return <>{value && <Image accessibilityLabel="Attached photo" source={{ uri: mediaFile(value).uri }} style={{ width: '100%', height: 220, borderRadius: 12 }} resizeMode="contain" />}
    {!readOnly && <Row><Button label="Take photo" icon="camera" onPress={() => void pickPhoto(true).then(v => v && set(v)).catch(report)} /><Button label="Choose photo" icon="image" onPress={() => void pickPhoto(false).then(v => v && set(v)).catch(report)} />{value && <Button label="Remove photo" onPress={() => set()} />}</Row>}</>;
}
export function Voice({ value, set }: { value?: string; set: (v?: string) => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);
  const player = useAudioPlayer(value ? mediaFile(value).uri : null);
  const playback = useAudioPlayerStatus(player);
  return <Row><Button label={state.isRecording ? 'Stop recording' : 'Record voice'} icon="voice" onPress={() => void (async () => {
    if (recorder.isRecording) {
      await recorder.stop();
      if (recorder.uri) set(keepMedia(recorder.uri, 'm4a'));
    } else {
      if (!(await requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access in your phone settings.');
      player.pause();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    }
  })().catch(report)} />{value && <>
    <Button label={playback.playing ? 'Pause voice' : 'Play voice'} onPress={() => {
      if (playback.playing) player.pause();
      else void (async () => { if (playback.didJustFinish || playback.currentTime >= playback.duration) await player.seekTo(0); player.play(); })().catch(report);
    }} />
    <Button label="Remove voice" onPress={() => set()} />
  </>}</Row>;
}
export function AccountChoices({ accounts, value, set }: { accounts: Account[]; value: string; set: (v: string) => void }) {
  return <Row>{accounts.map(a => <Button key={a.id} label={a.name} solid={value === a.id} onPress={() => set(a.id)} />)}</Row>;
}
