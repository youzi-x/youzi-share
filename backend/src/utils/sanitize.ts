import path from 'path';

/**
 * Sanitize original file name to prevent directory traversal and dangerous characters
 */
export function sanitizeFileName(name: string): string {
  if (!name) return 'unnamed_file';
  // Remove path separators and null bytes
  let cleanName = name.replace(/[/\\]/g, '_').replace(/\0/g, '');
  // Remove control chars
  cleanName = cleanName.replace(/[\x00-\x1f\x80-\x9f]/g, '');
  // Trim leading/trailing spaces and dots
  cleanName = cleanName.replace(/^[\.\s]+|[\.\s]+$/g, '');
  if (!cleanName) return 'unnamed_file';
  return cleanName;
}

/**
 * Check if the resolved target path is securely inside base directory
 */
export function isSafePath(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase);
}

/**
 * Extract clean extension from file name (lowercase, without leading dot)
 */
export function getFileExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ext.startsWith('.') ? ext.slice(1) : ext;
}
