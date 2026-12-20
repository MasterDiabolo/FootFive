import { useState } from 'react';
import { Alert, View } from 'react-native';

import {
  backupFileName,
  exportBackup,
  importBackup,
  parseBackup,
  previewImport,
} from '@/data/backupRepository';
import { ActionRow, SettingsGroup } from '@/features/settings/SettingsRows';
import { useDb } from '@/hooks/DbContext';
import { confirm, showError } from '@/ui/confirm';
import { Muted, SectionTitle } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';

import { pickTextFile, saveToFolder, shareFile } from './backupFiles';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const newPlayers = (n: number) => (n > 1 ? `${n} nouveaux joueurs` : `${n} nouveau joueur`);

/** Réglages → Sauvegarde : enregistrer, envoyer ou restaurer les matchs. */
export function BackupSection() {
  const styles = useStyles();
  const db = useDb();
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const content = () => {
    const now = Date.now();
    const backup = exportBackup(db, now);
    return {
      json: JSON.stringify(backup, null, 1),
      fileName: backupFileName(now),
      count: backup.matches.length,
    };
  };

  const save = () =>
    run(async () => {
      const { json, fileName, count } = content();
      if (await saveToFolder(json, fileName)) {
        Alert.alert(
          'Sauvegarde enregistrée',
          `${fileName}\n${plural(count, 'match')} sauvegardé${count > 1 ? 's' : ''}.`,
        );
      }
    });

  const send = () =>
    run(async () => {
      const { json, fileName } = content();
      await shareFile(json, fileName);
    });

  const restore = () =>
    run(async () => {
      const text = await pickTextFile();
      if (text === null) return;
      const backup = parseBackup(text);
      const { newMatches, knownMatches } = previewImport(db, backup);
      if (newMatches === 0) {
        Alert.alert('Rien à ajouter', 'Tous les matchs de cette sauvegarde sont déjà sur ce téléphone.');
        return;
      }
      confirm({
        title: 'Restaurer la sauvegarde ?',
        message:
          `${plural(newMatches, 'match')} à ajouter` +
          (knownMatches > 0
            ? `, ${plural(knownMatches, 'match')} déjà présent${knownMatches > 1 ? 's' : ''} (ignoré${knownMatches > 1 ? 's' : ''})`
            : '') +
          '.\nRien n’est supprimé ni modifié sur ce téléphone.',
        confirmLabel: 'Restaurer',
        onConfirm: () => {
          try {
            const result = importBackup(db, backup);
            Alert.alert(
              'Sauvegarde restaurée',
              `${plural(result.matchesAdded, 'match')} et ${plural(result.goalsAdded, 'but')} ajoutés` +
                (result.playersAdded > 0 ? `, ${newPlayers(result.playersAdded)}` : '') +
                '.',
            );
          } catch (e) {
            showError(e);
          }
        },
      });
    });

  return (
    <View style={styles.section}>
      <SectionTitle>Sauvegarde</SectionTitle>
      <SettingsGroup>
        <ActionRow
          first
          label="Enregistrer une sauvegarde"
          description="Dans un dossier du téléphone, par exemple Documents."
          icon="download-outline"
          disabled={busy}
          onPress={save}
          testID="backup-save"
        />
        <ActionRow
          label="Envoyer la sauvegarde"
          description="Par Drive, e-mail ou messagerie."
          icon="cloud-upload-outline"
          disabled={busy}
          onPress={send}
          testID="backup-share"
        />
        <ActionRow
          label="Restaurer une sauvegarde"
          description="Ajoute les matchs du fichier. Rien n’est supprimé."
          icon="refresh-circle-outline"
          disabled={busy}
          onPress={restore}
          testID="backup-restore"
        />
      </SettingsGroup>
      <Muted>
        La sauvegarde contient les joueurs et les matchs terminés (fichier JSON). Pratique pour changer de
        téléphone ou garder une copie. Les réglages n’y sont pas.
      </Muted>
    </View>
  );
}

const useStyles = createThemedStyles(() => ({
  section: { gap: spacing.md, marginBottom: spacing.xl },
}));
