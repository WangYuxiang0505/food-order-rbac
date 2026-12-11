<script setup>
import { clearAuth } from '@/utils/auth'
import { LOGIN_PATH } from '@/permission'

defineProps({
  title: { type: String, required: true },
  // 本角色下可进入的页面。越权地址会被路由守卫拦住
  links: { type: Array, default: () => [] },
})

/**
 * @param {string} url pages.json 里的页面路径
 */
function open(url) {
  uni.navigateTo({ url })
}

function logout() {
  clearAuth()
  uni.reLaunch({ url: LOGIN_PATH })
}
</script>

<template>
  <view class="page">
    <text class="title">{{ title }}</text>
    <button v-for="item in links" :key="item.url" class="btn" @click="open(item.url)">{{ item.text }}</button>
    <button class="btn ghost" @click="logout">退出登录</button>
  </view>
</template>

<style scoped>
.page { padding: 32rpx; }
.title { display: block; font-size: 40rpx; font-weight: 600; margin-bottom: 32rpx; }
.btn { margin-bottom: 24rpx; }
.ghost { margin-top: 16rpx; background: #fff; color: #333; }
</style>
