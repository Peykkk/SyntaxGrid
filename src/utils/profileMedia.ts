/**
 * Pure validation & image compression helpers for user profile customization.
 * Blocks unsafe URL schemes (e.g., javascript:, vbscript:, data:text/html).
 */

export const MAX_BIO_LENGTH = 240;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_IMAGE_DATA_URL_LENGTH = 95000;

export const PRESET_COVER_PHOTOS: { id: string; label: string; url: string }[] = [
  { id: 'arena', label: 'Cyber Deck', url: '/src/assets/images/hero_cyber_arena_1797742901162.jpg' },
  { id: 'code', label: 'Code Matrix', url: '/src/assets/images/topic_programming_1797742900008.jpg' },
  { id: 'shield', label: 'Defense Grid', url: '/src/assets/images/topic_cybersecurity_1797742901868.jpg' },
  { id: 'db', label: 'Data Vault', url: '/src/assets/images/topic_database_1797742903294.jpg' },
];

export function sanitizeBio(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim().slice(0, MAX_BIO_LENGTH);
}

export function isSafeImageUrl(raw: string | undefined | null): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_IMAGE_DATA_URL_LENGTH) return false;
  if (trimmed.startsWith('/src/assets/images/')) return !trimmed.includes('..');
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return isSafeImageUrl(trimmed) ? trimmed : '';
}

export const PHONE_NUMBER_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

export function validateEmailAddress(email: string): string | null {
  const cleaned = email.trim();
  if (!cleaned) return 'Enter your email address.';
  if (cleaned.length > 160) {
    return 'Email address must be 160 characters or fewer.';
  }
  return null;
}

export function validatePhoneNumber(phone: string, required = false): string | null {
  const cleaned = phone.trim();
  if (!cleaned) return required ? 'Enter your phone number.' : null;
  const digits = cleaned.replace(/\D/g, '');
  if (!PHONE_NUMBER_REGEX.test(cleaned) || digits.length < 7 || digits.length > 15) {
    return 'Enter a valid phone number (7–15 digits, optional + country code).';
  }
  return null;
}

export function validateSchool(school: string, required = false): string | null {
  const cleaned = school.trim();
  if (!cleaned) return required ? 'Enter your school or university.' : null;
  if (cleaned.length < 2) return 'School/University must be at least 2 characters.';
  if (cleaned.length > 120) return 'School/University must be 120 characters or fewer.';
  return null;
}

export function validateCountry(country: string, required = false): string | null {
  const cleaned = country.trim();
  if (!cleaned) return required ? 'Enter or select your country.' : null;
  if (cleaned.length < 2) return 'Country must be at least 2 characters.';
  if (cleaned.length > 80) return 'Country must be 80 characters or fewer.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Enter your password.';
  if (password.length < 6) return 'Password must be at least 6 characters.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  return null;
}

/**
 * Downscales and compresses a user-selected image file client-side into a compact JPEG/WebP
 * data URL well within Firestore document limits (no giant raw blobs).
 */
export function compressImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (PNG, JPG, or WebP).'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 8 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', Math.max(0.55, quality - 0.12));
        }
        if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
          reject(new Error('Image is still too large after compression. Try a smaller image or URL.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
