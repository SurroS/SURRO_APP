import { io, Socket } from "socket.io-client";
import Constants from "expo-constants";

const API_FALLBACK = "https://surroserver-production.up.railway.app/api/v1";
const configuredApiUrl =
  (Constants.expoConfig?.extra as any)?.apiBaseUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  API_FALLBACK;
const SOCKET_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL ||
  configuredApiUrl.replace(/\/api\/v1\/?$/, "");

let socket: Socket | null = null;

export const connectSocket = (token: string): Socket => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ["websocket"],
      auth: { token },
    });

    socket.on("connect", () => {
    });

    socket.on("disconnect", () => {
    });
  }
  return socket;
};

export const getSocket = (): Socket | null => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
