import process from 'node:process';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { it, expect } from 'vitest';

function withValidationFixture(check) {
  const root = mkdtempSync(join(tmpdir(), 'data-validation-'));
  try {
    cpSync('scripts/validate_data.js', join(root, 'scripts/validate_data.js'));
    cpSync('src/data', join(root, 'src/data'), { recursive: true });
    cpSync('src/utils', join(root, 'src/utils'), { recursive: true });
    writeFileSync(join(root, 'package.json'), '{"type":"module"}');
    const read = name => JSON.parse(readFileSync(join(root, 'src/data', name)));
    const write = (name, data) => writeFileSync(join(root, 'src/data', name), JSON.stringify(data));
    const run = () => {
      const output = join(root, 'validation-errors.log');
      const errorLog = openSync(output, 'w');
      try {
        const { error, status } = spawnSync(process.execPath, [join(root, 'scripts/validate_data.js')], {
          stdio: ['ignore', 'ignore', errorLog],
        });
        if (error) throw error;
        return { status, stderr: readFileSync(output, 'utf8') };
      } finally {
        closeSync(errorLog);
      }
    };
    check({ read, write, run });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

it('accepts a build with an empty explanation but rejects a non-string', () => {
  withValidationFixture(({ read, write, run }) => {
    const data = read('robot_guide.json');
    data.builds[0].explanation = '';
    write('robot_guide.json', data);
    expect(run().status).toBe(0);
    data.builds[0].explanation = null;
    write('robot_guide.json', data);
    expect(run().status).toBe(1);
  });
});

it('uses tier-card DPS identities for each weapon, including class and condition', () => {
  withValidationFixture(({ read, write, run }) => {
    const tiers = read('tiers.json');
    tiers['Robot Weapons'].X.items.unshift({ name: 'Lumen L, Machiara', description: '' });
    tiers['Titan Weapons'].X.items.unshift({ name: 'Lumen L, Torch (Heat x1, short range), Torch (No Heat)', description: '' });
    write('tiers.json', tiers);

    const weapon = name => ({ name, range: '500m', notes: '', burst_dps: 10, cycle_dps: 5 });
    write('weapons_dps.json', {
      'Light Weapons': [weapon('Lumen-L (Heat x1)'), weapon('Machaira')],
      'Alpha Weapons': [weapon('Torch (Heat x1, short range)')],
    });

    const result = run();
    expect(result.status, result.stderr).toBe(0);
    const warnings = result.stderr.split('\n');
    expect(warnings.filter(line => line.includes('tiers.Robot Weapons.X.items[0]'))).toEqual([]);
    expect(warnings.filter(line => line.includes('tiers.Titan Weapons.X.items[0]'))).toEqual([
      expect.stringContaining("'Lumen L'"),
      expect.stringContaining("'Torch (No Heat)'"),
    ]);
  });
});
