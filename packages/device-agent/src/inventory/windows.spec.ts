import { describe, it, expect } from 'vitest';
import { parseWindowsUninstallJson } from './windows';

describe('parseWindowsUninstallJson', () => {
  it('parses an array of uninstall entries → name/version/path', () => {
    const json = JSON.stringify([
      {
        DisplayName: 'Cursor (User)',
        DisplayVersion: '0.42.3',
        InstallLocation: 'C:\\Users\\x\\AppData\\Local\\Programs\\cursor',
      },
      { DisplayName: 'Ollama', DisplayVersion: '0.1.30', InstallLocation: '' },
    ]);
    expect(parseWindowsUninstallJson(json)).toEqual([
      {
        name: 'Cursor (User)',
        version: '0.42.3',
        path: 'C:\\Users\\x\\AppData\\Local\\Programs\\cursor',
      },
      { name: 'Ollama', version: '0.1.30' },
    ]);
  });

  it('normalises a single-object result (ConvertTo-Json with one row)', () => {
    const json = JSON.stringify({ DisplayName: 'ChatGPT', DisplayVersion: '1.2.0' });
    expect(parseWindowsUninstallJson(json)).toEqual([
      { name: 'ChatGPT', version: '1.2.0' },
    ]);
  });

  it('drops entries missing a DisplayName or DisplayVersion', () => {
    const json = JSON.stringify([
      { DisplayVersion: '1.0' },
      { DisplayName: 'Patch for X' },
      { DisplayName: 'Claude', DisplayVersion: '0.9.1' },
    ]);
    expect(parseWindowsUninstallJson(json)).toEqual([
      { name: 'Claude', version: '0.9.1' },
    ]);
  });

  it('dedupes the same product across hives', () => {
    const json = JSON.stringify([
      { DisplayName: 'Grammarly', DisplayVersion: '1.5' },
      { DisplayName: 'Grammarly', DisplayVersion: '1.5' },
    ]);
    expect(parseWindowsUninstallJson(json)).toHaveLength(1);
  });

  it('returns [] on empty or non-JSON output', () => {
    expect(parseWindowsUninstallJson('')).toEqual([]);
    expect(parseWindowsUninstallJson('   ')).toEqual([]);
    expect(parseWindowsUninstallJson('not json')).toEqual([]);
  });
});
