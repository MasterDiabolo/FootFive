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

const squad: { nickname: string; team: TeamSide }[] = [
  { nickname: 'Ana', team: 'A' },
  { nickname: 'Bilal', team: 'B' },
  { nickname: 'Seb', team: 'A' },
];

function play(start: number, goals: [string, TeamSide][]) {
  const { id } = createMatch(
    mockDb,
    { durationMinutes: 40, teamNames: { A: 'Verts', B: 'Rouges' }, players: squad },
    start,
  );
  goals.forEach(([name, team], i) => {
    const capture = captureGoalMoment(mockDb, id, start + (i + 1) * MIN)!;
    const pid = getMatchDetails(mockDb, id)!.players.find((p) => p.nickname === name)!.playerId;
    addGoal(mockDb, { matchId: id, playerId: pid, team, ...capture }, start + (i + 1) * MIN + 1000);
  });
  finishMatchManually(mockDb, id, start + 30 * MIN);
  return id;
}

beforeEach(() => {
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM players;');
});

test('statistiques : meilleur buteur, deux classements, et fiche joueur', async () => {
  play(T0, [
    ['Ana', 'A'],
    ['Ana', 'A'],
    ['Bilal', 'B'],
  ]); // Verts 2-1
  const second = play(T0 + 3 * 60 * MIN, [['Bilal', 'B']]); // Rouges 1-0

  await renderRouter('./src/app', { initialUrl: '/stats' });
  expect(screen.getByTestId('best-scorer')).toHaveTextContent(/Meilleurs buteurs.*Ana et Bilal.*2 buts/);

  // Buteurs : Ana et Bilal à 2 buts, Ana devant (moyenne égale : ordre alphabétique)
  expect(screen.getByTestId('ranking-scorers-Ana')).toHaveTextContent('1Ana21', { exact: false });
  expect(screen.getByTestId('ranking-scorers-Bilal')).toHaveTextContent('Bilal21', { exact: false });
  expect(screen.getByTestId('ranking-scorers-Seb')).toHaveTextContent('3Seb200', { exact: false });

  // Classement général : tout le monde a une victoire et une défaite
  await fireEvent.press(screen.getByTestId('stats-tab-general'));
  expect(screen.getByTestId('stats-tab-general')).toBeSelected();
  expect(screen.getByTestId('ranking-general-Ana')).toHaveTextContent('1Ana21-0-150 %3', { exact: false });
  expect(screen.getByTestId('ranking-general-Seb')).toHaveTextContent('Seb21-0-150 %3', { exact: false });

  // Fiche joueur
  await fireEvent.press(screen.getByTestId('ranking-general-Bilal'));
  expect(await screen.findByTestId('player-header')).toHaveTextContent(/Bilal/);
  expect(screen.getByTestId('player-ranks')).toHaveTextContent(
    '1er des buteurs · 1er au classement général, sur 3 joueurs',
  );
  expect(screen.getByLabelText('Taux de victoire : 50 %')).toBeTruthy();
  expect(screen.getByLabelText('Victoires · nuls · défaites : 1 · 0 · 1')).toBeTruthy();
  expect(screen.getByLabelText('Record sur un match : 1 but')).toBeTruthy();
  expect(screen.getByTestId('player-form')).toHaveProp(
    'accessibilityLabel',
    'Derniers résultats : Victoire, Défaite',
  );

  // Un match de la fiche ouvre son récapitulatif
  await fireEvent.press(screen.getByTestId(`player-match-${second}`));
  expect(await screen.findByTestId('share')).toBeTruthy();
});

test('un seul meilleur buteur : son nom, sa moyenne et son taux de victoire', async () => {
  play(T0, [['Seb', 'A']]);
  await renderRouter('./src/app', { initialUrl: '/stats' });
  expect(screen.getByTestId('best-scorer')).toHaveTextContent(
    /Meilleur buteur.*Seb.*1 but · 1 par match · 100 % de victoires/,
  );
});

test('statistiques sans aucun but : pas de meilleur buteur', async () => {
  play(T0, []);
  await renderRouter('./src/app', { initialUrl: '/stats' });
  expect(screen.queryByTestId('best-scorer')).toBeNull();
  expect(screen.getByTestId('ranking-scorers-Ana')).toHaveTextContent('1Ana100', { exact: false });
});
