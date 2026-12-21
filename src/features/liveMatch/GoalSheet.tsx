import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { otherTeam, type MatchPlayer, type TeamSide } from '@/domain/types';
import { radius, spacing, touch } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';
import { t } from '@/i18n/i18n';

interface Props {
  visible: boolean;
  /** Par ex. « But à la 12' ». */
  title: string;
  teamNames: Record<TeamSide, string>;
  players: readonly MatchPlayer[];
  onSelect: (playerId: string, team: TeamSide) => void;
  onCancel: () => void;
}

/**
 * Saisie d'un but en deux touches : l'équipe qui marque, puis le buteur.
 * Les joueurs adverses restent proposés plus discrètement pour un but contre son camp.
 */
export function GoalSheet(props: Props) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="slide"
      onRequestClose={props.onCancel}
      statusBarTranslucent
    >
      {/* Le contenu est recréé à chaque ouverture : la saisie repart toujours de l'étape « équipe ». */}
      {props.visible ? <SheetBody {...props} /> : null}
    </Modal>
  );
}

function SheetBody({ title, teamNames, players, onSelect, onCancel }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [team, setTeam] = useState<TeamSide | null>(null);
  const [showOwnGoal, setShowOwnGoal] = useState(false);

  const teamPlayers = team ? players.filter((p) => p.team === team) : [];
  const opponents = team ? players.filter((p) => p.team === otherTeam(team)) : [];

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={t('Fermer')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]} testID="goal-sheet">
        <View style={styles.handle} />
        <Text style={styles.title}>{title}</Text>

        {team === null ? (
          <>
            <Text style={styles.subtitle}>{t('Quelle équipe a marqué ?')}</Text>
            <View style={styles.teams}>
              {(['A', 'B'] as const).map((side) => (
                <Pressable
                  key={side}
                  onPress={() => setTeam(side)}
                  accessibilityRole="button"
                  accessibilityLabel={t('But pour {team}', { team: teamNames[side] })}
                  testID={`goal-team-${side}`}
                  style={({ pressed }) => [
                    styles.teamBtn,
                    {
                      borderColor: colors.teams[side],
                      backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
                    },
                  ]}
                >
                  <Text style={[styles.teamName, { color: colors.teams[side] }]} numberOfLines={2}>
                    {teamNames[side]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.stepHeader}>
              <Pressable onPress={() => setTeam(null)} accessibilityRole="button" style={styles.back}>
                <Text style={styles.backText}>‹ {t('Équipe')}</Text>
              </Pressable>
              <Text style={[styles.subtitle, { color: colors.teams[team] }]} numberOfLines={1}>
                {t('Qui a marqué pour {team} ?', { team: teamNames[team] })}
              </Text>
            </View>
            <ScrollView style={styles.list} contentContainerStyle={styles.grid}>
              {teamPlayers.map((p) => (
                <PlayerButton key={p.playerId} player={p} onPress={() => onSelect(p.playerId, team)} />
              ))}
              <View style={styles.ownGoal}>
                {showOwnGoal ? (
                  <>
                    <Text style={styles.ownGoalTitle}>
                      {t('Contre son camp (joueur de {team})', { team: teamNames[otherTeam(team)] })}
                    </Text>
                    <View style={styles.grid}>
                      {opponents.map((p) => (
                        <PlayerButton
                          key={p.playerId}
                          player={p}
                          small
                          onPress={() => onSelect(p.playerId, team)}
                        />
                      ))}
                    </View>
                  </>
                ) : (
                  <Pressable
                    onPress={() => setShowOwnGoal(true)}
                    accessibilityRole="button"
                    style={styles.ownGoalLink}
                  >
                    <Text style={styles.ownGoalLinkText}>{t('But contre son camp ?')}</Text>
                  </Pressable>
                )}
              </View>
            </ScrollView>
          </>
        )}

        <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel} testID="goal-cancel">
          <Text style={styles.cancelText}>{t('Annuler')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function PlayerButton({
  player,
  onPress,
  small,
}: {
  player: MatchPlayer;
  onPress: () => void;
  small?: boolean;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={player.nickname}
      testID={`goal-player-${player.nickname}`}
      style={({ pressed }) => [
        styles.playerBtn,
        small && styles.playerBtnSmall,
        pressed && styles.playerBtnPressed,
      ]}
    >
      <Text
        style={[styles.playerName, small && styles.playerNameSmall]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {player.nickname}
      </Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
    maxHeight: '88%',
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
  title: { color: colors.accentText, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  teams: { flexDirection: 'row', gap: spacing.md },
  teamBtn: {
    flex: 1,
    minHeight: 130,
    borderWidth: 3,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  teamName: { fontSize: 24, fontWeight: '900', textAlign: 'center' },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { minHeight: 40, justifyContent: 'center', paddingRight: spacing.sm },
  backText: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
  list: { flexGrow: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  playerBtn: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 68,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  playerBtnSmall: { minHeight: touch.min, flexBasis: '30%' },
  playerBtnPressed: { backgroundColor: colors.primary },
  playerName: { color: colors.text, fontSize: 20, fontWeight: '800' },
  playerNameSmall: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  ownGoal: { width: '100%', gap: spacing.sm, marginTop: spacing.sm },
  ownGoalTitle: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  ownGoalLink: { minHeight: 40, justifyContent: 'center', alignSelf: 'center' },
  ownGoalLinkText: { color: colors.textMuted, fontSize: 14, textDecorationLine: 'underline' },
  cancel: { minHeight: touch.min, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
}));
