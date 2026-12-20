import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import { getThemePreference } from '@/data/settingsRepository';
import { palettes } from '@/ui/theme';

import { createTestDb } from '../helpers/testDb';

const mockDb = createTestDb();
jest.mock('@/data/expoDb', () => ({ getDb: () => mockDb }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.setTimeout(120_000);

/** Couleur de fond du bouton « Matchs précédents » (variante secondaire). */
const secondaryButtonBackground = () => {
  const button = screen.getByLabelText('Matchs précédents');
  return StyleSheet.flatten(button.props.style).backgroundColor;
};

test('le mode sombre est utilisé par défaut', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(secondaryButtonBackground()).toBe(palettes.dark.surfaceRaised);
});

test('choisir le mode clair change les couleurs et le choix est conservé', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('open-settings'));
  expect(await screen.findByTestId('theme-dark')).toBeSelected();

  await fireEvent.press(screen.getByTestId('theme-light'));
  expect(screen.getByTestId('theme-light')).toBeSelected();
  expect(screen.getByTestId('theme-dark')).not.toBeSelected();
  expect(getThemePreference(mockDb)).toBe('light');
});

test('au redémarrage, l’application s’ouvre directement en mode clair', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(secondaryButtonBackground()).toBe(palettes.light.surfaceRaised);
});

test('le mode automatique est enregistré', async () => {
  await renderRouter('./src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('theme-system'));
  expect(getThemePreference(mockDb)).toBe('system');
});
