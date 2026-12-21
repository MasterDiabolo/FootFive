import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState, Vibration } from 'react-native';

import { getActiveMatch } from '@/data/matchRepository';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.setTimeout(120_000);
const T0 = new Date('2026-12-20T18:00:00Z').getTime();
const scheduled: Map<string, { content: { title: string } }> =
  jest.requireMock('expo-notifications').__scheduled;

beforeEach(() => {
  (AppState as { currentState: string }).currentState = 'active';
  jest.useFakeTimers({ now: T0 });
});
afterEach(() => jest.useRealTimers());

test('gardien tournant : choisi avant le match, affiché, puis signalé une seule fois au changement', async () => {
  const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('new-match'));
  for (const name of ['Ana', 'Bilal', 'Cleo']) {
    await fireEvent.changeText(screen.getByTestId('nickname-input'), name);
    await fireEvent.press(screen.getByTestId('add-player'));
  }
  await fireEvent.press(screen.getByTestId('start-match'));
  await fireEvent.press(screen.getByTestId('keeper-5'));
  await fireEvent.press(screen.getByTestId('launch-match'));
  await wait(100);
  expect(getActiveMatch(mockDb)!.keeperMinutes).toBe(5);
  expect(screen.getByTestId('keepers')).toHaveTextContent(/Ana · Bilal/);
  // 40 min : la fin du match et les changements de 5 à 35 min.
  const titles = [...scheduled.values()].map((s) => s.content.title);
  expect(titles.filter((x) => x === 'Changement de gardien')).toHaveLength(7);
  expect(titles.filter((x) => x === 'Fin du match')).toHaveLength(1);

  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  await wait(4 * 60_000);
  expect(vibrate).not.toHaveBeenCalled();
  for (let i = 0; i < 70; i++) await wait(1000);
  expect(screen.getByTestId('keepers')).toHaveTextContent(/Cleo · Bilal/);
  expect(vibrate).toHaveBeenCalledTimes(1);
  vibrate.mockRestore();
});
