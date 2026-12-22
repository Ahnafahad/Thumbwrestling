import { afterAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const example = fileURLToPath(new URL('../proposals/example-g1-geometry.json', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-'));
const lab = (...a: string[]) => { const r = spawnSync(process.execPath, [cli, ...a], { cwd: dir, encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr }; };
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('lab command line', () => {
  it('new → check → compare writes both reports', () => {
    expect(lab('new', 'my-idea', '--dir', dir).code).toBe(0);
    const file = path.join(dir, 'my-idea.json');
    expect(lab('check', file).code).toBe(0);
    const r = lab('compare', file, '--bouts', '256', '--out', dir);
    expect(r.err).toBe('');
    expect(r.code).toBe(0);
    expect(fs.readFileSync(path.join(dir, 'my-idea', 'compare.md'), 'utf8')).toMatch(/Draft run/);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'my-idea', 'compare.json'), 'utf8')).bouts).toBe(256);
    expect(lab('new', 'my-idea', '--dir', dir).err).toMatch(/already exists/); // never overwrites
  });
  it('explains a bad proposal without a stack trace', () => {
    const f = path.join(dir, 'bad.json');
    fs.writeFileSync(f, '{"format":"thumb-war/proposal@1","id":"bad","title":"t","status":"DRAFT","config":{"world":{"basey":1}}}');
    const r = lab('check', f);
    expect(r.code).toBe(2);
    expect(r.err).toMatch(/did you mean "baseY"/);
    expect(r.err).not.toMatch(/\bat .*\.ts/);
  });
  it('rejects unknown commands, options and bad numbers', () => {
    expect(lab('frobnicate').code).toBe(2);
    expect(lab('compare', example, '--bots', '5').err).toMatch(/--bots/);
    expect(lab('compare', example, '--bouts', 'lots').err).toMatch(/--bouts/);
    expect(lab('check', 'missing.json').err).toMatch(/missing\.json/);
  });
  it('records a replay, replays its inputs under a proposal and finds the difference', () => {
    expect(lab('replay', '--p1', 'hustler', '--p2', 'coach', '--seed', '4', '--out', 'a.json').code).toBe(0);
    expect(lab('replay', '--from', 'a.json', '--proposal', example, '--out', 'b.json').code).toBe(0);
    const same = lab('diff', 'a.json', 'a.json');
    expect(same.code).toBe(0);
    const d = lab('diff', 'a.json', 'b.json');
    expect(d.code).toBe(1);
    expect(d.out).toMatch(/frame 0/);
  });
});
