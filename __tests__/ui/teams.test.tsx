import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';
import type { TeamSide } from '@/domain/types';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));

jest.setTimeout(120_000);
const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

/** Ana et Seb gagnent tout ensemble (et marquent), Bilal et Zak perdent tout. */
function history() {
  for (let i = 0; i < 4; i++) {
    const start = T0 + i * 2 * 60 * MIN;
    const { id } = createMatch(
      mockDb,
      {
        durationMinutes: 40,
        teamNames: { A: 'Équipe A', B: 'Équipe B' },
        players: [
          { nickname: 'Ana', team: 'A' },
          { nickname: 'Seb', team: 'A' },
          { nickname: 'Bilal', team: 'B' },
          { nickname: 'Zak', team: 'B' },
        ],
      },
      start,
    );
    for (const [k, name] of ['Ana', 'Seb'].entries()) {
      const capture = captureGoalMoment(mockDb, id, start + (k + 1) * MIN)!;
      const pid = getMatchDetails(mockDb, id)!.players.find((p) => p.nickname === name)!.playerId;
      addGoal(
        mockDb,
        { matchId: id, playerId: pid, team: 'A' as TeamSide, ...capture },
        start + (k + 1) * MIN,
      );
    }
    finishMatchManually(mockDb, id, start + 30 * MIN);
  }
}

const teamOf = (name: string) =>
  screen.getByTestId(`team-toggle-${name}`).props.accessibilityLabel.includes('Équipe A') ? 'A' : 'B';

test('« Équilibrer » sépare les plus forts et explique la répartition', async () => {
  history();
  await renderRouter('./src/app', { initialUrl: '/new/players' });
  for (const name of ['Ana', 'Seb', 'Bilal', 'Zak', 'Nouveau']) {
    await fireEvent.changeText(screen.getByTestId('nickname-input'), name);
    await fireEvent.press(screen.getByTestId('add-player'));
  }
  expect(screen.queryByTestId('balance-note')).toBeNull();

  for (let i = 0; i < 5; i++) {
    await fireEvent.press(screen.getByTestId('balance-teams'));
    expect(teamOf('Ana')).not.toBe(teamOf('Seb'));
  }
  expect(screen.getByTestId('balance-note')).toHaveTextContent(
    /Équilibré selon les stats : \d+ % d’écart de niveau entre les équipes\. Un joueur sans match compte pour un niveau moyen\./,
  );

  // Changer un joueur d'équipe à la main retire la note.
  await fireEvent.press(screen.getByTestId('team-toggle-Ana'));
  expect(screen.queryByTestId('balance-note')).toBeNull();

  // Le tirage au sort reste disponible et garde des équipes à un joueur près.
  await fireEvent.press(screen.getByTestId('shuffle-teams'));
  const a = ['Ana', 'Seb', 'Bilal', 'Zak', 'Nouveau'].filter((n) => teamOf(n) === 'A').length;
  expect([2, 3]).toContain(a);
});
