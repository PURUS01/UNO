import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { IntroSplash } from '@/components/intro-splash';
import { Colors } from '@/constants/theme';
import { OnlinePlayersProvider } from '@/lib/online-players';
import { cleanUpUpdates } from '@/lib/updates';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    LilitaOne_400Regular,
    Nunito_600SemiBold,
    Nunito_800ExtraBold,
  });
  // The opening animation plays once per app launch, over the first screen.
  const [intro, setIntro] = useState(true);
  const endIntro = useCallback(() => setIntro(false), []);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  // Remove update files already installed, so they do not take up storage.
  useEffect(() => cleanUpUpdates(), []);

  if (!loaded && !error) return null;

  return (
    <OnlinePlayersProvider>
    <View style={styles.root}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: Colors.bgBottom },
        }}
      />
      {intro ? <IntroSplash onDone={endIntro} /> : null}
    </View>
    </OnlinePlayersProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bgBottom,
  },
});
