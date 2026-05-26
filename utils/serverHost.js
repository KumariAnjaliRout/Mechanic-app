// utils/serverHost.js
/**
 * Backend server — Spring API + WebSocket on port 8080.
 * Change DEFAULT_SERVER_HOST to your machine's local IP.
 * Optional override: set EXPO_PUBLIC_API_HOST in .env (e.g. 192.168.0.42)
 *
 * HOW TO FIND YOUR IP:
 *   Windows → ipconfig  (look for IPv4 Address)
 *   Mac/Linux → ifconfig | grep inet
 *
 * IMPORTANT: Use your LAN IP (192.168.x.x), NOT localhost or 127.0.0.1
 * because the phone/emulator cannot reach localhost on your laptop.
 */
const DEFAULT_SERVER_HOST = '192.168.0.42'; // ← change this to your PC's IP
const API_PORT = 8080;

export function getServerHost() {
  const fromEnv = process.env.EXPO_PUBLIC_API_HOST?.trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_SERVER_HOST;
}

export function getApiBaseUrl() {
  return `http://${getServerHost()}:${API_PORT}`;
}

export function getWsUrl() {
  return `ws://${getServerHost()}:${API_PORT}/ws`;
}