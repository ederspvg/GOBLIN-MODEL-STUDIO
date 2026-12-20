function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractHtmlTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/\s+/g, ' ').trim().slice(0, 80) : '';
}

function isAuthRedirectHtml(res: Response, html: string): boolean {
  try {
    if (res.redirected && res.url) {
      const target = new URL(res.url, window.location.origin);
      if (target.origin !== window.location.origin) {
        return true;
      }
      if (/\/(signin|login|oauth|ServiceLogin|auth)/i.test(target.pathname)) {
        return true;
      }
    }
  } catch {
    // ignore URL parse error
  }
  return /accounts\.google\.com|ServiceLogin|Sign in\s*[-–|]\s*Google/i.test(html);
}

let lastHealthyAt = 0;

export async function waitForServerHealth(timeoutMs = 10_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch('/api/health', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const ct = r.headers.get('content-type') || '';
      if (r.ok && ct.includes('application/json')) {
        const data = await r.json().catch(() => null);
        if (data && data.ok) {
          lastHealthyAt = Date.now();
          return true;
        }
      }
    } catch {
      // still waking up
    }
    await sleep(800);
  }
  return false;
}

export async function safeFetchJson<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const maxAttempts = 4;
  const retryDelaysMs = [1000, 2200, 3500, 4500];

  // Before sending a multipart FormData upload after idle time (e.g. picking a photo on mobile),
  // wake/confirm the server via lightweight /api/health so the proxy never drops the upload with 502/503.
  const isMultipartUpload = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  if (isMultipartUpload && Date.now() - lastHealthyAt > 25_000) {
    await waitForServerHealth(8_000);
  }

  const headers = new Headers(init?.headers || undefined);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  const requestInit: RequestInit = {
    ...init,
    headers,
    cache: 'no-store',
    credentials: 'same-origin',
  };

  let lastHtmlDiag = '';
  let lastStatus = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let res: Response;
    try {
      res = await fetch(input, requestInit);
    } catch (netErr) {
      if (attempt < maxAttempts - 1) {
        await waitForServerHealth(retryDelaysMs[attempt] + 3000);
        continue;
      }
      throw new Error(
        netErr instanceof Error && netErr.message
          ? `Falha de conexão com o servidor (${netErr.message}). Tente novamente.`
          : 'Não foi possível conectar ao servidor. Aguarde alguns segundos e tente novamente.'
      );
    }

    lastStatus = res.status;
    const rawText = await res.text();
    const trimmed = rawText.trim();
    const contentType = res.headers.get('content-type') || '';
    const looksLikeHtml =
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<HTML') ||
      trimmed.startsWith('<') ||
      contentType.includes('text/html');

    let parsed: any = null;
    if (trimmed && !looksLikeHtml) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = null;
      }
    }

    // Detect Cloud Run / AI Studio auth session expiration redirect
    if (looksLikeHtml && isAuthRedirectHtml(res, trimmed)) {
      throw new Error(
        'A sessão do preview expirou após inatividade. Recarregue a página (F5) para reconectar e tente novamente.'
      );
    }

    // Transient proxy wake-up / cold-start HTML or 502/503/504 -> wake health & retry automatically
    const isTransientProxyIssue =
      (looksLikeHtml && (res.ok || res.status === 502 || res.status === 503 || res.status === 504)) ||
      res.status === 502 ||
      res.status === 503 ||
      res.status === 504;

    if (isTransientProxyIssue && attempt < maxAttempts - 1) {
      const title = looksLikeHtml ? extractHtmlTitle(trimmed) : '';
      lastHtmlDiag = `HTTP ${res.status}${title ? ` · ${title}` : ''}`;
      await sleep(retryDelaysMs[attempt]);
      await waitForServerHealth(6500);
      continue;
    }

    if (!res.ok) {
      const serverError = parsed?.error || parsed?.message;
      if (serverError) {
        throw new Error(String(serverError));
      }
      if (res.status === 413) {
        throw new Error(
          'Os dados enviados são grandes demais para o servidor (HTTP 413). Tente arquivos menores ou reduza a quantidade por envio.'
        );
      }
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        throw new Error(
          'O servidor estava reiniciando ou demorou demais para responder. Tente novamente agora.'
        );
      }
      if (res.status === 404) {
        throw new Error('Rota ou recurso não encontrado no servidor.');
      }
      if (res.status >= 500) {
        throw new Error(
          `Erro interno no servidor (HTTP ${res.status}). Tente novamente em alguns segundos.`
        );
      }
      throw new Error(`Falha na requisição (HTTP ${res.status}).`);
    }

    if (looksLikeHtml || parsed === null) {
      if (!trimmed) {
        throw new Error('O servidor retornou uma resposta vazia. Tente novamente.');
      }
      const title = looksLikeHtml ? extractHtmlTitle(trimmed) : '';
      const diag = title || lastHtmlDiag || `HTTP ${lastStatus}`;
      throw new Error(
        `O servidor retornou HTML em vez de JSON (${diag}). Recarregue a página (F5) para renovar a sessão do servidor e tente novamente.`
      );
    }

    lastHealthyAt = Date.now();
    return parsed as T;
  }

  throw new Error(
    `O servidor não respondeu com JSON após várias tentativas (${lastHtmlDiag || `HTTP ${lastStatus}`}). Recarregue a página e tente novamente.`
  );
}

export async function compressImageFile(
  file: File,
  maxDimension = 1400,
  quality = 0.84,
  skipBelowBytes = 900 * 1024
): Promise<File> {
  const looksLikeImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name || '');
  if (!looksLikeImage) {
    return file;
  }

  // Only skip decoding if file is genuinely tiny AND standard JPEG
  if (file.size <= Math.min(skipBelowBytes, 240 * 1024) && file.type === 'image/jpeg') {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const { naturalWidth: width, naturalHeight: height } = img;
        const needsResize = width > maxDimension || height > maxDimension;
        const needsSizeReduction = file.size > skipBelowBytes;
        const needsMimeNormalize = !['image/jpeg', 'image/png', 'image/webp'].includes(file.type);

        if (!needsResize && !needsSizeReduction && !needsMimeNormalize) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        const scale = needsResize
          ? Math.min(maxDimension / width, maxDimension / height)
          : 1;
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        // Fill white background before JPEG conversion so transparent PNG sheets remain readable
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || (!needsResize && !needsMimeNormalize && blob.size >= file.size)) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'sheet';
            resolve(
              new File([blob], `${baseName}.jpg`, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              })
            );
          },
          'image/jpeg',
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
