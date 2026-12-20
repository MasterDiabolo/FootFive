// Identifiants : expo-crypto n'est pas disponible hors appareil ; on utilise le module crypto de Node.
jest.mock('@/data/ids', () => ({
  newId: () => require('node:crypto').randomUUID(),
}));
