import React, { useState, useEffect } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiClient } from "../services/apiClient";

const LoginScreen = ({ onLoginSuccess, onGoToRegister, initialEmail = "" }) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const handleLogin = async () => {
    setError("");
    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      setError("Ingresa tu correo institucional y contraseña.");
      return;
    }

    try {
      setLoading(true);
      const { data } = await apiClient.post("/api/auth/login", {
        email: cleanEmail,
        password,
      });

      const token = data?.token || data?.accessToken || data?.data?.token;
      const userObj = data?.user || data?.usuario || data?.data?.user || {};
      const rol = String(userObj?.rol || data?.rol || "USER").toUpperCase();

      if (!token) {
        setError("El servidor no devolvió un token válido.");
        return;
      }

      const normalizedUser = {
        id: userObj?.id ?? data?.id ?? null,
        nombre: userObj?.nombre || userObj?.name || cleanEmail.split("@")[0],
        matricula: userObj?.matricula || data?.matricula || "",
        email: userObj?.email || cleanEmail,
        rol,
      };

      await AsyncStorage.setItem("utr_token", token);
      await AsyncStorage.setItem("utr_user", JSON.stringify(normalizedUser));
      await AsyncStorage.setItem("utr_role", rol);

      onLoginSuccess(normalizedUser);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.userMessage ||
          "Credenciales inválidas o error de conexión."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "center", padding: 20 }}
      >
        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 20,
            padding: 24,
            borderWidth: 1,
            borderColor: "#e2e8f0",
          }}
        >
          <Text
            style={{
              color: "#2563eb",
              fontSize: 12,
              fontWeight: "700",
              marginBottom: 6,
            }}
          >
            UTR · PROYECTO C
          </Text>
          <Text
            style={{
              fontSize: 24,
              fontWeight: "800",
              color: "#0f172a",
            }}
          >
            Control de Laboratorios
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: "#64748b",
              marginTop: 4,
              marginBottom: 20,
            }}
          >
            Inicia sesión con tu cuenta de equipo-c2
          </Text>

          {error ? (
            <View
              style={{
                backgroundColor: "#fee2e2",
                borderWidth: 1,
                borderColor: "#fca5a5",
                padding: 12,
                borderRadius: 12,
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  color: "#b91c1c",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {error}
              </Text>
            </View>
          ) : null}

          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: "#334155",
              marginBottom: 6,
            }}
          >
            Correo institucional
          </Text>
          <TextInput
            style={{
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontSize: 15,
              color: "#0f172a",
              marginBottom: 16,
            }}
            value={email}
            onChangeText={setEmail}
            placeholder="alumno@equipo-c2.utr"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
          />

          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: "#334155",
              marginBottom: 6,
            }}
          >
            Contraseña
          </Text>
          <TextInput
            style={{
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontSize: 15,
              color: "#0f172a",
              marginBottom: 16,
            }}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            editable={!loading}
          />

          <TouchableOpacity
            style={{
              backgroundColor: "#2563eb",
              borderRadius: 12,
              paddingVertical: 14,
              alignItems: "center",
              marginTop: 4,
            }}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text
                style={{
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Iniciar Sesión
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ marginTop: 18, alignItems: "center" }}
            onPress={onGoToRegister}
            disabled={loading}
          >
            <Text style={{ fontSize: 14, color: "#475569" }}>
              ¿No tienes cuenta?{" "}
              <Text style={{ color: "#2563eb", fontWeight: "700" }}>
                Regístrate aquí
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default LoginScreen;