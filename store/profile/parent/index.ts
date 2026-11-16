import { create } from "zustand";
import { createParentProfileSlice } from "./actions";
import { ParentProfileStore } from "./types";

// Parent profile data is session-scoped; do not hydrate it from an unscoped
// device key after another account signs in.
export const useParentProfileStore = create<ParentProfileStore>()((...a) => ({
  ...createParentProfileSlice(...a),
}));
