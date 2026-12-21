import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import { createMatch, getMatchDetails } from '@/data/matchRepository';
import { getScreenPreferences, setScreenPreferences } from '@/data/settingsRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.setTimeout(120_000);
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

function start() {
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches;');
  return createMatch(
    mockDb,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
    },
    T0,
  ).id;
}
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
async function score(team: string, player: string) {
  await wait(1000);
  await fireEvent.press(screen.getByTestId('goal-button'));
  await fireEvent.press(screen.getByTestId(`goal-team-${team}`));
  await fireEvent.press(screen.getByTestId(`goal-player-${player}`));
}

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: T0 });
});
afterEach(() => jest.useRealTimers());

test('un mème à chaque but : disparaît seul, d’un appui, ou à l’annulation, sans bloquer la saisie', async () => {
  const id = start();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  expect(screen.queryByTestId('meme')).toBeNull();
  await score('A', 'Ana');
  expect(screen.getByTestId('meme')).toBeTruthy();
  await wait(5000);
  expect(screen.queryByTestId('meme')).toBeNull();

  await score('B', 'Bilal');
  await fireEvent.press(screen.getByTestId('meme'));
  expect(screen.queryByTestId('meme')).toBeNull();

  // Deux buts coup sur coup : le bouton BUT reste utilisable pendant le mème.
  await score('A', 'Ana');
  await score('A', 'Ana');
  expect(getMatchDetails(mockDb, id)!.goals).toHaveLength(4);
  await fireEvent.press(screen.getByTestId('undo-goal'));
  expect(screen.queryByTestId('meme')).toBeNull();
  expect(getMatchDetails(mockDb, id)!.goals).toHaveLength(3);
});

test('réglage : les mèmes se coupent et le choix est gardé', async () => {
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(screen.getByTestId('memes'));
  expect(getScreenPreferences(mockDb).memes).toBe(false);
  await screen.unmount();

  const id = start();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  await score('A', 'Ana');
  expect(getMatchDetails(mockDb, id)!.goals).toHaveLength(1);
  expect(screen.queryByTestId('meme')).toBeNull();
  setScreenPreferences(mockDb, { memes: true });
});
