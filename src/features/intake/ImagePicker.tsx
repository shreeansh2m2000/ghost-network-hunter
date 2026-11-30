import { useRef } from "react";
import { Camera, ImageUp, Sparkles } from "lucide-react";
import { Button } from "../../components/ui/Button";

/** Camera or file input. Opens the rear camera on phones, or the file chooser everywhere. */
export function ImagePicker({
  multiple = false,
  max = 1,
  onPick,
  onUseSample,
  sampleLabel,
  hint,
}: {
  multiple?: boolean;
  max?: number;
  onPick: (files: File[]) => void;
  onUseSample?: () => void;
  sampleLabel?: string;
  hint: string;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const handle = (list: FileList | null) => {
    const files = Array.from(list ?? []).slice(0, max);
    if (files.length > 0) onPick(files);
  };
  return (
    <div className="grid gap-3">
      <p className="max-w-prose text-sm text-iron">{hint}</p>
      <div className="flex flex-wrap gap-3">
        {onUseSample && (
          <Button variant="primary" onClick={onUseSample}>
            <Sparkles className="size-4" aria-hidden /> {sampleLabel ?? "Use the sample image"}
          </Button>
        )}
        <Button variant={onUseSample ? "secondary" : "primary"} onClick={() => cameraRef.current?.click()}>
          <Camera className="size-4" aria-hidden /> Take a photo
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <ImageUp className="size-4" aria-hidden /> {multiple ? `Choose up to ${max} images` : "Choose an image"}
        </Button>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="Take a photo"
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        hidden
        aria-label={multiple ? "Choose images" : "Choose an image"}
        data-testid="intake-file-input"
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
