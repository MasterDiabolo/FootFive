import * as Brightness from 'expo-brightness';
import { useKeepAwake } from 'expo-keep-awake';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';

import { getScreenPreferences, setScreenPreferences } from '@/data/settingsRepository';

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

jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.();
});

const setBrightness = Brightness.setBrightnessAsync as jest.Mock;
const SEC = 1000;
const MIN = 60 * SEC;

async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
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

const touchScreen = async () => {
  await act(async () => {
    fireEvent(screen.getByTestId('live-screen'), 'touchStart');
  });
  await flush();
};
const lastBrightness = () => setBrightness.mock.calls.at(-1)?.[0];

/** Écouteurs AppState de l'application, pour simuler le passage en arrière-plan. */
const appStateListeners = new Set<(state: string) => void>();
jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
  if (type === 'change') appStateListeners.add(listener as (state: string) => void);
  return { remove: () => appStateListeners.delete(listener as (state: string) => void) } as ReturnType<
    typeof AppState.addEventListener
  >;
});
async function emitAppState(state: 'active' | 'background') {
  (AppState as { currentState: string }).currentState = state;
  await act(async () => {
    appStateListeners.forEach((listener) => listener(state));
  });
  await flush();
}

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: new Date('2026-12-20T18:00:00Z') });
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM settings;');
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

jest.setTimeout(120_000);

test('par défaut : écran gardé allumé, luminosité au minimum après 1 min sans toucher, rétablie au toucher', async () => {
  await startMatch();
  expect(useKeepAwake).toHaveBeenCalled();

  await advance(59 * SEC);
  expect(setBrightness).not.toHaveBeenCalled();
  await advance(1 * SEC);
  expect(lastBrightness()).toBe(0.01);

  // Le toucher rétablit la luminosité d'avant…
  await touchScreen();
  expect(lastBrightness()).toBe(0.8);
  // … et compte normalement : l'appui sur BUT ouvre bien le choix de l'équipe.
  await advance(MIN);
  expect(lastBrightness()).toBe(0.01);
  await touchScreen();
  await fireEvent.press(screen.getByTestId('goal-button'));
  expect(screen.getByTestId('goal-team-A')).toBeTruthy();
  expect(lastBrightness()).toBe(0.8);

  // Pendant le choix du buteur, pas de baisse, même longtemps.
  setBrightness.mockClear();
  await advance(3 * MIN);
  expect(setBrightness).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('goal-team-A'));
  await fireEvent.press(screen.getByTestId('goal-player-Kylian'));
  await advance(MIN);
  expect(lastBrightness()).toBe(0.01);

  // Fin du match : luminosité rétablie, plus de baisse.
  await fireEvent.press(screen.getByTestId('finish'));
  await flush();
  expect(await screen.findByTestId('match-ended')).toBeTruthy();
  expect(lastBrightness()).toBe(0.8);
  setBrightness.mockClear();
  await advance(5 * MIN);
  expect(setBrightness).not.toHaveBeenCalled();
});

test('l’application passe en arrière-plan : luminosité rétablie, puis baissée à nouveau au retour', async () => {
  setScreenPreferences(mockDb, { dimAfterSec: 30 });
  await startMatch();
  await advance(30 * SEC);
  expect(lastBrightness()).toBe(0.01);

  await emitAppState('background');
  expect(lastBrightness()).toBe(0.8);
  setBrightness.mockClear();
  await advance(MIN); // en arrière-plan : aucune baisse
  expect(setBrightness).not.toHaveBeenCalled();

  await emitAppState('active');
  await advance(30 * SEC);
  expect(lastBrightness()).toBe(0.01);
});

test('réglage « Jamais » : la luminosité ne change jamais', async () => {
  setScreenPreferences(mockDb, { dimAfterSec: 0 });
  await startMatch();
  await advance(10 * MIN);
  expect(setBrightness).not.toHaveBeenCalled();
  expect(useKeepAwake).toHaveBeenCalled();
});

test('réglages : délai de baisse et maintien de l’écran enregistrés, options masquées si l’écran n’est pas gardé', async () => {
  await renderRouter('./src/app', { initialUrl: '/settings' });
  expect(screen.getByTestId('dim-60')).toBeSelected();
  await fireEvent.press(screen.getByTestId('dim-120'));
  expect(screen.getByTestId('dim-120')).toBeSelected();
  expect(getScreenPreferences(mockDb).dimAfterSec).toBe(120);
  await fireEvent.press(screen.getByTestId('keep-awake'));
  expect(getScreenPreferences(mockDb)).toMatchObject({ keepAwake: false, dimAfterSec: 120 });
  expect(screen.queryByTestId('dim-60')).toBeNull();
});

test('écran non gardé allumé : ni maintien ni baisse pendant le match', async () => {
  setScreenPreferences(mockDb, { keepAwake: false, dimAfterSec: 30 });
  await startMatch();
  await advance(5 * MIN);
  expect(useKeepAwake).not.toHaveBeenCalled();
  expect(setBrightness).not.toHaveBeenCalled();
});
