import { create } from "zustand";
import { createProfileSlice, ProfileState } from "./actions";
import type { ProfileStore } from "./actions";

const initialState: ProfileState = {
  surrogateProfile: null,
  medicalProfile: null,
  isLoading: false,
  error: null,
  _hydrated: false,
};

// Profile and medical data is fetched per authenticated session and should not
// be rehydrated from a shared, unscoped device key.
export const useProfileStore = create<ProfileStore>()((...a) => ({
  ...initialState,
  ...createProfileSlice(...a),
  _hydrated: true,
}));
