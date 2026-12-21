import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { NICKNAME_MAX_LENGTH } from '@/domain/nickname';
import type { TeamSide } from '@/domain/types';
import { IconButton } from '@/ui/IconButton';
import { radius, spacing, touch } from '@/ui/theme';

import type { DraftPlayer } from './draft';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

interface Props {
  player: DraftPlayer;
  teamNames: Record<TeamSide, string>;
  onToggleTeam: () => void;
  /** Renvoie un message d'erreur, ou null si le nouveau surnom est accepté. */
  onRename: (nickname: string) => string | null;
  onRemove: () => void;
}

export function PlayerRow({ player, teamNames, onToggleTeam, onRename, onRemove }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(player.nickname);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const err = onRename(value);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setEditing(false);
  };

  const cancel = () => {
    setValue(player.nickname);
    setError(null);
    setEditing(false);
  };

  const teamColor = colors.teams[player.team];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          onPress={onToggleTeam}
          accessibilityRole="button"
          accessibilityLabel={t('{name}, {team}. Changer d’équipe', {
            name: player.nickname,
            team: teamNames[player.team],
          })}
          style={[styles.team, { borderColor: teamColor }]}
          testID={`team-toggle-${player.nickname}`}
        >
          <Text style={[styles.teamText, { color: teamColor }]} numberOfLines={1}>
            {player.team}
          </Text>
        </Pressable>

        {editing ? (
          <TextInput
            value={value}
            onChangeText={(text) => {
              setValue(text);
              setError(null);
            }}
            onSubmitEditing={submit}
            autoFocus
            maxLength={NICKNAME_MAX_LENGTH + 5}
            returnKeyType="done"
            style={styles.input}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t('Modifier le surnom de {name}', { name: player.nickname })}
            testID={`rename-input-${player.nickname}`}
          />
        ) : (
          <Pressable
            style={styles.nameBox}
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            accessibilityLabel={player.nickname}
            accessibilityHint={t('Touche pour modifier le surnom')}
          >
            <Text style={styles.name} numberOfLines={1}>
              {player.nickname}
            </Text>
          </Pressable>
        )}

        {editing ? (
          <>
            <IconButton
              icon="checkmark"
              label={t('Valider')}
              color={colors.primaryText}
              onPress={submit}
              testID={`rename-ok-${player.nickname}`}
            />
            <IconButton icon="close" label={t('Annuler la modification')} onPress={cancel} />
          </>
        ) : (
          <>
            <IconButton
              icon="create-outline"
              label={t('Modifier {name}', { name: player.nickname })}
              onPress={() => setEditing(true)}
            />
            <IconButton
              icon="trash-outline"
              label={t('Supprimer {name}', { name: player.nickname })}
              color={colors.danger}
              onPress={onRemove}
              testID={`remove-${player.nickname}`}
            />
          </>
        )}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  team: {
    width: touch.min,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  teamText: { fontSize: 16, fontWeight: '900' },
  nameBox: { flex: 1, minHeight: touch.min, justifyContent: 'center' },
  name: { color: colors.text, fontSize: 18, fontWeight: '600' },
  input: {
    flex: 1,
    minHeight: 44,
    color: colors.text,
    fontSize: 18,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  error: { color: colors.danger, fontSize: 13, paddingHorizontal: spacing.sm, paddingBottom: spacing.xs },
}));
