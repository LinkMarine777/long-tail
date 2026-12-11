// Terminal 7 for Solana Seeker: the degen terminal first (coins, paper trading), more of T7 added as tabs later.
import "./src/polyfills";

import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import MaterialCommunityIcon from "@expo/vector-icons/MaterialCommunityIcons";
import { CoinsScreen } from "./src/screens/CoinsScreen";
import { WalletScreen } from "./src/screens/WalletScreen";
import { C } from "./src/ui";

const Tab = createBottomTabNavigator();
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.panel, border: C.line, primary: C.blue, text: C.text } };

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <NavigationContainer theme={theme}>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerTitle: "TERMINAL 7",
            headerTitleStyle: { fontWeight: "800", letterSpacing: 1 },
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcon name={route.name === "Coins" ? "chart-line" : "wallet-outline"} size={size} color={color} />
            ),
          })}
        >
          <Tab.Screen name="Coins" component={CoinsScreen} />
          <Tab.Screen name="Paper wallet" component={WalletScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaView>
  );
}
