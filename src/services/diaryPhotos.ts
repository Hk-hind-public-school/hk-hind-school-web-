import type { DiaryPhotoCloud } from '../types/school';

/**
 * Compress an uploaded image file to a crisp, lightweight base64 JPEG data URL
 * (~40-90 KB) suitable for instant Firebase Realtime Database sync across devices.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDim = 860,
  quality = 0.62
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });
}

export async function dataUrlToFile(photo: DiaryPhotoCloud): Promise<File> {
  const res = await fetch(photo.dataUrl);
  const blob = await res.blob();
  const safeName = photo.name?.endsWith('.jpg') ? photo.name : `${photo.name || photo.id}.jpg`;
  return new File([blob], safeName, { type: blob.type || 'image/jpeg' });
}

export async function shareCloudPhotosOrText(
  title: string,
  text: string,
  photos: DiaryPhotoCloud[] = []
): Promise<'shared' | 'fallback'> {
  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      const files = await Promise.all(photos.map((p) => dataUrlToFile(p)));
      if (files.length > 0 && navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({ title, text, files });
        return 'shared';
      }
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      return 'fallback';
    }
  }
  return 'fallback';
}
