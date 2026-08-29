<template>
  <div class="settings-page">
    <div class="form-card" v-loading="loading">
      <div class="card-header">
        <h4>系统与平台设置</h4>
        <p class="subtitle">配置站点信息、分享策略及文件安全规则</p>
      </div>

      <el-form :model="form" label-position="top" class="settings-form">
        <div class="form-grid">
          <el-form-item label="站点名称">
            <el-input v-model="form.site_name" placeholder="游子文件中心" />
          </el-form-item>

          <el-form-item label="站点公开域名 (用于生成绝对分享链接)">
            <el-input v-model="form.site_domain" placeholder="https://download.example.com" />
          </el-form-item>
        </div>

        <el-form-item label="站点副标题 / 描述">
          <el-input v-model="form.site_description" placeholder="极速安全的大文件与 APK 软件发布平台" />
        </el-form-item>

        <el-divider content-position="left">文件与分享策略</el-divider>

        <el-form-item label="允许上传的文件扩展名 (以英文逗号分隔)">
          <el-input
            v-model="form.allowed_extensions"
            type="textarea"
            :rows="3"
            placeholder="apk,ipa,exe,msi,zip,rar,7z,pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,gif,webp,mp4,mp3,iso,tar,gz"
          />
          <span class="field-hint">白名单机制，只有列表中的文件后缀才被允许上传</span>
        </el-form-item>

        <div class="form-grid">
          <el-form-item label="默认分享有效期 (天, 0 表示永久)">
            <el-input-number v-model="form.default_expire_days" :min="0" :max="3650" style="width: 100%" />
          </el-form-item>

          <el-form-item label="默认最大下载次数 (0 表示不限)">
            <el-input-number v-model="form.default_max_downloads" :min="0" :max="999999" style="width: 100%" />
          </el-form-item>
        </div>

        <div class="form-grid">
          <el-form-item label="IP 日志保存天数">
            <el-input-number v-model="form.ip_log_retention_days" :min="1" :max="365" style="width: 100%" />
            <span class="field-hint">定时任务将自动清理超过保留期限的访客 IP 记录</span>
          </el-form-item>

          <el-form-item label="分片上传块大小 (字节)">
            <el-input v-model="form.default_chunk_size" disabled />
            <span class="field-hint">默认 10MB (10485760 字节)，支持断点与流式合并</span>
          </el-form-item>
        </div>

        <div class="form-actions">
          <el-button type="primary" size="large" :loading="saving" @click="handleSave">
            保存设置
          </el-button>
        </div>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { settingsApi } from '@/api/modules';
import { useSettingsStore } from '@/stores';

const settingsStore = useSettingsStore();
const loading = ref(false);
const saving = ref(false);

const form = reactive({
  site_name: '',
  site_description: '',
  site_domain: '',
  site_logo: '',
  allowed_extensions: '',
  default_chunk_size: 10485760,
  default_expire_days: 0,
  default_max_downloads: 0,
  allow_permanent_share: true,
  enable_download_stats: true,
  ip_log_retention_days: 30
});

onMounted(() => {
  fetchSettings();
});

async function fetchSettings() {
  loading.value = true;
  try {
    const res: any = await settingsApi.getAdminSettings();
    Object.assign(form, res);
  } catch (err: any) {
    ElMessage.error(err.message || '加载设置失败');
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    await settingsApi.updateAdminSettings(form);
    await settingsStore.fetchPublicSettings();
    ElMessage.success('设置保存成功');
  } catch (err: any) {
    ElMessage.error(err.message || '保存设置失败');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.settings-page {
  display: flex;
  justify-content: center;
}

.form-card {
  width: 100%;
  max-width: 800px;
  background: #ffffff;
  border-radius: 16px;
  padding: 30px;
  border: 1px solid #f1f5f9;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.card-header {
  margin-bottom: 24px;
}

.card-header h4 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}

.subtitle {
  font-size: 13px;
  color: #64748b;
  margin: 6px 0 0 0;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.field-hint {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 4px;
  display: block;
}

.form-actions {
  margin-top: 30px;
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
