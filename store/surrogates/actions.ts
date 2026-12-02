import { StateCreator } from "zustand";
import { Surrogate, SurrogateStore } from "./types";
import {
  getSurrogatesList,
  fetchParentMatch,
  GetsavedParentSurrogateMatch,
} from "@/services/profileApi";
import { resolveProfilePicture } from "@/utils/resolveMediaUrl";
import {
  captureAccountSession,
  isAccountSessionCurrent,
} from "@/services/accountSession";

// -----------------------------------------------------
// Helpers
// -----------------------------------------------------
const getAge = (dob?: string | null) => {
  if (!dob) return "N/A";
  const date = new Date(dob);
  return Math.floor(
    (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 365),
  ).toString();
};

const getDisplayName = (
  firstName?: string | null,
  lastName?: string | null,
  userName?: string | null,
) => `${firstName ?? ""} ${lastName ?? ""}`.trim() || userName || "Unknown";

const apiImage = (apiItem: any) => {
  const raw = apiItem.profilePicture ?? apiItem.profilePictureUrl ?? apiItem.avatar ?? "";
  return resolveProfilePicture(raw) ?? "";
};

const mapApiSurrogate = (apiItem: any): Surrogate => ({
  id: apiItem.id || apiItem.userId || "",
  userName:
    apiItem.userName ?? apiItem.username ?? apiItem.user?.userName ?? apiItem.email?.split("@")[0] ?? "",
  name: getDisplayName(
    apiItem.firstName,
    apiItem.lastName,
    apiItem.userName ?? apiItem.username ?? apiItem.user?.userName ?? apiItem.email?.split("@")[0],
  ),
  firstName: apiItem.firstName ?? "",
  lastName: apiItem.lastName ?? "",
  age: apiItem.age
    ? apiItem.age.toString()
    : getAge(apiItem.dateOfBirth ?? apiItem.dob),
  country: apiItem.countryOfResidence ?? apiItem.country ?? "",
  stateOfResidence:
    apiItem.stateOfResidence ?? apiItem.state ?? apiItem.address?.state ?? "",
  lga: apiItem.lga ?? apiItem.address?.lga ?? "",
  image: apiImage(apiItem),
  avatar: apiImage(apiItem),
  contactPhone:
    apiItem.contactPhone ??
    apiItem.phone1 ??
    apiItem.phone ??
    apiItem.phoneNumber ??
    "",
  contactEmail:
    apiItem.contactEmail ?? apiItem.email ?? apiItem.user?.email ?? "",
  bio: apiItem.bio ?? apiItem.aboutMe ?? "",
  experienceLevel: apiItem.experienceLevel ?? "New",
  genotype: apiItem.medical?.genotype ?? apiItem.genotype ?? undefined,
  bloodGroup: apiItem.medical?.bloodGroup ?? apiItem.bloodGroup ?? undefined,
});

// -----------------------------------------------------
// Slice
// -----------------------------------------------------
export const createSurrogateSlice: StateCreator<
  SurrogateStore,
  [],
  [],
  SurrogateStore
> = (set, get) => ({
  surrogates: [],
  isLoading: false,
  isLoadingMore: false,
  hasMore: true,
  error: null,
  savedIds: new Set<string>(),

  setSurrogates: (data) => set({ surrogates: data }),

  setLoading: (val) => set({ isLoading: val }),

  setError: (err) => set({ error: err }),

  clearSurrogates: () =>
    set({ surrogates: [], error: null, hasMore: true, isLoadingMore: false }),

  fetchSavedIds: async () => {
    const response: any = await GetsavedParentSurrogateMatch({});
    const rows = Array.isArray(response)
      ? response
      : response?.data ?? response?.saved ?? response?.results ?? [];
    const ids = rows
      .map((row: any) => row?.surrogate?.id ?? row?.surrogateId ?? row?.id)
      .filter(Boolean);
    set({ savedIds: new Set(ids) });
  },

  setSavedIds: (ids: string[] | Set<string>) => {
    const next = ids instanceof Set ? ids : new Set(ids);
    set({ savedIds: next });
  },

  addSavedId: (id: string) => {
    set((state) => ({ savedIds: new Set([...state.savedIds, id]) }));
  },

  removeSavedId: (id: string) => {
    set((state) => {
      const next = new Set(state.savedIds);
      next.delete(id);
      return { savedIds: next };
    });
  },

  async fetchMatches() {
    const session = captureAccountSession();
    if (!session) return;
    try {
      set({ isLoading: true });
      const res = await fetchParentMatch({});
      if (!isAccountSessionCurrent(session)) return;
      let rawList: any[] = [];
      if (Array.isArray(res)) {
        rawList = res;
      } else if (res?.data && Array.isArray(res.data)) {
        rawList = res.data;
      } else if (res?.matches && Array.isArray(res.matches)) {
        rawList = res.matches;
      }
      const surrogates: Surrogate[] = rawList.map(mapApiSurrogate);
      set({ surrogates, isLoading: false, error: null });
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) return;
      console.error("[Surrogates] Fetch matches error:", err?.response?.data || err?.message || err);
      set({ isLoading: false, error: err?.message ?? "Failed to load matches" });
      throw err;
    }
  },

  async fetchSurrogates() {
    const session = captureAccountSession();
    if (!session) return;
    try {
      set({ isLoading: true });

       const res = await getSurrogatesList(1, 20);
      if (!isAccountSessionCurrent(session)) return;

      let rawList: any[] = [];

      if (Array.isArray(res)) {
        rawList = res;
      } else if (res?.data && Array.isArray(res.data)) {
        rawList = res.data;
      } else if (res?.matches && Array.isArray(res.matches)) {
        rawList = res.matches;
      } else if (res?.users && Array.isArray(res.users)) {
        rawList = res.users;
      } else if (res?.results && Array.isArray(res.results)) {
        rawList = res.results;
      } else {
        console.warn("[Surrogates] Unknown response shape, first keys:", Object.keys(res || {}).join(", "));
      }

      const surrogates: Surrogate[] = rawList.map(mapApiSurrogate);

       const totalValue = res?.total ?? res?.meta?.total;
       const total = totalValue == null ? null : Number(totalValue);
       set({
        surrogates,
        isLoading: false,
        error: null,
         hasMore: rawList.length >= 20 && (total == null || surrogates.length < total),
        isLoadingMore: false,
      });
    } catch (err: any) {
      if (!isAccountSessionCurrent(session)) return;
      console.error("[Surrogates] Fetch error:", err?.response?.data || err?.message || err);

      set({
        isLoading: false,
        error: err?.message ?? "Failed to load surrogates",
      });

      throw err;
    }
  },

  async fetchMoreSurrogates() {
    const session = captureAccountSession();
    if (!session) return;
    const state = get();
    if (state.isLoadingMore || state.hasMore === false) return;
    set({ isLoadingMore: true });
    try {
      const current = state.surrogates;
      const page = Math.floor(current.length / 20) + 1;
      const res: any = await getSurrogatesList(page, 20);
      if (!isAccountSessionCurrent(session)) return;
      const rawList = Array.isArray(res)
        ? res
        : res?.results ?? res?.data ?? res?.users ?? [];
      const next = rawList.map(mapApiSurrogate);
      set((currentState) => ({
        surrogates: [...currentState.surrogates, ...next],
        isLoadingMore: false,
        hasMore: next.length >= 20,
      }));
    } catch (err: any) {
      if (isAccountSessionCurrent(session)) {
        set({ isLoadingMore: false });
      }
    }
  },
});
