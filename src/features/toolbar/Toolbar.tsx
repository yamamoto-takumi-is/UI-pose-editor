import { EditorToolbar } from './EditorToolbar';
import { GlobalToolbar } from './GlobalToolbar';

export interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  onUndo(): void;
  onRedo(): void;
  onReset(): void;
  onZoomChange(zoom: number): void;
  onExport(format: 'png' | 'jpeg'): void;
  onTutorial(): void;
  onViewRecords?(): void;
  onFinish(): void;
}

export function Toolbar(props: ToolbarProps) {
  return (
    <>
      <EditorToolbar
        canUndo={props.canUndo}
        canRedo={props.canRedo}
        zoom={props.zoom}
        onUndo={props.onUndo}
        onRedo={props.onRedo}
        onReset={props.onReset}
        onZoomChange={props.onZoomChange}
      />
      <GlobalToolbar
        onTutorial={props.onTutorial}
        onViewRecords={() => props.onViewRecords?.()}
        onFinish={props.onFinish}
      />
    </>
  );
}
