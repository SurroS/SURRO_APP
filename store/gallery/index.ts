import { create } from 'zustand';
import { createGallerySlice, GalleryState } from './actions';
import { GalleryStore } from './types';

const initialState: GalleryState = {
    images: [],
    isLoading: false,
    isUploading: false,
    error: null,
    lastFetched: null,
};

// Gallery data is account-scoped and is cached by galleryApi under a user ID.
// Do not persist it in a single shared Zustand key across account switches.
export const useGalleryStore = create<GalleryStore>()((...a) => ({
  ...initialState,
  ...createGallerySlice(...a),
}));
