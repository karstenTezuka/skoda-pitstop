import Storage from 'expo-sqlite/kv-store';
import { createJSONStorage } from 'zustand/middleware';

/** On-device key-value storage (SQLite-backed) for persisted zustand stores. */
export const deviceStorage = createJSONStorage(() => Storage);
