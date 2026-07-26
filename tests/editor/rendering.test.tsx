import { render, screen } from '@testing-library/react';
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
