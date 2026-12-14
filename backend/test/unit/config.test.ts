import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';

describe('configuration', () => {
  it('has working defaults for development', () => {
    expect(loadConfig({})).toMatchObject({ port: 4000, isProduction: false });
  });

  it('refuses to start in production without its own database and secret', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL.*\n.*JWT_SECRET/);
  });

  it('treats a blank value as missing', () => {
    expect(() =>
      loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://db', JWT_SECRET: '' }),
    ).toThrow(/JWT_SECRET: is required in production/);
  });

  it('rejects an unknown time zone', () => {
    expect(() => loadConfig({ PLANT_TIMEZONE: 'Mars/Base' })).toThrow(/PLANT_TIMEZONE/);
  });
});
