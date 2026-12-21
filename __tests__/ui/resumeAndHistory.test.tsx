import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import { createMatch, getMatchDetails } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

/** Score affiché dans le tableau de score du match. */
function expectScore(a: number, b: number) {
  expect(screen.getByTestId('team-score-A-value')).toHaveTextContent(String(a));
  expect(screen.getByTestId('team-score-B-value')).toHaveTextContent(String(b));
}

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));
const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.();
});

jest.setTimeout(120_000);
const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

beforeEach(() => jest.useFakeTimers({ now: T0 }));
afterEach(() => jest.useRealTimers());

test('après une fermeture de l’application, le match se reprend avec ses buts et le bon temps', async () => {
  // Match lancé « avant la fermeture », avec un but à 01:30.
  const match = createMatch(
    mockDb,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Kylian', team: 'A' },
        { nickname: 'Lucas', team: 'B' },
      ],
    },
    T0,
  );
  const kylian = getMatchDetails(mockDb, match.id)!.players[0];
  const capture = captureGoalMoment(mockDb, match.id, T0 + 90_000)!;
  addGoal(mockDb, { matchId: match.id, playerId: kylian.playerId, team: 'A', ...capture }, T0 + 92_000);

  // L'application est rouverte 12 minutes après le lancement.
  jest.setSystemTime(T0 + 12 * MIN);
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen.getByTestId('resume-match')).toHaveTextContent(/28:00 restantes/);

  await fireEvent.press(screen.getByTestId('resume-match'));
  expect(await screen.findByTestId('clock-remaining')).toHaveTextContent('28:00');
  expectScore(1, 0);
  expect(screen.getByTestId('team-score-A')).toHaveTextContent('Verts1');
  expect(screen.getByTestId('team-score-B')).toHaveTextContent('Rouges0');
  expect(screen.getByLabelText('Score : Verts 1, Rouges 0')).toBeTruthy();
  expect(within(screen.getByTestId('goal-list')).getByText("02'")).toBeTruthy();

  // Fin manuelle, avec confirmation
  await act(async () => {
    jest.advanceTimersByTime(MIN);
  });
  await fireEvent.press(screen.getByTestId('finish'));
  expect(alertSpy).toHaveBeenCalledWith(
    'Terminer le match ?',
    expect.stringContaining('27:00'),
    expect.any(Array),
  );
  expect(await screen.findByTestId('match-ended')).toBeTruthy();
  const ended = getMatchDetails(mockDb, match.id)!.match;
  expect(ended.endReason).toBe('manual');
  expect(ended.playedDurationMs).toBe(13 * MIN);

  // Il n'est plus possible d'enregistrer un but
  expect(captureGoalMoment(mockDb, match.id, Date.now())).toBeNull();
  expect(screen.queryByTestId('goal-button')).toBeNull();
});

test('historique : consultation et suppression d’un match passé', async () => {
  await renderRouter('./src/app', { initialUrl: '/history' });
  const items = await screen.findAllByTestId(/history-item-/);
  expect(items).toHaveLength(1);
  expect(items[0]).toHaveTextContent(/Verts 1 – 0 Rouges/);
  expect(items[0]).toHaveTextContent(/2 joueurs/);
  expect(items[0]).toHaveTextContent(/13 min/);
  expect(items[0]).toHaveTextContent(/1 but/);

  await fireEvent.press(items[0]);
  expect(await screen.findByTestId('timeline')).toHaveTextContent(/02'.*Kylian/);
  expect(screen.getByText('Victoire : Verts')).toBeTruthy();
});

test('historique : suppression avec confirmation', async () => {
  await renderRouter('./src/app', { initialUrl: '/history' });
  await screen.findAllByTestId(/history-item-/);
  await fireEvent.press(screen.getByLabelText('Supprimer ce match'));
  expect(alertSpy).toHaveBeenCalledWith('Supprimer ce match ?', expect.any(String), expect.any(Array));
  expect(await screen.findByText('Aucun match terminé')).toBeTruthy();
  expect(mockDb.get<{ n: number }>('SELECT COUNT(*) AS n FROM goals')!.n).toBe(0);
});
