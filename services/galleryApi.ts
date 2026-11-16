import {
  authenticatedGet,
  authenticatedDelete,
  default as httpClient,
} from "./httpClient";
import { secureDelete, secureGet, secureSet } from "@/utils/storage";
import {
  captureAccountSession,
  getActiveAccountId,
  isAccountSessionCurrent,
} from "@/services/accountSession";

const LEGACY_GALLERY_CACHE_KEY = "gallery_images";
const LEGACY_GALLERY_CACHE_TIMESTAMP_KEY = "gallery_cache_timestamp";
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds

const cacheKeys = (userId: string) => {
  const scope = encodeURIComponent(userId);
  return {
    data: `gallery_images:${scope}`,
    timestamp: `gallery_cache_timestamp:${scope}`,
  };
};

// Cache management functions
const isCacheValid = async (userId: string): Promise<boolean> => {
  try {
    const timestamp = await secureGet(cacheKeys(userId).timestamp);
    if (!timestamp) return false;

    const cacheTime = parseInt(timestamp);
    const now = Date.now();
    return now - cacheTime < CACHE_DURATION;
  } catch {
    return false;
  }
};

const setCache = async (userId: string, images: any[]): Promise<void> => {
  try {
    const keys = cacheKeys(userId);
    await secureSet(keys.data, JSON.stringify(images));
    await secureSet(keys.timestamp, Date.now().toString());
  } catch (error) {
    console.warn("Failed to cache gallery data:", error);
  }
};

const getCache = async (userId: string): Promise<any[] | null> => {
  try {
    const cached = await secureGet(cacheKeys(userId).data);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
};

const clearCache = async (userId?: string | null): Promise<void> => {
  try {
    if (userId) {
      const keys = cacheKeys(userId);
      await secureDelete(keys.data);
      await secureDelete(keys.timestamp);
    }
    // Remove the pre-M03 shared cache so it cannot be reused by any account.
    await secureDelete(LEGACY_GALLERY_CACHE_KEY);
    await secureDelete(LEGACY_GALLERY_CACHE_TIMESTAMP_KEY);
  } catch (error) {
    console.warn("Failed to clear gallery cache:", error);
  }
};

// Gallery API functions
export const uploadGalleryImage = async (imageData: FormData) => {
  const userId = getActiveAccountId();
  const response = await httpClient.post("/gallery/upload", imageData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  // Clear cache after upload to force refresh
  await clearCache(userId);

  return response.data;
};

// Normalize the various backend/cache shapes into an image array (M27).
const extractImages = (input: unknown): any[] => {
  if (Array.isArray(input)) return input;
  if (input && typeof input === "object") {
    const obj = input as Record<string, any>;
    if (Array.isArray(obj.images)) return obj.images;
    const data = obj.data;
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object") {
      if (Array.isArray(data.images)) return data.images;
      if (Array.isArray(data.data)) return data.data;
    }
  }
  return [];
};

export const getGalleryImages = async (useCache: boolean = true) => {
  const session = captureAccountSession();
  const userId = session?.userId ?? null;
  // Check cache first if requested
  if (useCache && userId && (await isCacheValid(userId))) {
    const cachedImages = await getCache(userId);
    if (cachedImages) {
      return { data: { images: cachedImages, total: cachedImages.length } };
    }
  }

  // Fetch from API
  const response = await authenticatedGet("/gallery");

  const images = extractImages(response);

  // Cache even when empty so delete-to-empty / empty lists don't retain stale data (M27).
  // Only runs on success; failures throw and leave the previous cache untouched.
  if (userId && isAccountSessionCurrent(session)) {
    await setCache(userId, images);
  }

  // Return in the expected format for compatibility
  return {
    data: {
      images,
      total: images.length,
    },
  };
};

export const deleteGalleryImage = async (imageId: string) => {
  const userId = getActiveAccountId();
  const response = await authenticatedDelete(`/gallery/${imageId}`);

  // Clear cache after deletion to force refresh
  await clearCache(userId);

  return response;
};

// Legacy wrapper for backward compatibility (remove after updating all usages)
export const makeAuthenticatedGalleryRequest = async (
  method: "GET" | "POST" | "DELETE",
  endpoint: string,
  data?: any,
) => {
  console.warn(
    "[galleryApi] makeAuthenticatedGalleryRequest is deprecated. Use authenticatedGet/Post/Delete directly.",
  );

  switch (method) {
    case "GET":
      return authenticatedGet(endpoint, data ? { params: data } : undefined);
    case "POST":
      return httpClient.post(endpoint, data);
    case "DELETE":
      return authenticatedDelete(endpoint);
    default:
      throw new Error(`Unsupported HTTP method: ${method}`);
  }
};

// Utility functions for cache management
export const refreshGalleryCache = async (): Promise<any[]> => {
  await clearCache(getActiveAccountId());
  const response = await getGalleryImages(false);
  // getGalleryImages returns { data: { images, total } } — not { images } (M27).
  return extractImages(response);
};

export const getCachedGalleryImages = async (): Promise<any[] | null> => {
  const userId = getActiveAccountId();
  if (userId && (await isCacheValid(userId))) {
    return await getCache(userId);
  }
  return null;
};

export const clearGalleryCache = async (userId?: string | null): Promise<void> => {
  await clearCache(userId);
};

// Gallery API object for default export
const galleryApi = {
  fetchGallery: getGalleryImages,
  uploadImage: uploadGalleryImage,
  deleteImage: deleteGalleryImage,
  request: makeAuthenticatedGalleryRequest,
};

export default galleryApi;
