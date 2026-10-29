<script setup lang="ts">
/**
 * 移动端底部标签栏（layout-bottom 插槽）。
 *
 * 抽屉式侧边栏能装下全部页面，但它藏在汉堡按钮后面：仓管戴着手套、单手拿着
 * 扫码枪时，翻两层菜单才到「扫码枪入库」是不现实的。所以手机/竖屏平板上，
 * 每个角色有四个最常用的页面常驻在拇指能碰到的底部，其余页面走「更多」打开
 * 完整抽屉（顶部工具栏的汉堡按钮行为不变）。
 *
 * 这里只做导航，不改变权限：页面能不能进仍由 `meta.auth` 与后端能力矩阵决定，
 * 本栏只列出该角色一定有权访问的页面（与 router/routes.ts 的 MENU_GROUPS 同源
 * 顺序），无权页面不会出现在这里。
 */
import type { Role } from '@/api/types'
import { haptic } from '@/utils/haptics'

defineOptions({
  name: 'LayoutBottom',
})

interface NavItem {
  /** Route name in router/routes.ts. */
  name: string
  /** Short label: four items share ~390px, so nothing longer than 4 characters. */
  title: string
  icon: string
}

/**
 * 每个角色的四个常驻入口。顺序即优先级，对应现场的动作频率：
 * 仓管先扫码入库、再登记、再查询；运营先看产品、再下单、再查批次。
 */
const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { name: 'dashboard', title: '概览', icon: 'i-ri:dashboard-3-line' },
    { name: 'batch-gen', title: '批次', icon: 'i-ri:qr-code-line' },
    { name: 'trace', title: '查询', icon: 'i-ri:git-merge-line' },
    { name: 'products', title: '产品', icon: 'i-ri:box-3-line' },
  ],
  WAREHOUSE: [
    { name: 'scan-gun', title: '入库', icon: 'i-ri:barcode-box-line' },
    { name: 'batch-entry', title: '登记', icon: 'i-ri:scan-2-line' },
    { name: 'batch-trace', title: '查询', icon: 'i-ri:search-eye-line' },
    { name: 'production-orders', title: '生产', icon: 'i-ri:building-4-line' },
  ],
  OPERATIONS: [
    { name: 'products', title: '产品', icon: 'i-ri:box-3-line' },
    { name: 'purchase-orders', title: '采购', icon: 'i-ri:shopping-cart-2-line' },
    { name: 'batch-trace', title: '查询', icon: 'i-ri:search-eye-line' },
    { name: 'inventory-sync', title: '库存', icon: 'i-ri:refresh-line' },
  ],
}

const appSettingsStore = useAppSettingsStore()
const appAccountStore = useAppAccountStore()
const route = useRoute()
const router = useRouter()

const items = computed<NavItem[]>(() => {
  const role = appAccountStore.role
  return role ? NAV[role] : []
})

const visible = computed(() => appSettingsStore.mode === 'mobile' && appAccountStore.isLogin)

/** 抽屉展开时把标签栏让出去：它在布局里的层级高于抽屉遮罩。 */
const drawerOpen = computed(() => !appSettingsStore.settings.menu.subMenuCollapse)

function isActive(name: string) {
  if (route.name === name) {
    return true
  }
  // 详情页（产品详情、批次详情…）把 activeMenu 指回列表页，标签栏跟着高亮。
  const activeMenu = route.meta?.activeMenu
  return typeof activeMenu === 'string' && activeMenu === `/${name}`
}

function go(name: string) {
  haptic()
  if (route.name !== name) {
    router.push({ name })
  }
}

function openMenu() {
  haptic()
  appSettingsStore.toggleSidebarCollapse()
}
</script>

<template>
  <div v-if="visible" class="pts-tabbar" :class="{ 'is-behind-drawer': drawerOpen }">
    <nav class="pts-tabbar-inner" aria-label="主导航">
      <button
        v-for="item in items"
        :key="item.name"
        type="button"
        class="pts-tabbar-item"
        :class="{ 'is-active': isActive(item.name) }"
        :aria-current="isActive(item.name) ? 'page' : undefined"
        @click="go(item.name)"
      >
        <FaIcon :name="item.icon" class="pts-tabbar-icon" />
        <span class="pts-tabbar-label">{{ item.title }}</span>
      </button>
      <button
        type="button"
        class="pts-tabbar-item"
        :class="{ 'is-active': drawerOpen }"
        aria-haspopup="menu"
        @click="openMenu"
      >
        <FaIcon name="i-ri:menu-line" class="pts-tabbar-icon" />
        <span class="pts-tabbar-label">更多</span>
      </button>
    </nav>
  </div>
</template>
