import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { addGoal, setAssist } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));

jest.setTimeout(120_000);
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

test('homme du match, trophées, passeurs, duos et graphique', async () => {
  const { id } = createMatch(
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
  const pid = (name: string) =>
    getMatchDetails(mockDb, id)!.players.find((p) => p.nickname === name)!.playerId;
  const goal = addGoal(
    mockDb,
    { matchId: id, playerId: pid('Ana'), team: 'A', elapsedMs: 60_000, recordedAt: T0 + 60_000 },
    T0 + 60_000,
  );
  setAssist(mockDb, goal.id, pid('Cleo'), T0);
  finishMatchManually(mockDb, id, T0 + 600_000);

  await renderRouter('./src/app', { initialUrl: `/match/${id}/summary` });
  expect(screen.getByTestId('mvp')).toHaveTextContent(/Homme du match.*Ana.*Calculé/);
  expect(screen.getByTestId('won-trophies')).toHaveTextContent(/Ana · Premier but/);
  await fireEvent.press(screen.getByTestId('choose-mvp'));
  await fireEvent.press(screen.getByTestId('mvp-player-Bilal'));
  expect(screen.getByTestId('mvp')).toHaveTextContent(/Bilal.*Choisi par les joueurs/);
  expect(screen.getByTestId('won-trophies')).toHaveTextContent(/Bilal · Homme du match/);
  await fireEvent.press(screen.getByTestId('choose-mvp'));
  await fireEvent.press(screen.getByTestId('mvp-auto'));
  expect(screen.getByTestId('mvp')).toHaveTextContent(/Ana.*Calculé/);

  await screen.unmount();
  await renderRouter('./src/app', { initialUrl: '/stats' });
  await fireEvent.press(screen.getByTestId('stats-tab-duos'));
  expect(screen.getByTestId('duo-Ana-Cleo')).toHaveTextContent(
    /Ana \+ Cleo.*1 match ensemble · 100 %.*1 victoire/,
  );
  await fireEvent.press(screen.getByTestId('stats-tab-assists'));
  await fireEvent.press(screen.getByTestId('ranking-assists-Cleo'));
  expect(await screen.findByTestId('player-header')).toHaveTextContent(/Cleo/);
  expect(screen.getByLabelText('Passes décisives : 1')).toBeTruthy();
  expect(screen.getByTestId('goal-chart')).toHaveTextContent(/Moyenne depuis le début \(0\)/);
  expect(screen.getByLabelText('Passeur, 1 sur 5. 5 passes décisives')).toBeTruthy();
  expect(screen.getByTestId('duo-Ana')).toBeTruthy();
});
