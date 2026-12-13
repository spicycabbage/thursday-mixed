import fs from 'fs';
import Module from 'module';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { createTournament, startTournament } from '../gameLogic';

const SRC_ROOT = path.resolve(__dirname, '../..');
const moduleCache = new Map<string, unknown>();

function resolveTsModule(specifier: string, fromDir: string): string | null {
  let candidateBase: string | null = null;
  if (specifier.startsWith('@/')) {
    candidateBase = path.join(SRC_ROOT, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    candidateBase = path.resolve(fromDir, specifier);
  }
  if (!candidateBase) return null;

  const candidates = [
    candidateBase,
    `${candidateBase}.ts`,
    `${candidateBase}.tsx`,
    path.join(candidateBase, 'index.ts'),
    path.join(candidateBase, 'index.tsx'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      return file;
    }
  }
  return null;
}

function loadTsxModule<T = Record<string, unknown>>(relFromSrc: string): T {
  const fullPath = path.join(SRC_ROOT, relFromSrc);
  return loadFile(fullPath) as T;
}

function loadFile(fullPath: string): unknown {
  if (moduleCache.has(fullPath)) {
    return moduleCache.get(fullPath);
  }

  if (fullPath.endsWith('next/link') || fullPath.includes('next\\link')) {
    return require('next/link');
  }

  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });

  const mod = new Module(fullPath);
  mod.filename = fullPath;
  mod.paths = (Module as unknown as { _nodeModulePaths: (dir: string) => string[] })._nodeModulePaths(
    path.dirname(fullPath)
  );
  moduleCache.set(fullPath, mod.exports);

  const customRequire = (specifier: string) => {
    if (specifier === 'next/link') {
      const MockLink = ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) =>
        React.createElement('a', { href, ...rest }, children);
      return { __esModule: true, default: MockLink };
    }
    const resolved = resolveTsModule(specifier, path.dirname(fullPath));
    if (resolved) {
      return loadFile(resolved);
    }
    return require(specifier);
  };

  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', transpiled.outputText);
  fn(mod.exports, customRequire, mod, fullPath, path.dirname(fullPath));
  moduleCache.set(fullPath, mod.exports);
  return mod.exports;
}

function makeTeams(count: number): { player1: string; player2: string }[] {
  return Array.from({ length: count }, (_, idx) => ({
    player1: `Player ${idx * 2 + 1}`,
    player2: `Player ${idx * 2 + 2}`,
  }));
}

describe('Start button overlay consistency across Match View, Bracket View, and Spectator View', () => {
  const BracketView = loadTsxModule<{ default: React.ComponentType<Record<string, unknown>> }>(
    'components/BracketView.tsx'
  ).default;
  const MatchesDesktopLayout = loadTsxModule<{ default: React.ComponentType<Record<string, unknown>> }>(
    'components/matches/MatchesDesktopLayout.tsx'
  ).default;
  const SpectatorView = loadTsxModule<{ default: React.ComponentType<Record<string, unknown>> }>(
    'components/spectator/SpectatorView.tsx'
  ).default;

  it('renders the same .playing-now-start overlay in Bracket View as Match View and blocks all editing before Start', () => {
    const tournament = createTournament(makeTeams(8));
    const noop = () => {};

    const bracketHtml = renderToStaticMarkup(
      React.createElement(BracketView, {
        tournament,
        canEditScores: true,
        onScoreUpdate: noop,
        onStart: noop,
      })
    );

    const matchViewHtml = renderToStaticMarkup(
      React.createElement(MatchesDesktopLayout, {
        tournament,
        onScoreUpdate: noop,
        onStart: noop,
      })
    );

    // Both views render the exact same Start overlay & button markup, with no legacy banner
    expect(bracketHtml).toContain('class="playing-now-start"');
    expect(bracketHtml).toContain('class="tournament-start-btn"');
    expect(bracketHtml).not.toContain('bracket-start-banner');
    expect(bracketHtml).toContain('is-awaiting-start');
    expect(bracketHtml).toContain('class="bracket-view-scroll" aria-hidden="true"');

    expect(matchViewHtml).toContain('class="playing-now-start"');
    expect(matchViewHtml).toContain('class="tournament-start-btn"');

    // No editable controls exist in Bracket View or Match View before Start is pressed
    expect(bracketHtml).not.toContain('bracket-matrix-cell-btn');
    expect(bracketHtml).not.toContain('bracket-double-btn');
    expect(bracketHtml).not.toContain('is-clickable');
    expect(bracketHtml).not.toContain('bracket-edit-hint');
    expect(matchViewHtml).not.toContain('<input');
  });

  it('locks editing in 5-team double round-robin and 7-team podium Bracket Views before Start', () => {
    const noop = () => {};

    for (const count of [5, 7]) {
      const tournament = createTournament(makeTeams(count));
      const html = renderToStaticMarkup(
        React.createElement(BracketView, {
          tournament,
          canEditScores: true,
          onScoreUpdate: noop,
          onStart: noop,
        })
      );

      expect(html).toContain('class="playing-now-start"');
      expect(html).not.toContain('bracket-matrix-cell-btn');
      expect(html).not.toContain('bracket-double-btn');
      expect(html).not.toContain('is-clickable');
    }
  });

  it('unlocks Bracket View and Match View editing immediately after Start is pressed', () => {
    const started = startTournament(createTournament(makeTeams(8)), '2026-12-12T20:00:00.000Z');
    const noop = () => {};

    const bracketHtml = renderToStaticMarkup(
      React.createElement(BracketView, {
        tournament: started,
        canEditScores: true,
        onScoreUpdate: noop,
      })
    );

    const matchViewHtml = renderToStaticMarkup(
      React.createElement(MatchesDesktopLayout, {
        tournament: started,
        onScoreUpdate: noop,
      })
    );

    expect(bracketHtml).not.toContain('playing-now-start');
    expect(bracketHtml).not.toContain('is-awaiting-start');
    expect(bracketHtml).toContain('bracket-matrix-cell-btn');
    expect(bracketHtml).toContain('bracket-edit-hint');

    expect(matchViewHtml).not.toContain('playing-now-start');
    expect(matchViewHtml).toContain('<input');
  });

  it('keeps read-only spectator Bracket View viewable without Start overlay, while admin Spectator View shows the overlay and blocks inputs', () => {
    const tournament = createTournament(makeTeams(8));
    const noop = () => {};

    const spectatorBracketHtml = renderToStaticMarkup(
      React.createElement(BracketView, {
        tournament,
        canEditScores: false,
        embedded: true,
      })
    );
    expect(spectatorBracketHtml).not.toContain('playing-now-start');
    expect(spectatorBracketHtml).not.toContain('bracket-matrix-cell-btn');

    const adminSpectatorHtml = renderToStaticMarkup(
      React.createElement(SpectatorView, {
        tournament,
        canEditScores: true,
        onScoreUpdate: noop,
        onStart: noop,
      })
    );
    expect(adminSpectatorHtml).toContain('class="playing-now-start"');
    expect(adminSpectatorHtml).not.toContain('bracket-start-banner');
    expect(adminSpectatorHtml).not.toContain('<input');
  });
});
