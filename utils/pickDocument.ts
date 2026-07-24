import { Alert } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const DOC_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
];

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export type PickedDocument = {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
};

export function isDocumentPickerAvailable(): boolean {
  return requireOptionalNativeModule('ExpoDocumentPicker') != null;
}

export async function pickDocument(): Promise<PickedDocument | null> {
  if (!isDocumentPickerAvailable()) {
    Alert.alert(
      'Update required',
      'File attachments need a newer app build. Reinstall the app or run a new development build with the latest native modules.',
    );
    return null;
  }

  try {
    const DocumentPicker = await import('expo-document-picker');
    const result = await DocumentPicker.getDocumentAsync({
      type: DOC_MIME_TYPES,
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];
    if (asset.size != null && asset.size > MAX_FILE_BYTES) {
      Alert.alert('File too large', 'Please choose a file smaller than 25 MB.');
      return null;
    }

    return {
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType,
      size: asset.size ?? undefined,
    };
  } catch (err: any) {
    console.error('[pickDocument] failed', err);
    Alert.alert('Could not open files', err?.message || 'Please try again.');
    return null;
  }
}
