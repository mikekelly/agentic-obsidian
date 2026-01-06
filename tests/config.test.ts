import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

// We'll test the config module by using a temporary config directory
const TEST_CONFIG_DIR = path.join(os.tmpdir(), 'agentic-obsidian-test-config');
const TEST_KB_DIR = path.join(os.tmpdir(), 'agentic-obsidian-test-kb');

describe('Config Module', () => {
  beforeEach(() => {
    // Clean up test directories
    if (fs.existsSync(TEST_CONFIG_DIR)) {
      fs.rmSync(TEST_CONFIG_DIR, { recursive: true });
    }
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
  });

  afterEach(() => {
    // Clean up after tests
    if (fs.existsSync(TEST_CONFIG_DIR)) {
      fs.rmSync(TEST_CONFIG_DIR, { recursive: true });
    }
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
  });

  it('should have default config values', async () => {
    // Import config module dynamically
    const { loadConfig } = await import('../src/server/config.js');
    const config = loadConfig();

    expect(config).toHaveProperty('port');
    expect(config).toHaveProperty('knowledgeBasesDir');
    expect(typeof config.port).toBe('number');
    expect(typeof config.knowledgeBasesDir).toBe('string');
  });

  it('should return default port of 3000', async () => {
    const { loadConfig } = await import('../src/server/config.js');
    const config = loadConfig();

    expect(config.port).toBe(3000);
  });
});

describe('Config Directory', () => {
  it('should ensure config directory exists', async () => {
    const { ensureConfigDir, getConfigPath } = await import('../src/server/config.js');

    ensureConfigDir();

    const configPath = getConfigPath();
    const configDir = path.dirname(configPath);
    expect(fs.existsSync(configDir)).toBe(true);
  });
});
