import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../ui/components';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  return <Tabs backBehavior="initialRoute" screenOptions={{ headerShown: false, lazy: false,
    sceneStyle: { backgroundColor: colors.background }, tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.muted, tabBarHideOnKeyboard: true,
    tabBarStyle: { backgroundColor: '#081a10', borderTopColor: colors.line, height: 76 + bottom, paddingTop: 8, paddingBottom: bottom },
    tabBarActiveBackgroundColor: '#112d1d', tabBarItemStyle: { borderRadius: 10, marginHorizontal: 3 },
  }}>
    {([['index', 'Home', '⌂'], ['devices', 'Dispositivi', '▣'], ['events', 'Eventi', '≡'], ['settings', 'Impostazioni', '⚙']] as const).map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title,
      tabBarAccessibilityLabel: title,
      tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 23 }} maxFontSizeMultiplier={1.2}>{icon}</Text>,
      tabBarLabel: ({ color }) => <Text numberOfLines={2} maxFontSizeMultiplier={1.4} style={{ color, fontSize: 12, fontWeight: '600', textAlign: 'center', paddingHorizontal: 3, paddingBottom: 4 }}>{title}</Text>,
    }} />)}
  </Tabs>;
}
