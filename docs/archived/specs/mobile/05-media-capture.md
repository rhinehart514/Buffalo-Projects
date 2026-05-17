# 05 · Media Capture (v2)

> Camera access, voice notes, media optimization, and upload handling.

## Purpose

Builders capture evidence where it happens — a photo of their pop-up stall, a voice note after a customer meeting, a quick video of their product. Mobile media capture reduces friction for real-world builders who aren't at a computer.

**v2 scope.** Build after v1 SMS/email logging proves demand for rich media.

## Dependencies

- `01-pwa-setup.md` — PWA shell
- `02-offline.md` — offline queue for uploads
- `../backend/03-evidence-ingestion.md` — evidence API
- Firebase Storage

---

## 5.1 Camera capture

### Photo capture

```tsx
// apps/web/src/components/PhotoCapture.tsx
import { useRef, useState } from "react";

interface PhotoCaptureProps {
  onCapture: (file: File) => void;
  maxSizeMB?: number;
}

export function PhotoCapture({ onCapture, maxSizeMB = 5 }: PhotoCaptureProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Compress if needed
    const optimized = await optimizeImage(file, {
      maxWidth: 1920,
      maxHeight: 1920,
      quality: 0.8,
      maxSizeMB,
    });

    setPreview(URL.createObjectURL(optimized));
    onCapture(optimized);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment" // Back camera
        onChange={handleCapture}
        className="hidden"
      />

      {preview ? (
        <div className="relative">
          <img src={preview} className="w-full rounded-lg" />
          <button
            onClick={() => {
              setPreview(null);
              inputRef.current?.click();
            }}
            className="absolute top-2 right-2 p-2 bg-black/50 rounded-full"
          >
            <RefreshIcon className="w-5 h-5 text-white" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          className="w-full aspect-video bg-gray-100 rounded-lg flex flex-col items-center justify-center"
        >
          <CameraIcon className="w-10 h-10 text-gray-400" />
          <span className="mt-2 text-sm text-gray-600">Take photo</span>
        </button>
      )}
    </div>
  );
}
```

### Camera facingMode

```tsx
// For selfies (front camera)
<input capture="user" />

// For product shots (back camera, default)
<input capture="environment" />
```

---

## 5.2 Image optimization

### Client-side compression

```ts
// apps/web/src/lib/imageOptimization.ts
import imageCompression from "browser-image-compression";

interface OptimizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  maxSizeMB: number;
}

export async function optimizeImage(
  file: File,
  options: OptimizeOptions,
): Promise<File> {
  // Skip if already small enough
  if (file.size < options.maxSizeMB * 1024 * 1024) {
    return file;
  }

  const compressed = await imageCompression(file, {
    maxSizeMB: options.maxSizeMB,
    maxWidthOrHeight: Math.max(options.maxWidth, options.maxHeight),
    useWebWorker: true,
    initialQuality: options.quality,
  });

  return new File([compressed], file.name, { type: compressed.type });
}
```

### HEIC conversion

iOS photos may be HEIC format. Convert for compatibility:

```ts
import heic2any from "heic2any";

async function convertHeicIfNeeded(file: File): Promise<File> {
  if (!file.type.includes("heic") && !file.name.endsWith(".heic")) {
    return file;
  }

  const blob = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.9,
  });

  return new File([blob as Blob], file.name.replace(/\.heic$/i, ".jpg"), {
    type: "image/jpeg",
  });
}
```

### Orientation fix

EXIF orientation can cause display issues:

```ts
async function fixOrientation(file: File): Promise<File> {
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  // createImageBitmap handles EXIF orientation automatically
  canvas.width = img.width;
  canvas.height = img.height;
  ctx.drawImage(img, 0, 0);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(new File([blob!], file.name, { type: file.type }));
    }, file.type);
  });
}
```

---

## 5.3 Voice notes

### Recording

```tsx
// apps/web/src/hooks/useVoiceRecorder.ts
import { useState, useRef } from "react";

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate: 44100,
      },
    });

    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: getSupportedMimeType(),
    });

    mediaRecorderRef.current = mediaRecorder;
    chunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunksRef.current, {
        type: mediaRecorder.mimeType,
      });
      setAudioBlob(blob);
      stream.getTracks().forEach((track) => track.stop());
    };

    mediaRecorder.start(1000); // Collect data every second
    setIsRecording(true);

    timerRef.current = window.setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  return { isRecording, duration, audioBlob, startRecording, stopRecording };
}

function getSupportedMimeType(): string {
  const types = ["audio/webm", "audio/mp4", "audio/ogg"];
  return (
    types.find((type) => MediaRecorder.isTypeSupported(type)) || "audio/webm"
  );
}
```

### Voice note UI

```tsx
function VoiceNoteCapture({ onCapture }: { onCapture: (file: File) => void }) {
  const { isRecording, duration, audioBlob, startRecording, stopRecording } =
    useVoiceRecorder();
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    if (audioBlob) {
      setAudioUrl(URL.createObjectURL(audioBlob));
    }
  }, [audioBlob]);

  const handleSave = () => {
    if (audioBlob) {
      const file = new File([audioBlob], `voice-${Date.now()}.webm`, {
        type: audioBlob.type,
      });
      onCapture(file);
    }
  };

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      {!audioBlob ? (
        <div className="text-center">
          <button
            onTouchStart={startRecording}
            onTouchEnd={stopRecording}
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
              isRecording ? "bg-red-500" : "bg-gray-200"
            }`}
          >
            <MicrophoneIcon
              className={`w-8 h-8 ${isRecording ? "text-white" : "text-gray-600"}`}
            />
          </button>
          {isRecording && (
            <p className="mt-2 text-sm text-red-500">
              Recording... {formatDuration(duration)}
            </p>
          )}
          <p className="mt-2 text-xs text-gray-500">Hold to record</p>
        </div>
      ) : (
        <div className="space-y-3">
          <audio src={audioUrl!} controls className="w-full" />
          <div className="flex gap-2">
            <button
              onClick={() => setAudioUrl(null)}
              className="btn-secondary flex-1"
            >
              Re-record
            </button>
            <button onClick={handleSave} className="btn-primary flex-1">
              Use recording
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

### Transcription (optional)

Server-side transcription via Whisper or similar:

```ts
// POST /api/builder/me/evidence/transcribe
export async function POST(request: Request) {
  const formData = await request.formData();
  const audio = formData.get("audio") as File;

  // Upload to temp storage
  const url = await uploadToTemp(audio);

  // Transcribe via Whisper API or Anthropic
  const transcript = await transcribeAudio(url);

  return NextResponse.json({ transcript });
}
```

---

## 5.4 Video capture

### Short video clips

For demo videos, product walkthroughs (30 sec max in v2):

```tsx
function VideoCapture({ onCapture, maxDurationSec = 30 }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check duration
    const duration = await getVideoDuration(file);
    if (duration > maxDurationSec) {
      toast.error(`Video must be ${maxDurationSec} seconds or less`);
      return;
    }

    // Compress if needed
    const optimized = await optimizeVideo(file, {
      maxWidth: 1280,
      maxHeight: 720,
      maxSizeMB: 50,
    });

    setPreview(URL.createObjectURL(optimized));
    onCapture(optimized);
  };

  return (
    <input
      ref={inputRef}
      type="file"
      accept="video/*"
      capture="environment"
      onChange={handleCapture}
    />
  );
}
```

### Video optimization

Client-side video compression is limited. Prefer server-side:

```ts
// After upload, trigger server-side optimization job
await fetch("/api/builder/me/evidence/optimize-video", {
  method: "POST",
  body: JSON.stringify({ evidenceId }),
});
```

---

## 5.5 Upload handling

### Chunked upload for large files

```ts
// apps/web/src/lib/chunkedUpload.ts
const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB

export async function uploadChunked(
  file: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = crypto.randomUUID();

  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, file.size);
    const chunk = file.slice(start, end);

    await fetch("/api/builder/me/evidence/upload-chunk", {
      method: "POST",
      headers: {
        "X-Upload-Id": uploadId,
        "X-Chunk-Index": String(i),
        "X-Total-Chunks": String(totalChunks),
        "X-File-Name": file.name,
        "X-File-Type": file.type,
      },
      body: chunk,
    });

    onProgress(((i + 1) / totalChunks) * 100);
  }

  // Finalize
  const response = await fetch("/api/builder/me/evidence/finalize-upload", {
    method: "POST",
    body: JSON.stringify({ uploadId }),
  });

  const { url } = await response.json();
  return url;
}
```

### Upload progress UI

```tsx
function UploadProgress({
  progress,
  fileName,
}: {
  progress: number;
  fileName: string;
}) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      <div className="relative w-10 h-10">
        <svg className="w-10 h-10 transform -rotate-90">
          <circle
            cx="20"
            cy="20"
            r="16"
            className="stroke-gray-200"
            strokeWidth="4"
            fill="none"
          />
          <circle
            cx="20"
            cy="20"
            r="16"
            className="stroke-blue-500"
            strokeWidth="4"
            fill="none"
            strokeDasharray={100}
            strokeDashoffset={100 - progress}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs">
          {Math.round(progress)}%
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{fileName}</p>
        <p className="text-xs text-gray-500">Uploading...</p>
      </div>
    </div>
  );
}
```

---

## 5.6 Offline upload queue

Media captured offline goes to queue:

```ts
// On capture
if (!navigator.onLine) {
  // Store file in IndexedDB
  await offlineDb.mediaQueue.add({
    id: uuid(),
    file: file, // Stored as Blob
    metadata: {
      type: "photo",
      capturedAt: new Date(),
    },
    status: "pending",
  });

  toast.info("Photo saved. Will upload when online.");
}
```

See `02-offline.md` for sync handling.

---

## 5.7 Permissions

### Request flow

```ts
async function requestMediaPermission(
  type: "camera" | "microphone",
): Promise<boolean> {
  try {
    const constraints = type === "camera" ? { video: true } : { audio: true };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch (error) {
    if (error.name === "NotAllowedError") {
      return false;
    }
    throw error;
  }
}
```

### Permission denied UI

```tsx
function PermissionDeniedCard({ type }: { type: "camera" | "microphone" }) {
  return (
    <div className="bg-yellow-50 rounded-lg p-4 text-center">
      <BlockedIcon className="w-10 h-10 mx-auto text-yellow-600" />
      <h3 className="mt-2 font-medium">
        {type === "camera" ? "Camera" : "Microphone"} blocked
      </h3>
      <p className="mt-1 text-sm text-gray-600">
        To capture {type === "camera" ? "photos" : "voice notes"}, allow access
        in your browser settings.
      </p>
      <details className="mt-3 text-left text-sm">
        <summary className="cursor-pointer text-blue-600">
          How to enable
        </summary>
        <ol className="mt-2 space-y-1 text-gray-600">
          <li>1. Tap the lock icon in the address bar</li>
          <li>2. Find "{type === "camera" ? "Camera" : "Microphone"}"</li>
          <li>3. Change to "Allow"</li>
          <li>4. Refresh the page</li>
        </ol>
      </details>
    </div>
  );
}
```

---

## 5.8 Storage limits

### Firebase Storage limits

- File size: 5 GB max (we cap at 50 MB for video)
- Bucket size: Pay per GB
- Transfer: Pay per GB

### User quotas

| Media type | Per-file limit | Monthly limit |
| ---------- | -------------- | ------------- |
| Photo      | 10 MB          | 500 MB        |
| Voice note | 5 MB (1 min)   | 100 MB        |
| Video      | 50 MB (30 sec) | 500 MB        |

### Quota enforcement

```ts
async function checkUploadQuota(
  builderId: string,
  fileSize: number,
  mediaType: "photo" | "audio" | "video",
): Promise<boolean> {
  const usage = await getMonthlyUsage(builderId, mediaType);
  const limits = MONTHLY_LIMITS[mediaType];

  if (usage + fileSize > limits) {
    return false;
  }

  return true;
}
```

---

## 5.9 Error cases

| Scenario                 | Detection          | Response                         |
| ------------------------ | ------------------ | -------------------------------- |
| Camera permission denied | getUserMedia error | Show enable instructions         |
| File too large           | Pre-upload check   | Compress or reject with message  |
| Quota exceeded           | Server check       | Show quota UI, suggest cleanup   |
| Upload fails mid-way     | Chunk upload error | Retry with exponential backoff   |
| Unsupported format       | MIME type check    | Convert if possible, else reject |

---

## 5.10 Testing

### Unit

- Image compression reduces file size.
- HEIC conversion produces valid JPEG.
- Chunked upload assembles correctly.

### Integration

- Photo capture → optimization → upload → appears in evidence.
- Voice note → record → save → transcribe.
- Offline capture → queue → online → sync.

### Manual checklist

- [ ] Photo capture on iOS Safari
- [ ] Photo capture on Android Chrome
- [ ] Voice recording works (hold to record)
- [ ] Large file shows progress indicator
- [ ] Offline capture queues properly
- [ ] Permission denied shows help

---

## 5.11 Estimate

| Area                        | Days |
| --------------------------- | ---- |
| Photo capture + compression | 1    |
| Voice recording             | 1.5  |
| Video capture               | 1    |
| Chunked upload              | 1    |
| Offline queue integration   | 0.5  |

**Total: ~5 engineering-days** (v2)
