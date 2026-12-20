import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { getActiveMatch, getMatchDetails } from '@/data/matchRepository';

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

/** Les confirmations natives sont acceptées automatiquement (dernier bouton). */
const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
  buttons?.[buttons.length - 1]?.onPress?.();
});

const MIN = 60_000;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function addPlayer(name: string) {
  await fireEvent.changeText(screen.getByTestId('nickname-input'), name);
  await fireEvent.press(screen.getByTestId('add-player'));
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-20T18:00:00Z') });
  alertSpy.mockClear();
});
afterEach(() => jest.useRealTimers());

jest.setTimeout(180_000);

test('parcours complet : joueurs, durée, buts, fin automatique, statistiques', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });

  // Écran 1 → 2
  await fireEvent.press(screen.getByTestId('new-match'));
  expect(await screen.findByTestId('nickname-input')).toBeTruthy();

  // Surnom vide refusé
  await addPlayer('   ');
  expect(screen.getByTestId('nickname-error')).toHaveTextContent('Saisis un surnom.');
  expect(screen.getByTestId('start-match')).toBeDisabled();

  await addPlayer('Kylian');
  expect(screen.getByTestId('player-count')).toHaveTextContent('1 participant');
  expect(screen.getByTestId('start-match')).toBeDisabled();
  await addPlayer('Lucas');
  await addPlayer('Mehdi');
  await addPlayer('Intrus');
  // Doublon refusé (casse et accents ignorés)
  await addPlayer('kylïan');
  expect(screen.getByTestId('nickname-error')).toHaveTextContent('« kylïan » est déjà dans la liste.');
  // Suppression d'un joueur
  await fireEvent.press(screen.getByTestId('remove-Intrus'));
  expect(screen.getByTestId('player-count')).toHaveTextContent('3 participants');
  // Modification d'un surnom
  await fireEvent.press(screen.getByLabelText('Modifier Mehdi'));
  await fireEvent.changeText(screen.getByTestId('rename-input-Mehdi'), 'Medhi');
  await fireEvent.press(screen.getByTestId('rename-ok-Mehdi'));
  expect(screen.getByText('Medhi')).toBeTruthy();
  // Équipes : Kylian A, Lucas B, Medhi A
  expect(screen.getByTestId('start-match')).toBeEnabled();

  // Écran 3 : durée
  await fireEvent.press(screen.getByTestId('start-match'));
  expect(await screen.findByTestId('duration-value')).toHaveTextContent('40');
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  await fireEvent.press(screen.getByTestId('duration-minus'));
  expect(screen.getByTestId('duration-value')).toHaveTextContent('5');
  await fireEvent.press(screen.getByTestId('duration-minus')); // minimum
  expect(screen.getByTestId('duration-value')).toHaveTextContent('5');
  await fireEvent.press(screen.getByTestId('duration-plus'));
  expect(screen.getByTestId('duration-value')).toHaveTextContent('10');

  // Écran 4 : match en cours, le chrono démarre automatiquement
  await fireEvent.press(screen.getByTestId('launch-match'));
  expect(await screen.findByTestId('clock-remaining')).toHaveTextContent('10:00');
  const matchId = getActiveMatch(mockDb)!.id;

  await advance(2 * MIN + 10_000);
  expect(screen.getByTestId('clock-remaining')).toHaveTextContent('07:50');
  expect(screen.getByTestId('clock-elapsed')).toHaveTextContent('Écoulé 02:10 / 10:00');

  // But : la minute est celle de l'appui, même si le buteur est choisi 50 s plus tard
  await fireEvent.press(screen.getByTestId('goal-button'));
  expect(screen.getByText("But à la 03'")).toBeTruthy();
  await advance(50_000);
  await fireEvent.press(screen.getByTestId('goal-team-A'));
  await fireEvent.press(screen.getByTestId('goal-player-Kylian'));
  expectScore(1, 0);
  expect(screen.getByTestId('scorer-Kylian')).toHaveTextContent('1.Kylian1');
  expect(getMatchDetails(mockDb, matchId)!.goals[0].elapsedMs).toBe(2 * MIN + 10_000);

  // Pause : le temps ne s'écoule plus
  await fireEvent.press(screen.getByTestId('pause'));
  const frozen = screen.getByTestId('clock-remaining').props.children;
  await advance(3 * MIN);
  expect(screen.getByTestId('clock-remaining')).toHaveTextContent(frozen);
  await fireEvent.press(screen.getByTestId('resume'));

  // Deuxième but, pour l'équipe B
  await advance(MIN);
  await fireEvent.press(screen.getByTestId('goal-button'));
  await fireEvent.press(screen.getByTestId('goal-team-B'));
  await fireEvent.press(screen.getByTestId('goal-player-Lucas'));
  expectScore(1, 1);

  // Annulation d'un but (confirmée)
  await fireEvent.press(screen.getByLabelText("Annuler le but de 05'"));
  expect(alertSpy).toHaveBeenCalledWith('Annuler ce but ?', "05' – Lucas", expect.any(Array));
  expectScore(1, 0);

  // Fin automatique à zéro
  await advance(10 * MIN);
  expect(await screen.findByTestId('match-ended')).toBeTruthy();
  const ended = getMatchDetails(mockDb, matchId)!.match;
  expect(ended.status).toBe('finished');
  expect(ended.endReason).toBe('timer');
  expect(ended.playedDurationMs).toBe(10 * MIN);

  // Écran 5 : statistiques
  await fireEvent.press(screen.getByTestId('see-stats'));
  expect(await screen.findByTestId('timeline')).toHaveTextContent(/03'.*Kylian.*1.*1-0/);
  expect(screen.getByText('Victoire : Équipe A')).toBeTruthy();
});
