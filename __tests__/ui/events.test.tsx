import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';

import { exportBackup, importBackup, parseBackup } from '@/data/backupRepository';
import { addEvent } from '@/data/eventRepository';
import { createMatch, deleteMatch, finishMatchManually, getMatchDetails } from '@/data/matchRepository';
import { buildShareText } from '@/domain/shareText';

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

test('faute et carton : minute figée, liste, retrait, récapitulatif, partage et sauvegarde', async () => {
  const match = createMatch(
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
  const events = () => getMatchDetails(mockDb, match.id)!.events;
  const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
  await renderRouter('./src/app', { initialUrl: `/match/${match.id}` });
  expect(screen.queryByTestId('event-list')).toBeNull();

  await wait(130_000);
  await fireEvent.press(screen.getByTestId('event-button'));
  await wait(60_000); // on tarde à choisir : la minute reste celle de l'appui
  await fireEvent.press(screen.getByTestId('event-yellow'));
  await fireEvent.press(screen.getByTestId('event-player-Bilal'));
  expect(events()).toMatchObject([{ kind: 'yellow' }]);
  expect(screen.getByTestId('event-list')).toHaveTextContent(/03'.*Bilal Carton jaune/);

  await fireEvent.press(screen.getByTestId('event-button'));
  await fireEvent.press(screen.getByTestId('event-foul'));
  await fireEvent.press(screen.getByTestId('event-player-Ana'));
  expect(screen.getByTestId('team-fouls')).toHaveTextContent('Fautes : Verts 1, Rouges 0');
  // Ni le score ni les buts ne bougent.
  expect(getMatchDetails(mockDb, match.id)!.goals).toEqual([]);

  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await fireEvent.press(screen.getByTestId('delete-event-foul-Ana'));
  const buttons = alert.mock.calls[0][2]!;
  await act(async () => void buttons[1].onPress?.());
  expect(events()).toHaveLength(1);
  alert.mockRestore();

  finishMatchManually(mockDb, match.id, Date.now());
  const input = { matchId: match.id, playerId: events()[0].playerId, kind: 'red' as const, elapsedMs: 1 };
  expect(() => addEvent(mockDb, { ...input, recordedAt: Date.now() + 1 }, Date.now() + 1)).toThrow('terminé');

  const details = getMatchDetails(mockDb, match.id)!;
  expect(buildShareText(details, 60_000)).toContain("🟨 03' – Bilal");
  const other = createTestDb();
  importBackup(other, parseBackup(JSON.stringify(exportBackup(mockDb, T0))));
  expect(getMatchDetails(other, match.id)!.events).toEqual(details.events);
  deleteMatch(other, match.id);
  expect(other.all('SELECT * FROM match_events')).toEqual([]);
});
