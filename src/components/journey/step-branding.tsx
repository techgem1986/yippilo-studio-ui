import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { httpClient } from '@/api/transport';
import { StepHeading } from '@/components/journey/journey-chrome';
import { Button, Field, Input, Switch } from '@/components/ui';

/**
 * Step 9 — optional brand identity. When branding is on the video keeps the brand name as a
 * watermark in the top-right corner and closes with a "Like & Follow <brand>" frame. It opens
 * story-first by default (the first story beat is visible from the first frame); the two-second
 * welcome frame with the logo and brand name is opt-in. The brand name is mandatory once branding
 * is enabled; the logo is optional.
 */
export function BrandingStep({
  enabled,
  brandName,
  logoAssetId,
  logoName,
  introEnabled,
  busy,
  onToggle,
  onNameChange,
  onLogoChange,
  onLogoRemove,
  onIntroChange,
}: {
  enabled: boolean;
  brandName: string;
  logoAssetId: string;
  logoName: string;
  introEnabled: boolean;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onNameChange: (name: string) => void;
  onLogoChange: (assetId: string, fileName: string) => void;
  onLogoRemove: () => void;
  onIntroChange: (introEnabled: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose an image file (PNG, JPG or WEBP) for the logo.');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const asset = await httpClient.uploadMedia({
        file,
        kind: 'IMAGE',
        label: `Brand logo: ${file.name}`,
      });
      onLogoChange(asset.id, file.name);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'The logo could not be uploaded. Try again.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  return (
    <div className="space-y-5">
      <StepHeading
        step={8}
        title="Branding"
        optional
        hint="Put your brand on every video: a subtle watermark, a closing follow prompt and an optional welcome frame."
      />
      <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-panel2/40 p-4">
        <div className="min-w-0">
          <div className="text-sm font-semibold">Enable branding</div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Adds a watermark with the brand name in the top-right corner and a final “Like &amp;
            Follow” frame. Videos open on the first story beat.
          </p>
        </div>
        <Switch checked={enabled} onChange={onToggle} label="Enable branding" />
      </div>

      {enabled ? (
        <div className="space-y-4">
          <Field
            label="Brand name"
            hint="Required for branding. Shown on the watermark and the closing frame."
          >
            <Input
              value={brandName}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="e.g. Midnight Mysteries"
              maxLength={80}
              aria-required="true"
            />
          </Field>
          <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-panel2/40 p-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Open with a welcome frame</div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Adds two seconds of logo and brand name before the first scene. Leave it off to
                start straight on the first story beat — viewers decide in the first second.
              </p>
            </div>
            <Switch
              checked={introEnabled}
              onChange={onIntroChange}
              label="Open with a welcome frame"
            />
          </div>
          <div className="rounded-xl border border-dashed border-line p-4">
            <div className="text-sm font-semibold">Brand logo</div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Optional. PNG, JPG or WEBP; shown on the welcome frame when it is enabled.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {logoAssetId ? (
                <>
                  <img
                    src={httpClient.mediaDownloadUrl(logoAssetId)}
                    alt="Brand logo preview"
                    className="h-14 w-14 rounded-lg border border-line object-contain bg-panel2"
                  />
                  <span className="text-xs text-muted">{logoName || 'Uploaded logo'}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy || uploading}
                    onClick={() => {
                      onLogoRemove();
                      setUploadError(null);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || uploading}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? 'Uploading…' : logoAssetId ? 'Replace logo' : 'Upload logo'}
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => void uploadLogo(event.target.files?.[0])}
              />
            </div>
            {uploadError ? (
              <p className="mt-2 text-[11px] text-danger" role="alert">
                {uploadError}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-muted">
          Branding is off — the video renders exactly as authored. You can skip this step.
        </p>
      )}
    </div>
  );
}
