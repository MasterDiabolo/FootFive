import * as ImagePicker from 'expo-image-picker';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { createMatch, finishMatchManually, getMatch } from '@/data/matchRepository';
import { getSetting, setSetting } from '@/data/settingsRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.setTimeout(120_000);
const files: Map<string, string> = jest.requireMock('expo-file-system').__files;
const photos = () => [...files.keys()].filter((f) => f.startsWith('file:///documents/photos/'));

function finished() {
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
    Date.now() - 60_000,
  );
  finishMatchManually(mockDb, m.id, Date.now());
  return m.id;
}
const load = (width: number, height: number) =>
  fireEvent(screen.getByTestId('group-photo'), 'load', { nativeEvent: { source: { width, height } } });

let alert: jest.SpyInstance;
beforeEach(() => {
  mockDb.exec('DELETE FROM match_players; DELETE FROM matches; DELETE FROM settings;');
  files.clear();
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

test('fin de match : photo prise, partagée avec le score, refaite, supprimée', async () => {
  const id = finished();
  await renderRouter('./src/app', { initialUrl: `/match/${id}` });
  await fireEvent.press(screen.getByTestId('group-photo-button'));
  expect(await screen.findByTestId('photo-card')).toBeTruthy();
  const first = getMatch(mockDb, id)!.photoFile!;
  expect(photos()).toEqual([`file:///documents/photos/${first}`]);
  expect(screen.getByTestId('photo-score')).toHaveTextContent('0 – 0');

  // Pas de partage tant que la photo n'est pas affichée (image vide sinon).
  expect(screen.getByTestId('share-photo')).toBeDisabled();
  await load(1200, 900);
  await fireEvent.press(screen.getByTestId('share-photo'));
  await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
  expect(captureRef).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ format: 'jpg' }));
  expect((Sharing.shareAsync as jest.Mock).mock.calls[0][1]).toMatchObject({ mimeType: 'image/jpeg' });

  // Une nouvelle photo remplace l'ancienne, sans laisser de fichier derrière.
  await act(async () => void jest.advanceTimersByTime(10));
  await fireEvent.press(screen.getByTestId('photo-library'));
  await waitFor(() => expect(getMatch(mockDb, id)!.photoFile).not.toBe(first));
  expect(photos()).toHaveLength(1);

  await fireEvent.press(await screen.findByTestId('remove-photo'));
  await act(async () => void alert.mock.calls.at(-1)[2][1].onPress());
  expect(getMatch(mockDb, id)!.photoFile).toBeNull();
  expect(photos()).toEqual([]);
  expect(screen.getByTestId('photo-camera')).toBeTruthy();
});

test('appareil photo refusé ou fermé : rien n’est enregistré, la galerie reste proposée', async () => {
  const id = finished();
  (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({
    granted: false,
    canAskAgain: false,
  });
  await renderRouter('./src/app', { initialUrl: `/match/${id}/summary` });
  await fireEvent.press(screen.getByTestId('group-photo-button'));
  expect(await screen.findByTestId('photo-library')).toBeTruthy();
  expect(alert.mock.calls[0][0]).toBe('Appareil photo non autorisé');
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();

  (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValueOnce({ canceled: true, assets: null });
  await fireEvent.press(screen.getByTestId('photo-camera'));
  await waitFor(() => expect(ImagePicker.launchCameraAsync).toHaveBeenCalled());
  expect(getMatch(mockDb, id)!.photoFile).toBeNull();
  expect(getSetting(mockDb, 'pendingPhotoMatch')).toBeUndefined();
});

test('application fermée par Android pendant la photo : elle est retrouvée au lancement', async () => {
  const id = finished();
  setSetting(mockDb, 'pendingPhotoMatch', id);
  (ImagePicker.getPendingResultAsync as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/retrouvee.jpg' }],
  });
  await renderRouter('./src/app', { initialUrl: '/' });
  await waitFor(() => expect(getMatch(mockDb, id)!.photoFile).not.toBeNull());
  expect(getSetting(mockDb, 'pendingPhotoMatch')).toBeUndefined();
});

test('supprimer un match efface aussi sa photo', async () => {
  const id = finished();
  await renderRouter('./src/app', { initialUrl: `/match/${id}/photo` });
  await fireEvent.press(screen.getByTestId('photo-camera'));
  await waitFor(() => expect(photos()).toHaveLength(1));
  await screen.unmount();
  await renderRouter('./src/app', { initialUrl: '/history' });
  await fireEvent.press(screen.getByLabelText(/Supprimer/));
  await act(async () => void alert.mock.calls.at(-1)[2][1].onPress());
  expect(getMatch(mockDb, id)).toBeUndefined();
  expect(photos()).toEqual([]);
});
