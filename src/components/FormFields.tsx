import React, { useState } from 'react';
import DatePicker from '@react-native-community/datetimepicker';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { mediaFile, pickPhoto } from '../services/device';
import { at, day } from '../utils/model';
import { clockLabel } from '../utils/shortDate';
import { report } from '../utils/errors';
import { AppIcon } from '../icons/AppIcon';
import { ActionMenu } from './ActionMenu';
import { Button, IconButton, Txt } from './ui';
import { useColors } from './theme';

export function DateField({ label, value, set, time = false }: { label: string; value: string; set: (v: string) => void; time?: boolean }) {
  const [open, show] = useState(false);
  return <View style={styles.row}>
    <Txt bold size={14}>{label}</Txt>
    <Button icon={time ? 'clock' : 'calendar'} label={time ? clockLabel(value) : at(value).toLocaleDateString('en-IN', { dateStyle: 'medium' })} onPress={() => show(true)} />
    {open && <DatePicker value={time ? at(day(), value) : at(value)} mode={time ? 'time' : 'date'} onChange={(event, d) => {
      show(false);
      if (event.type === 'set' && d) set(time ? [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, '0')).join(':') : day(d));
    }} />}
  </View>;
}

export function Photos({ value, set }: { value?: string; set?: (v?: string) => void }) {
  const c = useColors();
  function choose(camera: boolean) {
    void pickPhoto(camera).then(file => { if (file) set?.(file); }).catch(report);
  }
  return <>
    {value && <Image accessibilityLabel="Attached photo" source={{ uri: mediaFile(value).uri }} style={styles.image} resizeMode="contain" />}
    {set && <View style={styles.row}>
      <ActionMenu label="Attach receipt" trigger={open =>
        <Button label={value ? 'Replace photo' : 'Add receipt photo'} icon="image" onPress={open} />}
        actions={[
          { label: 'Take photo', icon: 'camera', onPress: () => choose(true) },
          { label: 'Choose photo', icon: 'image', onPress: () => choose(false) },
        ]} />
      {value && <IconButton label="Remove photo" icon="delete" color={c.red} onPress={() => set()} />}
    </View>}
  </>;
}

export const durationLabel = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

export const playbackHeight = 44;

export function VoicePlayback({ file }: { file: string }) {
  const c = useColors();
  const player = useAudioPlayer(mediaFile(file).uri);
  const state = useAudioPlayerStatus(player);
  const progress = state.duration ? Math.min(1, state.currentTime / state.duration) : 0;
  async function toggle() {
    if (state.playing) return player.pause();
    if (state.didJustFinish || progress >= 1) await player.seekTo(0);
    player.play();
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={state.playing ? 'Pause voice' : 'Play voice'}
    onPress={() => void toggle().catch(report)} style={styles.player}>
    <View style={[styles.play, { backgroundColor: c.primary }]}>
      <AppIcon name={state.playing ? 'pause' : 'play'} size={15} color={c.onPrimary} />
    </View>
    <View style={[styles.track, { backgroundColor: c.line }]}>
      <View style={{ backgroundColor: c.accent, height: 4, width: `${100 * progress}%` }} />
    </View>
    <Txt size={12} color={c.soft}>{durationLabel((state.playing ? state.currentTime : state.duration) || 0)}</Txt>
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { gap: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  image: { width: '100%', height: 220, borderRadius: 12 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: playbackHeight },
  play: { padding: 8, borderRadius: 20 },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
});
