import { Directory, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { exportBackup } from '@/data/backupRepository';
import { addGoal } from '@/data/goalRepository';
import { createMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));

const files: Map<string, string> = jest.requireMock('expo-file-system').__files;
const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.(); // confirme
});

const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();

function playMatch(db: ReturnType<typeof createTestDb>, at: number, names: [string, string]) {
  const m = createMatch(
    db,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: names[0], team: 'A' },
        { nickname: names[1], team: 'B' },
      ],
    },
    at,
  );
  const [first] = getMatchDetails(db, m.id)!.players;
  addGoal(
    db,
    { matchId: m.id, playerId: first.playerId, team: 'A', elapsedMs: MIN, recordedAt: at + MIN },
    at + MIN,
  );
  finishMatchManually(db, m.id, at + 10 * MIN);
}

const count = (table: string) => mockDb.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)!.n;
const lastAlert = () => alert.mock.calls[alert.mock.calls.length - 1];

beforeEach(() => {
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM players;');
  files.clear();
  jest.clearAllMocks();
});

test('enregistre la sauvegarde dans le dossier choisi', async () => {
  playMatch(mockDb, T0, ['Ana', 'Bilal']);
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('backup-save'));
  await waitFor(() => expect(lastAlert()?.[0]).toBe('Sauvegarde enregistrée'));
  expect(Directory.pickDirectoryAsync).toHaveBeenCalled();
  const [uri, content] = [...files.entries()][0];
  expect(uri).toMatch(/^content:\/\/dossier\/five-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(content)).toMatchObject({ format: 'five-backup', matches: [{ teamAName: 'Verts' }] });
  expect(lastAlert()[1]).toContain('1 match sauvegardé.');
});

test('dossier non choisi : rien n’est écrit, aucun message', async () => {
  (Directory.pickDirectoryAsync as jest.Mock).mockRejectedValueOnce(new Error('canceled'));
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('backup-save'));
  await waitFor(() => expect(Directory.pickDirectoryAsync).toHaveBeenCalled());
  expect(files.size).toBe(0);
  expect(alert).not.toHaveBeenCalled();
});

test('envoie la sauvegarde par le menu de partage', async () => {
  playMatch(mockDb, T0, ['Ana', 'Bilal']);
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('backup-share'));
  await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
  const [uri, options] = (Sharing.shareAsync as jest.Mock).mock.calls[0];
  expect(uri).toMatch(/^file:\/\/\/cache\/five-sauvegarde-.*\.json$/);
  expect(options).toMatchObject({ mimeType: 'application/json' });
  expect(JSON.parse(files.get(uri)!).goals).toHaveLength(1);
});

test('restaure une sauvegarde : ajoute les matchs absents, garde ceux d’ici', async () => {
  playMatch(mockDb, T0 - 100 * MIN, ['Karim', 'Ana']); // déjà sur ce téléphone
  const other = createTestDb();
  playMatch(other, T0, ['Ana', 'Bilal']);
  playMatch(other, T0 + 60 * MIN, ['Bilal', 'Zoé']);
  files.set('file:///picked.json', JSON.stringify(exportBackup(other, T0)));
  (File.pickFileAsync as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    result: new File('file:///picked.json'),
  });

  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('backup-restore'));
  await waitFor(() => expect(lastAlert()?.[0]).toBe('Sauvegarde restaurée'));
  expect(alert.mock.calls[0][0]).toBe('Restaurer la sauvegarde ?');
  expect(alert.mock.calls[0][1]).toBe(
    '2 matchs à ajouter.\nRien n’est supprimé ni modifié sur ce téléphone.',
  );
  expect(lastAlert()[1]).toBe('2 matchs et 2 buts ajoutés, 2 nouveaux joueurs.');
  expect(count('matches')).toBe(3);
  expect(count('players')).toBe(4); // Karim, Ana (la même), Bilal, Zoé
});

test('fichier invalide : message clair, rien n’est ajouté', async () => {
  files.set('file:///photo.json', '{"bonjour": true}');
  (File.pickFileAsync as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    result: new File('file:///photo.json'),
  });
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('backup-restore'));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(lastAlert()).toEqual(['Oups', 'Ce fichier n’est pas une sauvegarde Five valide.']);
  expect(count('matches')).toBe(0);
});
