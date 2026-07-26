import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PoseEditor } from '../../src/editor';
import { standingPoseFixture } from '../fixtures/standingPose';

function props(overrides = {}) {
  return {
    pose: standingPoseFixture,
    previewPose: null,
    highlightedParts: [],
    zoom: 1,
    onPreviewPose: vi.fn(),
    onCommitPose: vi.fn(),
    onSelectionChange: vi.fn(),
    onConstraintFeedback: vi.fn(),
    ...overrides,
  };
}

describe('PoseEditor rendering', () => {
  it('keeps the editor guidance outside the zoomed SVG', () => {
    const { container } = render(<PoseEditor {...props()} />);
    const status = container.querySelector<HTMLElement>('.editorStatusFixed');

    expect(status).toHaveTextContent('ハンドルを選択してポーズを編集');
    expect(screen.getByTestId('pose-editor')).not.toContainElement(status);
  });

  it('renders the complete character and visible editing handles', () => {
    const { container } = render(<PoseEditor {...props()} />);

    expect(screen.getByTestId('character')).toBeInTheDocument();
    expect(container.querySelector('[data-part="torso"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-part]')).toHaveLength(11);
    expect(screen.getByTestId('visible-handles')).toBeInTheDocument();
    expect(
      container.querySelector('[data-handle="torso"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('[data-handle="effector:leftHand"]'),
    ).toBeInTheDocument();
  });

  it('uses transparent hit regions wider than their visible handles', () => {
    const { container } = render(<PoseEditor {...props()} />);
    const hit = container.querySelector(
      '[data-handle="effector:leftHand"] .hitArea',
    );
    const visible = container.querySelector('[data-visible-handle="leftHand"]');

    expect(hit).toHaveAttribute('r', '22');
    expect(visible).toHaveAttribute('width', '14');
  });

  it('renders arms and their pointer targets thicker than other limbs', () => {
    const { container } = render(<PoseEditor {...props()} />);
    const arm = container.querySelector('[data-part="leftUpperArm"]');
    const leg = container.querySelector('[data-part="leftThigh"]');
    const armHit = container.querySelector(
      '[data-handle="segment:leftUpperArm"] .hitLine',
    );
    const legHit = container.querySelector(
      '[data-handle="segment:leftThigh"] .hitLine',
    );

    expect(arm).toHaveClass('armSegment');
    expect(leg).not.toHaveClass('armSegment');
    expect(armHit).toHaveClass('armHitLine');
    expect(legHit).not.toHaveClass('armHitLine');
  });

  it('paints explicit handles after broad torso and segment hit regions', () => {
    const { container } = render(<PoseEditor {...props()} />);
    const torsoSurface = container.querySelector(
      '[data-handle="torsoSurface"]',
    )!;
    const arm = container.querySelector(
      '[data-handle="segment:leftUpperArm"]',
    )!;
    const torsoCenter = container.querySelector('[data-handle="torso"]')!;
    const shoulder = container.querySelector(
      '[data-handle="joint:leftShoulder"]',
    )!;

    expect(
      torsoSurface.compareDocumentPosition(torsoCenter) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      arm.compareDocumentPosition(shoulder) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('does not shrink a segment hit target when it becomes selected', () => {
    const { container } = render(<PoseEditor {...props()} />);
    const handle = container.querySelector(
      '[data-handle="segment:leftUpperArm"]',
    )!;
    const hitLine = handle.querySelector('.hitLine')!;

    fireEvent.focus(handle);

    expect(handle).toHaveAttribute('data-selected', 'true');
    expect(hitLine).toHaveAttribute('stroke-width', '52');
  });

  it('shows whole-body selection on the character without changing hit geometry', () => {
    const { container } = render(<PoseEditor {...props()} />);

    fireEvent.focus(container.querySelector('[data-handle="torso"]')!);

    expect(container.querySelector('[data-part="torso"]')).toHaveClass(
      'highlighted',
    );
    expect(container.querySelector('[data-part="leftUpperArm"]')).toHaveClass(
      'highlighted',
    );
    expect(
      getComputedStyle(
        container.querySelector('[data-handle="torso"] .hitArea')!,
      ).strokeWidth,
    ).not.toBe('4px');
  });

  it('keeps the viewBox centered while clamping zoom', () => {
    const { rerender } = render(<PoseEditor {...props({ zoom: 2 })} />);
    expect(screen.getByTestId('pose-editor')).toHaveAttribute(
      'viewBox',
      '200 200 400 400',
    );

    rerender(<PoseEditor {...props({ zoom: 99 })} />);
    expect(screen.getByTestId('pose-editor')).toHaveAttribute(
      'viewBox',
      '200 200 400 400',
    );
  });

  it('highlights candidate changed parts independently of color', () => {
    const { container } = render(
      <PoseEditor
        {...props({ highlightedParts: ['leftUpperArm', 'leftForearm'] })}
      />,
    );

    expect(container.querySelector('[data-part="leftUpperArm"]')).toHaveClass(
      'highlighted',
    );
    expect(container.querySelector('[data-part="leftForearm"]')).toHaveClass(
      'highlighted',
    );
  });
});
