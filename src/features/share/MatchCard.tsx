import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ShareCardData, ShareCardTeam } from '@/domain/shareCard';
import type { ViewHandle } from '@/features/share/shareImage';
import { font, palettes, radius, spacing } from '@/ui/theme';
import { t } from '@/i18n/i18n';

/**
 * Carte du match à partager en image. Toujours aux couleurs sombres de l'application, quel que
 * soit le thème choisi, pour que l'image soit la même pour tout le monde.
 */
const colors = palettes.dark;

export function MatchCard({ data, ref }: { data: ShareCardData; ref?: Ref<ViewHandle> }) {
  const [a, b] = data.teams;
  return (
    <View ref={ref} collapsable={false} style={styles.card} testID="match-card">
      <View style={styles.brandRow}>
        <Text style={styles.brand}>⚽ FIVE</Text>
        <Text style={styles.date} numberOfLines={2}>
          {data.date}
        </Text>
      </View>

      <View
        style={styles.scoreRow}
        accessible
        accessibilityLabel={`${a.name} ${a.score}, ${b.name} ${b.score}`}
      >
        <TeamScore team={a} />
        <Text style={styles.dash}>–</Text>
        <TeamScore team={b} />
      </View>
      <Text style={styles.result} testID="match-card-result">
        {data.result}
      </Text>

      <View style={styles.scorersRow}>
        <Scorers team={a} />
        <View style={styles.divider} />
        <Scorers team={b} />
      </View>

      {data.topScorer ? (
        <View style={styles.topScorer} testID="match-card-top-scorer">
          <Text style={styles.topScorerLabel}>{t('MEILLEUR BUTEUR')}</Text>
          <Text style={styles.topScorerName}>{data.topScorer}</Text>
        </View>
      ) : null}

      {data.mvp ? (
        <Text style={styles.mvp} testID="match-card-mvp">
          ⭐ {t('Homme du match')}
          {t(' : ')}
          {data.mvp}
        </Text>
      ) : null}

      <Text style={styles.facts} testID="match-card-facts">
        {data.facts}
      </Text>
    </View>
  );
}

function TeamScore({ team }: { team: ShareCardTeam }) {
  return (
    <View
      style={[
        styles.team,
        { backgroundColor: colors.teamSurface[team.side], borderColor: colors.teams[team.side] },
      ]}
    >
      <Text style={[styles.teamName, { color: colors.teams[team.side] }]} numberOfLines={2}>
        {team.name}
      </Text>
      <Text style={styles.score} testID={`match-card-score-${team.side}`}>
        {team.score}
      </Text>
      {/* Même hauteur pour les deux équipes : la coupe est seulement masquée chez le perdant. */}
      <Text
        style={[styles.winner, !team.winner && styles.hidden]}
        importantForAccessibility={team.winner ? 'auto' : 'no-hide-descendants'}
        accessibilityLabel={team.winner ? t('Vainqueur') : undefined}
      >
        🏆
      </Text>
    </View>
  );
}

function Scorers({ team }: { team: ShareCardTeam }) {
  return (
    <View style={styles.scorers} testID={`match-card-scorers-${team.side}`}>
      {team.scorers.length === 0 ? (
        <Text style={styles.noGoal}>—</Text>
      ) : (
        team.scorers.map((s) => (
          <Text key={s.name} style={styles.scorer}>
            <Text style={styles.scorerName}>{s.name}</Text>
            <Text style={styles.minutes}> {s.minutes}</Text>
          </Text>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  brand: { color: colors.accentText, fontSize: 22, fontWeight: '900', letterSpacing: 3 },
  date: { color: colors.textMuted, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  team: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  teamName: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  score: { color: colors.text, fontSize: 64, lineHeight: 72, fontWeight: '900', ...font.tabular },
  winner: { fontSize: 20, lineHeight: 24 },
  hidden: { opacity: 0 },
  dash: { color: colors.textFaint, fontSize: 32, fontWeight: '800' },
  result: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  scorersRow: { flexDirection: 'row', gap: spacing.md },
  divider: { width: 1, backgroundColor: colors.border },
  scorers: { flex: 1, gap: spacing.xs },
  scorer: { fontSize: 15 },
  scorerName: { color: colors.text, fontWeight: '700' },
  minutes: { color: colors.accentText, ...font.tabular },
  noGoal: { color: colors.textFaint, fontSize: 15 },
  topScorer: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  topScorerLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  topScorerName: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  mvp: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  facts: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
});
