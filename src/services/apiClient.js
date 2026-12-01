import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  "https://proyecto-idgs9-v1.onrender.com";

const API_TOKEN =
  process.env.EXPO_PUBLIC_API_TOKEN ||
  process.env.EXPO_PUBLIC_API_APP_TOKEN ||
  "utr-idgs9-equipo-c2-3730ddaef71af73dc54ff8d9";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
    "x-api-token": API_TOKEN,
    "x-app-token": API_TOKEN,
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("utr_token");
  config.headers["x-api-token"] = API_TOKEN;
  config.headers["x-app-token"] = API_TOKEN;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      error.userMessage =
        "No se pudo conectar con el servidor. Revisa tu red o espera si Render está despertando.";
    }
    return Promise.reject(error);
  }
);