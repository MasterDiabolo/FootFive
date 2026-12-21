// Identifiants : expo-crypto n'est pas disponible hors appareil ; on utilise le module crypto de Node.
jest.mock('@/data/ids', () => ({
  newId: () => require('node:crypto').randomUUID(),
}));

// Sons : aucun lecteur audio hors appareil. Les tests vérifient quels sons sont demandés.
jest.mock('@/features/feedback/sounds', () => ({
  playSound: jest.fn(),
  preloadSounds: jest.fn(),
}));

// Notifications locales : fausse implémentation en mémoire (programmées, annulées, autorisations).
jest.mock('expo-notifications', () => {
  const scheduled = new Map<string, { identifier: string; trigger: { date: number } }>();
  const granted = { granted: true, canAskAgain: true, status: 'granted' };
  return {
    __scheduled: scheduled,
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => granted),
    requestPermissionsAsync: jest.fn(async () => granted),
    getExactAlarmPermissionsAsync: jest.fn(async () => granted),
    requestExactAlarmPermissionsAsync: jest.fn(async () => granted),
    getAllScheduledNotificationsAsync: jest.fn(async () => [...scheduled.values()]),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
      scheduled.delete(id);
    }),
    scheduleNotificationAsync: jest.fn(async (request: { identifier: string; trigger: { date: number } }) => {
      scheduled.set(request.identifier, request);
      return request.identifier;
    }),
    dismissNotificationAsync: jest.fn(async () => undefined),
    AndroidImportance: { HIGH: 4, MAX: 5 },
    AndroidNotificationVisibility: { PUBLIC: 1 },
    AndroidNotificationPriority: { MAX: 'max' },
    SchedulableTriggerInputTypes: { DATE: 'date' },
  };
});

// Luminosité : on vérifie seulement les demandes faites au module.
jest.mock('expo-brightness', () => ({
  getBrightnessAsync: jest.fn(async () => 0.8),
  setBrightnessAsync: jest.fn(async () => undefined),
  restoreSystemBrightnessAsync: jest.fn(async () => undefined),
}));

// Partage en image : la capture et le menu de partage sont natifs ; on vérifie les demandes faites.
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file:///cache/five-capture.png'),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

// Fichiers : système de fichiers en mémoire, sélecteurs de fichier et de dossier simulés.
jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  const join = (parts: (string | { uri: string })[]) =>
    parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    create() {
      files.set(this.uri, files.get(this.uri) ?? '');
    }
    get exists() {
      return files.has(this.uri);
    }
    delete() {
      files.delete(this.uri);
    }
    async copy(target: File) {
      files.set(target.uri, files.get(this.uri) ?? this.uri);
    }
    async write(content: string) {
      files.set(this.uri, content);
    }
    async text() {
      const content = files.get(this.uri);
      if (content === undefined) throw new Error(`Fichier absent : ${this.uri}`);
      return content;
    }
    static pickFileAsync = jest.fn(async () => ({ canceled: true, result: null }));
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    create() {}
    createFile(name: string) {
      const file = new File(this, name);
      file.create();
      return file;
    }
    static pickDirectoryAsync = jest.fn(async () => new Directory('content://dossier'));
  }
  return {
    __files: files,
    File,
    Directory,
    Paths: { cache: new Directory('file:///cache'), document: new Directory('file:///documents') },
  };
});

// Appareil photo et galerie : écrans du téléphone. Par défaut, une photo est prise.
jest.mock('expo-image-picker', () => {
  const photo = { canceled: false, assets: [{ uri: 'file:///cache/photo.jpg' }] };
  return {
    requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    launchCameraAsync: jest.fn(async () => photo),
    launchImageLibraryAsync: jest.fn(async () => photo),
    getPendingResultAsync: jest.fn(async () => null),
  };
});
