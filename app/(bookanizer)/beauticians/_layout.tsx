import React from 'react';
import { Stack } from 'expo-router';

export default function BeauticiansStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="subscriptions" />
      <Stack.Screen name="spotlight" />
    </Stack>
  );
}
