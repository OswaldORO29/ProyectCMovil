import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";

const AssignModal = ({ visible, computer, onClose, onConfirm, loading }) => {
  const [materia, setMateria] = useState("");
  const [horasUso, setHorasUso] = useState("2");
  const [error, setError] = useState("");

  useEffect(() => {
    if (visible) {
      setMateria("");
      setHorasUso("2");
      setError("");
    }
  }, [visible, computer]);

  const handleSubmit = async () => {
    setError("");
    const materiaLimpia = materia.trim();
    const horas = Number(horasUso);

    if (!materiaLimpia) {
      setError("Ingresa el nombre de la materia.");
      return;
    }

    if (!Number.isFinite(horas) || horas < 1 || horas > 8) {
      setError("Las horas de uso deben estar entre 1 y 8.");
      return;
    }

    try {
      await onConfirm({
        computerId: computer.id,
        materia: materiaLimpia,
        horasUso: horas,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo asignar el equipo."
      );
    }
  };

  if (!computer) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.badge}>ASIGNAR EQUIPO</Text>
          <Text style={styles.title}>{computer.numeroInventario}</Text>
          <Text style={styles.subtitle}>
            {computer.laboratorio} · {computer.especificaciones}
          </Text>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={styles.label}>Materia *</Text>
          <TextInput
            style={styles.input}
            value={materia}
            onChangeText={setMateria}
            placeholder="Ej. Desarrollo Web"
            placeholderTextColor="#94a3b8"
            editable={!loading}
          />

          <Text style={styles.label}>Horas de uso (1 - 8) *</Text>
          <View style={styles.hoursRow}>
            {["1", "2", "3", "4"].map((h) => {
              const active = horasUso === h;
              return (
                <TouchableOpacity
                  key={h}
                  style={[styles.hourChip, active && styles.hourChipActive]}
                  onPress={() => setHorasUso(h)}
                  disabled={loading}
                >
                  <Text
                    style={[
                      styles.hourChipText,
                      active && styles.hourChipTextActive,
                    ]}
                  >
                    {h} h
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.confirmText}>Confirmar Asignación</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  card: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
  },
  badge: {
    color: "#2563eb",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 13,
    color: "#475569",
    marginTop: 2,
    marginBottom: 14,
  },
  errorText: {
    backgroundColor: "#fee2e2",
    color: "#b91c1c",
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: "#0f172a",
    marginBottom: 14,
  },
  hoursRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  hourChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  hourChipActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  hourChipText: {
    fontWeight: "700",
    color: "#334155",
  },
  hourChipTextActive: {
    color: "#ffffff",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
  },
  cancelText: {
    color: "#475569",
    fontWeight: "700",
  },
  confirmBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#2563eb",
    alignItems: "center",
  },
  confirmText: {
    color: "#ffffff",
    fontWeight: "700",
  },
});

export default AssignModal;