import React from 'react';
import { Stack } from 'expo-router';

export default function MarketplaceStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="disputes" />
      <Stack.Screen name="orders" />
      <Stack.Screen name="products" />
      <Stack.Screen name="shops" />
      <Stack.Screen name="sellers" />
      <Stack.Screen name="categories" />
      <Stack.Screen name="featured" />
    </Stack>
  );
}
