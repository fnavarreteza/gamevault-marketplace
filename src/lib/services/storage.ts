import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage, isFirebaseConfigured } from '@/lib/firebase';
import { compressImageFile } from '@/lib/image-compression';

export interface UploadProgressInfo {
  completed: number;
  total: number;
  savedBytes: number;
}

/**
 * Compresses each image client-side and uploads it to Firebase Storage (GCS bucket).
 */
export async function uploadProductImages(
  files: File[],
  folderId: string,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<string[]> {
  if (!isFirebaseConfigured || !storage) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }

  const urls: string[] = [];
  let savedBytes = 0;

  for (let i = 0; i < files.length; i++) {
    const compressed = await compressImageFile(files[i], {
      maxDimension: 1600,
      quality: 0.82,
    });
    savedBytes += Math.max(0, compressed.originalSize - compressed.compressedSize);

    const safeName = compressed.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `listings/${folderId}/${Date.now()}_${i}_${safeName}`;
    const storageRef = ref(storage, storagePath);

    await uploadBytes(storageRef, compressed.file, {
      contentType: compressed.file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    });

    const downloadUrl = await getDownloadURL(storageRef);
    urls.push(downloadUrl);

    onProgress?.({
      completed: i + 1,
      total: files.length,
      savedBytes,
    });
  }

  return urls;
}

export async function deleteProductImageByUrl(url: string): Promise<void> {
  if (!isFirebaseConfigured || !storage) return;
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch (err) {
    // Ignore if image is an external URL (e.g. Unsplash sample) or already deleted
    console.warn('Could not delete image from storage:', err);
  }
}
