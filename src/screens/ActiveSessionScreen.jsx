import React, { useState, useEffect, useCallback } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { apiClient } from "../services/apiClient";

function extractAssignments(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (data.assignment) return [data.assignment];
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.assignments)) return data.assignments;
  if (data.assignmentId || data.id) return [data];
  return [];
}

function normalizeAssignment(item) {
  if (!item) return null;
  const assignmentId = item.assignmentId ?? item.id ?? item._id;
  const horas = Number(item.horasUso ?? 2);
  const inicioMs = item.inicio ? new Date(item.inicio).getTime() : Date.now();
  const validInicio = Number.isFinite(inicioMs) ? inicioMs : Date.now();
  const finMs = item.finEstimado
    ? new Date(item.finEstimado).getTime()
    : validInicio + Math.max(horas, 0.5) * 3600 * 1000;

  return {
    assignmentId,
    userId: item.userId,
    pc: item.pc || `Equipo #${item.computerId ?? assignmentId ?? ""}`,
    laboratorio: item.laboratorio || "Laboratorio",
    usuario: item.usuario || "",
    materia: item.materia || "No especificada",
    horasUso: Number.isFinite(horas) && horas > 0 ? horas : 2,
    finMs: Number.isFinite(finMs) ? finMs : validInicio + 2 * 3600 * 1000,
    estatus: String(item.estatus || "ASIGNADA").toUpperCase(),
  };
}

function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

const ActiveSessionScreen = ({ user, onNavigate }) => {
  const [assignment, setAssignment] = useState(null);
  const [allAssignments, setAllAssignments] = useState([]);
  const [nowMs, setNowMs] = useState(Date.now());
  const [reporteFalla, setReporteFalla] = useState(false);
  const [descripcionFalla, setDescripcionFalla] = useState("");
  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isAdmin = user?.rol === "ADMIN";

  const loadActiveSession = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await apiClient.get("/api/labs/assignments", {
        params: { estatus: "ASIGNADA" },
      });

      const list = extractAssignments(data)
        .map(normalizeAssignment)
        .filter(Boolean);

      setAllAssignments(list);

      const propia =
        list.find(
          (item) =>
            item.estatus === "ASIGNADA" &&
            (!user?.id ||
              !item.userId ||
              Number(item.userId) === Number(user.id))
        ) ||
        list.find((item) => item.estatus === "ASIGNADA") ||
        null;

      setAssignment(propia);
      setNowMs(Date.now());
    } catch (err) {
      setAssignment(null);
      setAllAssignments([]);
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo consultar la sesión activa."
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadActiveSession();
  }, [loadActiveSession]);

  useEffect(() => {
    if (!assignment) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [assignment]);

  const handleRelease = async (targetItem = assignment) => {
    if (!targetItem || releasing) return;
    setError("");
    setMessage("");

    const descLimpia = descripcionFalla.trim();
    if (reporteFalla && descLimpia.length < 5) {
      setError(
        "La descripción de la falla es obligatoria (mínimo 5 caracteres)."
      );
      return;
    }

    try {
      setReleasing(true);
      const { data } = await apiClient.patch(
        `/api/labs/assignments/${targetItem.assignmentId}/release`,
        {
          reporteFalla: Boolean(reporteFalla),
          descripcionFalla: reporteFalla ? descLimpia : "",
        }
      );

      const pcEstadoMsg = data?.pcEstatus ? ` (PC: ${data.pcEstatus})` : "";
      setMessage(
        reporteFalla
          ? `Equipo ${targetItem.pc} liberado con reporte de falla${pcEstadoMsg}.`
          : `Equipo ${targetItem.pc} liberado correctamente${pcEstadoMsg}.`
      );
      setReporteFalla(false);
      setDescripcionFalla("");
      setAssignment(null);
      await loadActiveSession();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo liberar el equipo."
      );
    } finally {
      setReleasing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.badge}>UTR · PANTALLA C3</Text>
          <Text style={styles.title}>Mi Sesión Activa</Text>
        </View>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => onNavigate("labs")}
        >
          <Text style={styles.backBtnText}>← Laboratorios</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {message ? <Text style={styles.successBox}>{message}</Text> : null}
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2563eb"
            style={{ marginTop: 32 }}
          />
        ) : !assignment ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sin computadora asignada</Text>
            <Text style={styles.mutedText}>
              No tienes una sesión activa en este momento. Selecciona una PC
              disponible en el mapa de laboratorios.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onNavigate("labs")}
            >
              <Text style={styles.primaryBtnText}>Ir a Laboratorios</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Equipo: {assignment.pc}</Text>
              <View style={styles.pill}>
                <Text style={styles.pillText}>{assignment.estatus}</Text>
              </View>
            </View>

            <View style={styles.infoGrid}>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Laboratorio</Text>
                <Text style={styles.infoValue}>{assignment.laboratorio}</Text>
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Materia</Text>
                <Text style={styles.infoValue}>{assignment.materia}</Text>
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Asignado</Text>
                <Text style={styles.infoValue}>{assignment.horasUso} h</Text>
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Restante</Text>
                <Text style={styles.infoValue}>
                  {formatRemaining(assignment.finMs - nowMs)}
                </Text>
              </View>
            </View>

            <View style={styles.switchRow}>
              <Switch
                value={reporteFalla}
                onValueChange={setReporteFalla}
                disabled={releasing}
              />
              <Text style={styles.switchLabel}>
                Reportar falla técnica (pasa PC a MANTENIMIENTO)
              </Text>
            </View>

            {reporteFalla && (
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.label}>
                  Descripción de la falla (mín. 5 caracteres):
                </Text>
                <TextInput
                  style={styles.textarea}
                  multiline
                  numberOfLines={3}
                  value={descripcionFalla}
                  onChangeText={setDescripcionFalla}
                  placeholder="Ej. El teclado no responde o no da video..."
                  placeholderTextColor="#94a3b8"
                  editable={!releasing}
                />
              </View>
            )}

            <TouchableOpacity
              style={styles.releaseBtn}
              onPress={() => handleRelease(assignment)}
              disabled={releasing}
            >
              {releasing ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.releaseBtnText}>Liberar Equipo</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {isAdmin && allAssignments.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Monitor de Sesiones Activas ({allAssignments.length})
            </Text>
            {allAssignments.map((item) => (
              <View key={item.assignmentId} style={styles.monitorRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.monitorPc}>
                    {item.pc} · {item.laboratorio}
                  </Text>
                  <Text style={styles.mutedText}>
                    {item.usuario || "Usuario"} · {item.materia}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.forceBtn}
                  onPress={() => handleRelease(item)}
                  disabled={releasing}
                >
                  <Text style={styles.forceBtnText}>Liberar</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  badge: { color: "#2563eb", fontSize: 11, fontWeight: "700" },
  title: { fontSize: 20, fontWeight: "800", color: "#0f172a" },
  backBtn: {
    backgroundColor: "#eff6ff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  backBtnText: { color: "#1d4ed8", fontWeight: "700", fontSize: 13 },
  content: { padding: 16, gap: 14 },
  successBox: {
    backgroundColor: "#dcfce7",
    color: "#15803d",
    padding: 12,
    borderRadius: 10,
    fontWeight: "600",
  },
  errorBox: {
    backgroundColor: "#fee2e2",
    color: "#b91c1c",
    padding: 12,
    borderRadius: 10,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "800", color: "#0f172a" },
  mutedText: { fontSize: 13, color: "#64748b", marginTop: 4 },
  pill: {
    backgroundColor: "#dcfce7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  pillText: { color: "#15803d", fontSize: 11, fontWeight: "700" },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  infoBox: {
    width: "48%",
    backgroundColor: "#f8fafc",
    padding: 10,
    borderRadius: 10,
  },
  infoLabel: { fontSize: 11, color: "#64748b" },
  infoValue: { fontSize: 14, fontWeight: "700", color: "#0f172a", marginTop: 2 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  switchLabel: { flex: 1, fontSize: 13, color: "#334155", fontWeight: "600" },
  label: { fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 6 },
  textarea: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 10,
    minHeight: 75,
    textAlignVertical: "top",
    color: "#0f172a",
  },
  primaryBtn: {
    backgroundColor: "#2563eb",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 14,
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700" },
  releaseBtn: {
    backgroundColor: "#dc2626",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  releaseBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  monitorRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  monitorPc: { fontWeight: "700", color: "#0f172a" },
  forceBtn: {
    backgroundColor: "#fee2e2",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  forceBtnText: { color: "#b91c1c", fontWeight: "700", fontSize: 12 },
});

export default ActiveSessionScreen;