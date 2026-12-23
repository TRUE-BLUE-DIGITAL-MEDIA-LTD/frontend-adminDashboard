import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { FiMinus, FiPlus, FiRotateCcw, FiRotateCw } from "react-icons/fi";
import PopupLayout from "../../layouts/PopupLayout";
import { cropToBlob, turn } from "../../utils/cropImage";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

const iconBtn =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-fg-muted transition hover:bg-hover hover:text-fg disabled:opacity-40";
const ghostBtn =
  "inline-flex min-h-10 items-center justify-center rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg-muted transition hover:bg-hover hover:text-fg disabled:opacity-50";
const primaryBtn =
  "inline-flex min-h-10 items-center justify-center rounded-full bg-main-color px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0096c7] disabled:opacity-50";

type Props = {
  /** Address of the picture the person just picked (an object URL). */
  src: string;
  onCancel: () => void;
  /** Receives the finished square photo. Rejecting keeps the editor open. */
  onSave: (photo: Blob) => Promise<void>;
};

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export default function ProfilePhotoEditor({ src, onCancel, onSave }: Props) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const reset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
  };

  const save = async () => {
    if (!area || busy) return;
    try {
      setBusy(true);
      setError(null);
      await onSave(await cropToBlob(src, area, rotation));
    } catch (err: any) {
      const message = err?.message;
      setError(
        Array.isArray(message) ? message.join(", ") : message || "The photo could not be saved. Try again.",
      );
      setBusy(false);
    }
  };

  return (
    <PopupLayout
      title="Adjust your photo"
      subtitle="Drag to move. Use the controls to zoom and rotate."
      maxWidthClassName="max-w-lg"
      onClose={busy ? () => undefined : onCancel}
      footer={
        <>
          <button type="button" className={ghostBtn} onClick={reset} disabled={busy}>
            Reset
          </button>
          <button type="button" className={ghostBtn} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={primaryBtn} onClick={save} disabled={busy || !area}>
            {busy ? "Saving…" : "Save photo"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="relative h-72 w-full overflow-hidden rounded-xl bg-black sm:h-80">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={1}
            cropShape="round"
            showGrid={false}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            onCropChange={setCrop}
            onZoomChange={(z) => setZoom(clampZoom(z))}
            onRotationChange={setRotation}
            onCropComplete={onCropComplete}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="photo-zoom" className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Zoom
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={iconBtn}
              aria-label="Zoom out"
              disabled={busy || zoom <= MIN_ZOOM}
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
            >
              <FiMinus />
            </button>
            <input
              id="photo-zoom"
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={busy}
              onChange={(e) => setZoom(clampZoom(Number(e.target.value)))}
              className="h-2 w-full cursor-pointer accent-main-color"
            />
            <button
              type="button"
              className={iconBtn}
              aria-label="Zoom in"
              disabled={busy || zoom >= MAX_ZOOM}
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
            >
              <FiPlus />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="photo-rotate" className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Rotate <span className="font-normal normal-case text-fg-subtle">{Math.round(rotation)}°</span>
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={iconBtn}
              aria-label="Rotate left"
              disabled={busy}
              onClick={() => setRotation((r) => turn(r, -90))}
            >
              <FiRotateCcw />
            </button>
            <input
              id="photo-rotate"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={rotation}
              disabled={busy}
              onChange={(e) => setRotation(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-main-color"
            />
            <button
              type="button"
              className={iconBtn}
              aria-label="Rotate right"
              disabled={busy}
              onClick={() => setRotation((r) => turn(r, 90))}
            >
              <FiRotateCw />
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </PopupLayout>
  );
}
