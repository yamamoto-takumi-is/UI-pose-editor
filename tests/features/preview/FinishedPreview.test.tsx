import { fireEvent, render, screen } from '@testing-library/react';
import { FinishedPreview, TEXTURE_PRESETS } from '../../../src/features';
import { pose } from '../testPose';

test('selects one of the shared preview and export texture assets', () => {
  const change = vi.fn();
  const renderPose = vi.fn((_pose, textureUrl: string) => (
    <output>{textureUrl}</output>
  ));
  render(
    <FinishedPreview
      pose={pose()}
      textureId="stripes"
      onTextureChange={change}
      renderPose={renderPose}
    />,
  );

  expect(screen.getByRole('radio', { name: 'ストライプ' })).toBeChecked();
  expect(screen.getByText(/textures\/stripes\.svg$/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'ドット' }));
  expect(change).toHaveBeenCalledWith('dots');
  expect(TEXTURE_PRESETS.map((texture) => texture.id)).toEqual([
    'paper',
    'stripes',
    'dots',
  ]);
});

test('falls back to paper when a saved texture id is unavailable', () => {
  render(
    <FinishedPreview
      pose={pose()}
      textureId="removed-preset"
      onTextureChange={() => undefined}
      renderPose={(_pose, textureUrl) => <output>{textureUrl}</output>}
    />,
  );

  expect(screen.getByRole('radio', { name: '紙' })).toBeChecked();
  expect(screen.getByText(/textures\/paper\.svg$/)).toBeInTheDocument();
});

test('offers PNG export inside the finished preview when configured', () => {
  const exportPng = vi.fn();
  const { rerender } = render(
    <FinishedPreview
      pose={pose()}
      textureId="paper"
      onTextureChange={() => undefined}
      renderPose={() => null}
      onExportPng={exportPng}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'PNG保存' }));
  expect(exportPng).toHaveBeenCalledTimes(1);

  rerender(
    <FinishedPreview
      pose={pose()}
      textureId="paper"
      onTextureChange={() => undefined}
      renderPose={() => null}
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'PNG保存' }),
  ).not.toBeInTheDocument();
});
