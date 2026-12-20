import * as Sharing from 'expo-sharing';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { addGoal } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));

const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

function playedMatch() {
  const m = createMatch(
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
  );
  const [ana] = getMatchDetails(mockDb, m.id)!.players;
  addGoal(
    mockDb,
    { matchId: m.id, playerId: ana.playerId, team: 'A', elapsedMs: 4 * MIN, recordedAt: T0 + 4 * MIN },
    T0 + 4 * MIN,
  );
  finishMatchManually(mockDb, m.id, T0 + 20 * MIN);
  return m.id;
}

beforeEach(() => {
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches;');
  jest.clearAllMocks();
});

test('le bouton PARTAGER ouvre l’aperçu, puis partage l’image PNG', async () => {
  const id = playedMatch();
  await renderRouter('./src/app', { initialUrl: `/match/${id}/summary` });
  await fireEvent.press(await screen.findByTestId('share'));

  expect(await screen.findByTestId('match-card')).toBeTruthy();
  expect(screen.getByTestId('match-card-score-A')).toHaveTextContent('1');
  expect(screen.getByTestId('match-card-score-B')).toHaveTextContent('0');
  expect(screen.getByTestId('match-card-result')).toHaveTextContent('Victoire : Verts');
  expect(screen.getByTestId('match-card-scorers-A')).toHaveTextContent("Ana 05'");
  expect(screen.getByTestId('match-card-top-scorer')).toHaveTextContent('MEILLEUR BUTEURAna · 1 but');
  expect(screen.getByTestId('match-card-facts')).toHaveTextContent('20 min · 1 but · 2 joueurs');

  await fireEvent.press(screen.getByTestId('share-image'));
  await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
  expect(captureRef).toHaveBeenCalledWith(expect.anything(), {
    format: 'png',
    result: 'tmpfile',
    fileName: 'five-2026-12-20',
  });
  expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/five-capture.png', {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: 'Partager le match',
  });
});

test('partage en texte toujours possible ; message clair si le partage de fichiers manque', async () => {
  const id = playedMatch();
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await renderRouter('./src/app', { initialUrl: `/match/${id}/share` });

  await fireEvent.press(await screen.findByTestId('share-text'));
  expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('Verts 1 – 0 Rouges') });

  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
  await fireEvent.press(screen.getByTestId('share-image'));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(alert.mock.calls[0].join(' ')).toContain('Le partage de fichiers n’est pas disponible');
  expect(captureRef).not.toHaveBeenCalled();
});
