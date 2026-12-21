import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import { createMatch, getMatchDetails } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.setTimeout(120_000);
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: T0 });
});
afterEach(() => jest.useRealTimers());

test('but, passe en option, annulation en un appui et rétablissement', async () => {
  const match = createMatch(
    mockDb,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Cleo', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
    },
    T0,
  );
  const goals = () => getMatchDetails(mockDb, match.id)!.goals;
  await renderRouter('./src/app', { initialUrl: `/match/${match.id}` });
  expect(screen.queryByTestId('last-goal')).toBeNull();

  await act(async () => void jest.advanceTimersByTime(130_000));
  await fireEvent.press(screen.getByTestId('goal-button'));
  await fireEvent.press(screen.getByTestId('goal-team-A'));
  await fireEvent.press(screen.getByTestId('goal-player-Ana'));
  // Le but est enregistré avant toute question sur la passe.
  expect(goals()).toHaveLength(1);

  await fireEvent.press(screen.getByTestId('add-assist'));
  expect(screen.queryByTestId('assist-player-Ana')).toBeNull();
  expect(screen.queryByTestId('assist-player-Bilal')).toBeNull();
  await fireEvent.press(screen.getByTestId('assist-player-Cleo'));
  expect(screen.getByTestId('add-assist')).toHaveTextContent('👟 Cleo');
  const before = goals();

  await fireEvent.press(screen.getByTestId('undo-goal'));
  expect(goals()).toHaveLength(0);
  expect(screen.getByTestId('undone-goal')).toHaveTextContent(/But de Ana annulé/);
  await fireEvent.press(screen.getByTestId('restore-goal'));
  expect(goals()).toEqual(before);

  // Bilal est seul dans son équipe : pas de passe proposée.
  await act(async () => void jest.advanceTimersByTime(5000));
  await fireEvent.press(screen.getByTestId('goal-button'));
  await fireEvent.press(screen.getByTestId('goal-team-B'));
  await fireEvent.press(screen.getByTestId('goal-player-Bilal'));
  expect(screen.getByTestId('last-goal')).toHaveTextContent(/Bilal/);
  expect(screen.queryByTestId('add-assist')).toBeNull();
});
