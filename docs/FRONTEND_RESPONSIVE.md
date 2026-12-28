# 前端响应式设计（桌面端 / 手机 / 竖屏平板）

> 范围：`frontend/apps/web`（Vue 3 + Fantastic-admin + Element Plus）。
> 本文档说明断点策略、页面结构、组件划分与交互逻辑，是改动界面前先读的一页。
> 样式实现集中在 `src/assets/styles/pts.css` 的「响应式：手机与竖屏平板」一节，
> 结构实现集中在 `components/PtsCardList` 与 `slots/LayoutBottom`。

---

## 1. 断点只有一个

| 显示模式 | 触发条件 | `body[data-mode]` | 导航形态 |
| --- | --- | --- | --- |
| `pc` | 窗口宽度 ≥ 1024px 且非移动 UA | `pc` | 左侧「主导航 + 次导航」常驻 |
| `mobile` | 窗口宽度 < 1024px，或手机/平板 UA | `mobile` | 侧边抽屉（默认收起）+ 底部标签栏 |

判定逻辑只有一处：`src/store/modules/app/settings.ts` 的 `setMode(width)`。
**不要在页面里再写 `@media (max-width: …)` 去判断「是不是手机」**——那会造出第二套
断点，和抽屉、标签栏、卡片视图对不上。需要按模式改变 **DOM 结构**时用
`composables/responsive.ts` 的 `useIsMobile()`；只需要改样式的，写在 `pts.css` 的
`[data-mode="mobile"]` 下面。

`tests/test_sidebar_styles_static.py::test_no_duplicate_media_breakpoint` 会拦住
「又加一个断点」这种改动。

---

## 2. 页面结构

### 2.1 三类页面骨架

所有业务页面都以 `.pts-page` 为根，内部只有两种骨架：

**A. 列表页**（大多数）

```
.pts-page
├── FaPageHeader .pts-page-header      标题 / 说明 / 主操作（手机上按钮独占一行、撑满）
└── FaPageMain .pts-page-main          面板：工具栏 + 列表
    ├── .pts-toolbar                   搜索、筛选、计数（手机上纵向堆叠、控件撑满）
    ├── PtsCardList  (mobile)          卡片列表：一屏一条记录，操作在卡片底部
    └── ElTable      (pc)              原宽表：6–14 列 + 右侧固定操作列
```

**B. 作业页**（扫码、登记、开单）

```
.pts-page
├── FaPageHeader .pts-page-header
└── 两栏网格（lg:grid-cols-[…]）       桌面左右分栏，手机自动单列
    ├── <section> 扫码/表单区           .pts-scan-box 扫码框 64px 高、按钮同高
    └── <aside>   结果/确认区           .pts-scan-feedback 结果块（大字号、带色块）
```

### 2.2 页面清单与移动端形态

| 页面 | 路由 | 角色 | 手机上的主视图 |
| --- | --- | --- | --- |
| 数据概览 | `dashboard` | 管理员 | 指标卡 2 列 + 面板表格（行可点，操作列在屏幕外也能处理） |
| 产品管理 / 我的产品 | `products` | 管理员 / 运营 | 卡片（缩略图 + 状态标签 + 操作按钮） |
| 批次生成 | `batch-gen` | 管理员 / 仓管 | 卡片（批次码 + 登记状态 + 二维码/详情） |
| 现场批次登记 | `batch-entry` | 管理员 / 仓管 | 单列扫码作业页 |
| 扫码查询 | `batch-trace` | 全部 | 单列扫码 + 指标卡 + 消耗卡片 |
| 批次质量处理 | `batch-quality` | 管理员 | 筛选堆叠 + 卡片（质量处理按钮在底部） |
| 产品查询 | `trace` | 管理员 | 产品卡片网格 + 批次卡片 / 逐台记录卡片（整卡点按多选，操作在卡片底部） |
| 批次登记记录 | `my-records` | 管理员 / 仓管 | 卡片 |
| 采购订单 | `purchase-orders` | 管理员 / 运营 | 单列表单 + 卡片（操作按钮换行排布） |
| 供应收货 | `inbound-receipts` | 管理员 / 仓管 | 单列表单 + 卡片 |
| 生产订单 | `production-orders` | 管理员 / 仓管 | 两张卡片列表；勾选靠整卡点击 |
| 扫码枪入库 | `scan-gun` | 管理员 / 仓管 | 单列扫码作业页 + 入库记录卡片 |
| 库存同步 | `inventory-sync` | 管理员 / 运营 | 指标卡 + 卡片（整卡点击勾选） |
| 供应商 / 用户 / 系统设置 | `suppliers` `users` `settings` | 管理员 | 表单单列；宽表横向滚动（低频页面） |
| 登录 | `login` | — | 顶部对齐的窄卡片，软键盘弹出不跳动 |

---

## 3. 组件划分

### 3.1 外壳（框架层，`src/layouts`）

| 组件 | 职责 | 移动端行为 |
| --- | --- | --- |
| `layouts/index.vue` | 布局骨架、侧边抽屉、遮罩 | 抽屉默认收起；`<1024px` 时隐藏顶部标签栏，把 42px 还给内容 |
| `Topbar/Toolbar/startSide.vue` | 工具栏起始区 | 手机显示汉堡按钮，打开抽屉 |
| `slots/LayoutBottom/index.vue` | **底部标签栏** | 每个角色 4 个常驻入口 + 「更多」打开抽屉；抽屉展开时自动让位 |

底部标签栏只做导航，不改变权限：列出的都是该角色一定有权访问的页面
（与 `router/routes.ts` 的 `MENU_GROUPS` 同源），能不能进仍由 `meta.auth` 与后端
能力矩阵决定。

| 角色 | 常驻入口 |
| --- | --- |
| 管理员 | 概览 · 批次 · 查询 · 产品 |
| 仓管 | 入库 · 登记 · 查询 · 生产 |
| 运营 | 产品 · 采购 · 查询 · 库存 |

### 3.2 列表（业务层，`src/components`）

`PtsCardList` —— 移动端记录卡片列表。页面同时保留桌面表格，二者互为兄弟节点：

```vue
<PtsCardList v-if="isMobile" :items="rows" :loading="loading" empty-text="…">
  <template #card="{ item }"> … </template>
</PtsCardList>
<ElTable v-else …> … </ElTable>
```

组件只负责外框：加载骨架、空态、列表 key、点按反馈（短振动 + 按下态）。
卡片内容由页面决定。多选列表用 `clickable` + `@select`，卡片里**不再嵌 checkbox**
（嵌套可点元素既不合规，也让「点哪儿都选中」变得难以预料），状态用一个
`i-ri:checkbox-circle-fill / checkbox-blank-circle-line` 图标表示。

### 3.3 反馈与工具

| 文件 | 用途 |
| --- | --- |
| `utils/feedback.ts` | 成功/失败 toast、危险操作确认、必填原因输入 |
| `utils/haptics.ts` | 触觉反馈：`haptic(HAPTIC_SUCCESS)` / `HAPTIC_ERROR`（iOS 与桌面静默忽略） |
| `composables/scanner.ts` | 扫码枪焦点保持、按键接管、Enter 提交 |
| `composables/responsive.ts` | `useIsMobile()`，唯一的结构性断点入口 |

---

## 4. 交互逻辑

### 4.1 导航

1. 登录后按角色注册路由，`/` 落到该角色导航的第一个页面。
2. **手机**：底部标签栏切换高频页面（单次点击，无滚动）；「更多」或顶部汉堡打开
   抽屉，抽屉里是完整导航分组；点遮罩或选中任意页面后自动收起。
3. **桌面**：左侧主导航 + 次导航；顶部标签栏保留多页切换。
4. 详情页（产品详情、批次详情）通过 `meta.activeMenu` 回指列表页，底部标签栏
   跟着高亮，返回不会「丢失当前位置」。

### 4.2 点按反馈

触屏没有 hover，所有可点元素都必须自己给按下态：

- 按钮：`.el-button:active` 降透明度；卡片：`scale(0.995)` + 底色 + 主色描边。
- 扫码成功/失败：`haptic()` 短振动（Android），配合 `.pts-scan-feedback` 的大字号
  色块——现场是站着、戴手套、在日光下看的，色块和振动比文字更快。
- 所有触控目标 ≥ 40–44px（`--pts-tap-min`），避免戴手套点不中。

### 4.3 加载 / 空态 / 错误

| 状态 | 桌面 | 手机 |
| --- | --- | --- |
| 首次加载 | 表格 `v-loading` 遮罩 | 3 张骨架卡（`prefers-reduced-motion` 下不动画） |
| 刷新 | 表格遮罩 | 列表整体降到 60% 不透明度 |
| 空 | 表格 `empty-text` / 自定义空态 | 图标 + 主文案 + 一句下一步提示 |
| 错误 | `notifyError` toast（服务端中文原文） | 同左；扫码页额外用结果块常驻显示 |

### 4.4 表单与弹窗

- 手机上的 `ElDialog` 变成**底部抽屉**：整宽、圆角顶、最高 92vh，标题与按钮固定、
  正文滚动，按钮撑满并避开 iOS 手势条（`env(safe-area-inset-bottom)`）。
- 表单项一律纵向：标签在上、控件撑满；`ElRow/ElCol` 的多栏在手机上各占一行。
- 危险操作一律走 `confirmAction()`，不用裸按钮。

### 4.5 扫码页

焦点契约（见 `composables/scanner.ts`）与桌面一致：进页面聚焦扫码框、扫码后焦点
跳到数量框、提交后回到扫码框、失败选中原文以便下一次扫码覆盖。移动端只是把
控件放大：扫码框 64px、提交按钮同高、结果块字号上调。

---

## 5. 样式约定

1. **响应式规则写在 `pts.css` 的 `[data-mode="mobile"]` 下**，不要散落到各页面的
   `<style scoped>`；页面里只写「与设备无关」的布局。
2. **CSP 限制**：服务端 `style-src 'self'`。禁止 `v-html`、内联 `<script>`、模板里的
   静态 `style="…"`；需要动态值时用 `:style` 绑定（CSSOM 赋值不受 CSP 限制）。
3. **不使用渐变与重阴影**（`SYSTEM_ARCHITECTURE.md` §7）；层级靠标题、间距、边框。
4. 宽度工具类（`w-72`、`w-40!`）只用于桌面；手机上的撑满由 `pts.css` 用
   `!important` 覆盖，页面里不必写两套。
5. 图标只用 `i-集合:名称`（构建期打包），避免运行期在线拉取。

---

## 6. 验收清单

改动界面后按此自查（桌面 1440×900 / 手机 390×844 / 平板 768×1024 三档）：

- [ ] 页面无横向溢出（`document.documentElement.scrollWidth === innerWidth`）。
- [ ] 手机上首屏能看到主操作，不需要横向滚动才能点到按钮。
- [ ] 所有可点元素 ≥ 40px，且有可见的按下态。
- [ ] 弹窗在手机上不超出屏幕、按钮不贴边、正文可滚动。
- [ ] 表格类页面：要么走卡片（`PtsCardList`），要么行可点，操作列不会「消失」。
- [ ] 空态、加载态、错误态都有对应呈现，不是一片空白。
- [ ] 底部标签栏在抽屉展开时让位，不浮在遮罩上方。
- [ ] 桌面端布局与改造前一致（回归）。
- [ ] `pnpm typecheck` 与 `pnpm build` 通过，`static/dist` 已重新构建并提交。

---

## 7. 已知限制

- **管理员低频宽表**（供应商、用户、数据概览的面板表格）在手机上仍是横向滚动的表格，
  没有做卡片化：列多、字段长，卡片化后单屏信息量反而不如滚动表格。它们都补了
  「操作列不会消失」：数据概览与供应商整行可点，用户表的操作列 `fixed="right"`。
  产品查询的明细表曾列在此处，但它是 9 列约 1400px、操作列 210–290px 且未固定——
  与验收清单「表格类页面：要么走卡片，要么行可点，操作列不会消失」相悖，
  现已改为卡片（批次与逐台记录两个页签，整卡点按多选）。
- **顶部标签栏在手机上隐藏**，多页并行切换只在桌面提供；手机用底部标签栏 + 返回。
- 横屏手机（高度 < 500px）时，弹窗最大高度 92vh 会接近全屏，属预期行为。
