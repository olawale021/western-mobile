import { Alert, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export type PickedImage = {
  uri: string;
  mimeType?: string;
  fileName?: string;
  width?: number;
  height?: number;
};

export function isImagePickerAvailable(): boolean {
  return requireOptionalNativeModule('ExponentImagePicker') != null;
}

function unavailableAlert() {
  Alert.alert(
    'Update required',
    'Image attachments need a newer app build. Reinstall the app or run a new development build with the latest native modules.',
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function pickImageFromLibrary(): Promise<PickedImage | null> {
  if (!isImagePickerAvailable()) {
    unavailableAlert();
    return null;
  }

  try {
    const ImagePicker = await import('expo-image-picker');
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Photo library access is needed to attach images.');
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      mimeType: asset.mimeType || 'image/jpeg',
      fileName: asset.fileName || `image-${Date.now()}.jpg`,
      width: asset.width,
      height: asset.height,
    };
  } catch (err: any) {
    console.error('[pickImageFromLibrary] failed', err);
    Alert.alert('Could not open gallery', err?.message || 'Please try again.');
    return null;
  }
}

/**
 * Pick an image and crop it to a 1:1 square using the OS's built-in cropper
 * (allowsEditing + aspect). Used for push-notification images.
 */
export async function pickSquareImage(): Promise<PickedImage | null> {
  if (!isImagePickerAvailable()) {
    unavailableAlert();
    return null;
  }

  try {
    const ImagePicker = await import('expo-image-picker');
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Photo library access is needed to attach images.');
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      mimeType: asset.mimeType || 'image/jpeg',
      fileName: asset.fileName || `notification-${Date.now()}.jpg`,
      width: asset.width,
      height: asset.height,
    };
  } catch (err: any) {
    console.error('[pickSquareImage] failed', err);
    Alert.alert('Could not open gallery', err?.message || 'Please try again.');
    return null;
  }
}

export async function pickImageFromCamera(): Promise<PickedImage | null> {
  if (!isImagePickerAvailable()) {
    unavailableAlert();
    return null;
  }

  try {
    const ImagePicker = await import('expo-image-picker');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Camera access is needed to take photos.');
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      mimeType: asset.mimeType || 'image/jpeg',
      fileName: asset.fileName || `photo-${Date.now()}.jpg`,
      width: asset.width,
      height: asset.height,
    };
  } catch (err: any) {
    console.error('[pickImageFromCamera] failed', err);
    Alert.alert('Could not open camera', err?.message || 'Please try again.');
    return null;
  }
}

/** @deprecated Prefer pickImageFromLibrary / pickImageFromCamera via ChatAttachmentMenu */
export async function pickImage(): Promise<PickedImage | null> {
  if (Platform.OS === 'ios') {
    return pickImageFromLibrary();
  }
  return pickImageFromLibrary();
}
