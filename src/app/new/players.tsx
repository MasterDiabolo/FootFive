import { router } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { groupAverages, playerRating, strengthGap } from '@/domain/balance';
import { formatPercent } from '@/domain/career';
import { NICKNAME_MAX_LENGTH, nicknameErrorMessage, nicknameKey } from '@/domain/nickname';
import { checkTeams, TEAM_NAME_MAX_LENGTH } from '@/domain/teams';
import type { TeamSide } from '@/domain/types';
import { listKnownPlayers } from '@/data/playerRepository';
import { getGlobalStats } from '@/data/statsRepository';
import {
  addPlayer,
  balancePlayers,
  lineupSignature,
  removePlayer,
  renamePlayer,
  shufflePlayers,
  togglePlayerTeam,
} from '@/features/newMatch/draft';
import { useDraft } from '@/features/newMatch/DraftContext';
import { PlayerRow } from '@/features/newMatch/PlayerRow';
import { useDb } from '@/hooks/DbContext';
import { AppButton } from '@/ui/AppButton';
import { Screen } from '@/ui/Screen';
import { Muted, SectionTitle } from '@/ui/Text';
import { radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

const MAX_SUGGESTIONS = 8;

export default function PlayersScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useDb();
  const { draft, setDraft } = useDraft();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const known = useMemo(() => listKnownPlayers(db), [db]);
  // Niveau de chaque joueur connu, pour « Équilibrer » (calculé une fois à l'ouverture).
  const rating = useMemo(() => {
    const { careers } = getGlobalStats(db);
    const avg = groupAverages(careers);
    const byKey = new Map(careers.map((c) => [nicknameKey(c.nickname), c]));
    return {
      of: (nickname: string) => playerRating(byKey.get(nicknameKey(nickname)), avg),
      hasMatches: (nickname: string) => (byKey.get(nicknameKey(nickname))?.matches ?? 0) > 0,
    };
  }, [db]);
  const [balanced, setBalanced] = useState<{
    signature: string;
    strength: Record<TeamSide, number>;
  } | null>(null);

  const suggestions = useMemo(() => {
    const taken = new Set(draft.players.map((p) => nicknameKey(p.nickname)));
    const prefix = nicknameKey(input);
    return known
      .filter((p) => !taken.has(nicknameKey(p.nickname)) && nicknameKey(p.nickname).startsWith(prefix))
      .slice(0, MAX_SUGGESTIONS);
  }, [known, draft.players, input]);

  const add = (raw: string) => {
    const result = addPlayer(draft, raw);
    if (!result.ok) {
      setError(nicknameErrorMessage(result.error, raw));
      return;
    }
    setDraft(() => result.draft);
    setInput('');
    setError(null);
    inputRef.current?.focus();
  };

  const teams = checkTeams(draft.players.map((p) => p.team));
  const count = draft.players.length;
  const canStart = count >= 2 && teams.ok;
  const blocker =
    count < 2
      ? `Ajoute au moins ${2 - count} joueur${2 - count > 1 ? 's' : ''} pour commencer.`
      : !teams.ok
        ? 'Chaque équipe doit compter au moins un joueur.'
        : null;

  const balance = () => {
    const result = balancePlayers(draft, rating.of);
    setDraft(() => result.draft);
    setBalanced({ signature: lineupSignature(result.draft), strength: result.strength });
  };
  // La note d'équilibrage disparaît dès que la composition change.
  const balanceNote = balanced && balanced.signature === lineupSignature(draft) ? balanced.strength : null;
  const newcomers = draft.players.filter((p) => !rating.hasMatches(p.nickname)).length;

  const setTeamName = (side: TeamSide, name: string) =>
    setDraft((d) => ({ ...d, teamNames: { ...d.teamNames, [side]: name } }));

  return (
    <Screen
      footer={
        <>
          {blocker ? <Muted style={styles.center}>{blocker}</Muted> : null}
          <AppButton
            label="COMMENCER LE MATCH"
            icon="arrow-forward"
            size="lg"
            disabled={!canStart}
            onPress={() => router.push('/new/duration')}
            testID="start-match"
          />
        </>
      }
    >
      <View style={styles.teamsRow}>
        {(['A', 'B'] as const).map((side) => (
          <View key={side} style={[styles.teamBox, { borderColor: colors.teams[side] }]}>
            <TextInput
              value={draft.teamNames[side]}
              onChangeText={(t) => setTeamName(side, t)}
              maxLength={TEAM_NAME_MAX_LENGTH}
              style={[styles.teamName, { color: colors.teams[side] }]}
              accessibilityLabel={`Nom de l'équipe ${side}`}
              selectTextOnFocus
            />
            <Text style={styles.teamCount}>
              {side === 'A' ? teams.countA : teams.countB} joueur
              {(side === 'A' ? teams.countA : teams.countB) > 1 ? 's' : ''}
            </Text>
          </View>
        ))}
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.addRow}>
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={(t) => {
              setInput(t);
              setError(null);
            }}
            onSubmitEditing={() => add(input)}
            placeholder="Surnom du joueur"
            placeholderTextColor={colors.textFaint}
            maxLength={NICKNAME_MAX_LENGTH + 5}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            submitBehavior="submit"
            style={styles.input}
            accessibilityLabel="Surnom du joueur"
            testID="nickname-input"
          />
          <AppButton label="AJOUTER" onPress={() => add(input)} testID="add-player" />
        </View>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite" testID="nickname-error">
            {error}
          </Text>
        ) : null}
        {suggestions.length > 0 ? (
          <View style={styles.chips}>
            {suggestions.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => add(p.nickname)}
                style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.border }]}
                accessibilityRole="button"
                accessibilityLabel={`Ajouter ${p.nickname}`}
              >
                <Text style={styles.chipText}>+ {p.nickname}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.listHeader}>
          <SectionTitle testID="player-count">
            {count} participant{count > 1 ? 's' : ''}
          </SectionTitle>
        </View>
        {count >= 2 ? (
          <View style={styles.teamActions}>
            <AppButton
              label="Tirage au sort"
              icon="shuffle"
              variant="secondary"
              onPress={() => setDraft((d) => shufflePlayers(d))}
              style={styles.flex}
              testID="shuffle-teams"
              accessibilityHint="Répartit les joueurs au hasard"
            />
            <AppButton
              label="Équilibrer"
              icon="scale-outline"
              variant="secondary"
              onPress={balance}
              style={styles.flex}
              testID="balance-teams"
              accessibilityHint="Répartit les joueurs selon leurs statistiques"
            />
          </View>
        ) : null}
        {balanceNote ? (
          <Muted testID="balance-note" accessibilityLiveRegion="polite">
            Équilibré selon les stats : {formatPercent(strengthGap(balanceNote))} d’écart de niveau entre les
            équipes.
            {newcomers > 0
              ? ` ${newcomers === 1 ? 'Un joueur sans match compte' : `${newcomers} joueurs sans match comptent`} pour un niveau moyen.`
              : ''}{' '}
            Appuie encore pour voir une autre composition aussi équilibrée, s’il y en a une.
          </Muted>
        ) : null}
        {count === 0 ? (
          <Muted>
            Ajoute les joueurs un par un. Touche la pastille A / B pour changer un joueur d’équipe.
          </Muted>
        ) : null}
        {draft.players.map((p) => (
          <PlayerRow
            key={p.key}
            player={p}
            teamNames={draft.teamNames}
            onToggleTeam={() => setDraft((d) => togglePlayerTeam(d, p.key))}
            onRemove={() => setDraft((d) => removePlayer(d, p.key))}
            onRename={(name) => {
              const r = renamePlayer(draft, p.key, name);
              if (!r.ok) return nicknameErrorMessage(r.error, name);
              setDraft(() => r.draft);
              return null;
            }}
          />
        ))}
      </View>
    </Screen>
  );
}

const useStyles = createThemedStyles((colors) => ({
  center: { textAlign: 'center' },
  teamsRow: { flexDirection: 'row', gap: spacing.md },
  teamBox: {
    flex: 1,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  teamName: { fontSize: 17, fontWeight: '800', paddingVertical: 4, minHeight: 36 },
  teamCount: { color: colors.textMuted, fontSize: 13 },
  addRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' },
  input: {
    flex: 1,
    minHeight: touch.min,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    fontSize: 18,
    paddingHorizontal: spacing.lg,
  },
  error: { color: colors.danger, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    justifyContent: 'center',
  },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1 },
  teamActions: { flexDirection: 'row', gap: spacing.sm },
}));
