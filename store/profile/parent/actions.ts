import { StateCreator } from "zustand";
import {
  getParentProfile,
  createParentProfile as createParentProfileApi,
  updateParentProfile as updateParentProfileApi,
  saveParentSurrogateMatch as saveParentSurrogateApi,
  updateParentMatchPreference as updateParentMatchPreferenceApi
} from "@/services/profileApi";
import { ParentProfileStore } from "./types";
import {
  captureAccountSession,
  isAccountSessionCurrent,
} from "@/services/accountSession";

export const createParentProfileSlice: StateCreator<ParentProfileStore> = (set, get) => ({
  parentProfile: null,
  isLoading: false,
  error: null,

  setParentProfile: (profile) => set({ parentProfile: profile }),

  fetchParentProfile: async () => {
    const session = captureAccountSession();
    if (!session) return;
    set({ isLoading: true, error: null });
    try {
      const res = await getParentProfile();
      if (!isAccountSessionCurrent(session)) return;
      set({ parentProfile: res, isLoading: false });
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) return;
      set({ error: err.message, isLoading: false });
    }
  },

  createParentProfile: async (data) => {
    const session = captureAccountSession();
    if (!session) return;
    set({ isLoading: true, error: null });
    try {
      const res = await createParentProfileApi(data);
      if (!isAccountSessionCurrent(session)) return;
      set({ parentProfile: res, isLoading: false });
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) return;
      set({ error: err.message, isLoading: false });
    }
  },

  updateParentProfile: async (data) => {
    const session = captureAccountSession();
    if (!session) return;
    set({ isLoading: true, error: null });
    try {
      const res = await updateParentProfileApi(data);
      if (!isAccountSessionCurrent(session)) return;
      set({ parentProfile: res, isLoading: false });
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) return;
      set({ error: err.message, isLoading: false });
    }
  },

  saveParentSurrogate: async (surrogateData) => {
    const session = captureAccountSession();
    if (!session) return;
    set({ isLoading: true, error: null });
    try {
      const res = await saveParentSurrogateApi(surrogateData);
      if (!isAccountSessionCurrent(session)) return res;
      set({ isLoading: false });
      return res;
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) throw err;
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  updateParentMatchPreference: async (preferenceData) => {
    const session = captureAccountSession();
    if (!session) return;
    set({ isLoading: true, error: null });
    try {
      const res = await updateParentMatchPreferenceApi(preferenceData);
      if (!isAccountSessionCurrent(session)) return res;
      set({ isLoading: false });
      return res;
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) throw err;
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  clearParentProfile: () => set({ parentProfile: null }),
});
