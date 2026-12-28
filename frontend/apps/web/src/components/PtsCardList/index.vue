<script setup lang="ts">
/**
 * 移动端记录卡片列表。
 *
 * 本应用的每个列表页都是一张宽表：6–14 列、右侧固定操作列、行内还有链接。
 * 在 1440px 的桌面上这是对的，在 390px 的手机上则是错的——横向滚动会把
 * 「这是哪个产品」那一列滚出屏幕。
 *
 * 所以列表页保留原来的表格（桌面），另外用本组件把同一行描述成卡片（手机）。
 * 两者互为兄弟节点，页面用 `v-if="isMobile"` / `v-else` 二选一：
 *
 *   <PtsCardList v-if="isMobile" :items="rows" :loading="loading">…</PtsCardList>
 *   <ElTable v-else …>…</ElTable>
 *
 * 卡片的内容由页面通过 `#card` 插槽决定；本组件只负责外框：加载骨架、空态、
 * 列表 key，以及点按反馈（触屏没有 hover，只能靠按下态和短振动确认「点到了」）。
 */
import type { AnyRecord } from '@/api/types'
import { haptic } from '@/utils/haptics'

defineOptions({
  name: 'PtsCardList',
})

const props = withDefaults(defineProps<{
  /** 要渲染的行。空数组显示空态。 */
  items: readonly AnyRecord[]
  /** 首次加载：显示骨架而不是空态。 */
  loading?: boolean
  emptyText?: string
  emptyHint?: string
  emptyIcon?: string
  /** 作为列表 key 的字段，缺失时回退到下标。 */
  rowKey?: string
  /** 整卡可点（进入详情）：渲染成 button 并触发 select。 */
  clickable?: boolean
}>(), {
  loading: false,
  emptyText: '暂无记录',
  emptyHint: '',
  emptyIcon: 'i-ri:inbox-line',
  rowKey: 'id',
  clickable: false,
})

const emit = defineEmits<{
  select: [item: AnyRecord, index: number]
}>()

function keyOf(item: AnyRecord, index: number) {
  const key = item?.[props.rowKey]
  return key === undefined || key === null || key === '' ? `row-${index}` : String(key)
}

function onSelect(item: AnyRecord, index: number) {
  if (!props.clickable) {
    return
  }
  haptic()
  emit('select', item, index)
}
</script>

<template>
  <div class="pts-card-list" :class="{ 'is-loading': loading && items.length > 0 }" :aria-busy="loading">
    <div v-if="loading && !items.length" class="pts-card-list-skeletons" aria-hidden="true">
      <div v-for="index in 3" :key="index" class="pts-card pts-card-skeleton" />
    </div>

    <div v-else-if="!items.length" class="pts-empty">
      <FaIcon :name="emptyIcon" class="text-3xl mb-2" />
      <div class="text-base font-medium">
        {{ emptyText }}
      </div>
      <p v-if="emptyHint" class="mt-1 mb-0">
        {{ emptyHint }}
      </p>
    </div>

    <ul v-else class="pts-card-list-items">
      <li v-for="(item, index) in items" :key="keyOf(item, index)">
        <!-- A card that is itself a <button> cannot legally contain action
             buttons in its #card slot, and a click on one would also toggle
             selection by bubbling. A focusable div with role="button" keeps
             whole-card tap and keyboard activation while allowing the slot to
             carry its own buttons. -->
        <div
          v-if="clickable"
          role="button"
          tabindex="0"
          class="pts-card pts-card-action"
          @click="onSelect(item, index)"
          @keydown.enter.prevent="onSelect(item, index)"
          @keydown.space.prevent="onSelect(item, index)"
        >
          <slot name="card" :item="item" :index="index" />
        </div>
        <div v-else class="pts-card">
          <slot name="card" :item="item" :index="index" />
        </div>
      </li>
    </ul>
  </div>
</template>
