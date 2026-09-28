import React from 'react';
import { Stack } from 'expo-router';

export default function ToolsStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="qr" />
      <Stack.Screen name="leads" />
      <Stack.Screen name="whatsapp-outreach" />
    </Stack>
  );
}
