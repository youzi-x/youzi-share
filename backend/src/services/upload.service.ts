import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { pipeline } from 'stream/promises';
import { prisma } from './db.service.js';
import { config } from '../config/index.js';
import { sanitizeFileName, getFileExtension, isSafePath } from '../utils/sanitize.js';
import { calculateFileSha256 } from '../utils/crypto.js';
import { parseApkMetadata } from '../utils/apk.js';
import { SettingsService } from './settings.service.js';

export interface ChunkUploadParams {
  uploadId: string;
  chunkIndex: number;
  totalChunks: number;
  fileName: string;
  chunkBuffer: Buffer;
}

export interface MergeParams {
  uploadId: string;
  fileName: string;
  totalChunks: number;
  totalSize: number;
  expectedSha256?: string;
  folderId?: string | null;
}

export class UploadService {
  /**
   * Check if file extension is allowed by admin configuration
   */
  static async validateExtension(filename: string): Promise<string> {
    const ext = getFileExtension(filename);
    if (!ext) {
      throw new Error('不支持无扩展名的文件上传');
    }
    const settings = await SettingsService.getSettings();
    const allowed = settings.allowed_extensions
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!allowed.includes(ext)) {
      throw new Error(`不允许上传 .${ext} 类型的文件，请联系管理员`);
    }
    return ext;
  }

  /**
   * Save a single chunk
   */
  static async saveChunk(params: ChunkUploadParams): Promise<{ chunkIndex: number; received: boolean }> {
    const { uploadId, chunkIndex, fileName, chunkBuffer } = params;
    await this.validateExtension(fileName);

    // Temp chunk dir: data/temp/{uploadId}
    const chunkDir = path.resolve(config.tempDir, uploadId);
    if (!isSafePath(config.tempDir, chunkDir)) {
      throw new Error('非法上传路径');
    }

    if (!fs.existsSync(chunkDir)) {
      fs.mkdirSync(chunkDir, { recursive: true });
    }

    const chunkPath = path.resolve(chunkDir, `${chunkIndex}`);
    await fs.promises.writeFile(chunkPath, chunkBuffer);

    return { chunkIndex, received: true };
  }

  /**
   * Get list of already uploaded chunks for resume
   */
  static async getUploadedChunks(uploadId: string): Promise<number[]> {
    const chunkDir = path.resolve(config.tempDir, uploadId);
    if (!fs.existsSync(chunkDir)) {
      return [];
    }

    const files = await fs.promises.readdir(chunkDir);
    return files
      .map((f) => parseInt(f, 10))
      .filter((n) => !isNaN(n))
      .sort((a, b) => a - b);
  }

  /**
   * Merge uploaded chunks into final storage file
   */
  static async mergeChunks(params: MergeParams) {
    const { uploadId, fileName, totalChunks, totalSize, expectedSha256 } = params;
    const ext = await this.validateExtension(fileName);
    const cleanFileName = sanitizeFileName(fileName);

    const chunkDir = path.resolve(config.tempDir, uploadId);
    if (!fs.existsSync(chunkDir)) {
      throw new Error('分片目录不存在或已过期');
    }

    // Verify all chunks exist
    for (let i = 0; i < totalChunks; i++) {
      const chunkFile = path.resolve(chunkDir, `${i}`);
      if (!fs.existsSync(chunkFile)) {
        throw new Error(`缺少分片 #${i}，无法合并`);
      }
    }

    // Prepare date directory: data/files/YYYY/MM/DD/
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const relativeDateDir = path.join(year, month, day);
    const targetDir = path.resolve(config.filesDir, relativeDateDir);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const randomName = `${crypto.randomUUID()}.${ext}`;
    const targetFilePath = path.resolve(targetDir, randomName);

    // Stream merge and calculate SHA256 simultaneously
    const writeStream = fs.createWriteStream(targetFilePath);
    const hash = crypto.createHash('sha256');

    try {
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = path.resolve(chunkDir, `${i}`);
        const chunkBuffer = await fs.promises.readFile(chunkPath);
        hash.update(chunkBuffer);
        
        // Write to stream
        if (!writeStream.write(chunkBuffer)) {
          await new Promise<void>((resolve) => writeStream.once('drain', () => resolve()));
        }
      }
      writeStream.end();
      await new Promise<void>((resolve, reject) => {
        writeStream.on('finish', () => resolve());
        writeStream.on('error', (err) => reject(err));
      });
    } catch (err) {
      if (fs.existsSync(targetFilePath)) {
        await fs.promises.unlink(targetFilePath).catch(() => {});
      }
      throw new Error(`文件合并失败: ${(err as Error).message}`);
    }

    const calculatedSha256 = hash.digest('hex');

    // Verify file size
    const stat = await fs.promises.stat(targetFilePath);
    if (totalSize && BigInt(stat.size) !== BigInt(totalSize)) {
      await fs.promises.unlink(targetFilePath).catch(() => {});
      throw new Error(`文件大小校验不一致 (预期: ${totalSize}, 实际: ${stat.size})`);
    }

    if (expectedSha256 && expectedSha256.toLowerCase() !== calculatedSha256.toLowerCase()) {
      await fs.promises.unlink(targetFilePath).catch(() => {});
      throw new Error(`文件 SHA256 校验不匹配`);
    }

    // Clean up temporary chunks
    await fs.promises.rm(chunkDir, { recursive: true, force: true }).catch(() => {});

    // Parse APK if applicable
    let apkInfo: {
      isApk: boolean;
      packageName?: string;
      versionName?: string;
      versionCode?: string;
      minSdk?: string;
      targetSdk?: string;
    } = { isApk: false };

    if (ext === 'apk') {
      apkInfo = await parseApkMetadata(targetFilePath);
    }

    // Relative storage path for database
    const relativeStoragePath = path.join(relativeDateDir, randomName).replace(/\\/g, '/');

    // Save to DB
    const fileRecord = await prisma.file.create({
      data: {
        originalName: cleanFileName,
        storageName: randomName,
        storagePath: relativeStoragePath,
        mimeType: this.getMimeType(ext),
        extension: ext,
        size: BigInt(stat.size),
        sha256: calculatedSha256,
        isApk: apkInfo.isApk,
        apkPackageName: apkInfo.packageName,
        apkVersionName: apkInfo.versionName,
        apkVersionCode: apkInfo.versionCode,
        apkMinSdk: apkInfo.minSdk,
        apkTargetSdk: apkInfo.targetSdk,
        folderId: params.folderId || null
      }
    });

    return fileRecord;
  }

  /**
   * Direct single-file upload (for small files)
   */
  static async directUpload(fileName: string, fileBuffer: Buffer, folderId?: string | null) {
    const ext = await this.validateExtension(fileName);
    const cleanFileName = sanitizeFileName(fileName);

    const now = new Date();
    const year = now.getFullYear().toString();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const relativeDateDir = path.join(year, month, day);
    const targetDir = path.resolve(config.filesDir, relativeDateDir);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const randomName = `${crypto.randomUUID()}.${ext}`;
    const targetFilePath = path.resolve(targetDir, randomName);

    await fs.promises.writeFile(targetFilePath, fileBuffer);
    const sha256 = await calculateFileSha256(targetFilePath);
    const stat = await fs.promises.stat(targetFilePath);

    let apkInfo = { isApk: false } as any;
    if (ext === 'apk') {
      apkInfo = await parseApkMetadata(targetFilePath);
    }

    const relativeStoragePath = path.join(relativeDateDir, randomName).replace(/\\/g, '/');

    const fileRecord = await prisma.file.create({
      data: {
        originalName: cleanFileName,
        storageName: randomName,
        storagePath: relativeStoragePath,
        mimeType: this.getMimeType(ext),
        extension: ext,
        size: BigInt(stat.size),
        sha256,
        isApk: apkInfo.isApk,
        apkPackageName: apkInfo.packageName,
        apkVersionName: apkInfo.versionName,
        apkVersionCode: apkInfo.versionCode,
        apkMinSdk: apkInfo.minSdk,
        apkTargetSdk: apkInfo.targetSdk,
        folderId: folderId || null
      }
    });

    return fileRecord;
  }

  static getMimeType(ext: string): string {
    const map: Record<string, string> = {
      apk: 'application/vnd.android.package-archive',
      ipa: 'application/octet-stream',
      exe: 'application/x-msdownload',
      msi: 'application/x-msi',
      zip: 'application/zip',
      rar: 'application/x-rar-compressed',
      '7z': 'application/x-7z-compressed',
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      mp4: 'video/mp4',
      mp3: 'audio/mpeg',
      iso: 'application/x-iso9660-image'
    };
    return map[ext] || 'application/octet-stream';
  }
}
