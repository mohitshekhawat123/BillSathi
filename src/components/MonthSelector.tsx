import React from 'react';
import { View } from 'react-native';
import { addMonths, at } from '../utils/model';
import { Button, s, Section } from './ui';

export function MonthSelector({ value, set }: { value: string; set: (value: string) => void }) {
  return <View style={s.inline}>
    <Button label="Previous month" icon="previous" iconOnly onPress={() => set(addMonths(value + '-01', -1).slice(0, 7))} />
    <View style={{ flex: 1, alignItems: 'center' }}><Section>{at(value + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Section></View>
    <Button label="Next month" icon="forward" iconOnly onPress={() => set(addMonths(value + '-01', 1).slice(0, 7))} />
  </View>;
}
