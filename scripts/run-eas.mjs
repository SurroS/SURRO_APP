#!/usr/bin/env node
// run-eas.mjs — cross-platform EAS runner
// - Loads EXPO_TOKEN from .env so local builds work without manual export
// - Supports ALL eas commands (not just build)
// - For `eas build` auto-sets APP_ENV based on --profile (staging vs production)

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const envPath = path.join(root, '.env');

// 1) Load EXPO_TOKEN from .env if not already in env
if (!process.env.EXPO_TOKEN) {
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const m = trimmed.match(/^EXPO_TOKEN\s*=\s*(.*)\s*$/);
      if (m) {
        let v = m[1].trim();
        // strip surrounding quotes if present
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1);
        }
        if (v) process.env.EXPO_TOKEN = v;
        break;
      }
    }
  } catch (_) {
    // .env missing is fine — EXPO_TOKEN may be set in shell/CI
  }
}

if (!process.env.EXPO_TOKEN) {
  console.error('[run-eas] EXPO_TOKEN not found. Set it in .env or env var.');
  process.exit(1);
}

// 2) Auto-set APP_ENV for build commands based on --profile
const args = process.argv.slice(2);
const isBuild = args.includes('build') || args[0] === 'build';

if (isBuild && !process.env.APP_ENV) {
  const profileIdx = args.indexOf('--profile');
  const profile = profileIdx !== -1 ? args[profileIdx + 1] : null;
  if (profile === 'staging') {
    process.env.APP_ENV = 'staging';
    process.env.EXPO_PUBLIC_APP_ENV = 'staging';
  } else if (profile === 'production') {
    process.env.APP_ENV = 'production';
    process.env.EXPO_PUBLIC_APP_ENV = 'production';
  } else if (profile === 'development') {
    process.env.APP_ENV = 'development';
    process.env.EXPO_PUBLIC_APP_ENV = 'development';
  }
  if (process.env.APP_ENV) {
    console.log(`[run-eas] Auto-set APP_ENV=${process.env.APP_ENV} from --profile ${profile}`);
  }
}

// 3) Pass through to eas (supports all commands)
console.log(`[run-eas] eas ${args.join(' ')}`);
const result = spawnSync('eas', args, {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
