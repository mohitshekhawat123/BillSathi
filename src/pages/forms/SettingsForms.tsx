import React, { useState } from 'react';
import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Choices, Field } from '../../components/ui';
import { report } from '../../utils/errors';
import { amountOf } from '../../utils/model';

export const pinKey = 'billsaathi-pin';
export const biometricKey = 'billsaathi-biometric';

export function AmountForm({ label, initial, save }: { label: string; initial: number; save: (amount: number) => void }) {
  const [amount, setAmount] = useState(String(initial / 100));
  return <><Field label={label} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
    <Button label="Save" solid onPress={() => {
      const cents = amountOf(amount);
      if (!Number.isFinite(cents) || cents < 0) Alert.alert('Enter a valid amount');
      else save(cents);
    }} /></>;
}
export function LockForm({ hasPin, fingerprint, onChange }: { hasPin: boolean; fingerprint: boolean; onChange: (pin: boolean, bio: boolean) => void }) {
  const [existing, setExisting] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [bio, setBio] = useState(fingerprint);
  const [remove, setRemove] = useState(false);
  return <>{hasPin && <Field label="Current PIN" keyboardType="number-pad" secureTextEntry value={existing} onChangeText={setExisting} />}
    {!remove && <><Field label="New PIN (4 to 8 digits)" keyboardType="number-pad" secureTextEntry value={pin} onChangeText={setPin} /><Field label="Repeat new PIN" keyboardType="number-pad" secureTextEntry value={confirm} onChangeText={setConfirm} /></>}
    {hasPin && <Button label={remove ? 'Keep PIN' : 'Remove PIN'} onPress={() => setRemove(v => !v)} />}
    <Choices values={['Fingerprint off', 'Fingerprint on']} value={bio ? 'Fingerprint on' : 'Fingerprint off'} set={v => setBio(v === 'Fingerprint on')} />
    <Button label="Save lock settings" solid onPress={() => void (async () => {
      if (hasPin && existing !== await SecureStore.getItemAsync(pinKey)) return Alert.alert('Current PIN did not match');
      if (!remove && (pin || confirm) && (!/^\d{4,8}$/.test(pin) || pin !== confirm)) return Alert.alert('Enter the same 4 to 8 digit PIN twice');
      if (bio !== fingerprint) {
        if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return Alert.alert('Set up fingerprint unlock in your phone settings first');
        const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm app lock change', disableDeviceFallback: true });
        if (!result.success) return;
      }
      if (remove) await SecureStore.deleteItemAsync(pinKey);
      else if (pin) await SecureStore.setItemAsync(pinKey, pin);
      await SecureStore.setItemAsync(biometricKey, bio ? 'yes' : 'no');
      onChange(!remove && (hasPin || !!pin), bio);
    })().catch(report)} /></>;
}
