#!/usr/bin/env python3
"""Génère les sons de l'application (assets/sounds/*.wav).

Tous les sons sont synthétisés ici, à partir de formes d'onde simples : aucun enregistrement
extérieur, donc aucun droit d'auteur. Relancer ce script recrée exactement les mêmes fichiers.

    python3 scripts/generate_sounds.py

Dépendance : numpy.
"""

from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

RATE = 44_100
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'sounds'
rng = np.random.default_rng(5)  # graine fixe : fichiers identiques à chaque génération


def t(duration: float) -> np.ndarray:
    return np.arange(int(duration * RATE)) / RATE


def envelope(n: int, attack: float = 0.01, release: float = 0.05) -> np.ndarray:
    env = np.ones(n)
    a, r = int(attack * RATE), int(release * RATE)
    if a:
        env[:a] = np.linspace(0, 1, a)
    if r:
        env[-r:] *= np.linspace(1, 0, r)
    return env


def lowpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    """Filtre passe-bas du premier ordre (adoucit les formes d'onde carrées ou en dents de scie)."""
    alpha = 1 - np.exp(-2 * np.pi * cutoff / RATE)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def phase(freq: np.ndarray) -> np.ndarray:
    """Phase cumulée pour une fréquence variable dans le temps."""
    return 2 * np.pi * np.cumsum(freq) / RATE


def silence(duration: float) -> np.ndarray:
    return np.zeros(int(duration * RATE))


def whistle_blast(duration: float) -> np.ndarray:
    """Coup de sifflet d'arbitre : note aiguë modulée par la bille du sifflet, plus un souffle."""
    tt = t(duration)
    trill = np.sin(2 * np.pi * 28 * tt)
    freq = 2950 + 140 * trill
    tone = np.sin(phase(freq)) * (0.75 + 0.25 * trill)
    breath = lowpass(rng.standard_normal(len(tt)), 4000) * 0.12
    return (tone + breath) * envelope(len(tt), 0.015, 0.06)


def saw(freq: np.ndarray) -> np.ndarray:
    ph = phase(freq) / (2 * np.pi)
    return 2 * (ph - np.floor(ph + 0.5))


def square(freq: np.ndarray) -> np.ndarray:
    return np.sign(np.sin(phase(freq)))


def horn_blast(duration: float) -> np.ndarray:
    """Corne de supporter : deux notes en dents de scie légèrement désaccordées, saturées."""
    tt = t(duration)
    wobble = 1 + 0.004 * np.sin(2 * np.pi * 5 * tt)
    x = saw(466 * wobble) + saw(587 * wobble) + 0.6 * saw(233 * wobble)
    x = np.tanh(1.8 * lowpass(x, 2500))
    return x * envelope(len(tt), 0.02, 0.08)


def bell(duration: float) -> np.ndarray:
    """Cloche : partiels inharmoniques qui s'éteignent chacun à leur rythme."""
    tt = t(duration)
    base = 880
    partials = [(1.0, 1.0, 1.2), (2.0, 0.6, 0.8), (2.4, 0.45, 0.6), (3.0, 0.3, 0.45), (4.5, 0.2, 0.3)]
    x = sum(a * np.sin(2 * np.pi * base * r * tt) * np.exp(-tt / d) for r, a, d in partials)
    return x * envelope(len(tt), 0.002, 0.05)


def brass_note(freq: float, duration: float, vibrato: float = 0.0) -> np.ndarray:
    tt = t(duration)
    f = freq * (1 + vibrato * np.sin(2 * np.pi * 6 * tt))
    x = lowpass(saw(f) + 0.5 * saw(2 * f), 3000)
    return x * envelope(len(tt), 0.015, 0.04)


def buzzer(duration: float) -> np.ndarray:
    """Buzzer de salle : deux carrés graves qui battent ensemble."""
    tt = t(duration)
    x = lowpass(square(np.full(len(tt), 220.0)) + square(np.full(len(tt), 233.0)), 1800)
    return x * envelope(len(tt), 0.01, 0.06)


def arcade() -> np.ndarray:
    """Petite montée façon jeu vidéo."""
    notes = [523, 659, 784, 1047, 1319, 1568]
    parts = [lowpass(square(np.full(int(0.07 * RATE), float(f))), 6000) * envelope(int(0.07 * RATE), 0.003, 0.01) for f in notes]
    last = lowpass(square(np.full(int(0.25 * RATE), 2093.0)), 6000) * envelope(int(0.25 * RATE), 0.003, 0.12)
    return np.concatenate([*parts, last])


def write(name: str, x: np.ndarray, gain_db: float = -1.0) -> None:
    x = x / np.max(np.abs(x)) * 10 ** (gain_db / 20)
    pcm = (x * 32767).astype('<i2')
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(pcm.tobytes())


def main() -> None:
    # Sons de but (noms en minuscules et « _ » : contrainte des ressources Android).
    write('goal_whistle', np.concatenate([whistle_blast(0.22), silence(0.08), whistle_blast(0.55)]), -3)
    write('goal_horn', np.concatenate([horn_blast(0.22), silence(0.07), horn_blast(0.7)]), -2)
    write('goal_bell', np.concatenate([bell(0.3), bell(1.4)]), -2)
    write(
        'goal_fanfare',
        np.concatenate(
            [brass_note(523, 0.13), brass_note(659, 0.13), brass_note(784, 0.13), brass_note(1047, 0.6, 0.008)]
        ),
        -2,
    )
    write('goal_buzzer', buzzer(0.9), -3)
    write('goal_arcade', arcade(), -4)
    # Fin de match : le coup de sifflet final (court, court, long).
    write(
        'final_whistle',
        np.concatenate(
            [whistle_blast(0.3), silence(0.14), whistle_blast(0.3), silence(0.14), whistle_blast(1.1)]
        ),
        -3,
    )


if __name__ == '__main__':
    main()
