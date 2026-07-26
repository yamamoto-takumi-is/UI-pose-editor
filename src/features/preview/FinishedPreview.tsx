import type { PoseState } from '../../contracts';
import { TEXTURE_PRESETS } from './textures';

export interface FinishedPreviewProps {
  pose: PoseState;
  textureId: string;
  onTextureChange(textureId: string): void;
  renderPose(pose: PoseState, textureUrl: string): React.ReactNode;
  onExportPng?(): void;
}

export function FinishedPreview({
  pose,
  textureId,
  onTextureChange,
  renderPose,
  onExportPng,
}: FinishedPreviewProps) {
  const texture =
    TEXTURE_PRESETS.find((item) => item.id === textureId) ?? TEXTURE_PRESETS[0];
  return (
    <section aria-label="完成プレビュー">
      {onExportPng ? (
        <button type="button" onClick={onExportPng}>
          PNG保存
        </button>
      ) : null}
      <div data-finished-preview>{renderPose(pose, texture.url)}</div>
      <fieldset>
        <legend>テクスチャ</legend>
        {TEXTURE_PRESETS.map((item) => (
          <label key={item.id}>
            <input
              type="radio"
              name="texture"
              value={item.id}
              checked={item.id === texture.id}
              onChange={() => onTextureChange(item.id)}
            />
            {item.label}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
