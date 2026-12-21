import { useState } from 'react';
import { Alert, View } from 'react-native';

import {
  backupFileName,
  exportBackup,
  importBackup,
  parseBackup,
  previewImport,
} from '@/data/backupRepository';
import { goalsLabel } from '@/domain/stats';
import { ActionRow, SettingsGroup } from '@/features/settings/SettingsRows';
import { useDb } from '@/hooks/DbContext';
import { confirm, showError } from '@/ui/confirm';
import { Muted, SectionTitle } from '@/ui/Text';
import { spacing } from '@/ui/theme';
import { createThemedStyles } from '@/ui/ThemeContext';
import { t, tp } from '@/i18n/i18n';

import { pickTextFile, saveToFolder, shareFile } from './backupFiles';

const matches = (n: number) => tp(n, '{n} match', '{n} matchs');
const newPlayers = (n: number) => tp(n, '{n} nouveau joueur', '{n} nouveaux joueurs');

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
          t('Sauvegarde enregistrée'),
          `${fileName}\n${tp(count, '{n} match sauvegardé.', '{n} matchs sauvegardés.')}`,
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
        Alert.alert(
          t('Rien à ajouter'),
          t('Tous les matchs de cette sauvegarde sont déjà sur ce téléphone.'),
        );
        return;
      }
      confirm({
        title: t('Restaurer la sauvegarde ?'),
        message:
          t('{matches} à ajouter', { matches: matches(newMatches) }) +
          (knownMatches > 0
            ? `, ${tp(knownMatches, '{n} match déjà présent (ignoré)', '{n} matchs déjà présents (ignorés)')}`
            : '') +
          `.\n${t('Rien n’est supprimé ni modifié sur ce téléphone.')}`,
        confirmLabel: t('Restaurer'),
        onConfirm: () => {
          try {
            const result = importBackup(db, backup);
            Alert.alert(
              t('Sauvegarde restaurée'),
              t('{matches} et {goals} ajoutés', {
                matches: matches(result.matchesAdded),
                goals: goalsLabel(result.goalsAdded),
              }) +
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
      <SectionTitle>{t('Sauvegarde')}</SectionTitle>
      <SettingsGroup>
        <ActionRow
          first
          label={t('Enregistrer une sauvegarde')}
          description={t('Dans un dossier du téléphone, par exemple Documents.')}
          icon="download-outline"
          disabled={busy}
          onPress={save}
          testID="backup-save"
        />
        <ActionRow
          label={t('Envoyer la sauvegarde')}
          description={t('Par Drive, e-mail ou messagerie.')}
          icon="cloud-upload-outline"
          disabled={busy}
          onPress={send}
          testID="backup-share"
        />
        <ActionRow
          label={t('Restaurer une sauvegarde')}
          description={t('Ajoute les matchs du fichier. Rien n’est supprimé.')}
          icon="refresh-circle-outline"
          disabled={busy}
          onPress={restore}
          testID="backup-restore"
        />
      </SettingsGroup>
      <Muted>
        {t(
          'La sauvegarde contient les joueurs et les matchs terminés (fichier JSON). Pratique pour changer de téléphone ou garder une copie. Les réglages et les photos n’y sont pas.',
        )}
      </Muted>
    </View>
  );
}

const useStyles = createThemedStyles(() => ({
  section: { gap: spacing.md, marginBottom: spacing.xl },
}));
