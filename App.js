import React, { useEffect, useState, useCallback } from "react";
import { View, ActivityIndicator, AppState } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { getDB } from "./src/db/database";
import { isPinSet } from "./src/utils/auth";

import SetPinScreen from "./src/screens/SetPinScreen";
import LockScreen from "./src/screens/LockScreen";
import HomeScreen from "./src/screens/HomeScreen";
import MembersListScreen from "./src/screens/MembersListScreen";
import MemberDetailScreen from "./src/screens/MemberDetailScreen";
import AddEditMemberScreen from "./src/screens/AddEditMemberScreen";
import RecordCotisationScreen from "./src/screens/RecordCotisationScreen";
import VersementScreen from "./src/screens/VersementScreen";
import ReportsScreen from "./src/screens/ReportsScreen";
import SyncScreen from "./src/screens/SyncScreen";
import ReglementScreen from "./src/screens/ReglementScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import { COLORS } from "./src/theme";

const Stack = createNativeStackNavigator();

export default function App() {
  const [ready, setReady] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    (async () => {
      await getDB(); // initialise le schéma au premier lancement
      setPinConfigured(await isPinSet());
      setReady(true);
    })();
  }, []);

  // Reverrouille l'application quand elle revient au premier plan après avoir été en arrière-plan
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        setUnlocked(false);
      }
    });
    return () => sub.remove();
  }, []);

  const handlePinConfigured = useCallback(() => {
    setPinConfigured(true);
    setUnlocked(true);
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.navy }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }

  if (!pinConfigured) {
    return <SetPinScreen onDone={handlePinConfigured} />;
  }

  if (!unlocked) {
    return <LockScreen onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.navy },
            headerTintColor: "#fff",
            headerTitleStyle: { fontWeight: "700" },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: "Caisse Sociale" }} />
          <Stack.Screen name="Members" component={MembersListScreen} options={{ title: "Membres" }} />
          <Stack.Screen name="MemberDetail" component={MemberDetailScreen} options={{ title: "Fiche membre" }} />
          <Stack.Screen name="AddEditMember" component={AddEditMemberScreen} options={{ title: "Membre" }} />
          <Stack.Screen name="RecordCotisation" component={RecordCotisationScreen} options={{ title: "Nouvelle cotisation" }} />
          <Stack.Screen name="Versement" component={VersementScreen} options={{ title: "Versement au trésorier" }} />
          <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: "Rapports" }} />
          <Stack.Screen name="Sync" component={SyncScreen} options={{ title: "Synchronisation" }} />
          <Stack.Screen name="Reglement" component={ReglementScreen} options={{ title: "Règlement intérieur" }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Paramètres" }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
