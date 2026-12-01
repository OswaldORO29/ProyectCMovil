import React, { useState, useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import LabsGridScreen from "./src/screens/LabsGridScreen";
import ActiveSessionScreen from "./src/screens/ActiveSessionScreen";
import AdminScreen from "./src/screens/AdminScreen";

export default function App() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [prefillEmail, setPrefillEmail] = useState("");
  const [screen, setScreen] = useState("labs");
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await AsyncStorage.getItem("utr_token");
        const rawUser = await AsyncStorage.getItem("utr_user");
        if (token && rawUser) {
          const parsed = JSON.parse(rawUser);
          if (parsed && (parsed.email || parsed.nombre || parsed.rol)) {
            setUser(parsed);
            setScreen(parsed?.rol === "ADMIN" ? "admin" : "labs");
            return;
          }
        }
        await AsyncStorage.multiRemove(["utr_token", "utr_user", "utr_role"]);
        setUser(null);
      } catch {
        await AsyncStorage.multiRemove(["utr_token", "utr_user", "utr_role"]);
        setUser(null);
      } finally {
        setBooting(false);
      }
    };
    restoreSession();
  }, []);

  const handleLoginSuccess = (loggedUser) => {
    setUser(loggedUser);
    setScreen(loggedUser?.rol === "ADMIN" ? "admin" : "labs");
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove(["utr_token", "utr_user", "utr_role"]);
    setUser(null);
    setAuthScreen("login");
    setScreen("labs");
  };

  if (booting) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#f8fafc",
        }}
      >
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!user) {
    if (authScreen === "register") {
      return (
        <RegisterScreen
          onRegisterSuccess={handleLoginSuccess}
          onGoToLogin={(emailToFill) => {
            if (emailToFill) setPrefillEmail(emailToFill);
            setAuthScreen("login");
          }}
        />
      );
    }

    return (
      <LoginScreen
        initialEmail={prefillEmail}
        onLoginSuccess={handleLoginSuccess}
        onGoToRegister={() => setAuthScreen("register")}
      />
    );
  }

  if (screen === "admin" && user.rol === "ADMIN") {
    return (
      <AdminScreen
        user={user}
        onNavigate={setScreen}
        onLogout={handleLogout}
      />
    );
  }

  if (screen === "session") {
    return <ActiveSessionScreen user={user} onNavigate={setScreen} />;
  }

  return (
    <LabsGridScreen
      user={user}
      onNavigate={setScreen}
      onLogout={handleLogout}
    />
  );
}