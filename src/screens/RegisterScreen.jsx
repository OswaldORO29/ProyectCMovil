import React, { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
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

function extractBackendError(err) {
  const data = err?.response?.data;

  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors
      .map((item) => item?.mensaje || item?.message || item?.msg)
      .filter(Boolean)
      .join(" · ");
  }

  if (typeof data === "string" && data.trim()) {
    return data.trim();
  }

  return (
    data?.message ||
    data?.error ||
    err?.userMessage ||
    err?.message ||
    "No se pudo completar el registro."
  );
}

const RegisterScreen = ({ onRegisterSuccess, onGoToLogin }) => {
  const [nombre, setNombre] = useState("");
  const [matricula, setMatricula] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleRegister = async () => {
    setError("");
    setSuccessMsg("");

    const cleanNombre = nombre.trim();
    const cleanMatricula = matricula.trim();
    const cleanEmail = email.trim();

    if (!cleanNombre || !cleanEmail || !password) {
      setError("Completa tu nombre, correo institucional y contraseña.");
      return;
    }

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (confirmPassword && password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        nombre: cleanNombre,
        email: cleanEmail,
        password,
      };
      if (cleanMatricula) {
        payload.matricula = cleanMatricula;
      }

      const { data } = await apiClient.post("/api/auth/register", payload);

      const token = data?.token || data?.accessToken || data?.data?.token;
      const userObj = data?.user || data?.usuario || data?.data?.user || {};
      const rol = String(userObj?.rol || data?.rol || "USER").toUpperCase();

      const normalizedUser = {
        id: userObj?.id ?? data?.id ?? null,
        nombre: userObj?.nombre || userObj?.name || cleanNombre,
        matricula: userObj?.matricula || data?.matricula || cleanMatricula,
        email: userObj?.email || cleanEmail,
        rol,
      };

      if (token) {
        await AsyncStorage.setItem("utr_token", token);
        await AsyncStorage.setItem("utr_user", JSON.stringify(normalizedUser));
        await AsyncStorage.setItem("utr_role", rol);
        onRegisterSuccess?.(normalizedUser);
        return;
      }

      setSuccessMsg(
        data?.message || "Cuenta creada correctamente. Ya puedes iniciar sesión."
      );
      setTimeout(() => {
        onGoToLogin?.(cleanEmail);
      }, 1000);
    } catch (err) {
      setError(extractBackendError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 20,
          }}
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
              Crear Cuenta
            </Text>
            <Text
              style={{
                fontSize: 14,
                color: "#64748b",
                marginTop: 4,
                marginBottom: 18,
              }}
            >
              Regístrate para solicitar equipos en laboratorios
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
                    color: "#991b1b",
                    fontWeight: "800",
                    fontSize: 13,
                    marginBottom: 2,
                  }}
                >
                  No se pudo registrar
                </Text>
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

            {successMsg ? (
              <View
                style={{
                  backgroundColor: "#dcfce7",
                  borderWidth: 1,
                  borderColor: "#86efac",
                  padding: 12,
                  borderRadius: 12,
                  marginBottom: 14,
                }}
              >
                <Text
                  style={{
                    color: "#15803d",
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  {successMsg}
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
              Nombre completo *
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 15,
                color: "#0f172a",
                marginBottom: 14,
              }}
              value={nombre}
              onChangeText={setNombre}
              placeholder="Ej. Luis Gómez"
              placeholderTextColor="#94a3b8"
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
              Matrícula (opcional)
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 15,
                color: "#0f172a",
                marginBottom: 14,
              }}
              value={matricula}
              onChangeText={setMatricula}
              placeholder="Ej. 23004786"
              placeholderTextColor="#94a3b8"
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
              Correo institucional *
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 15,
                color: "#0f172a",
                marginBottom: 14,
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
              Contraseña *
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 15,
                color: "#0f172a",
                marginBottom: 14,
              }}
              value={password}
              onChangeText={setPassword}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#94a3b8"
              secureTextEntry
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
              Confirmar contraseña
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 15,
                color: "#0f172a",
                marginBottom: 14,
              }}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repite tu contraseña"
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
              onPress={handleRegister}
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
                  Registrarse
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ marginTop: 18, alignItems: "center" }}
              onPress={() => onGoToLogin?.("")}
              disabled={loading}
            >
              <Text style={{ fontSize: 14, color: "#475569" }}>
                ¿Ya tienes cuenta?{" "}
                <Text style={{ color: "#2563eb", fontWeight: "700" }}>
                  Inicia sesión
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default RegisterScreen;