<template>
  <div class="download-page">
    <!-- WeChat In-App Browser Warning Banner -->
    <div v-if="isWeChat" class="wechat-banner">
      <div class="banner-content">
        <span class="banner-icon">⚠️</span>
        <div class="banner-text">
          <p class="banner-title">微信内可能无法直接下载文件或安装包</p>
          <p class="banner-sub">请点击右上角 <strong>「···」</strong>，选择 <strong>「在浏览器打开」</strong> 即可极速下载</p>
        </div>
      </div>
    </div>

    <!-- Header Navigation -->
    <header class="navbar">
      <div class="nav-container">
        <div class="brand">
          <img v-if="settingsStore.siteLogo" :src="settingsStore.siteLogo" alt="Logo" class="logo" />
          <span v-else class="brand-icon">☁️</span>
          <span class="brand-name">{{ settingsStore.siteName }}</span>
        </div>
      </div>
    </header>

    <!-- Main Container -->
    <main class="main-content">
      <!-- Loading State -->
      <div v-if="loading" class="card loading-card">
        <el-skeleton :rows="6" animated />
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="card error-card">
        <div class="error-icon">🚫</div>
        <h3 class="error-title">{{ error }}</h3>
        <p class="error-desc">请确认分享链接是否有效，或联系分享者获取最新链接。</p>
      </div>

      <!-- FOLDER SHARE VIEW -->
      <div v-else-if="share && share.type === 'folder'" class="card folder-card">
        <div class="folder-header">
          <div class="folder-title-row">
            <span class="folder-hero-icon">📁</span>
            <div class="folder-info">
              <h1 class="folder-title">{{ share.folder.name }}</h1>
              <p class="folder-meta">
                <span>共 {{ share.folder.totalFiles }} 个文件</span>
                <span class="dot-sep">·</span>
                <span>总大小 {{ formatBytes(share.folder.totalSize) }}</span>
                <span class="dot-sep">·</span>
                <span>{{ formatDate(share.folder.createdAt) }}</span>
              </p>
            </div>
          </div>
          <el-tag type="warning" size="large" effect="plain" round>📂 文件夹分享</el-tag>
        </div>

        <!-- Folder Files Listing -->
        <div class="folder-files-container">
          <div v-if="share.files.length === 0" class="empty-folder-tip">
            <span>该文件夹内暂无文件</span>
          </div>

          <div
            v-for="file in share.files"
            :key="file.id"
            class="folder-file-item"
          >
            <div class="file-item-left">
              <span class="file-item-icon">{{ getFileEmoji(file.extension) }}</span>
              <div class="file-item-details">
                <span class="file-item-name" :title="file.originalName">{{ file.originalName }}</span>
                <div class="file-item-sub">
                  <span class="file-item-size">{{ formatBytes(file.size) }}</span>
                  <!-- APK Tag -->
                  <template v-if="file.isApk && file.apkPackageName">
                    <span class="dot-sep">·</span>
                    <span class="apk-tag pkg">{{ file.apkPackageName }}</span>
                    <span v-if="file.apkVersionName" class="apk-tag ver">v{{ file.apkVersionName }}</span>
                  </template>
                </div>
              </div>
            </div>

            <div class="file-item-right">
              <button
                class="item-download-btn"
                :class="{ 'btn-apk-item': file.isApk }"
                @click="handleFolderFileDownload(file.id)"
              >
                <span>⬇️ {{ file.isApk ? '下载 APK' : '下载' }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- QR Code & Link Share Section -->
        <div class="share-info-footer">
          <div class="qr-box">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="二维码" class="qr-img" />
            <p class="qr-tip">手机扫码极速下载</p>
          </div>
          <div class="footer-links">
            <el-button class="copy-link-btn" size="small" plain @click="copyCurrentLink">
              🔗 复制分享链接
            </el-button>
            <span v-if="share.expireAt" class="expire-tip">
              ⏳ 有效期至：{{ formatDate(share.expireAt) }}
            </span>
            <span v-else class="expire-tip text-green">
              ✨ 永久有效
            </span>
          </div>
        </div>
      </div>

      <!-- SINGLE FILE SHARE VIEW -->
      <div v-else-if="share && share.type === 'file'" class="card download-card">
        <!-- APK / Normal File Header Badge -->
        <div class="card-badge">
          <span v-if="share.file.isApk" class="badge apk-badge">🤖 Android 应用安装包</span>
          <span v-else class="badge general-badge">📄 {{ share.file.extension.toUpperCase() }} 文件</span>
        </div>

        <!-- File Main Details -->
        <div class="file-header">
          <div class="file-icon-box">
            <span class="file-emoji">{{ getFileEmoji(share.file.extension) }}</span>
          </div>
          <div class="file-main-info">
            <h1 class="file-title" :title="share.file.originalName">{{ share.file.originalName }}</h1>
            <div class="file-sub-info">
              <span class="file-size-tag">{{ formatBytes(share.file.size) }}</span>
              <span class="upload-time">{{ formatDate(share.file.createdAt) }}</span>
            </div>
          </div>
        </div>

        <!-- APK Metadata Card (Only for APK) -->
        <div v-if="share.file.isApk && share.file.apkPackageName" class="apk-info-box">
          <div class="apk-info-grid">
            <div class="info-row">
              <span class="label">应用包名：</span>
              <span class="value font-mono">{{ share.file.apkPackageName }}</span>
            </div>
            <div v-if="share.file.apkVersionName" class="info-row">
              <span class="label">版本信息：</span>
              <span class="value">v{{ share.file.apkVersionName }} (Build {{ share.file.apkVersionCode || '1' }})</span>
            </div>
            <div v-if="share.file.apkMinSdk" class="info-row">
              <span class="label">系统要求：</span>
              <span class="value">Android {{ share.file.apkMinSdk }}+ (Target {{ share.file.apkTargetSdk || '-' }})</span>
            </div>
          </div>
        </div>

        <!-- Security & Checksum Area -->
        <div class="security-box" @click="copyText(share.file.sha256, 'SHA256 校验码已复制')">
          <div class="hash-label">SHA256 校验码 (点击复制)</div>
          <div class="hash-value">{{ share.file.sha256 }}</div>
        </div>

        <!-- Download Buttons -->
        <div class="action-area">
          <button
            class="download-btn"
            :class="{ 'btn-apk': share.file.isApk }"
            @click="handleSingleDownloadClick"
          >
            <span class="btn-icon">⬇️</span>
            <span>{{ share.file.isApk ? '立即下载 APK' : '立即极速下载' }}</span>
          </button>
        </div>

        <!-- QR Code & Link Share Section -->
        <div class="share-info-footer">
          <div class="qr-box">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="二维码" class="qr-img" />
            <p class="qr-tip">手机扫码极速下载</p>
          </div>
          <div class="footer-links">
            <el-button class="copy-link-btn" size="small" plain @click="copyCurrentLink">
              🔗 复制分享链接
            </el-button>
            <span v-if="share.expireAt" class="expire-tip">
              ⏳ 有效期至：{{ formatDate(share.expireAt) }}
            </span>
            <span v-else class="expire-tip text-green">
              ✨ 永久有效
            </span>
          </div>
        </div>
      </div>
    </main>

    <!-- Password Modal -->
    <el-dialog
      v-model="passwordDialogVisible"
      title="🔒 提取分享资源"
      width="90%"
      max-width="400px"
      :close-on-click-modal="false"
      :show-close="false"
      center
    >
      <p class="dialog-desc">此分享已被设置提取密码，请输入密码后继续：</p>
      <el-input
        v-model="inputPassword"
        type="password"
        placeholder="请输入提取密码"
        show-password
        @keyup.enter="confirmPassword"
      />
      <template #footer>
        <el-button type="primary" :loading="verifying" style="width: 100%" @click="confirmPassword">
          验证密码
        </el-button>
      </template>
    </el-dialog>

    <!-- Footer -->
    <footer class="footer">
      <p>© {{ new Date().getFullYear() }} {{ settingsStore.siteName }} · 安全高速文件托管分发平台</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import QRCode from 'qrcode';
import { shareApi } from '@/api/modules';
import { formatBytes, formatDate } from '@/utils/format';
import { copyText } from '@/utils/clipboard';
import { useSettingsStore } from '@/stores';

const route = useRoute();
const settingsStore = useSettingsStore();
const shareCode = route.params.shareCode as string;

const loading = ref(true);
const error = ref('');
const share = ref<any>(null);
const qrDataUrl = ref('');

const passwordDialogVisible = ref(false);
const inputPassword = ref('');
const verifiedPassword = ref('');
const pendingDownloadFileId = ref<string | undefined>(undefined);
const verifying = ref(false);

const isWeChat = /MicroMessenger/i.test(navigator.userAgent);

onMounted(async () => {
  await settingsStore.fetchPublicSettings();
  await fetchShare();
});

async function fetchShare() {
  loading.value = true;
  error.value = '';
  try {
    const res: any = await shareApi.getPublicShare(shareCode);
    share.value = res;

    // Check if password required
    if (res.hasPassword && !verifiedPassword.value) {
      passwordDialogVisible.value = true;
    }

    // Generate QR code data URL
    qrDataUrl.value = await QRCode.toDataURL(window.location.href, {
      width: 160,
      margin: 1,
      color: {
        dark: '#1e293b',
        light: '#ffffff'
      }
    });
  } catch (err: any) {
    error.value = err.message || '获取分享信息失败';
  } finally {
    loading.value = false;
  }
}

function handleSingleDownloadClick() {
  if (share.value?.hasPassword && !verifiedPassword.value) {
    pendingDownloadFileId.value = undefined;
    passwordDialogVisible.value = true;
  } else {
    triggerDownload(verifiedPassword.value);
  }
}

function handleFolderFileDownload(fileId: string) {
  if (share.value?.hasPassword && !verifiedPassword.value) {
    pendingDownloadFileId.value = fileId;
    passwordDialogVisible.value = true;
  } else {
    triggerDownload(verifiedPassword.value, fileId);
  }
}

async function confirmPassword() {
  if (!inputPassword.value) {
    ElMessage.warning('请输入提取密码');
    return;
  }
  verifying.value = true;
  try {
    await shareApi.verifyPassword(shareCode, inputPassword.value);
    verifiedPassword.value = inputPassword.value;
    passwordDialogVisible.value = false;
    ElMessage.success('密码验证成功');

    if (share.value?.type === 'file') {
      triggerDownload(verifiedPassword.value);
    } else if (pendingDownloadFileId.value) {
      triggerDownload(verifiedPassword.value, pendingDownloadFileId.value);
      pendingDownloadFileId.value = undefined;
    }
  } catch (err: any) {
    ElMessage.error(err.message || '提取密码错误');
  } finally {
    verifying.value = false;
  }
}

function triggerDownload(pwd?: string, fileId?: string) {
  const downloadUrl = shareApi.getDownloadUrl(shareCode, pwd, fileId);
  window.location.href = downloadUrl;
}

function copyCurrentLink() {
  copyText(window.location.href, '分享链接已复制到剪贴板');
}

function getFileEmoji(ext: string): string {
  const map: Record<string, string> = {
    apk: '📱',
    zip: '📦', rar: '📦', '7z': '📦', tar: '📦', gz: '📦',
    exe: '💻', msi: '💻', dmg: '💻',
    pdf: '📄', doc: '📄', docx: '📄',
    jpg: '🖼️', png: '🖼️', gif: '🖼️', webp: '🖼️',
    mp4: '🎬', mp3: '🎵'
  };
  return map[ext?.toLowerCase()] || '📁';
}
</script>

<style scoped>
.download-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%);
}

.wechat-banner {
  background: #fef3c7;
  border-bottom: 1px solid #fde68a;
  padding: 12px 20px;
}

.banner-content {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
}

.banner-icon {
  font-size: 24px;
}

.banner-title {
  font-weight: 600;
  color: #92400e;
  margin: 0 0 2px 0;
  font-size: 14px;
}

.banner-sub {
  color: #b45309;
  margin: 0;
  font-size: 12px;
}

.navbar {
  padding: 20px 0;
}

.nav-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 0 20px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-icon {
  font-size: 24px;
}

.logo {
  height: 28px;
  object-fit: contain;
}

.brand-name {
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
}

.main-content {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
}

.card {
  width: 100%;
  max-width: 620px;
  background: #ffffff;
  border-radius: 20px;
  box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.07);
  padding: 36px;
  box-sizing: border-box;
  position: relative;
}

/* Folder Card Styles */
.folder-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid #f1f5f9;
}

.folder-title-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.folder-hero-icon {
  font-size: 38px;
}

.folder-title {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 6px 0;
}

.folder-meta {
  font-size: 13px;
  color: #64748b;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot-sep {
  color: #cbd5e1;
}

.folder-files-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 24px 0;
  max-height: 420px;
  overflow-y: auto;
  padding-right: 4px;
}

.empty-folder-tip {
  text-align: center;
  padding: 30px 0;
  color: #94a3b8;
  font-size: 14px;
}

.folder-file-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  background: #f8fafc;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  transition: all 0.2s ease;
}

.folder-file-item:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}

.file-item-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.file-item-icon {
  font-size: 24px;
}

.file-item-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.file-item-name {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
  word-break: break-all;
}

.file-item-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}

.apk-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
}

.apk-tag.pkg {
  background: #e2e8f0;
  color: #475569;
}

.apk-tag.ver {
  background: #ecfdf5;
  color: #059669;
  font-weight: 600;
}

.item-download-btn {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s;
}

.item-download-btn:hover {
  background: #1d4ed8;
}

.btn-apk-item {
  background: #059669;
}

.btn-apk-item:hover {
  background: #047857;
}

/* Single File Card Styles */
.card-badge {
  position: absolute;
  top: 0;
  right: 36px;
  transform: translateY(-50%);
}

.badge {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05);
}

.badge.apk-badge {
  background: #059669;
  color: #ffffff;
}

.badge.general-badge {
  background: #2563eb;
  color: #ffffff;
}

.file-header {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 24px;
}

.file-icon-box {
  width: 68px;
  height: 68px;
  border-radius: 16px;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.file-emoji {
  font-size: 36px;
}

.file-main-info {
  flex: 1;
  min-width: 0;
}

.file-title {
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 6px 0;
  word-break: break-all;
}

.file-sub-info {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: #64748b;
}

.file-size-tag {
  font-weight: 600;
  background: #f1f5f9;
  padding: 2px 8px;
  border-radius: 6px;
  color: #334155;
}

.apk-info-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
}

.apk-info-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}

.info-row {
  display: flex;
  gap: 8px;
}

.info-row .label {
  color: #64748b;
  min-width: 70px;
}

.info-row .value {
  color: #1e293b;
  font-weight: 500;
  word-break: break-all;
}

.security-box {
  background: #f8fafc;
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 24px;
  cursor: pointer;
  border: 1px dashed #cbd5e1;
  transition: all 0.2s ease;
}

.security-box:hover {
  background: #eff6ff;
  border-color: #93c5fd;
}

.hash-label {
  font-size: 11px;
  color: #64748b;
  margin-bottom: 4px;
}

.hash-value {
  font-size: 11px;
  font-family: monospace;
  color: #334155;
  word-break: break-all;
}

.action-area {
  margin-bottom: 28px;
}

.download-btn {
  width: 100%;
  padding: 16px;
  border-radius: 12px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  box-shadow: 0 10px 20px -5px rgba(37, 99, 235, 0.4);
  transition: all 0.2s ease;
}

.download-btn:hover {
  background: #1d4ed8;
  transform: translateY(-2px);
  box-shadow: 0 14px 24px -5px rgba(37, 99, 235, 0.5);
}

.download-btn.btn-apk {
  background: #059669;
  box-shadow: 0 10px 20px -5px rgba(5, 150, 105, 0.4);
}

.download-btn.btn-apk:hover {
  background: #047857;
  box-shadow: 0 14px 24px -5px rgba(5, 150, 105, 0.5);
}

.share-info-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid #f1f5f9;
  padding-top: 20px;
}

.qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.qr-img {
  width: 90px;
  height: 90px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  display: block;
}

.qr-tip {
  font-size: 11px;
  color: #94a3b8;
  margin: 4px 0 0 0;
}

.footer-links {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.expire-tip {
  font-size: 12px;
  color: #64748b;
}

.text-green {
  color: #10b981;
}

.error-card {
  text-align: center;
  padding: 48px 36px;
}

.error-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.error-title {
  font-size: 20px;
  color: #ef4444;
  margin: 0 0 8px 0;
}

.error-desc {
  color: #64748b;
  font-size: 14px;
}

.footer {
  text-align: center;
  padding: 16px;
  font-size: 13px;
  color: #94a3b8;
}

@media (max-width: 640px) {
  .card {
    padding: 24px 18px;
  }
  .share-info-footer {
    flex-direction: column;
    gap: 16px;
  }
  .footer-links {
    align-items: center;
  }
}
</style>
