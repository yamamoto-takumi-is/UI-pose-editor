import { TelemetryRecorder } from '../../../src/features';

test('records nothing before consent and preserves sequence after consent', () => {
  const recorder = new TelemetryRecorder({ sessionId: 's', now: () => 10 });
  expect(recorder.record('undo')).toBeNull();
  recorder.setConsent(true);
  recorder.record('sessionStarted');
  recorder.record('llmRequested', { prompt: '=danger', mode: 'new' });
  expect(recorder.getEvents().map((event) => event.sequence)).toEqual([1, 2]);
  expect(recorder.getEvents()[1]?.payload).toEqual({ mode: 'new' });
});

test('prompt is opt-in and CSV guards spreadsheet formula cells', () => {
  const recorder = new TelemetryRecorder({
    sessionId: '=session',
    now: () => 10,
  });
  recorder.setConsent(true, true);
  recorder.record('llmRequested', { prompt: '@command' });
  expect(recorder.getEvents()[0]?.payload.prompt).toBe('@command');
  expect(recorder.toCSV()).toContain('"\'=session"');
  expect(JSON.parse(recorder.toJSON()).events).toHaveLength(1);
});
