<script setup>
import { ref } from 'vue'
import { request } from '@/utils/request'
import { setAuth } from '@/utils/auth'
import { ROLE_HOME } from '@/permission'

const username = ref('')
const password = ref('')
const loading = ref(false)
const errorText = ref('')

/**
 * 提交登录。成功后按返回的 role 进对应首页，不在这里写死角色。
 * 接口失败时 request 会 toast，这里再把文案留在表单上，避免提示一闪就没了。
 */
async function submit() {
  errorText.value = ''
  if (!username.value || !password.value) {
    errorText.value = '请输入账号和密码'
    return
  }
  loading.value = true
  try {
    const data = await request({
      url: '/auth/login',
      method: 'POST',
      data: { username: username.value, password: password.value },
    })
    setAuth(data.token, data.user)
    const home = ROLE_HOME[data.user && data.user.role]
    if (!home) {
      errorText.value = '未知角色'
      return
    }
    uni.reLaunch({ url: home })
  } catch (err) {
    errorText.value = (err && err.message) || '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <view class="page">
    <text class="title">点单登录</text>
    <input v-model="username" class="input" placeholder="用户名" />
    <input v-model="password" class="input" password placeholder="密码" />
    <button class="btn" :loading="loading" :disabled="loading" @click="submit">登录</button>
    <text v-if="errorText" class="error">{{ errorText }}</text>
    <text class="hint">本地测试：customer / merchant / admin，密码 123456</text>
  </view>
</template>

<style scoped>
.page { padding: 48rpx 32rpx; }
.title { display: block; font-size: 40rpx; font-weight: 600; margin-bottom: 32rpx; }
.input { border: 1px solid #ddd; border-radius: 8rpx; padding: 20rpx; margin-bottom: 24rpx; }
.hint { display: block; margin-top: 24rpx; color: #888; font-size: 24rpx; }
.error { display: block; margin-top: 16rpx; color: #d4380d; font-size: 26rpx; }
</style>
