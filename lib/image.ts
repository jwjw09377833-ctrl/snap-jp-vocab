export interface PreparedImage {
  id: string;
  name: string;
  mimeType: string;
  /** data URL 접두사 없는 순수 base64 */
  base64: string;
  previewUrl: string;
  originalBytes: number;
  bytes: number;
  width: number;
  height: number;
}

const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file).catch(() => loadImageElement(file));
  }
  return loadImageElement(file);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          "이 사진을 브라우저에서 열지 못했어요. 아이폰 HEIC 사진이라면 설정 > 카메라 > 포맷을 '높은 호환성'으로 바꾸거나, 사진을 한 번 캡처해서 다시 올려 주세요.",
        ),
      );
    };
    image.src = url;
  });
}

function isHeic(file: File): boolean {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("사진 파일을 읽지 못했어요."));
    reader.readAsDataURL(file);
  });
}

/** 큰 사진을 업로드·전송에 알맞게 줄이고 JPEG로 압축한다. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/") && !isHeic(file)) {
    throw new Error("사진 파일(JPG, PNG, HEIC 등)만 올릴 수 있어요.");
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error("사진 한 장은 25MB까지 올릴 수 있어요. 조금 작은 사진으로 다시 시도해 주세요.");
  }

  const source = await loadBitmap(file);
  const sourceWidth = "width" in source ? source.width : 0;
  const sourceHeight = "height" in source ? source.height : 0;
  if (!sourceWidth || !sourceHeight) {
    throw new Error("사진 크기를 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("브라우저에서 사진을 처리하지 못했어요.");

  // 사진이 투명 PNG여도 종이처럼 보이도록 흰 배경을 먼저 깐다.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source as CanvasImageSource, 0, 0, width, height);
  if ("close" in source && typeof source.close === "function") source.close();

  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  const base64 = dataUrl.split(",")[1] ?? "";
  if (!base64) throw new Error("사진을 압축하지 못했어요. 다른 사진으로 다시 시도해 주세요.");

  const compressedBytes = Math.round((base64.length * 3) / 4);
  const originalIsFine =
    /^image\/(jpeg|png|webp)$/i.test(file.type) &&
    scale === 1 &&
    file.size <= 420_000 &&
    file.size <= compressedBytes;

  // 원본이 이미 작고 가벼우면(스크린샷·저화질 사진) 화질 손실 없이 그대로 보낸다.
  if (originalIsFine) {
    const originalUrl = await readAsDataUrl(file);
    const originalBase64 = originalUrl.split(",")[1] ?? "";
    if (originalBase64) {
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name || "사진",
        mimeType: file.type,
        base64: originalBase64,
        previewUrl: originalUrl,
        originalBytes: file.size,
        bytes: file.size,
        width: sourceWidth,
        height: sourceHeight,
      };
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || "사진",
    mimeType: "image/jpeg",
    base64,
    previewUrl: dataUrl,
    originalBytes: file.size,
    bytes: compressedBytes,
    width,
    height,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
