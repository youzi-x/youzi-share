<template>
  <div class="login-container">
    <div class="login-card">
      <div class="brand-header">
        <div class="brand-logo">☁️</div>
        <h2>{{ settingsStore.siteName }}</h2>
        <p class="subtitle">管理控制台登录</p>
      </div>

      <el-form :model="form" :rules="rules" ref="formRef" @submit.prevent="handleLogin" label-position="top">
        <el-form-item label="管理员账号" prop="username">
          <el-input
            v-model="form.username"
            placeholder="请输入管理员用户名"
            size="large"
            :prefix-icon="User"
          />
        </el-form-item>

        <el-form-item label="管理员密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            size="large"
            show-password
            :prefix-icon="Lock"
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <div class="login-btn-wrap">
          <el-button
            type="primary"
            size="large"
            class="submit-btn"
            :loading="loading"
            @click="handleLogin"
          >
            登 录
          </el-button>
        </div>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { useAuthStore, useSettingsStore } from '@/stores';

const router = useRouter();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();

const formRef = ref();
const loading = ref(false);

const form = reactive({
  username: '',
  password: ''
});

const rules = {
  username: [{ required: true, message: '请输入管理员用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入管理员密码', trigger: 'blur' }]
};

onMounted(() => {
  settingsStore.fetchPublicSettings();
  if (authStore.isLoggedIn) {
    router.push('/admin/dashboard');
  }
});

async function handleLogin() {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    loading.value = true;
    try {
      await authStore.login(form.username, form.password);
      ElMessage.success('登录成功');
      router.push('/admin/dashboard');
    } catch (err: any) {
      ElMessage.error(err.message || '登录失败');
    } finally {
      loading.value = false;
    }
  });
}
</script>

<style scoped>
.login-container {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: radial-gradient(circle at 50% 30%, #e0e7ff 0%, #f1f5f9 100%);
  padding: 20px;
}

.login-card {
  width: 100%;
  max-width: 400px;
  background: #ffffff;
  border-radius: 20px;
  padding: 40px 32px;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.08);
  border: 1px solid #f1f5f9;
}

.brand-header {
  text-align: center;
  margin-bottom: 30px;
}

.brand-logo {
  font-size: 42px;
  margin-bottom: 8px;
}

.brand-header h2 {
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

.subtitle {
  font-size: 13px;
  color: #64748b;
  margin: 6px 0 0 0;
}

.login-btn-wrap {
  margin-top: 24px;
}

.submit-btn {
  width: 100%;
  border-radius: 10px;
  font-weight: 600;
}
</style>
