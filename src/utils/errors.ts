import { Alert } from 'react-native';

export const report = (error: unknown) => Alert.alert('Something went wrong', error instanceof Error ? error.message : String(error));
export const invalid = (message: string) => Alert.alert('Check your details', message);
