import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { addGoal, captureGoalMoment } from '@/data/goalRepository';
import {
  createMatch,
  finishMatchManually,
  getMatchDetails,
  pauseMatch,
  resumeMatch,
} from '@/data/matchRepository';
import { getSoundPreferences, setSoundPreferences } from '@/data/settingsRepository';
import {
  FINAL_WHISTLE_FILE,
  MATCH_END_CHANNELS,
  channelFor,
  planMatchEndAlert,
} from '@/domain/matchEndAlert';
import {
  DEFAULT_SOUND_PREFERENCES,
  GOAL_SOUNDS,
  parseFlag,
  parseGoalSound,
  pickGoalSound,
  type GoalSoundId,
} from '@/domain/sounds';

import { createTestDb } from '../helpers/testDb';

const MIN = 60_000;
const T0 = new Date('2026-12-20T18:00:00Z').getTime();
const ROOT = join(__dirname, '..', '..');

function newMatch(db = createTestDb()) {
  const match = createMatch(
    db,
    {
      players: [
        { nickname: 'Kylian', team: 'A' },
        { nickname: 'Lucas', team: 'B' },
      ],
      durationMinutes: 40,
      teamNames: { A: 'Verts', B: 'Rouges' },
    },
    T0,
  );
  return { db, match };
}

describe('réglages des sons', () => {
  it('ont des valeurs par défaut, y compris pour une valeur inconnue', () => {
    expect(parseGoalSound(undefined)).toBe(DEFAULT_SOUND_PREFERENCES.goalSound);
    expect(parseGoalSound('trompette')).toBe(DEFAULT_SOUND_PREFERENCES.goalSound);
    expect(parseGoalSound('random')).toBe('random');
    expect(parseGoalSound('none')).toBe('none');
    expect(parseGoalSound('bell')).toBe('bell');
    expect(parseFlag(undefined, true)).toBe(true);
    expect(parseFlag('0', true)).toBe(false);
    expect(parseFlag('1', false)).toBe(true);
    expect(parseFlag('oui', false)).toBe(false);
  });

  it('sont enregistrés en base, champ par champ', () => {
    const db = createTestDb();
    expect(getSoundPreferences(db)).toEqual({ goalSound: 'horn', endWhistle: true, vibrations: true });
    setSoundPreferences(db, { goalSound: 'random' });
    setSoundPreferences(db, { vibrations: false });
    expect(getSoundPreferences(db)).toEqual({ goalSound: 'random', endWhistle: true, vibrations: false });
    setSoundPreferences(db, { endWhistle: false, goalSound: 'none' });
    expect(getSoundPreferences(db)).toEqual({ goalSound: 'none', endWhistle: false, vibrations: false });
  });
});

describe('choix du son d’un but', () => {
  it('joue le son choisi, ou rien', () => {
    expect(pickGoalSound('bell', null)).toBe('bell');
    expect(pickGoalSound('bell', 'bell')).toBe('bell');
    expect(pickGoalSound('none', 'horn')).toBeNull();
  });

  it('en aléatoire, ne rejoue jamais le même son deux fois de suite et utilise tous les sons', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const seen = new Set<GoalSoundId>();
    let previous: GoalSoundId | null = null;
    for (let i = 0; i < 300; i++) {
      const next: GoalSoundId = pickGoalSound('random', previous, random)!;
      expect(next).not.toBe(previous);
      seen.add(next);
      previous = next;
    }
    expect(seen.size).toBe(GOAL_SOUNDS.length);
  });

  it('reste valide aux bornes du tirage', () => {
    expect(pickGoalSound('random', null, () => 0)).toBe(GOAL_SOUNDS[0].id);
    expect(pickGoalSound('random', null, () => 0.999999)).toBe(GOAL_SOUNDS[GOAL_SOUNDS.length - 1].id);
    expect(pickGoalSound('random', 'horn', () => 0)).not.toBe('horn');
  });
});

describe('fichiers de son', () => {
  const durationSeconds = (file: string) => {
    const buf = readFileSync(join(ROOT, 'assets', 'sounds', file));
    expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
    expect(buf.toString('ascii', 8, 12)).toBe('WAVE');
    const byteRate = buf.readUInt32LE(28);
    const dataSize = buf.readUInt32LE(40);
    return dataSize / byteRate;
  };

  it.each(GOAL_SOUNDS.map((s) => s.id))('le son « %s » existe et dure moins de 2 s', (id) => {
    const d = durationSeconds(`goal_${id}.wav`);
    expect(d).toBeGreaterThan(0.3);
    expect(d).toBeLessThan(2);
  });

  it('le sifflet final existe et est déclaré pour les notifications Android', () => {
    expect(durationSeconds(FINAL_WHISTLE_FILE)).toBeGreaterThan(1);
    const app = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8'));
    const plugin = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(plugin[1].sounds).toEqual([`./assets/sounds/${FINAL_WHISTLE_FILE}`]);
  });
});

describe('alerte de fin de match (écran éteint)', () => {
  const on = { endWhistle: true, vibrations: true };

  it('est programmée à l’instant exact où le chrono atteint zéro, avec le score', () => {
    const { db, match } = newMatch();
    const capture = captureGoalMoment(db, match.id, T0 + 5 * MIN)!;
    addGoal(
      db,
      {
        matchId: match.id,
        playerId: getMatchDetails(db, match.id)!.players[1].playerId,
        team: 'B',
        ...capture,
      },
      T0 + 5 * MIN,
    );
    const plan = planMatchEndAlert(getMatchDetails(db, match.id), on, T0 + 6 * MIN)!;
    expect(plan.at).toBe(T0 + 40 * MIN);
    expect(plan.identifier).toBe(`match-end-${match.id}`);
    expect(plan.title).toBe('Fin du match');
    expect(plan.body).toBe('Le temps est écoulé. Verts 0 – 1 Rouges');
    expect(plan.channel).toBe(MATCH_END_CHANNELS.soundAndVibration);
  });

  it('tient compte des pauses', () => {
    const { db, match } = newMatch();
    pauseMatch(db, match.id, T0 + 10 * MIN);
    expect(planMatchEndAlert(getMatchDetails(db, match.id), on, T0 + 11 * MIN)).toBeNull();
    // reprise 5 min plus tard : la fin est décalée de 5 min
    resumeMatch(db, match.id, T0 + 15 * MIN);
    expect(planMatchEndAlert(getMatchDetails(db, match.id), on, T0 + 16 * MIN)!.at).toBe(T0 + 45 * MIN);
  });

  it('n’existe pas pour un match terminé, une fin déjà passée ou si tout est coupé', () => {
    const { db, match } = newMatch();
    expect(planMatchEndAlert(getMatchDetails(db, match.id), on, T0 + 40 * MIN)).toBeNull();
    expect(
      planMatchEndAlert(getMatchDetails(db, match.id), { endWhistle: false, vibrations: false }, T0),
    ).toBeNull();
    finishMatchManually(db, match.id, T0 + MIN);
    expect(planMatchEndAlert(getMatchDetails(db, match.id), on, T0 + 2 * MIN)).toBeNull();
    expect(planMatchEndAlert(undefined, on, T0)).toBeNull();
  });

  it('utilise le canal qui correspond aux réglages', () => {
    expect(channelFor({ endWhistle: true, vibrations: false })).toBe(MATCH_END_CHANNELS.sound);
    expect(channelFor({ endWhistle: false, vibrations: true })).toBe(MATCH_END_CHANNELS.vibration);
    expect(channelFor({ endWhistle: false, vibrations: false })).toBeNull();
    const ids = Object.values(MATCH_END_CHANNELS).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
