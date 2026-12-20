import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, AppState, Vibration } from 'react-native';

import { getActiveMatch, getMatch } from '@/data/matchRepository';
import { playSound } from '@/features/feedback/sounds';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));

const scheduled: Map<string, { identifier: string; content: { title: string }; trigger: { date: number } }> =
  jest.requireMock('expo-notifications').__scheduled;
const play = playSound as jest.Mock;
const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.();
});

jest.setTimeout(120_000);
const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

async function flush() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

const alerts = () => [...scheduled.values()].map((r) => [r.content.title, r.trigger.date]);

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: T0 });
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM settings;');
  scheduled.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test('mi-temps : arrêt à 20:00 avec sifflet, 2e mi-temps relancée, fin à 40:00', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('new-match'));
  for (const name of ['Kylian', 'Lucas']) {
    await fireEvent.changeText(await screen.findByTestId('nickname-input'), name);
    await fireEvent.press(screen.getByTestId('add-player'));
  }
  await fireEvent.press(screen.getByTestId('start-match'));
  const toggle = await screen.findByTestId('half-time');
  expect(toggle).toHaveProp('accessibilityHint', expect.stringContaining('à 20:00'));
  await fireEvent.press(toggle);
  await fireEvent.press(screen.getByTestId('launch-match'));
  expect(await screen.findByTestId('clock-elapsed')).toHaveTextContent('1re mi-temps · Écoulé 00:00 / 40:00');
  await flush();
  expect(alerts()).toEqual([['Mi-temps', T0 + 20 * MIN]]);

  await advance(20 * MIN);
  expect(screen.getByTestId('clock-remaining')).toHaveTextContent('20:00');
  expect(screen.getByTestId('clock-elapsed')).toHaveTextContent('⏸ MI-TEMPS · Écoulé 20:00 / 40:00');
  expect(play).toHaveBeenCalledWith('whistle');
  expect(vibrate).toHaveBeenCalledWith([0, 400, 200, 400]);
  expect(alerts()).toEqual([]); // chrono arrêté : plus rien de programmé

  // Le chrono ne bouge plus pendant la pause.
  await advance(10 * MIN);
  expect(screen.getByTestId('clock-remaining')).toHaveTextContent('20:00');

  await fireEvent.press(screen.getByTestId('resume'));
  await flush();
  expect(screen.getByTestId('clock-elapsed')).toHaveTextContent('2e mi-temps · Écoulé 20:00 / 40:00');
  expect(alerts()).toEqual([['Fin du match', T0 + 50 * MIN]]);
  const id = getActiveMatch(mockDb)!.id;

  await advance(20 * MIN);
  expect(await screen.findByTestId('match-ended')).toBeTruthy();
  expect(getMatch(mockDb, id)).toMatchObject({ status: 'finished', playedDurationMs: 40 * MIN });
  expect(play).toHaveBeenCalledWith('final');
});

test('sans mi-temps (par défaut), le match va jusqu’au bout sans s’arrêter', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('new-match'));
  for (const name of ['Kylian', 'Lucas']) {
    await fireEvent.changeText(await screen.findByTestId('nickname-input'), name);
    await fireEvent.press(screen.getByTestId('add-player'));
  }
  await fireEvent.press(screen.getByTestId('start-match'));
  await fireEvent.press(await screen.findByTestId('launch-match'));
  expect(await screen.findByTestId('clock-elapsed')).toHaveTextContent(/^Écoulé 00:00 \/ 40:00$/);
  await advance(25 * MIN);
  expect(screen.getByTestId('clock-remaining')).toHaveTextContent('15:00');
  expect(play).not.toHaveBeenCalledWith('whistle');
});
