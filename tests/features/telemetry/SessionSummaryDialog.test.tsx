import { fireEvent, render, screen } from '@testing-library/react';
import { SessionSummaryDialog, TelemetryRecorder } from '../../../src/features';

test.each(['pending', 'declined'] as const)(
  'does not expose records when consent is %s',
  (consentStatus) => {
    const close = vi.fn();
    const recorder = new TelemetryRecorder({
      consented: true,
      sessionId: 'session',
    });
    recorder.record('sessionStarted');

    render(
      <SessionSummaryDialog
        open
        recorder={recorder}
        consentStatus={consentStatus}
        onClose={close}
      />,
    );

    expect(
      screen.getByText('同意していないので、記録を見ることはできません'),
    ).toBeInTheDocument();
    expect(screen.queryByText('1件')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(close).toHaveBeenCalledTimes(1);
  },
);

test('shows the summary after consent', () => {
  const recorder = new TelemetryRecorder({
    consented: true,
    sessionId: 'session',
  });
  recorder.record('sessionStarted');

  render(
    <SessionSummaryDialog
      open
      recorder={recorder}
      consentStatus="consented"
      onClose={() => undefined}
    />,
  );

  expect(screen.getByText('1件')).toBeInTheDocument();
  expect(
    screen.queryByText('同意していないので、記録を見ることはできません'),
  ).not.toBeInTheDocument();
});
