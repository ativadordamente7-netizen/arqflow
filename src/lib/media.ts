import { auth } from './firebase';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.84;

async function compressImage(file: File): Promise<{ blob: Blob; contentType: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPEG, PNG ou WebP).');
  }

  // Keep already-small PNG/WebP/JPEG intact if under 600KB and supported
  if (
    file.size <= 600 * 1024 &&
    (file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp')
  ) {
    return { blob: file, contentType: file.type };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Não foi possível processar a imagem neste navegador.');
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const compressedBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
  });

  if (!compressedBlob) {
    throw new Error('Falha ao comprimir a imagem.');
  }

  return { blob: compressedBlob, contentType: 'image/jpeg' };
}

export async function uploadProjectMedia(
  file: File,
): Promise<{ mediaKey: string; imageUrl: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Você precisa estar autenticado para enviar fotografias.');
  }

  const idToken = await user.getIdToken();
  const { blob, contentType } = await compressImage(file);

  const response = await fetch('/api/media/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': contentType,
    },
    body: blob,
  });

  if (!response.ok) {
    let errorMsg = 'Erro ao enviar fotografia.';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) errorMsg = payload.error;
    } catch {
      // keep default error message
    }
    throw new Error(errorMsg);
  }

  const data = (await response.json()) as { mediaKey: string; imageUrl: string };
  return data;
}

export async function deleteProjectMedia(mediaKey: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !mediaKey) return;

  const parts = mediaKey.split('/');
  if (parts.length !== 2) return;

  const [uid, filename] = parts;
  const idToken = await user.getIdToken();

  const response = await fetch(
    `/api/media/${encodeURIComponent(uid)}/${encodeURIComponent(filename)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
  );

  if (!response.ok && response.status !== 404) {
    throw new Error('Não foi possível remover o arquivo da fotografia.');
  }
}
