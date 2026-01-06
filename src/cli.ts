#!/usr/bin/env node

import { startServer } from './server/index.js';
import { loadConfig, getConfigPath } from './server/config.js';

const args = process.argv.slice(2);

// Parse arguments
let port: number | undefined;

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--port' || arg === '-p') {
    port = parseInt(args[++i], 10);
  } else if (arg === '--help' || arg === '-h') {
    console.log(`
Agentic Obsidian - AI-powered knowledge base collaboration

Usage: npx agentic-obsidian [options]

Options:
  -p, --port <number>  Port to run the server on (default: 3000)
  -h, --help           Show this help message
  --config             Show configuration file path

Environment Variables:
  ANTHROPIC_API_KEY    Your Anthropic API key for the AI agent

Configuration:
  Config file: ${getConfigPath()}
`);
    process.exit(0);
  } else if (arg === '--config') {
    const config = loadConfig();
    console.log('Configuration file:', getConfigPath());
    console.log('Current config:', JSON.stringify(config, null, 2));
    process.exit(0);
  }
}

// Start the server
startServer(port);
