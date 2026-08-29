<template>
  <div class="admin-layout">
    <!-- Sidebar -->
    <aside class="sidebar">
      <div class="sidebar-brand">
        <span class="brand-icon">☁️</span>
        <span class="brand-title">{{ settingsStore.siteName }}</span>
      </div>

      <nav class="sidebar-nav">
        <router-link to="/admin/dashboard" class="nav-item" active-class="active">
          <el-icon><Odometer /></el-icon>
          <span>控制台首页</span>
        </router-link>

        <router-link to="/admin/files" class="nav-item" active-class="active">
          <el-icon><Folder /></el-icon>
          <span>文件管理</span>
        </router-link>

        <router-link to="/admin/shares" class="nav-item" active-class="active">
          <el-icon><Share /></el-icon>
          <span>分享管理</span>
        </router-link>

        <router-link to="/admin/stats" class="nav-item" active-class="active">
          <el-icon><TrendCharts /></el-icon>
          <span>下载统计</span>
        </router-link>

        <router-link to="/admin/settings" class="nav-item" active-class="active">
          <el-icon><Setting /></el-icon>
          <span>系统设置</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <div class="user-box">
          <div class="user-avatar">👤</div>
          <div class="user-info">
            <span class="username">{{ authStore.admin?.username || 'Admin' }}</span>
            <span class="role">超级管理员</span>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="main-wrapper">
      <!-- Top Navbar -->
      <header class="topbar">
        <div class="topbar-left">
          <h3 class="page-title">{{ currentRouteTitle }}</h3>
        </div>
        <div class="topbar-right">
          <el-button size="small" plain @click="passwordDialogVisible = true">
            修改密码
          </el-button>
          <el-button size="small" type="danger" plain @click="handleLogout">
            退出登录
          </el-button>
        </div>
      </header>

      <!-- Router View Container -->
      <main class="content-body">
        <router-view />
      </main>
    </div>

    <!-- Change Password Dialog -->
    <el-dialog v-model="passwordDialogVisible" title="修改管理员密码" width="400px">
      <el-form :model="pwdForm" :rules="pwdRules" ref="pwdFormRef" label-position="top">
        <el-form-item label="原密码" prop="oldPassword">
          <el-input v-model="pwdForm.oldPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="pwdForm.newPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="pwdForm.confirmPassword" type="password" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdSubmitting" @click="handleChangePassword">确认修改</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Odometer, Folder, Share, TrendCharts, Setting } from '@element-plus/icons-vue';
import { useAuthStore, useSettingsStore } from '@/stores';
import { authApi } from '@/api/modules';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();

const passwordDialogVisible = ref(false);
const pwdSubmitting = ref(false);
const pwdFormRef = ref();

const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
});

const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [{ required: true, min: 6, message: '新密码不能少于6位', trigger: 'blur' }],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    {
      validator: (rule: any, value: string, callback: any) => {
        if (value !== pwdForm.newPassword) {
          callback(new Error('两次输入的新密码不一致'));
        } else {
          callback();
        }
      },
      trigger: 'blur'
    }
  ]
};

const currentRouteTitle = computed(() => {
  switch (route.path) {
    case '/admin/dashboard': return '控制台概览';
    case '/admin/files': return '文件资产管理';
    case '/admin/shares': return '分享链接管理';
    case '/admin/stats': return '下载行为审计与统计';
    case '/admin/settings': return '系统与平台设置';
    default: return '管理控制台';
  }
});

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    });
    await authStore.logout();
    ElMessage.success('已退出登录');
    router.push('/admin/login');
  } catch (e) {
    // cancelled
  }
}

async function handleChangePassword() {
  if (!pwdFormRef.value) return;
  await pwdFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    pwdSubmitting.value = true;
    try {
      await authApi.changePassword({
        oldPassword: pwdForm.oldPassword,
        newPassword: pwdForm.newPassword
      });
      ElMessage.success('密码修改成功，请重新登录');
      passwordDialogVisible.value = false;
      await authStore.logout();
      router.push('/admin/login');
    } catch (err: any) {
      ElMessage.error(err.message || '修改密码失败');
    } finally {
      pwdSubmitting.value = false;
    }
  });
}
</script>

<style scoped>
.admin-layout {
  display: flex;
  min-height: 100vh;
  background: #f8fafc;
}

.sidebar {
  width: 240px;
  background: #0f172a;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.sidebar-brand {
  height: 64px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px;
  border-bottom: 1px solid #1e293b;
}

.brand-icon {
  font-size: 24px;
}

.brand-title {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
}

.sidebar-nav {
  flex: 1;
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  color: #94a3b8;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.15s ease;
}

.nav-item:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.05);
}

.nav-item.active {
  color: #ffffff;
  background: #2563eb;
}

.sidebar-footer {
  padding: 16px;
  border-top: 1px solid #1e293b;
}

.user-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  width: 36px;
  height: 36px;
  background: #1e293b;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.username {
  font-size: 14px;
  font-weight: 600;
  color: #ffffff;
}

.role {
  font-size: 11px;
  color: #64748b;
}

.main-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 64px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}

.page-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: #0f172a;
}

.topbar-right {
  display: flex;
  gap: 12px;
}

.content-body {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}

@media (max-width: 768px) {
  .sidebar {
    width: 68px;
  }
  .brand-title, .nav-item span, .user-info {
    display: none;
  }
  .sidebar-brand, .nav-item {
    justify-content: center;
    padding: 12px;
  }
}
</style>
