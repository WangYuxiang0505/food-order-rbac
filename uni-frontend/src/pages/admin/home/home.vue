<script setup>
import RoleHome from '@/components/role-home.vue'

const links = [
  { text: '全部店铺', url: '/pages/admin/shops/shops' },
  { text: '全部订单', url: '/pages/admin/orders/orders' },
  { text: '商家账号', url: '/pages/admin/merchants/merchants' },
]
</script>

<template>
  <RoleHome title="运维后台" :links="links" />
</template>
