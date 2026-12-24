import { useRef, useState } from "react";
import { FiUpload } from "react-icons/fi";
import { GetSignURLService } from "../../services/cloud-storage";
import { imagePreviewUrl } from "./fields";

const inputClass =
  "w-full rounded-lg border border-line bg-surface/40 px-3 py-2 text-sm text-fg outline-none transition focus:border-main-color";

/**
 * An image in the site's content: a preview, the address (a path on the site
 * or a full URL) and an upload button that stores the file in the media
 * bucket and fills in its public URL.
 */
export default function ImageField({
  id,
  value,
  siteUrl,
  onChange,
}: {
  id: string;
  value: string;
  siteUrl: string;
  onChange: (value: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = imagePreviewUrl(value, siteUrl);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const sign = await GetSignURLService({
        fileName: file.name,
        fileType: file.type,
        category: "image-library",
      });
      // UploadSignURLService reports a failed PUT as success, so the upload is
      // done here where the response can be checked.
      const response = await fetch(sign.signURL, {
        method: "PUT",
        headers: { "Content-Type": sign.contentType },
        body: file,
      });
      if (!response.ok) throw new Error(`Upload failed (${response.status})`);
      onChange(sign.originalURL);
    } catch (err: any) {
      setError(err?.message?.toString() ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-panel-raised">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="text-xs text-fg-subtle">No image</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-main-color hover:text-main-color disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiUpload />
            {uploading ? "Uploading…" : "Upload image"}
          </button>
          {error && (
            <span role="alert" className="text-xs text-rose-800 dark:text-rose-400">
              {error}
            </span>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </div>
    </div>
  );
}
