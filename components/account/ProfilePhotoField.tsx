import { useEffect, useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";
import { UploadUserPhotoService } from "../../services/admin/user";
import { PHOTO_ACCEPT, pickError } from "../../utils/cropImage";
import ProfilePhotoEditor from "./ProfilePhotoEditor";

type Props = {
  name: string;
  image: string;
  /** Called with the new photo address once it is saved. */
  onChanged: (image: string) => void;
};

/** The profile photo on Account Setting, with a button to replace it. */
export default function ProfilePhotoField({ name, image, onChanged }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Free the temporary picture when the editor closes or the page is left.
  useEffect(() => {
    if (!picked) return;
    return () => URL.revokeObjectURL(picked);
  }, [picked]);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still opens the editor
    if (!file) return;
    const problem = pickError(file);
    setError(problem);
    if (!problem) setPicked(URL.createObjectURL(file));
  };

  const save = async (photo: Blob) => {
    const res = await UploadUserPhotoService(photo);
    setPicked(null);
    onChanged(res.image);
  };

  return (
    <div className="flex w-full items-center gap-4">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-line-strong bg-panel-raised">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={`${name}'s profile photo`} className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <span className="text-sm font-medium text-fg-muted">Photo</span>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg transition hover:bg-hover"
        >
          <FiCamera /> Change photo
        </button>
        <span className="text-xs text-fg-subtle">JPEG, PNG or WebP.</span>
        {error && (
          <span role="alert" className="text-xs text-red-700 dark:text-red-400">
            {error}
          </span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        onChange={onPick}
        className="hidden"
        aria-label="Choose a profile photo"
      />
      {picked && <ProfilePhotoEditor src={picked} onCancel={() => setPicked(null)} onSave={save} />}
    </div>
  );
}
