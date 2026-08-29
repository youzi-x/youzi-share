<template>
  <div class="dashboard-page">
    <!-- Stat Cards Grid -->
    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-icon-box bg-blue">📁</div>
        <div class="stat-info">
          <span class="stat-label">文件总数</span>
          <span class="stat-value">{{ stats.totalFiles }}</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon-box bg-emerald">💾</div>
        <div class="stat-info">
          <span class="stat-label">存储空间占用</span>
          <span class="stat-value">{{ formatBytes(stats.totalStorageBytes) }}</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon-box bg-indigo">🔗</div>
        <div class="stat-info">
          <span class="stat-label">活跃分享链接</span>
          <span class="stat-value">{{ stats.totalShares }}</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon-box bg-amber">⚡</div>
        <div class="stat-info">
          <span class="stat-label">今日下载 / 总下载</span>
          <span class="stat-value">{{ stats.todayDownloads }} <small>/ {{ stats.totalDownloads }}</small></span>
        </div>
      </div>
    </div>

    <!-- Secondary Row -->
    <div class="section-row">
      <!-- Recent Uploads Table -->
      <div class="panel-card">
        <div class="panel-header">
          <h4>最近上传文件</h4>
          <router-link to="/admin/files" class="link-more">查看全部</router-link>
        </div>
        <el-table :data="stats.recentFiles" stripe style="width: 100%" empty-text="暂无上传文件">
          <el-table-column prop="originalName" label="文件名" min-width="200" show-overflow-tooltip />
          <el-table-column prop="extension" label="类型" width="80">
            <template #default="{ row }">
              <el-tag size="small" :type="row.extension === 'apk' ? 'success' : 'info'">
                {{ row.extension.toUpperCase() }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="大小" width="100">
            <template #default="{ row }">
              {{ formatBytes(row.size) }}
            </template>
          </el-table-column>
          <el-table-column label="上传时间" width="160">
            <template #default="{ row }">
              {{ formatDate(row.createdAt) }}
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Recent Downloads Table -->
      <div class="panel-card">
        <div class="panel-header">
          <h4>最新下载动态</h4>
          <router-link to="/admin/stats" class="link-more">查看详情</router-link>
        </div>
        <el-table :data="stats.recentDownloads" stripe style="width: 100%" empty-text="暂无下载记录">
          <el-table-column prop="fileName" label="下载文件" min-width="180" show-overflow-tooltip />
          <el-table-column prop="ip" label="访客 IP" width="130" />
          <el-table-column label="下载时间" width="160">
            <template #default="{ row }">
              {{ formatDate(row.downloadedAt) }}
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { statsApi } from '@/api/modules';
import { formatBytes, formatDate } from '@/utils/format';

const stats = ref<any>({
  totalFiles: 0,
  totalShares: 0,
  totalDownloads: 0,
  todayDownloads: 0,
  yesterdayDownloads: 0,
  monthDownloads: 0,
  todayUploads: 0,
  totalStorageBytes: 0,
  recentFiles: [],
  recentDownloads: []
});

onMounted(() => {
  fetchDashboard();
});

async function fetchDashboard() {
  try {
    const res: any = await statsApi.getDashboard();
    stats.value = res;
  } catch (err) {
    console.error('Failed to fetch dashboard stats', err);
  }
}
</script>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
}

.stat-card {
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  border: 1px solid #f1f5f9;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.stat-icon-box {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.bg-blue { background: #eff6ff; }
.bg-emerald { background: #ecfdf5; }
.bg-indigo { background: #eef2ff; }
.bg-amber { background: #fffbeb; }

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-label {
  font-size: 13px;
  color: #64748b;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
}

.stat-value small {
  font-size: 14px;
  color: #94a3b8;
  font-weight: 500;
}

.section-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.panel-card {
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  border: 1px solid #f1f5f9;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.panel-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}

.link-more {
  font-size: 13px;
  color: #2563eb;
  text-decoration: none;
}

@media (max-width: 900px) {
  .section-row {
    grid-template-columns: 1fr;
  }
}
</style>
