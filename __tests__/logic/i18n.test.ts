import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

import { formatAverage, formatPercent, joinNames, ordinal } from '@/domain/career';
import { formatMatchDate } from '@/domain/shareText';
import { goalsLabel } from '@/domain/stats';
import { en } from '@/i18n/en';
import { parseLanguage, setLanguage, t, tp } from '@/i18n/i18n';

afterEach(() => setLanguage('fr'));

/** Lit le code source : textes passés à t / tp / msg, et textes accentués restés hors traduction. */
function scanSources() {
  const keys = new Set<string>();
  const leftovers: string[] = [];
  const root = join(__dirname, '../../src');
  const files = (readdirSync(root, { recursive: true }) as string[]).filter(
    (f) => /\.tsx?$/.test(f) && !/i18n|migrations/.test(f),
  );
  for (const file of files) {
    const source = ts.createSourceFile(
      file,
      readFileSync(join(root, file), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const addKeys = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node)) keys.add(node.text);
      else if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(addKeys);
    };
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText();
        const count = name === 'tp' ? 3 : name === 't' || name === 'msg' ? 1 : 0;
        if (count > 0) {
          node.arguments.slice(count === 3 ? 1 : 0, count).forEach(addKeys);
          node.arguments.slice(count).forEach(visit);
          return;
        }
      }
      // Erreurs de programmation, jamais montrées à l'utilisateur.
      if (ts.isNewExpression(node) && node.getText().includes('doit être utilisé')) return;
      const isText =
        ts.isStringLiteralLike(node) ||
        ts.isJsxText(node) ||
        node.kind === ts.SyntaxKind.TemplateHead ||
        node.kind === ts.SyntaxKind.TemplateMiddle ||
        node.kind === ts.SyntaxKind.TemplateTail;
      if (isText && /[À-ÿ’]|[a-zA-Z]{3,} [a-z]{2,} [a-z]{2,}/.test(node.getText())) {
        if (!/SELECT|PRAGMA/.test(node.getText())) leftovers.push(`${file}: ${node.getText().trim()}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { keys, leftovers };
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('traductions', () => {
  const { keys, leftovers } = scanSources();

  it('chaque texte du code a une version anglaise, sans traduction inutile', () => {
    expect(keys.size).toBeGreaterThan(200);
    expect([...keys].filter((k) => !en[k])).toEqual([]);
    expect(Object.keys(en).filter((k) => !keys.has(k))).toEqual([]);
  });

  it('les valeurs à insérer sont les mêmes dans les deux langues', () => {
    expect(Object.keys(en).filter((k) => placeholders(k).join() !== placeholders(en[k]).join())).toEqual([]);
  });

  it('aucun texte français n’est écrit directement dans le code', () => {
    expect(leftovers).toEqual([]);
  });

  it('français par défaut, valeurs et pluriels', () => {
    expect(parseLanguage(undefined)).toBe('fr');
    expect(parseLanguage('de')).toBe('fr');
    expect(t('Ajouter {name}', { name: 'Ana' })).toBe('Ajouter Ana');
    expect([0, 1, 2].map(goalsLabel)).toEqual(['0 but', '1 but', '2 buts']);
    setLanguage('en');
    expect(t('Ajouter {name}', { name: 'Ana' })).toBe('Add Ana');
    expect([0, 1, 2].map(goalsLabel)).toEqual(['0 goals', '1 goal', '2 goals']);
    expect(tp(2, '{n} match', '{n} matchs')).toBe('2 matches');
  });

  it('dates, nombres, rangs et listes suivent la langue', () => {
    const date = new Date(2026, 11, 20, 18, 5).getTime();
    const sample = () => [
      formatAverage(1.5),
      formatPercent(0.667),
      joinNames(['A', 'B', 'C']),
      ordinal(1),
      ordinal(2),
    ];
    expect(sample()).toEqual(['1,5', '67 %', 'A, B et C', '1er', '2e']);
    expect(formatMatchDate(date)).toMatch(/^Dimanche 20 décembre 2026/);
    setLanguage('en');
    expect(sample()).toEqual(['1.5', '67%', 'A, B and C', '1st', '2nd']);
    expect([3, 4, 11, 12, 13, 21, 111].map(ordinal)).toEqual([
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '111th',
    ]);
    expect(formatMatchDate(date)).toMatch(/^Sunday,? 20 December 2026.*18:05$/);
  });
});
