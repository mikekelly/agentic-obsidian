import fs from 'fs';
import path from 'path';
import os from 'os';
import type { Config } from '../shared/types.js';

const CONFIG_DIR = path.join(os.homedir(), '.config', 'agentic-obsidian');
const CONFIG_FILE = path.join(CONFIG_DIR, 'configuration.json');
const DEFAULT_KB_DIR = path.join(os.homedir(), 'agentic-obsidian');

const DEFAULT_CONFIG: Config = {
  port: 3000,
  knowledgeBasesDir: DEFAULT_KB_DIR,
};

export function ensureConfigDir(): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function ensureKnowledgeBasesDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadConfig(): Config {
  ensureConfigDir();

  if (!fs.existsSync(CONFIG_FILE)) {
    // Write default config
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2));
    return DEFAULT_CONFIG;
  }

  try {
    const content = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(content) as Partial<Config>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
    };
  } catch {
    console.warn('Failed to parse config file, using defaults');
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: Config): void {
  ensureConfigDir();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function getConfigPath(): string {
  return CONFIG_FILE;
}

export function getKnowledgeBasesDir(): string {
  const config = loadConfig();
  return config.knowledgeBasesDir;
}
