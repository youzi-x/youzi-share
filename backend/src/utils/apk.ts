export interface ApkInfo {
  isApk: boolean;
  packageName?: string;
  versionName?: string;
  versionCode?: string;
  minSdk?: string;
  targetSdk?: string;
}

/**
 * Parse APK metadata safely. If parsing fails, returns isApk: true without throwing.
 */
export async function parseApkMetadata(filePath: string): Promise<ApkInfo> {
  try {
    // Dynamic import to avoid crash if module has issues
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const AppInfoParser = require('app-info-parser');
    const parser = new AppInfoParser(filePath);
    const result = await parser.parse();

    if (result) {
      return {
        isApk: true,
        packageName: result.package || result.packageName || undefined,
        versionName: result.versionName || undefined,
        versionCode: result.versionCode ? String(result.versionCode) : undefined,
        minSdk: result.usesSdk?.minSdkVersion ? String(result.usesSdk.minSdkVersion) : undefined,
        targetSdk: result.usesSdk?.targetSdkVersion ? String(result.usesSdk.targetSdkVersion) : undefined
      };
    }
  } catch (err) {
    console.warn('[APK Parser] Failed to parse APK metadata:', (err as Error).message);
  }

  return {
    isApk: true
  };
}
