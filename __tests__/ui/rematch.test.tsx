import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import { createMatch, finishExpiredMatch, getActiveMatch, getMatchDetails } from '@/data/matchRepository';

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

jest.setTimeout(120_000);
const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

/** Match de 10 min déjà allé au bout du temps. */
function finishedMatch() {
  const m = createMatch(
    mockDb,
    {
      durationMinutes: 10,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
    },
    T0,
  );
  finishExpiredMatch(mockDb, m.id, T0 + 10 * MIN);
  return m.id;
}

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: T0 + 10 * MIN + 5000 });
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM players;');
});
afterEach(() => jest.useRealTimers());

test('prolongation : le chrono repart pour 5 min, puis le match se termine de nouveau', async () => {
  const id = finishedMatch();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  expect(screen.getByTestId('match-ended')).toHaveTextContent(/Fin du temps réglementaire/);

  await fireEvent.press(screen.getByTestId('extend-5'));
  expect(await screen.findByTestId('clock-remaining')).toHaveTextContent('05:00');
  expect(screen.getByTestId('clock-elapsed')).toHaveTextContent('Prolongation +5 min · Écoulé 10:00 / 15:00');
  expect(getActiveMatch(mockDb)?.id).toBe(id);

  await advance(5 * MIN);
  expect(await screen.findByTestId('match-ended')).toHaveTextContent(/Fin de la prolongation \(5 min\)/);
  expect(getMatchDetails(mockDb, id)!.match).toMatchObject({
    playedDurationMs: 15 * MIN,
    extraTimeMs: 5 * MIN,
  });
});

test('revanche en un tap : nouveau match lancé avec les mêmes équipes', async () => {
  const id = finishedMatch();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  await fireEvent.press(screen.getByTestId('rematch'));
  expect(await screen.findByTestId('clock-remaining')).toHaveTextContent('10:00');
  const active = getActiveMatch(mockDb)!;
  expect(active.id).not.toBe(id);
  expect(screen.getByTestId('team-score-A')).toHaveTextContent('Verts0');
  expect(screen.getByTestId('team-score-B')).toHaveTextContent('Rouges0');
  expect(getMatchDetails(mockDb, active.id)!.players.map((p) => `${p.nickname}:${p.team}`)).toEqual([
    'Ana:A',
    'Bilal:B',
  ]);
});

test('« Autres équipes » et « Rejouer avec ces joueurs » préparent un match modifiable', async () => {
  const id = finishedMatch();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  await fireEvent.press(screen.getByTestId('other-teams'));
  expect(await screen.findByTestId('player-count')).toHaveTextContent('2 participants');
  expect(screen.getByTestId('team-toggle-Ana').props.accessibilityLabel).toContain('Verts');
  expect(screen.getByTestId('team-toggle-Bilal').props.accessibilityLabel).toContain('Rouges');
  expect(getActiveMatch(mockDb)).toBeUndefined(); // rien n'est lancé
});

test('le récapitulatif propose de rejouer avec les mêmes joueurs', async () => {
  const id = finishedMatch();
  await renderRouter('./src/app', { initialUrl: `/match/${id}/summary` });
  await fireEvent.press(screen.getByTestId('replay-with-players'));
  expect(await screen.findByTestId('player-count')).toHaveTextContent('2 participants');
  await fireEvent.press(screen.getByTestId('start-match'));
  expect(await screen.findByText('10')).toBeTruthy(); // durée reprise
});
