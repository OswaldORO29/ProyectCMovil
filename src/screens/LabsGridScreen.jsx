import React, { useState, useEffect, useCallback } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
  StatusBar,
} from "react-native";
import { apiClient } from "../services/apiClient";

const ESTATUS_PC = ["TODOS", "DISPONIBLE", "OCUPADA", "MANTENIMIENTO"];
const ESTATUS_EQ = ["TODOS", "DISPONIBLE", "EN_USO", "MANTENIMIENTO", "BAJA"];

function extractList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.computers)) return data.computers;
  if (Array.isArray(data.equipment)) return data.equipment;
  if (Array.isArray(data.items)) return data.items;
  return [];
}

function normalizeComputer(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.computerId ?? index + 1,
    numeroInventario:
      item?.numeroInventario ||
      item?.numero_inventario ||
      item?.pc ||
      `PC-${index + 1}`,
    laboratorio: item?.laboratorio || item?.lab || "Sin laboratorio",
    especificaciones:
      item?.especificaciones || item?.specs || "Sin especificaciones",
    perifericosIncluidos: Array.isArray(item?.perifericosIncluidos)
      ? item.perifericosIncluidos
      : [],
    ultimoReporteFalla: item?.ultimoReporteFalla || "",
    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

function normalizeEquipment(item, index) {
  return {
    id: item?.id ?? item?._id ?? index + 1,
    tipo: item?.tipo || item?.type || "Proyector",
    numeroSerie:
      item?.numeroSerie || item?.numero_serie || `SER-${index + 1}`,
    laboratorio: item?.laboratorio || item?.lab || "Sin laboratorio",
    descripcion: item?.descripcion || "",
    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

const LabsGridScreen = ({ user, onNavigate, onLogout }) => {
  const [vista, setVista] = useState("computadoras");
  const [labOptions, setLabOptions] = useState([]);
  const [laboratorio, setLaboratorio] = useState("Todos");
  const [estatusFilter, setEstatusFilter] = useState("TODOS");
  const [search, setSearch] = useState("");
  const [computers, setComputers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [selectedPc, setSelectedPc] = useState(null);
  const [materia, setMateria] = useState("Desarrollo Móvil");
  const [horasUso, setHorasUso] = useState("2");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const topInset =
    Platform.OS === "android" ? (StatusBar.currentHeight || 28) + 12 : 16;

  const fetchLabsCatalog = useCallback(async () => {
    try {
      const { data } = await apiClient.get("/api/labs/computers/labs");
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setLabOptions(list.filter(Boolean));
    } catch {
      // Se rellena con los laboratorios presentes en computadoras/equipos
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const pcParams = {};
      if (laboratorio !== "Todos") pcParams.laboratorio = laboratorio;
      if (estatusFilter !== "TODOS" && vista === "computadoras") {
        pcParams.estatus = estatusFilter;
      }
      if (search.trim()) pcParams.search = search.trim();

      const eqParams = {};
      if (laboratorio !== "Todos") eqParams.laboratorio = laboratorio;
      if (estatusFilter !== "TODOS" && vista === "equipos") {
        eqParams.estatus = estatusFilter;
      }

      const [compRes, eqRes] = await Promise.allSettled([
        apiClient.get("/api/labs/computers", { params: pcParams }),
        apiClient.get("/api/labs/equipment", { params: eqParams }),
      ]);

      if (compRes.status === "fulfilled") {
        setComputers(extractList(compRes.value.data).map(normalizeComputer));
      } else {
        setComputers([]);
        const status = compRes.reason?.response?.status;
        if (status === 401) {
          setError("La sesión expiró, toca Salir e inicia sesión de nuevo.");
        } else {
          setError(
            compRes.reason?.response?.data?.message ||
              compRes.reason?.userMessage ||
              "No se pudieron cargar las computadoras."
          );
        }
      }

      if (eqRes.status === "fulfilled") {
        setEquipment(extractList(eqRes.value.data).map(normalizeEquipment));
      } else {
        setEquipment([]);
      }
    } finally {
      setLoading(false);
    }
  }, [laboratorio, estatusFilter, search, vista]);

  useEffect(() => {
    fetchLabsCatalog();
  }, [fetchLabsCatalog]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConfirmAssign = async () => {
    if (!selectedPc) return;
    if (!materia.trim()) {
      setError("Indica la materia para asignar el equipo.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      const payload = {
        computerId: Number(selectedPc.id),
        materia: materia.trim(),
        horasUso: Number(horasUso) || 1,
      };
      if (user?.id !== undefined && user?.id !== null) {
        const parsedId = Number(user.id);
        payload.userId = Number.isNaN(parsedId) ? user.id : parsedId;
      }

      await apiClient.post("/api/labs/assignments", payload);
      setSelectedPc(null);
      await fetchData();
      onNavigate?.("session");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo completar la asignación."
      );
      setSelectedPc(null);
    } finally {
      setSubmitting(false);
    }
  };

  const laboratoriosDisponibles = [
    "Todos",
    ...Array.from(
      new Set(
        [
          ...labOptions,
          ...computers.map((c) => c.laboratorio),
          ...equipment.map((e) => e.laboratorio),
        ].filter(Boolean)
      )
    ),
  ];

  const estatusOptions = vista === "computadoras" ? ESTATUS_PC : ESTATUS_EQ;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingTop: topInset,
          paddingBottom: 14,
          paddingHorizontal: 16,
          backgroundColor: "#ffffff",
          borderBottomWidth: 1,
          borderBottomColor: "#e2e8f0",
        }}
      >
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text
            style={{
              color: "#2563eb",
              fontSize: 11,
              fontWeight: "700",
              marginBottom: 2,
            }}
          >
            UTR · PANTALLA C1
          </Text>
          <Text
            style={{
              fontSize: 19,
              fontWeight: "800",
              color: "#0f172a",
            }}
          >
            Laboratorios
          </Text>
          <Text style={{ fontSize: 12, color: "#64748b", marginTop: 1 }}>
            {user?.nombre || "Usuario"} · {user?.rol || "USER"}
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            style={{
              backgroundColor: "#eff6ff",
              paddingHorizontal: 10,
              paddingVertical: 8,
              borderRadius: 8,
              marginRight: 6,
            }}
            onPress={() => onNavigate?.("session")}
          >
            <Text style={{ color: "#1d4ed8", fontWeight: "700", fontSize: 12 }}>
              Sesión
            </Text>
          </TouchableOpacity>

          {user?.rol === "ADMIN" ? (
            <TouchableOpacity
              style={{
                backgroundColor: "#f1f5f9",
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: 8,
                marginRight: 6,
              }}
              onPress={() => onNavigate?.("admin")}
            >
              <Text
                style={{ color: "#0f172a", fontWeight: "700", fontSize: 12 }}
              >
                Admin
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={{
              backgroundColor: "#fee2e2",
              paddingHorizontal: 10,
              paddingVertical: 8,
              borderRadius: 8,
            }}
            onPress={onLogout}
          >
            <Text style={{ color: "#b91c1c", fontWeight: "700", fontSize: 12 }}>
              Salir
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={{ flexDirection: "row", marginBottom: 12 }}>
          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 11,
              borderRadius: 10,
              backgroundColor: vista === "computadoras" ? "#0f172a" : "#e2e8f0",
              alignItems: "center",
              marginRight: 8,
            }}
            onPress={() => {
              setVista("computadoras");
              setEstatusFilter("TODOS");
            }}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 13,
                color: vista === "computadoras" ? "#ffffff" : "#334155",
              }}
            >
              Computadoras ({computers.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 11,
              borderRadius: 10,
              backgroundColor: vista === "equipos" ? "#0f172a" : "#e2e8f0",
              alignItems: "center",
            }}
            onPress={() => {
              setVista("equipos");
              setEstatusFilter("TODOS");
            }}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 13,
                color: vista === "equipos" ? "#ffffff" : "#334155",
              }}
            >
              Periféricos ({equipment.length})
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 10 }}
        >
          {laboratoriosDisponibles.map((lab) => {
            const active = laboratorio === lab;
            return (
              <TouchableOpacity
                key={lab}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 20,
                  backgroundColor: active ? "#2563eb" : "#e2e8f0",
                  marginRight: 8,
                }}
                onPress={() => setLaboratorio(lab)}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: active ? "#ffffff" : "#334155",
                  }}
                >
                  {lab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 12 }}
        >
          {estatusOptions.map((st) => {
            const active = estatusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: active ? "#2563eb" : "#ffffff",
                  borderWidth: 1,
                  borderColor: active ? "#2563eb" : "#cbd5e1",
                  marginRight: 8,
                }}
                onPress={() => setEstatusFilter(st)}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: active ? "#ffffff" : "#334155",
                  }}
                >
                  {st}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {vista === "computadoras" ? (
          <TextInput
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 10,
              fontSize: 14,
              color: "#0f172a",
              marginBottom: 12,
            }}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar inventario o specs..."
            placeholderTextColor="#94a3b8"
          />
        ) : null}

        {error ? (
          <View
            style={{
              backgroundColor: "#fee2e2",
              borderWidth: 1,
              borderColor: "#fca5a5",
              padding: 12,
              borderRadius: 12,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: "#b91c1c", fontSize: 13, fontWeight: "600" }}>
              {error}
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2563eb"
            style={{ marginTop: 20 }}
          />
        ) : vista === "computadoras" ? (
          computers.length === 0 ? (
            <Text
              style={{
                textAlign: "center",
                color: "#64748b",
                marginTop: 20,
                fontSize: 14,
              }}
            >
              No hay computadoras que coincidan con el filtro.
            </Text>
          ) : (
            computers.map((pc) => {
              const available = pc.estatus === "DISPONIBLE";
              return (
                <TouchableOpacity
                  key={pc.id}
                  disabled={!available}
                  onPress={() => setSelectedPc(pc)}
                  style={{
                    backgroundColor: "#ffffff",
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: available ? "#86efac" : "#e2e8f0",
                    marginBottom: 10,
                    opacity: available ? 1 : 0.85,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: "800",
                        color: "#0f172a",
                      }}
                    >
                      {pc.numeroInventario}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "800",
                        color: available ? "#15803d" : "#475569",
                        backgroundColor: available ? "#dcfce7" : "#f1f5f9",
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                      }}
                    >
                      {pc.estatus}
                    </Text>
                  </View>

                  <Text
                    style={{
                      fontSize: 13,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    {pc.especificaciones}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#64748b" }}>
                    {pc.laboratorio}
                    {available ? " · Toca para asignar" : ""}
                  </Text>
                </TouchableOpacity>
              );
            })
          )
        ) : equipment.length === 0 ? (
          <Text
            style={{
              textAlign: "center",
              color: "#64748b",
              marginTop: 20,
              fontSize: 14,
            }}
          >
            No hay periféricos que coincidan con el filtro.
          </Text>
        ) : (
          equipment.map((eq) => (
            <View
              key={eq.id}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: 14,
                padding: 14,
                borderWidth: 1,
                borderColor: "#e2e8f0",
                marginBottom: 10,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <Text
                  style={{ fontSize: 15, fontWeight: "800", color: "#0f172a" }}
                >
                  {eq.tipo}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: "#334155",
                    backgroundColor: "#f1f5f9",
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  {eq.estatus}
                </Text>
              </View>
              <Text
                style={{ fontSize: 13, color: "#334155", marginBottom: 4 }}
              >
                Serie: {eq.numeroSerie}
              </Text>
              <Text style={{ fontSize: 12, color: "#64748b" }}>
                {eq.laboratorio}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(selectedPc)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPc(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 18,
              padding: 20,
            }}
          >
            <Text
              style={{ fontSize: 18, fontWeight: "800", color: "#0f172a" }}
            >
              Asignar {selectedPc?.numeroInventario}
            </Text>
            <Text style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}>
              {selectedPc?.laboratorio} · {selectedPc?.especificaciones}
            </Text>

            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: "#334155",
                marginBottom: 6,
              }}
            >
              Materia
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                color: "#0f172a",
                marginBottom: 12,
              }}
              value={materia}
              onChangeText={setMateria}
            />

            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: "#334155",
                marginBottom: 6,
              }}
            >
              Horas de uso
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#cbd5e1",
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                color: "#0f172a",
                marginBottom: 16,
              }}
              value={horasUso}
              onChangeText={setHorasUso}
              keyboardType="numeric"
            />

            <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
              <TouchableOpacity
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: "#e2e8f0",
                  marginRight: 8,
                }}
                onPress={() => setSelectedPc(null)}
                disabled={submitting}
              >
                <Text style={{ color: "#334155", fontWeight: "700" }}>
                  Cancelar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: "#2563eb",
                }}
                onPress={handleConfirmAssign}
                disabled={submitting}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  {submitting ? "Asignando..." : "Confirmar"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default LabsGridScreen;