import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const ROOT_DIR = process.env.ROOT_DIR || path.resolve(process.cwd(), '..');
const DATA_DIR = process.env.DATA_DIR || path.resolve(ROOT_DIR, 'data');
const FILES_DIR = path.resolve(DATA_DIR, 'files');
const TEMP_DIR = path.resolve(DATA_DIR, 'temp');

// Ensure necessary directories exist
[DATA_DIR, FILES_DIR, TEMP_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'youzi-super-secret-key-change-in-production',
  dataDir: DATA_DIR,
  filesDir: FILES_DIR,
  tempDir: TEMP_DIR,
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123456',
  defaultChunkSize: 10 * 1024 * 1024, // 10MB
  appEnv: process.env.NODE_ENV || 'development'
};
