/**
 * Vitest test setup
 */
import * as fs from 'fs';
import * as path from 'path';

// Manually parse .env.local (dotenv not installed)
const envLocalPath = path.resolve(process.cwd(), '.env.local');
try {
  const envContent = fs.readFileSync(envLocalPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      const value = valueParts.join('=').trim().replace(/^["']|["']$/g, '');
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = value;
      }
    }
  });
} catch (e) {
  console.warn('Could not load .env.local:', e);
}

// Set global test timeout to 300 seconds (5 minutes for Stage 2 API calls)
vi.setConfig({ testTimeout: 300000 });
