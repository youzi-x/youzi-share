<template>
  <div class="stats-page">
    <!-- Action Bar -->
    <div class="action-bar">
      <div class="search-form">
        <el-input
          v-model="filters.keyword"
          placeholder="搜索 IP、文件名或分享码..."
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>
    </div>

    <!-- Logs Table -->
    <div class="table-card">
      <el-table
        :data="logList"
        v-loading="loading"
        stripe
        style="width: 100%"
        empty-text="暂无下载记录"
      >
        <el-table-column prop="fileName" label="下载文件" min-width="200" show-overflow-tooltip />

        <el-table-column label="大小" width="100">
          <template #default="{ row }">
            {{ formatBytes(row.fileSize) }}
          </template>
        </el-table-column>

        <el-table-column prop="shareCode" label="分享码" width="120" />

        <el-table-column prop="ip" label="访客 IP" width="140" />

        <el-table-column prop="userAgent" label="客户端 UA" min-width="180" show-overflow-tooltip />

        <el-table-column label="下载时间" width="170">
          <template #default="{ row }">
            {{ formatDate(row.downloadedAt) }}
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
          @current-change="fetchLogs"
          @size-change="fetchLogs"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Search, Refresh } from '@element-plus/icons-vue';
import { statsApi } from '@/api/modules';
import { formatBytes, formatDate } from '@/utils/format';

const loading = ref(false);
const logList = ref<any[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const filters = reactive({
  keyword: ''
});

onMounted(() => {
  fetchLogs();
});

async function fetchLogs() {
  loading.value = true;
  try {
    const res: any = await statsApi.getLogs({
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword
    });
    logList.value = res.list || [];
    pagination.total = res.total || 0;
  } catch (err: any) {
    ElMessage.error(err.message || '获取下载记录失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchLogs();
}

function handleReset() {
  filters.keyword = '';
  pagination.page = 1;
  fetchLogs();
}
</script>

<style scoped>
.stats-page {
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

.pagination-bar {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
