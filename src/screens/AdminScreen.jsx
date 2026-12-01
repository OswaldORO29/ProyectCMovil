import React, { useState, useEffect, useCallback } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  StatusBar,
} from "react-native";
import { apiClient } from "../services/apiClient";

const ESTATUS_PC = ["DISPONIBLE", "OCUPADA", "MANTENIMIENTO"];
const ESTATUS_EQ = ["DISPONIBLE", "EN_USO", "MANTENIMIENTO", "BAJA"];
const TIPOS_EQUIPO = ["Proyector", "Cable HDMI", "Switch"];

function extractList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.computers)) return data.computers;
  if (Array.isArray(data.equipment)) return data.equipment;
  if (Array.isArray(data.users)) return data.users;
  if (Array.isArray(data.usuarios)) return data.usuarios;
  return [];
}

function normalizeComputer(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.computerId ?? index + 1,
    numeroInventario: item?.numeroInventario || item?.pc || `PC-${index + 1}`,
    laboratorio: item?.laboratorio || "Lab-A",
    especificaciones: item?.especificaciones || "Equipo de cómputo UTR",
    perifericosIncluidos: Array.isArray(item?.perifericosIncluidos)
      ? item.perifericosIncluidos
      : [],
    ultimoReporteFalla: item?.ultimoReporteFalla || "",
    estatus: (item?.estatus || "DISPONIBLE").toUpperCase(),
  };
}

function normalizeEquipment(item, index) {
  return {
    id: item?.id ?? item?._id ?? index + 1,
    tipo: item?.tipo || "Proyector",
    numeroSerie: item?.numeroSerie || `SER-${index + 1}`,
    laboratorio: item?.laboratorio || "Lab-A",
    descripcion: item?.descripcion || "",
    estatus: (item?.estatus || "DISPONIBLE").toUpperCase(),
  };
}

function normalizeUser(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.userId ?? index + 1,
    nombre: item?.nombre || item?.name || "Sin nombre",
    matricula: item?.matricula || "",
    email: item?.email || "",
    rol: String(item?.rol || item?.role || "USER").toUpperCase(),
  };
}

const AdminScreen = ({ user, onNavigate, onLogout }) => {
  const [activeTab, setActiveTab] = useState("computadoras");
  const [labOptions, setLabOptions] = useState([]);
  const [computers, setComputers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [users, setUsers] = useState([]);

  const [newPc, setNewPc] = useState({
    numeroInventario: "",
    laboratorio: "Lab-A",
    especificaciones: "",
    perifericosTexto: "Monitor, Teclado, Mouse",
  });

  const [newEquipment, setNewEquipment] = useState({
    tipo: "Proyector",
    numeroSerie: "",
    laboratorio: "Lab-A",
    descripcion: "",
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const topInset =
    Platform.OS === "android" ? (StatusBar.currentHeight || 28) + 12 : 16;

  const clearFeedback = () => {
    setMessage("");
    setError("");
  };

  const fetchUsers = useCallback(async () => {
    const candidatePaths = ["/api/users", "/api/auth/users"];
    for (const path of candidatePaths) {
      try {
        const { data } = await apiClient.get(path);
        setUsers(extractList(data).map(normalizeUser));
        return;
      } catch (err) {
        if (err.response?.status !== 404) {
          throw err;
        }
      }
    }
    setUsers([]);
  }, []);

  const loadAllFromApi = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [labsRes, compRes, eqRes, usersRes] = await Promise.allSettled([
        apiClient.get("/api/labs/computers/labs"),
        apiClient.get("/api/labs/computers"),
        apiClient.get("/api/labs/equipment"),
        fetchUsers(),
      ]);

      if (labsRes.status === "fulfilled") {
        const list = Array.isArray(labsRes.value.data)
          ? labsRes.value.data
          : Array.isArray(labsRes.value.data?.data)
          ? labsRes.value.data.data
          : [];
        setLabOptions(list.filter(Boolean));
      }

      if (compRes.status === "fulfilled") {
        setComputers(extractList(compRes.value.data).map(normalizeComputer));
      } else {
        setComputers([]);
        setError(
          compRes.reason?.response?.data?.message ||
            compRes.reason?.userMessage ||
            "No se pudieron cargar las computadoras."
        );
      }

      if (eqRes.status === "fulfilled") {
        setEquipment(extractList(eqRes.value.data).map(normalizeEquipment));
      } else {
        setEquipment([]);
      }

      if (usersRes.status === "rejected" && activeTab === "usuarios") {
        setError(
          usersRes.reason?.response?.data?.message ||
            usersRes.reason?.userMessage ||
            "No se pudo cargar la lista de usuarios."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [fetchUsers, activeTab]);

  useEffect(() => {
    loadAllFromApi();
  }, [loadAllFromApi]);

  const handleAddComputer = async () => {
    clearFeedback();
    const numeroInventario = newPc.numeroInventario.trim();
    const especificaciones = newPc.especificaciones.trim();
    const perifericosIncluidos = newPc.perifericosTexto
      .split(",")
      .map((i) => i.trim())
      .filter(Boolean);

    if (!numeroInventario || !especificaciones) {
      setError("Completa el número de inventario y las especificaciones.");
      return;
    }

    try {
      setSaving(true);
      await apiClient.post("/api/labs/computers", {
        numeroInventario,
        laboratorio: newPc.laboratorio,
        especificaciones,
        perifericosIncluidos,
      });

      setNewPc({ ...newPc, numeroInventario: "", especificaciones: "" });
      setMessage(`Computadora ${numeroInventario} registrada.`);
      await loadAllFromApi();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo registrar la computadora."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleComputerStatus = async (pc, nuevoEstatus) => {
    clearFeedback();
    try {
      setSaving(true);
      const { data } = await apiClient.patch(`/api/labs/computers/${pc.id}`, {
        laboratorio: pc.laboratorio,
        especificaciones: pc.especificaciones,
        perifericosIncluidos: pc.perifericosIncluidos || [],
        estatus: nuevoEstatus,
      });

      const actualizada = data?.computer || data;
      setComputers((prev) =>
        prev.map((item) =>
          item.id === pc.id
            ? {
                ...item,
                estatus: (actualizada?.estatus || nuevoEstatus).toUpperCase(),
              }
            : item
        )
      );
      setMessage(
        data?.message ||
          `Estatus de ${pc.numeroInventario} actualizado a ${nuevoEstatus}.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo actualizar el estatus."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddEquipment = async () => {
    clearFeedback();
    const numeroSerie = newEquipment.numeroSerie.trim();
    const laboratorio = newEquipment.laboratorio.trim();
    const descripcion = newEquipment.descripcion.trim();

    if (!newEquipment.tipo || !numeroSerie || !laboratorio) {
      setError("Completa tipo, número de serie y laboratorio.");
      return;
    }

    try {
      setSaving(true);
      const { data } = await apiClient.post("/api/labs/equipment", {
        tipo: newEquipment.tipo,
        numeroSerie,
        laboratorio,
        descripcion,
      });

      setNewEquipment({
        tipo: newEquipment.tipo,
        numeroSerie: "",
        laboratorio,
        descripcion: "",
      });
      setMessage(
        `Periférico ${data?.tipo || newEquipment.tipo} (${numeroSerie}) registrado.`
      );
      await loadAllFromApi();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo guardar el periférico."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEquipmentStatus = async (eq, nuevoEstatus) => {
    clearFeedback();
    try {
      setSaving(true);
      const { data } = await apiClient.patch(`/api/labs/equipment/${eq.id}`, {
        tipo: eq.tipo,
        numeroSerie: eq.numeroSerie,
        laboratorio: eq.laboratorio,
        descripcion: eq.descripcion || "",
        estatus: nuevoEstatus,
      });

      const actualizado = data?.equipment || data;
      setEquipment((prev) =>
        prev.map((item) =>
          item.id === eq.id
            ? {
                ...item,
                estatus: (actualizado?.estatus || nuevoEstatus).toUpperCase(),
              }
            : item
        )
      );
      setMessage(
        data?.message ||
          `Estatus de ${eq.numeroSerie} actualizado a ${nuevoEstatus}.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo actualizar el periférico."
      );
    } finally {
      setSaving(false);
    }
  };

  const dynamicLabs = Array.from(
    new Set(
      [
        ...labOptions,
        ...computers.map((c) => c.laboratorio),
        ...equipment.map((e) => e.laboratorio),
        "Lab-A",
        "Lab-B",
        "Redes",
      ].filter(Boolean)
    )
  );

  const cardStyle = {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  };

  const inputStyle = {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    marginBottom: 10,
  };

  const primaryBtnStyle = {
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  };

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
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#2563eb", fontSize: 11, fontWeight: "700" }}>
            UTR · ADMIN
          </Text>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#0f172a" }}>
            Panel de Control
          </Text>
          <Text style={{ fontSize: 12, color: "#64748b" }}>
            {user?.nombre || "Administrador"}
          </Text>
        </View>

        <View style={{ flexDirection: "row" }}>
          <TouchableOpacity
            style={{
              backgroundColor: "#eff6ff",
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 8,
              marginRight: 6,
            }}
            onPress={() => onNavigate("labs")}
          >
            <Text style={{ color: "#1d4ed8", fontWeight: "700", fontSize: 12 }}>
              C1
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              backgroundColor: "#eff6ff",
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 8,
              marginRight: 6,
            }}
            onPress={() => onNavigate("session")}
          >
            <Text style={{ color: "#1d4ed8", fontWeight: "700", fontSize: 12 }}>
              C3
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              backgroundColor: "#fee2e2",
              paddingHorizontal: 10,
              paddingVertical: 7,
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

      <View
        style={{
          flexDirection: "row",
          paddingHorizontal: 16,
          paddingTop: 12,
        }}
      >
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 9,
            borderRadius: 10,
            backgroundColor:
              activeTab === "computadoras" ? "#0f172a" : "#e2e8f0",
            alignItems: "center",
            marginRight: 8,
          }}
          onPress={() => {
            clearFeedback();
            setActiveTab("computadoras");
          }}
        >
          <Text
            style={{
              fontWeight: "700",
              fontSize: 12,
              color: activeTab === "computadoras" ? "#ffffff" : "#334155",
            }}
          >
            PCs ({computers.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 9,
            borderRadius: 10,
            backgroundColor: activeTab === "equipos" ? "#0f172a" : "#e2e8f0",
            alignItems: "center",
            marginRight: 8,
          }}
          onPress={() => {
            clearFeedback();
            setActiveTab("equipos");
          }}
        >
          <Text
            style={{
              fontWeight: "700",
              fontSize: 12,
              color: activeTab === "equipos" ? "#ffffff" : "#334155",
            }}
          >
            Equipos ({equipment.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 9,
            borderRadius: 10,
            backgroundColor: activeTab === "usuarios" ? "#0f172a" : "#e2e8f0",
            alignItems: "center",
          }}
          onPress={() => {
            clearFeedback();
            setActiveTab("usuarios");
          }}
        >
          <Text
            style={{
              fontWeight: "700",
              fontSize: 12,
              color: activeTab === "usuarios" ? "#ffffff" : "#334155",
            }}
          >
            Usuarios ({users.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {message ? (
          <View
            style={{
              backgroundColor: "#dcfce7",
              padding: 12,
              borderRadius: 10,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: "#15803d", fontWeight: "600" }}>
              {message}
            </Text>
          </View>
        ) : null}

        {error ? (
          <View
            style={{
              backgroundColor: "#fee2e2",
              padding: 12,
              borderRadius: 10,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: "#b91c1c", fontWeight: "600" }}>{error}</Text>
          </View>
        ) : null}

        {activeTab === "computadoras" && (
          <View>
            <View style={cardStyle}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: "#0f172a",
                  marginBottom: 8,
                }}
              >
                + Registrar Computadora
              </Text>

              <TextInput
                style={inputStyle}
                value={newPc.numeroInventario}
                onChangeText={(t) =>
                  setNewPc({ ...newPc, numeroInventario: t })
                }
                placeholder="No. Inventario (Ej. UTR-PC-01)"
                placeholderTextColor="#94a3b8"
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 10 }}
              >
                {dynamicLabs.map((lab) => {
                  const active = newPc.laboratorio === lab;
                  return (
                    <TouchableOpacity
                      key={lab}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 20,
                        backgroundColor: active ? "#2563eb" : "#f1f5f9",
                        marginRight: 6,
                      }}
                      onPress={() => setNewPc({ ...newPc, laboratorio: lab })}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: active ? "#ffffff" : "#334155",
                        }}
                      >
                        {lab}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TextInput
                style={inputStyle}
                value={newPc.especificaciones}
                onChangeText={(t) =>
                  setNewPc({ ...newPc, especificaciones: t })
                }
                placeholder="Especificaciones (Ej. Core i7, 16GB RAM)"
                placeholderTextColor="#94a3b8"
              />

              <TextInput
                style={inputStyle}
                value={newPc.perifericosTexto}
                onChangeText={(t) =>
                  setNewPc({ ...newPc, perifericosTexto: t })
                }
                placeholder="Periféricos (Monitor, Teclado, Mouse)"
                placeholderTextColor="#94a3b8"
              />

              <TouchableOpacity
                style={primaryBtnStyle}
                onPress={handleAddComputer}
                disabled={saving}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  {saving ? "Guardando..." : "Registrar PC"}
                </Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#2563eb" />
            ) : (
              computers.map((pc) => (
                <View key={pc.id} style={cardStyle}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "800",
                      color: "#0f172a",
                    }}
                  >
                    {pc.numeroInventario} · {pc.laboratorio}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: "#475569",
                      marginTop: 2,
                      marginBottom: 8,
                    }}
                  >
                    {pc.especificaciones}
                  </Text>
                  {pc.ultimoReporteFalla ? (
                    <Text
                      style={{
                        fontSize: 12,
                        color: "#b45309",
                        marginBottom: 8,
                        fontWeight: "600",
                      }}
                    >
                      Último reporte: {pc.ultimoReporteFalla}
                    </Text>
                  ) : null}

                  <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                    {ESTATUS_PC.map((st) => {
                      const active = pc.estatus === st;
                      return (
                        <TouchableOpacity
                          key={st}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: active ? "#0f172a" : "#f1f5f9",
                            marginRight: 6,
                            marginBottom: 6,
                          }}
                          onPress={() => handleComputerStatus(pc, st)}
                          disabled={saving}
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
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === "equipos" && (
          <View>
            <View style={cardStyle}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: "#0f172a",
                  marginBottom: 8,
                }}
              >
                + Registrar Periférico
              </Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {TIPOS_EQUIPO.map((tipo) => {
                  const active = newEquipment.tipo === tipo;
                  return (
                    <TouchableOpacity
                      key={tipo}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor: active ? "#0f172a" : "#f1f5f9",
                        marginRight: 6,
                        marginBottom: 6,
                      }}
                      onPress={() => setNewEquipment({ ...newEquipment, tipo })}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: active ? "#ffffff" : "#334155",
                        }}
                      >
                        {tipo}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={[inputStyle, { marginTop: 4 }]}
                value={newEquipment.numeroSerie}
                onChangeText={(t) =>
                  setNewEquipment({ ...newEquipment, numeroSerie: t })
                }
                placeholder="Número de Serie (Ej. EPS-12345)"
                placeholderTextColor="#94a3b8"
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 10 }}
              >
                {dynamicLabs.map((lab) => {
                  const active = newEquipment.laboratorio === lab;
                  return (
                    <TouchableOpacity
                      key={lab}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 20,
                        backgroundColor: active ? "#2563eb" : "#f1f5f9",
                        marginRight: 6,
                      }}
                      onPress={() =>
                        setNewEquipment({ ...newEquipment, laboratorio: lab })
                      }
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: active ? "#ffffff" : "#334155",
                        }}
                      >
                        {lab}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TextInput
                style={inputStyle}
                value={newEquipment.descripcion}
                onChangeText={(t) =>
                  setNewEquipment({ ...newEquipment, descripcion: t })
                }
                placeholder="Descripción"
                placeholderTextColor="#94a3b8"
              />

              <TouchableOpacity
                style={primaryBtnStyle}
                onPress={handleAddEquipment}
                disabled={saving}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  {saving ? "Guardando..." : "Registrar Periférico"}
                </Text>
              </TouchableOpacity>
            </View>

            {equipment.map((eq) => (
              <View key={eq.id} style={cardStyle}>
                <Text
                  style={{ fontSize: 15, fontWeight: "800", color: "#0f172a" }}
                >
                  {eq.tipo} · {eq.numeroSerie}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: "#475569",
                    marginTop: 2,
                    marginBottom: 8,
                  }}
                >
                  {eq.laboratorio}
                  {eq.descripcion ? ` · ${eq.descripcion}` : ""}
                </Text>

                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {ESTATUS_EQ.map((st) => {
                    const active = eq.estatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 8,
                          backgroundColor: active ? "#0f172a" : "#f1f5f9",
                          marginRight: 6,
                          marginBottom: 6,
                        }}
                        onPress={() => handleEquipmentStatus(eq, st)}
                        disabled={saving}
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
                </View>
              </View>
            ))}
          </View>
        )}

        {activeTab === "usuarios" && (
          <View>
            <View style={cardStyle}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: "#0f172a",
                  marginBottom: 4,
                }}
              >
                Usuarios Registrados ({users.length})
              </Text>
              <Text
                style={{ fontSize: 13, color: "#475569", marginBottom: 10 }}
              >
                Consulta las cuentas registradas en el sistema.
              </Text>
              <TouchableOpacity
                style={primaryBtnStyle}
                onPress={loadAllFromApi}
                disabled={loading}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  Actualizar Lista
                </Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#2563eb" />
            ) : users.length === 0 ? (
              <View style={cardStyle}>
                <Text style={{ fontSize: 13, color: "#475569" }}>
                  No se encontraron usuarios registrados.
                </Text>
              </View>
            ) : (
              users.map((u) => {
                const isAdmin = u.rol === "ADMIN";
                return (
                  <View key={u.id} style={cardStyle}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 4,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: "800",
                          color: "#0f172a",
                          flex: 1,
                          paddingRight: 8,
                        }}
                      >
                        {u.nombre} {u.matricula ? `(${u.matricula})` : ""}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: isAdmin ? "#1d4ed8" : "#334155",
                          backgroundColor: isAdmin ? "#dbeafe" : "#f1f5f9",
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 8,
                        }}
                      >
                        {u.rol}
                      </Text>
                    </View>

                    <Text style={{ fontSize: 13, color: "#475569" }}>
                      {u.email}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default AdminScreen;