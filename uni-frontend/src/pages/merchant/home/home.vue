<script setup>
import RoleHome from '@/components/role-home.vue'

const links = [
  { text: '菜品管理', url: '/pages/merchant/dishes/dishes' },
  { text: '店铺订单', url: '/pages/merchant/orders/orders' },
]
</script>

<template>
  <RoleHome title="商家后台" :links="links" />
</template>
