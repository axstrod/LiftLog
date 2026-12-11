/**
 * Optional coach-chat server settings. The token is a secret, so it lives in the
 * device keychain (expo-secure-store), not in the SQLite export. Web falls back to localStorage.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

const URL_KEY = 'coach_url';
const TOKEN_KEY = 'coach_token';

const get = async (k: string) => (Platform.OS === 'web' ? globalThis.localStorage?.getItem(k) : await SecureStore.getItemAsync(k)) ?? '';
const put = async (k: string, v: string) => {
  if (Platform.OS === 'web') globalThis.localStorage?.setItem(k, v);
  else if (v) await SecureStore.setItemAsync(k, v);
  else await SecureStore.deleteItemAsync(k);
};

interface CoachConfig {
  loaded: boolean;
  url: string;
  token: string;
  load: () => Promise<void>;
  save: (url: string, token: string) => Promise<void>;
}

export const useCoachConfig = create<CoachConfig>((set, getState) => ({
  loaded: false,
  url: '',
  token: '',
  load: async () => {
    if (getState().loaded) return;
    set({ url: await get(URL_KEY), token: await get(TOKEN_KEY), loaded: true });
  },
  save: async (url, token) => {
    const u = url.trim().replace(/\/+$/, '');
    await put(URL_KEY, u);
    await put(TOKEN_KEY, token.trim());
    set({ url: u, token: token.trim(), loaded: true });
  },
}));

export type CoachAnswer = { ok: true; reply: string } | { ok: false; reply: string; unknownNumbers?: string[] } | { error: string };

export async function askCoachServer(url: string, token: string, payload: unknown, question: string): Promise<CoachAnswer> {
  try {
    const res = await fetch(`${url}/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ payload, question }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error ?? `Coach server error (${res.status})` };
    return body as CoachAnswer;
  } catch {
    return { error: "Couldn't reach the coach server. Check the address and your connection." };
  }
}
