import React from 'react';
import { Tabs } from 'expo-router/js-tabs';

import { FloatingGlassNavBar } from '@/navigation/FloatingGlassNavBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingGlassNavBar state={props.state} navigateToTab={props.navigateToTab} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'bottom',
        sceneStyle: { backgroundColor: 'transparent' },
        animation: 'none',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="assistant" options={{ title: 'Assistant' }} />
      <Tabs.Screen name="modules" options={{ title: 'Modules' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
