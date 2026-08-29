<template>
  <div class="files-view">
    <div class="view-header">
      <div class="header-left">
        <h2>📁 文件与文件夹管理</h2>
        <p class="subtitle">支持多层级目录组织、大文件无上限极速分片上传与文件夹一键固定分享</p>
      </div>
      <div class="header-right">
        <el-button type="success" size="large" plain @click="openCreateFolderDialog">
          ➕ 新建文件夹
        </el-button>
        <el-button type="primary" size="large" @click="triggerUpload">
          <el-icon><Upload /></el-icon>
          <span>上传文件到此目录</span>
        </el-button>
        <input
          ref="fileInputRef"
          type="file"
          multiple
          style="display: none"
          @change="handleFileSelected"
        />
      </div>
    </div>

    <!-- Breadcrumbs Navigation -->
    <div class="breadcrumb-container">
      <div class="breadcrumb-nav">
        <span
          v-for="(crumb, idx) in breadcrumbs"
          :key="crumb.id || 'root'"
          class="crumb-item"
          :class="{ 'crumb-active': idx === breadcrumbs.length - 1 }"
          @click="navigateBreadcrumb(crumb.id)"
        >
          <span v-if="idx === 0">📁 全部文件</span>
          <span v-else>{{ crumb.name }}</span>
          <span v-if="idx < breadcrumbs.length - 1" class="crumb-separator">/</span>
        </span>
      </div>

      <div class="search-bar">
        <el-input
          v-model="filters.keyword"
          placeholder="搜索文件名或文件夹..."
          clearable
          style="width: 260px"
          @clear="fetchContents"
          @keyup.enter="fetchContents"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-button type="primary" plain @click="fetchContents">
          <el-icon><Search /></el-icon>
          <span>搜索</span>
        </el-button>
        <el-button @click="handleReset">
          <el-icon><Refresh /></el-icon>
          <span>刷新</span>
        </el-button>
      </div>
    </div>

    <!-- Active Uploading Float Bar -->
    <el-card v-if="currentUpload" class="upload-progress-card" shadow="hover">
      <div class="upload-card-content">
        <div class="upload-meta">
          <span class="file-name">📤 正在上传：<strong>{{ currentUpload.file.name }}</strong></span>
          <span class="file-size">({{ formatBytes(currentUpload.file.size) }})</span>
          <span class="status-msg">{{ currentUpload.message }}</span>
        </div>
        <div class="upload-bar">
          <el-progress
            :percentage="currentUpload.progress"
            :status="currentUpload.status === 'error' ? 'exception' : (currentUpload.status === 'completed' ? 'success' : '')"
            :stroke-width="14"
            striped
            striped-flow
          />
        </div>
        <div class="upload-action">
          <el-button
            v-if="currentUpload.status === 'uploading'"
            size="small"
            type="danger"
            plain
            @click="cancelCurrentUpload"
          >
            取消上传
          </el-button>
          <el-button
            v-else-if="currentUpload.status === 'completed'"
            size="small"
            type="success"
            plain
            @click="currentUpload = null"
          >
            关闭提示
          </el-button>
        </div>
      </div>
    </el-card>

    <!-- Content Table (Folders + Files) -->
    <el-card class="table-card" shadow="never">
      <el-table
        v-loading="loading"
        :data="combinedList"
        row-key="uniqueKey"
        stripe
        style="width: 100%"
        empty-text="当前文件夹暂无内容，点击右上角上传或新建文件夹"
      >
        <el-table-column label="名称" min-width="260">
          <template #default="{ row }">
            <div class="name-col-cell">
              <span class="item-icon">{{ row.isFolder ? '📁' : getFileEmoji(row.extension) }}</span>
              <div class="name-info">
                <span
                  v-if="row.isFolder"
                  class="folder-name-link"
                  @click="enterFolder(row.id)"
                >
                  {{ row.name }}
                </span>
                <span v-else class="file-name-text" :title="row.originalName">
                  {{ row.originalName }}
                </span>

                <!-- APK Badges -->
                <div v-if="row.isApk && row.apkPackageName" class="apk-inline-meta">
                  <span class="apk-badge pkg">{{ row.apkPackageName }}</span>
                  <span v-if="row.apkVersionName" class="apk-badge ver">v{{ row.apkVersionName }}</span>
                </div>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="类型" width="110">
          <template #default="{ row }">
            <el-tag v-if="row.isFolder" type="warning" size="small">文件夹</el-tag>
            <el-tag v-else-if="row.isApk" type="success" size="small">APK 应用</el-tag>
            <el-tag v-else type="info" size="small">.{{ row.extension }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="大小 / 包含项" width="130">
          <template #default="{ row }">
            <span v-if="row.isFolder" class="folder-items-count">
              {{ row.fileCount }} 文件
            </span>
            <span v-else class="file-size-text">
              {{ formatBytes(row.size) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="SHA256" width="130">
          <template #default="{ row }">
            <template v-if="!row.isFolder">
              <el-tooltip :content="row.sha256" placement="top">
                <span class="sha-preview font-mono" @click="copyText(row.sha256, 'SHA256 校验码已复制')">
                  {{ row.sha256.slice(0, 8) }}...
                </span>
              </el-tooltip>
            </template>
            <span v-else class="text-gray-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="下载量" width="80" align="center">
          <template #default="{ row }">
            <span v-if="!row.isFolder">{{ row.totalDownloads }}</span>
            <span v-else class="text-gray-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">
            {{ formatDate(row.createdAt) }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="260" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <!-- Share Button -->
              <el-button
                size="small"
                :type="row.shares && row.shares.length > 0 ? 'success' : 'primary'"
                plain
                @click="openShareDialog(row)"
              >
                {{ row.shares && row.shares.length > 0 ? '分享链接' : '生成分享' }}
              </el-button>

              <!-- Quick Copy Share Link -->
              <el-button
                v-if="row.shares && row.shares.length > 0"
                size="small"
                plain
                @click="copyDirectShare(row.shares[0].shareCode)"
              >
                复制
              </el-button>

              <!-- Folder-specific actions -->
              <template v-if="row.isFolder">
                <el-button size="small" plain @click="openRenameFolderDialog(row)">
                  重命名
                </el-button>
                <el-button size="small" type="danger" plain @click="handleDeleteFolder(row)">
                  删除
                </el-button>
              </template>

              <!-- File-specific actions -->
              <template v-else>
                <el-button size="small" plain @click="openMoveDialog(row)">
                  移动
                </el-button>
                <el-button size="small" type="danger" plain @click="handleDeleteFile(row)">
                  删除
                </el-button>
              </template>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- Create Folder Modal -->
    <el-dialog v-model="folderDialogVisible" :title="folderForm.id ? '✏️ 重命名文件夹' : '📁 新建文件夹'" width="420px">
      <el-form label-position="top">
        <el-form-item label="文件夹名称" required>
          <el-input
            v-model="folderForm.name"
            placeholder="例如：APK应用发布、系统镜像、日常工具"
            maxlength="60"
            show-word-limit
            @keyup.enter="handleSaveFolder"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="folderDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="folderSaving" @click="handleSaveFolder">
          确定
        </el-button>
      </template>
    </el-dialog>

    <!-- Move File Modal -->
    <el-dialog v-model="moveDialogVisible" title="📂 移动文件到文件夹" width="450px">
      <p style="margin-bottom: 12px; color: #64748b">选择要将「{{ moveTargetFile?.originalName }}」移动到的目标文件夹：</p>
      <el-select v-model="targetMoveFolderId" placeholder="选择目标文件夹" style="width: 100%">
        <el-option :value="null" label="📁 全部文件 (根目录)" />
        <el-option
          v-for="f in allFoldersList"
          :key="f.id"
          :value="f.id"
          :label="'📁 ' + f.name"
        />
      </el-select>
      <template #footer>
        <el-button @click="moveDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="moving" @click="confirmMoveFile">
          确认移动
        </el-button>
      </template>
    </el-dialog>

    <!-- Share Configuration Modal (Supports both File and Folder) -->
    <el-dialog
      v-model="shareDialogVisible"
      :title="selectedShareTarget?.shares?.length ? '🔗 查看 / 修改分享设置 (链接固定)' : '🔗 生成分享链接'"
      width="480px"
    >
      <el-alert
        v-if="selectedShareTarget?.shares?.length"
        title="该目标已存在固定分享码，修改设置不会改变分享链接地址。"
        type="info"
        :closable="false"
        style="margin-bottom: 16px"
      />

      <el-form :model="shareForm" label-position="top">
        <el-form-item label="分享有效期">
          <el-select v-model="shareForm.expireDays" style="width: 100%">
            <el-option :value="0" label="永久有效" />
            <el-option :value="1" label="1 天" />
            <el-option :value="3" label="3 天" />
            <el-option :value="7" label="7 天" />
            <el-option :value="30" label="30 天" />
          </el-select>
        </el-form-item>

        <el-form-item label="提取密码 (留空为公开分享)">
          <el-input v-model="shareForm.password" placeholder="如 123456 或提取码" clearable />
        </el-form-item>

        <el-form-item label="最大允许下载次数 (0 表示不限次数)">
          <el-input-number v-model="shareForm.maxDownloads" :min="0" :max="999999" style="width: 100%" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="shareDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="shareCreating" @click="handleCreateShare">
          确认生成
        </el-button>
      </template>
    </el-dialog>

    <!-- Share Result Modal -->
    <el-dialog v-model="shareResultVisible" title="🎉 分享链接已就绪" width="500px" center>
      <div class="share-result-body">
        <div class="result-url-box">
          <el-input :model-value="generatedShareUrl" readonly size="large">
            <template #append>
              <el-button @click="copyText(generatedShareUrl, '链接已复制')">复制链接</el-button>
            </template>
          </el-input>
        </div>

        <div class="result-qr-box">
          <img v-if="resultQrDataUrl" :src="resultQrDataUrl" alt="二维码" class="qr-img-modal" />
          <p class="qr-label">手机扫码即可直接访问下载</p>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, Refresh, Upload } from '@element-plus/icons-vue';
import QRCode from 'qrcode';
import { folderApi, fileApi, uploadApi, shareApi } from '@/api/modules';
import { formatBytes, formatDate } from '@/utils/format';
import { copyText } from '@/utils/clipboard';

const loading = ref(false);
const currentFolderId = ref<string | null>(null);
const breadcrumbs = ref<{ id: string | null; name: string }[]>([]);
const folderList = ref<any[]>([]);
const fileList = ref<any[]>([]);

const filters = reactive({
  keyword: ''
});

// Upload state
const fileInputRef = ref<HTMLInputElement | null>(null);
const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB
let abortUpload = false;

interface UploadTask {
  file: File;
  progress: number;
  status: 'idle' | 'uploading' | 'merging' | 'completed' | 'error';
  message: string;
  totalChunks: number;
  completedChunks: number;
}
const currentUpload = ref<UploadTask | null>(null);

// Folder Modal state
const folderDialogVisible = ref(false);
const folderSaving = ref(false);
const folderForm = reactive({
  id: '',
  name: ''
});

// Move File Modal state
const moveDialogVisible = ref(false);
const moveTargetFile = ref<any>(null);
const targetMoveFolderId = ref<string | null>(null);
const allFoldersList = ref<any[]>([]);
const moving = ref(false);

// Share Modal state
const shareDialogVisible = ref(false);
const selectedShareTarget = ref<any>(null);
const shareCreating = ref(false);
const shareForm = reactive({
  expireDays: 0,
  password: '',
  maxDownloads: 0
});

// Share Result Modal
const shareResultVisible = ref(false);
const generatedShareUrl = ref('');
const resultQrDataUrl = ref('');

// Combined folders + files list for single unified table
const combinedList = computed(() => {
  const folders = folderList.value.map((f) => ({
    ...f,
    isFolder: true,
    uniqueKey: 'folder_' + f.id
  }));

  const files = fileList.value.map((f) => ({
    ...f,
    isFolder: false,
    uniqueKey: 'file_' + f.id
  }));

  return [...folders, ...files];
});

onMounted(() => {
  fetchContents();
});

async function fetchContents() {
  loading.value = true;
  try {
    const res: any = await folderApi.getFolderContents({
      folderId: currentFolderId.value,
      keyword: filters.keyword
    });

    breadcrumbs.value = res.breadcrumbs || [{ id: null, name: '全部文件' }];
    folderList.value = res.folders || [];
    fileList.value = res.files || [];
  } catch (err: any) {
    ElMessage.error(err.message || '获取内容失败');
  } finally {
    loading.value = false;
  }
}

function enterFolder(folderId: string) {
  currentFolderId.value = folderId;
  filters.keyword = '';
  fetchContents();
}

function navigateBreadcrumb(folderId: string | null) {
  currentFolderId.value = folderId;
  filters.keyword = '';
  fetchContents();
}

function handleReset() {
  filters.keyword = '';
  fetchContents();
}

// Folder Create / Rename / Delete
function openCreateFolderDialog() {
  folderForm.id = '';
  folderForm.name = '';
  folderDialogVisible.value = true;
}

function openRenameFolderDialog(folder: any) {
  folderForm.id = folder.id;
  folderForm.name = folder.name;
  folderDialogVisible.value = true;
}

async function handleSaveFolder() {
  if (!folderForm.name.trim()) {
    ElMessage.warning('请输入文件夹名称');
    return;
  }

  folderSaving.value = true;
  try {
    if (folderForm.id) {
      await folderApi.renameFolder(folderForm.id, folderForm.name);
      ElMessage.success('文件夹重命名成功');
    } else {
      await folderApi.createFolder(folderForm.name, currentFolderId.value);
      ElMessage.success('文件夹创建成功');
    }
    folderDialogVisible.value = false;
    fetchContents();
  } catch (err: any) {
    ElMessage.error(err.message || '保存文件夹失败');
  } finally {
    folderSaving.value = false;
  }
}

async function handleDeleteFolder(folder: any) {
  try {
    await ElMessageBox.confirm(`确定要彻底删除文件夹「${folder.name}」及其内部所有文件与分享吗？该操作不可恢复！`, '危险操作', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    });

    await folderApi.deleteFolder(folder.id);
    ElMessage.success('文件夹已删除');
    fetchContents();
  } catch {
    // cancelled
  }
}

// Move Files
async function openMoveDialog(file: any) {
  moveTargetFile.value = file;
  targetMoveFolderId.value = file.folderId || null;
  try {
    const res: any = await folderApi.getFoldersTree();
    allFoldersList.value = res.list || [];
  } catch {
    allFoldersList.value = [];
  }
  moveDialogVisible.value = true;
}

async function confirmMoveFile() {
  if (!moveTargetFile.value) return;
  moving.value = true;
  try {
    await folderApi.moveFiles([moveTargetFile.value.id], targetMoveFolderId.value);
    ElMessage.success('文件移动成功');
    moveDialogVisible.value = false;
    fetchContents();
  } catch (err: any) {
    ElMessage.error(err.message || '移动文件失败');
  } finally {
    moving.value = false;
  }
}

// Uploads
function triggerUpload() {
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
    fileInputRef.value.click();
  }
}

async function handleFileSelected(e: Event) {
  const target = e.target as HTMLInputElement;
  if (!target.files || target.files.length === 0) return;

  const files = Array.from(target.files);
  for (const file of files) {
    await uploadSingleFile(file);
  }
}

async function uploadSingleFile(file: File) {
  abortUpload = false;
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  currentUpload.value = {
    file,
    progress: 0,
    status: 'uploading',
    message: '正在准备分片上传...',
    totalChunks,
    completedChunks: 0
  };

  try {
    for (let i = 0; i < totalChunks; i++) {
      if (abortUpload) {
        throw new Error('上传已取消');
      }

      currentUpload.value.message = `正在上传分片 #${i + 1} / ${totalChunks}...`;

      const start = i * CHUNK_SIZE;
      const end = Math.min(file.size, start + CHUNK_SIZE);
      const chunkBlob = file.slice(start, end);

      const formData = new FormData();
      formData.append('uploadId', uploadId);
      formData.append('chunkIndex', String(i));
      formData.append('totalChunks', String(totalChunks));
      formData.append('fileName', file.name);
      formData.append('file', chunkBlob, file.name);

      await uploadApi.uploadChunk(formData);

      currentUpload.value.completedChunks = i + 1;
      currentUpload.value.progress = Math.round(((i + 1) / totalChunks) * 90);
    }

    currentUpload.value.status = 'merging';
    currentUpload.value.message = '分片上传完毕，正在服务端流式合并并计算校验码...';

    await uploadApi.mergeChunks({
      uploadId,
      fileName: file.name,
      totalChunks,
      totalSize: file.size,
      folderId: currentFolderId.value
    });

    currentUpload.value.progress = 100;
    currentUpload.value.status = 'completed';
    currentUpload.value.message = '上传成功！';

    ElMessage.success(`文件 ${file.name} 上传成功`);
    fetchContents();
  } catch (err: any) {
    if (currentUpload.value) {
      currentUpload.value.status = 'error';
      currentUpload.value.message = err.message || '上传遇到错误';
    }
    ElMessage.error(err.message || '上传失败');
  }
}

function cancelCurrentUpload() {
  abortUpload = true;
  if (currentUpload.value) {
    currentUpload.value.status = 'error';
    currentUpload.value.message = '用户取消了上传';
  }
}

// Sharing
function openShareDialog(target: any) {
  selectedShareTarget.value = target;
  shareForm.expireDays = 0;
  shareForm.password = '';
  shareForm.maxDownloads = 0;
  shareDialogVisible.value = true;
}

function copyDirectShare(shareCode: string) {
  const url = `${window.location.origin}/s/${shareCode}`;
  copyText(url, '分享链接已复制到剪贴板');
}

async function handleCreateShare() {
  if (!selectedShareTarget.value) return;
  shareCreating.value = true;
  try {
    const isFolder = selectedShareTarget.value.isFolder;
    const res: any = await shareApi.createShare({
      fileId: isFolder ? undefined : selectedShareTarget.value.id,
      folderId: isFolder ? selectedShareTarget.value.id : undefined,
      expireDays: shareForm.expireDays,
      password: shareForm.password,
      maxDownloads: shareForm.maxDownloads
    });

    shareDialogVisible.value = false;
    generatedShareUrl.value = `${window.location.origin}/s/${res.share.shareCode}`;
    resultQrDataUrl.value = await QRCode.toDataURL(generatedShareUrl.value, {
      width: 160,
      margin: 1
    });
    shareResultVisible.value = true;
    fetchContents();
  } catch (err: any) {
    ElMessage.error(err.message || '创建分享链接失败');
  } finally {
    shareCreating.value = false;
  }
}

async function handleDeleteFile(file: any) {
  try {
    await ElMessageBox.confirm(`确定要彻底删除文件「${file.originalName}」吗？`, '危险操作', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    });

    await fileApi.deleteFile(file.id);
    ElMessage.success('文件已彻底删除');
    fetchContents();
  } catch {
    // cancelled
  }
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
.files-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.view-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.view-header h2 {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 4px 0;
}

.subtitle {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}

.header-right {
  display: flex;
  gap: 12px;
}

.breadcrumb-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  background: #ffffff;
  padding: 12px 18px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
}

.breadcrumb-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 14px;
}

.crumb-item {
  cursor: pointer;
  color: #3b82f6;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: color 0.2s;
}

.crumb-item:hover {
  color: #1d4ed8;
  text-decoration: underline;
}

.crumb-active {
  color: #1e293b;
  font-weight: 600;
  cursor: default;
  text-decoration: none !important;
}

.crumb-separator {
  color: #94a3b8;
  font-weight: normal;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.upload-progress-card {
  border-left: 4px solid #3b82f6;
  background: #f8fafc;
}

.upload-card-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.upload-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
}

.status-msg {
  color: #3b82f6;
  font-weight: 500;
}

.table-card {
  border-radius: 12px;
  border: 1px solid #e2e8f0;
}

.name-col-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.item-icon {
  font-size: 22px;
}

.name-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.folder-name-link {
  font-weight: 600;
  color: #2563eb;
  cursor: pointer;
  font-size: 14px;
}

.folder-name-link:hover {
  color: #1d4ed8;
  text-decoration: underline;
}

.file-name-text {
  font-weight: 500;
  color: #1e293b;
  font-size: 14px;
  word-break: break-all;
}

.apk-inline-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.apk-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
}

.apk-badge.pkg {
  background: #f1f5f9;
  color: #475569;
}

.apk-badge.ver {
  background: #ecfdf5;
  color: #059669;
  font-weight: 600;
}

.folder-items-count {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
}

.file-size-text {
  font-size: 13px;
  color: #1e293b;
}

.sha-preview {
  background: #f8fafc;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid #e2e8f0;
  font-size: 12px;
  cursor: pointer;
}

.sha-preview:hover {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2563eb;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.share-result-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 10px 0;
}

.result-url-box {
  width: 100%;
}

.result-qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.qr-img-modal {
  width: 160px;
  height: 160px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.qr-label {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}

.text-gray-400 {
  color: #94a3b8;
}
</style>
