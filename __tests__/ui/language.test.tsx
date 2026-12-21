import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createMatch, getActiveMatch } from '@/data/matchRepository';
import { getLanguagePreference, setLanguagePreference } from '@/data/settingsRepository';
import { setLanguage } from '@/i18n/i18n';

import { createTestDb } from '../helpers/testDb';

jest.setTimeout(120_000);
const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

const scheduled: Map<string, { content: { title: string } }> =
  jest.requireMock('expo-notifications').__scheduled;

beforeEach(() => {
  mockDb.exec('DELETE FROM goals; DELETE FROM match_players; DELETE FROM matches; DELETE FROM settings;');
  scheduled.clear();
});
afterEach(() => setLanguage('fr'));

test('changer de langue dans les réglages traduit l’application, et le choix est gardé', async () => {
  createMatch(
    mockDb,
    {
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
      players: [
        { nickname: 'Ana', team: 'A' },
        { nickname: 'Bilal', team: 'B' },
      ],
    },
    Date.now(),
  );
  const flush = () =>
    act(async () => {
      for (let i = 0; i < 50; i++) await Promise.resolve();
    });
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await flush();
  expect(screen.getByText('Apparence')).toBeTruthy();
  expect([...scheduled.values()].map((r) => r.content.title)).toEqual(['Fin du match']);

  await fireEvent.press(screen.getByTestId('language-en'));
  await flush();
  expect(screen.queryByText('Apparence')).toBeNull();
  expect(getLanguagePreference(mockDb)).toBe('en');
  // L'alerte du match en cours est reprogrammée dans la nouvelle langue.
  expect([...scheduled.values()].map((r) => r.content.title)).toEqual(['End of the match']);
  expect(getActiveMatch(mockDb)).toBeTruthy();
});

test('au lancement, la langue enregistrée est appliquée ; équipes par défaut comprises', async () => {
  setLanguagePreference(mockDb, 'en');
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('new-match'));
  expect(await screen.findByDisplayValue('Team A')).toBeTruthy();
  expect(screen.getByText('Add at least 2 players to start.')).toBeTruthy();
});
