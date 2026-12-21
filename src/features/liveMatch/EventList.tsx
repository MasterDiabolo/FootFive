import { StyleSheet, Text, View } from 'react-native';

import { EVENT_ICON, EVENT_LABEL, teamFouls, type EventRow } from '@/domain/events';
import { formatMinute } from '@/domain/minute';
import type { TeamSide } from '@/domain/types';
import { t } from '@/i18n/i18n';
import { IconButton } from '@/ui/IconButton';
import { TeamDot } from '@/ui/TeamDot';
import { Muted, SectionTitle } from '@/ui/Text';
import { font, radius, spacing } from '@/ui/theme';
import { createThemedStyles, useTheme } from '@/ui/ThemeContext';

interface Props {
  rows: readonly EventRow[];
  teamNames: Record<TeamSide, string>;
  onDelete?: (row: EventRow) => void;
}

/** Section « Fautes et cartons » ; rien du tout si le match n'en a pas. */
export function EventList({ rows, teamNames, onDelete }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  if (rows.length === 0) return null;
  const fouls = teamFouls(rows);
  return (
    <>
      <SectionTitle>{t('Fautes et cartons')}</SectionTitle>
      {fouls.A + fouls.B > 0 ? (
        <Muted testID="team-fouls">
          {t('Fautes : {teamA} {foulsA}, {teamB} {foulsB}', {
            teamA: teamNames.A,
            foulsA: fouls.A,
            teamB: teamNames.B,
            foulsB: fouls.B,
          })}
        </Muted>
      ) : null}
      <View style={styles.list} testID="event-list">
        {rows.map((row, i) => (
          <View key={row.event.id} style={[styles.row, i > 0 && styles.separator]}>
            <Text style={styles.minute}>{formatMinute(row.minute)}</Text>
            <TeamDot team={row.team} />
            <Text style={styles.name} numberOfLines={1}>
              {EVENT_ICON[row.event.kind]} {row.nickname}
              <Text style={styles.kind}> {t(EVENT_LABEL[row.event.kind])}</Text>
            </Text>
            {onDelete ? (
              <IconButton
                icon="close-circle-outline"
                label={t('Retirer : {what}, {name}', {
                  what: t(EVENT_LABEL[row.event.kind]),
                  name: row.nickname,
                })}
                color={colors.danger}
                onPress={() => onDelete(row)}
                testID={`delete-event-${row.event.kind}-${row.nickname}`}
              />
            ) : null}
          </View>
        ))}
      </View>
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    minHeight: 48,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  minute: { width: 44, color: colors.accentText, fontSize: 16, fontWeight: '800', ...font.tabular },
  name: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  kind: { color: colors.textMuted, fontSize: 13, fontWeight: '400' },
}));
