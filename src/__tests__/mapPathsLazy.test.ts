/**
 * The path lines load only when Paths mode starts. drei's Line and its shaders
 * are about 27 kB that the main bundle must not carry, so nothing may reach
 * world/PathArcs, drei's Line or the arc math with a static value import.
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const SRC = join(__dirname, '..');
const ARCS = 'components/world/PathArcs.tsx';

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(join(dir, e.name));
    return /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [];
});

/** Each static `import ... from` / `export ... from` that brings in a value, as [what, from]. */
const valueImports = (code: string): [string, string][] =>
    [...code.matchAll(/^[ \t]*(?:import|export)[ \t]+(?!type\b)([^;'"]*?)(?:from[ \t]*)?['"]([^'"]+)['"]/gm)].map((m) => [m[1], m[2]]);

const files = sources(SRC).map((file) => ({ name: relative(SRC, file), imports: valueImports(readFileSync(file, 'utf8')) }));
const importersOf = (test: (what: string, from: string) => boolean) =>
    files.filter((f) => f.imports.some(([what, from]) => test(what, from))).map((f) => f.name);

describe('the path lines stay out of the main bundle', () => {
    it('finds value imports, and skips type imports', () => {
        const code = "import { a } from './PathArcs';\nimport type { B } from './b';\nimport './c';\nexport * from './d';\nimport {\n    e,\n} from './f';";
        expect(valueImports(code).map(([, from]) => from)).toEqual(['./PathArcs', './c', './d', './f']);
    });

    it('nothing imports PathArcs statically', () => {
        expect(importersOf((_, from) => /(^|\/)PathArcs$/.test(from))).toEqual([]);
    });

    it('only PathArcs imports drei’s Line, and only it and the picture fit import the arc math', () => {
        expect(importersOf((what, from) => from === '@react-three/drei' && /\bLine\b/.test(what))).toEqual([ARCS]);
        // The fit (pathsFit, read by CameraRig) finds each line's highest point on screen: pure math, a few hundred bytes, no drei.
        expect(importersOf((_, from) => /(^|\/)mapPathsArc$/.test(from))).toEqual([ARCS, 'components/world/pathsFit.ts']);
    });

    it('Landscape loads it lazily, only while there is a selection, and wakes the loop when it arrives', () => {
        const src = readFileSync(join(SRC, 'components/Landscape.tsx'), 'utf8');
        expect(src).toMatch(/React\.lazy\(\(\) => import\('\.\/world\/PathArcs'\)\)/);
        expect(src).toMatch(/\{pathsSelection && \(\s*<React\.Suspense fallback=\{null\}>[\s\S]{0,200}<PathArcs scene=\{scene\} onReady=\{bumpInteraction\} \/>/);
    });
});

describe('the path lines’ timing', () => {
    it('does not use the R3F clock, which restarts when the frame loop wakes and would hide the lines', () => {
        const src = readFileSync(join(SRC, ARCS), 'utf8');
        expect(src).not.toMatch(/clock\.(elapsedTime|getElapsedTime)/);
        expect(src).toMatch(/const now = performance\.now\(\) \/ 1000;/);
    });
});
