<template>
  <div class="shares-page">
    <!-- Top Action Bar -->
    <div class="action-bar">
      <div class="search-form">
        <el-input
          v-model="filters.keyword"
          placeholder="搜索分享码或文件名..."
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>
    </div>

    <!-- Shares Table -->
    <div class="table-card">
      <el-table
        :data="shareList"
        v-loading="loading"
        stripe
        style="width: 100%"
        empty-text="暂无分享链接"
      >
        <el-table-column prop="shareCode" label="分享码" width="140">
          <template #default="{ row }">
            <span class="font-mono share-code-tag" @click="copyShareLink(row.shareCode)">
              {{ row.shareCode }} 📋
            </span>
          </template>
        </el-table-column>

        <el-table-column label="分享类型" width="110">
          <template #default="{ row }">
            <el-tag :type="row.type === 'folder' ? 'warning' : 'info'" size="small">
              {{ row.type === 'folder' ? '📁 文件夹' : '📄 单文件' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="targetName" label="分享目标" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span style="font-weight: 500">{{ row.targetName }}</span>
          </template>
        </el-table-column>

        <el-table-column label="文件大小" width="100">
          <template #default="{ row }">
            <span v-if="row.type !== 'folder'">{{ formatBytes(row.fileSize) }}</span>
            <span v-else class="text-gray-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="密码保护" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.hasPassword ? 'warning' : 'info'">
              {{ row.hasPassword ? '有密码' : '公开' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="下载次数 / 上限" width="140" align="center">
          <template #default="{ row }">
            <span>{{ row.currentDownloads }} / {{ row.maxDownloads === 0 ? '不限' : row.maxDownloads }}</span>
          </template>
        </el-table-column>

        <el-table-column label="有效期" width="180">
          <template #default="{ row }">
            <span v-if="!row.expireAt" class="text-green">永久有效</span>
            <span v-else-if="isExpired(row.expireAt)" class="text-danger">已过期 ({{ formatDate(row.expireAt) }})</span>
            <span v-else>{{ formatDate(row.expireAt) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.isEnabled"
              @change="handleToggleStatus(row)"
            />
          </template>
        </el-table-column>

        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button size="small" type="primary" plain @click="openEditDialog(row)">
                编辑
              </el-button>
              <el-button size="small" plain @click="showQr(row.shareCode)">
                二维码
              </el-button>
              <el-button size="small" type="danger" plain @click="handleDelete(row)">
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <!-- Pagination -->
      <div class="pagination-bar">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="fetchShares"
          @size-change="fetchShares"
        />
      </div>
    </div>

    <!-- Edit Share Dialog -->
    <el-dialog v-model="editDialogVisible" title="✏️ 修改分享设置" width="460px">
      <el-form :model="editForm" label-position="top">
        <el-form-item label="分享状态">
          <el-switch v-model="editForm.isEnabled" active-text="启用中" inactive-text="已禁用" />
        </el-form-item>

        <el-form-item label="最大允许下载次数 (0 表示不限)">
          <el-input-number v-model="editForm.maxDownloads" :min="0" :max="999999" style="width: 100%" />
        </el-form-item>

        <el-form-item label="修改提取密码 (留空保持原设置，输入 CLEAR 则清空密码)">
          <el-input v-model="editForm.password" placeholder="输入新密码或输入 CLEAR 清空" clearable />
        </el-form-item>

        <el-form-item label="过期时间">
          <el-date-picker
            v-model="editForm.expireAt"
            type="datetime"
            placeholder="选择过期时间，留空为永久有效"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存修改</el-button>
      </template>
    </el-dialog>

    <!-- QR Modal -->
    <el-dialog v-model="qrModalVisible" title="📱 扫码访问分享" width="360px" center>
      <div class="qr-modal-body">
        <img v-if="modalQrDataUrl" :src="modalQrDataUrl" alt="二维码" class="qr-img-modal" />
        <p class="qr-modal-url">{{ currentModalUrl }}</p>
        <el-button type="primary" plain size="small" @click="copyText(currentModalUrl, '链接已复制')">
          复制链接
        </el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, nextTick } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, Refresh } from '@element-plus/icons-vue';
import QRCode from 'qrcode';
import { shareApi } from '@/api/modules';
import { formatBytes, formatDate } from '@/utils/format';

const loading = ref(false);
const shareList = ref<any[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const filters = reactive({
  keyword: ''
});

// Edit Dialog
const editDialogVisible = ref(false);
const saving = ref(false);
const selectedShare = ref<any>(null);
const editForm = reactive({
  isEnabled: true,
  maxDownloads: 0,
  password: '',
  expireAt: null as Date | null
});

// QR Modal
const qrModalVisible = ref(false);
const currentModalUrl = ref('');
const modalQrDataUrl = ref('');

onMounted(() => {
  fetchShares();
});

async function fetchShares() {
  loading.value = true;
  try {
    const res: any = await shareApi.listShares({
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword
    });
    shareList.value = res.list || [];
    pagination.total = res.total || 0;
  } catch (err: any) {
    ElMessage.error(err.message || '获取分享列表失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchShares();
}

function handleReset() {
  filters.keyword = '';
  pagination.page = 1;
  fetchShares();
}

function isExpired(dateStr?: string) {
  if (!dateStr) return false;
  return new Date() > new Date(dateStr);
}

function copyShareLink(shareCode: string) {
  const url = `${window.location.origin}/s/${shareCode}`;
  copyText(url, '分享链接已复制');
}

import { copyText } from '@/utils/clipboard';

async function showQr(shareCode: string) {
  currentModalUrl.value = `${window.location.origin}/s/${shareCode}`;
  modalQrDataUrl.value = await QRCode.toDataURL(currentModalUrl.value, {
    width: 180,
    margin: 1
  });
  qrModalVisible.value = true;
}

async function handleToggleStatus(row: any) {
  try {
    await shareApi.updateShare(row.id, { isEnabled: row.isEnabled });
    ElMessage.success(`分享已${row.isEnabled ? '启用' : '禁用'}`);
  } catch (err: any) {
    row.isEnabled = !row.isEnabled;
    ElMessage.error(err.message || '更新状态失败');
  }
}

function openEditDialog(row: any) {
  selectedShare.value = row;
  editForm.isEnabled = row.isEnabled;
  editForm.maxDownloads = row.maxDownloads;
  editForm.password = '';
  editForm.expireAt = row.expireAt ? new Date(row.expireAt) : null;
  editDialogVisible.value = true;
}

async function saveEdit() {
  if (!selectedShare.value) return;
  saving.value = true;
  try {
    const payload: any = {
      isEnabled: editForm.isEnabled,
      maxDownloads: editForm.maxDownloads,
      expireAt: editForm.expireAt
    };
    if (editForm.password === 'CLEAR') {
      payload.password = null;
    } else if (editForm.password.trim()) {
      payload.password = editForm.password.trim();
    }

    await shareApi.updateShare(selectedShare.value.id, payload);
    ElMessage.success('分享设置已更新');
    editDialogVisible.value = false;
    fetchShares();
  } catch (err: any) {
    ElMessage.error(err.message || '更新失败');
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确定要删除分享码为「${row.shareCode}」的链接吗？（不会删除原文件）`, '提示', {
      type: 'warning'
    });
    await shareApi.deleteShare(row.id);
    ElMessage.success('分享链接已删除');
    fetchShares();
  } catch {
    // cancelled
  }
}
</script>

<style scoped>
.shares-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.search-form {
  display: flex;
  gap: 10px;
}

.table-card {
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  border: 1px solid #f1f5f9;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.share-code-tag {
  cursor: pointer;
  color: #2563eb;
  font-weight: 600;
  padding: 2px 6px;
  background: #eff6ff;
  border-radius: 4px;
}

.share-code-tag:hover {
  text-decoration: underline;
}

.font-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.text-green {
  color: #10b981;
  font-weight: 500;
}

.text-danger {
  color: #ef4444;
}

.pagination-bar {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.qr-modal-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.qr-modal-url {
  font-size: 12px;
  color: #64748b;
  word-break: break-all;
  text-align: center;
  margin: 0;
}
</style>
