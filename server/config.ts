import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 3001),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  shareDataDir: path.resolve(ROOT_DIR, process.env.SHARE_DATA_DIR || './server/data/shares'),
  browserExecutablePath: process.env.BROWSER_EXECUTABLE_PATH?.trim() || '',
};
