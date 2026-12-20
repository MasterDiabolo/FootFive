import * as Haptics from 'expo-haptics';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';

import { getActiveMatch } from '@/data/matchRepository';
import { getSoundPreferences, setSoundPreferences } from '@/data/settingsRepository';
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

const scheduled: Map<string, { identifier: string; trigger: { date: number; channelId: string } }> =
  jest.requireMock('expo-notifications').__scheduled;
const play = playSound as jest.Mock;

jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.();
});

const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

/** Laisse se terminer la programmation asynchrone des notifications. */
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

async function startMatch() {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('new-match'));
  for (const name of ['Kylian', 'Lucas']) {
    await fireEvent.changeText(await screen.findByTestId('nickname-input'), name);
    await fireEvent.press(screen.getByTestId('add-player'));
  }
  await fireEvent.press(screen.getByTestId('start-match'));
  await fireEvent.press(await screen.findByTestId('launch-match'));
  expect(await screen.findByTestId('clock-remaining')).toHaveTextContent('40:00');
  await flush();
}

async function scoreGoal(team: 'A' | 'B', player: string) {
  await fireEvent.press(screen.getByTestId('goal-button'));
  await fireEvent.press(screen.getByTestId(`goal-team-${team}`));
  await fireEvent.press(screen.getByTestId(`goal-player-${player}`));
  await flush();
}

const alertDates = () => [...scheduled.values()].map((r) => r.trigger.date);

/** Application à l'écran ou non (le système le dit via AppState). */
const setAppState = (state: 'active' | 'background') => {
  (AppState as { currentState: string }).currentState = state;
};

beforeEach(() => {
  setAppState('active');
  jest.useFakeTimers({ now: T0 });
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM settings;');
  scheduled.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

jest.setTimeout(120_000);

test('réglages : le son du but s’écoute au choix et tous les réglages sont enregistrés', async () => {
  await renderRouter('./src/app', { initialUrl: '/settings' });

  expect(screen.getByTestId('goal-sound-horn')).toBeSelected();
  await fireEvent.press(screen.getByTestId('goal-sound-bell'));
  expect(play).toHaveBeenLastCalledWith('bell');
  expect(screen.getByTestId('goal-sound-bell')).toBeSelected();
  expect(screen.getByTestId('goal-sound-horn')).not.toBeSelected();

  play.mockClear();
  await fireEvent.press(screen.getByTestId('goal-sound-random'));
  await fireEvent.press(screen.getByTestId('goal-sound-none'));
  expect(play).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId('vibrations'));
  await fireEvent.press(screen.getByTestId('end-whistle'));
  expect(getSoundPreferences(mockDb)).toEqual({ goalSound: 'none', endWhistle: false, vibrations: false });
  // Tout est coupé : plus besoin des autorisations d'alerte
  expect(screen.queryByTestId('alert-notifications')).toBeNull();
});

test('match : son du but choisi, alerte de fin programmée, décalée par la pause, retirée à la fin', async () => {
  setSoundPreferences(mockDb, { goalSound: 'fanfare' });
  await startMatch();
  const matchId = getActiveMatch(mockDb)!.id;

  // Alerte programmée pour la fin exacte du temps de jeu
  expect(alertDates()).toEqual([T0 + 40 * MIN]);
  expect(scheduled.get(`match-end-${matchId}`)!.trigger.channelId).toBe('match-end');

  await advance(3 * MIN);
  await scoreGoal('A', 'Kylian');
  expect(play).toHaveBeenCalledWith('fanfare');
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  expect(alertDates()).toEqual([T0 + 40 * MIN]); // toujours une seule alerte

  // Pause : plus d'alerte. Reprise 2 min plus tard : alerte décalée de 2 min.
  await fireEvent.press(screen.getByTestId('pause'));
  await flush();
  expect(alertDates()).toEqual([]);
  await advance(2 * MIN);
  await fireEvent.press(screen.getByTestId('resume'));
  await flush();
  expect(alertDates()).toEqual([T0 + 42 * MIN]);

  // Fin manuelle : sifflet final dans l'application, alerte retirée
  play.mockClear();
  await fireEvent.press(screen.getByTestId('finish'));
  await flush();
  expect(play).toHaveBeenCalledWith('final');
  expect(alertDates()).toEqual([]);
});

test('fin automatique application ouverte : sifflet final une seule fois', async () => {
  await startMatch();
  play.mockClear();
  await advance(40 * MIN);
  expect(await screen.findByTestId('match-ended')).toBeTruthy();
  expect(play.mock.calls).toEqual([['final']]);
  expect(alertDates()).toEqual([]);
});

test('fin automatique écran éteint : pas de son dans l’application, la notification s’en charge', async () => {
  await startMatch();
  expect(alertDates()).toEqual([T0 + 40 * MIN]);
  play.mockClear();
  setAppState('background');
  await advance(40 * MIN);
  expect(play).not.toHaveBeenCalled();
});

test('aléatoire : deux buts de suite, deux sons différents', async () => {
  setSoundPreferences(mockDb, { goalSound: 'random' });
  await startMatch();
  await scoreGoal('A', 'Kylian');
  await scoreGoal('B', 'Lucas');
  const sounds = play.mock.calls.map((c) => c[0]);
  expect(sounds).toHaveLength(2);
  expect(sounds[0]).not.toBe(sounds[1]);
});

test('sons et vibrations coupés : silence total et aucune alerte', async () => {
  setSoundPreferences(mockDb, { goalSound: 'none', endWhistle: false, vibrations: false });
  await startMatch();
  expect(alertDates()).toEqual([]);
  await scoreGoal('A', 'Kylian');
  await fireEvent.press(screen.getByTestId('finish'));
  expect(play).not.toHaveBeenCalled();
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
});
