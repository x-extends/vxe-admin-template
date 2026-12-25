# AGENTS.md

Vxe 后台管理系统模板（前端），配套后端为 `vxe-admin-node`（Express + MongoDB，默认 `http://localhost:24000`）。

## 常用命令

```bash
pnpm install          # 安装依赖（pnpm）
pnpm dev              # 启动开发服务器（端口 10084，等价于 pnpm serve）
pnpm build            # vue-tsc 类型检查 + vite 打包到 dist/
pnpm build:zip        # 打包并生成 zip
pnpm lint:es          # eslint 检查 src
pnpm esfix            # eslint 自动修复
```

## 技术栈

- Vue 3.5（`<script lang="ts" setup>` 组合式 API）+ TypeScript + Vite 8
- UI 组件库：vxe-pc-ui 4.x + vxe-table 4.x（插件：@vxe-ui/plugin-menu、plugin-export-xlsx、plugin-render-wangeditor）
- 状态：Pinia 4；路由：vue-router 4（hash 模式）；国际化：vue-i18n 11 + vxe-pc-ui 内置语言包
- HTTP：axios；图表：echarts（构建时 external，走 CDN `VITE_APP_CDN_URL`）
- 工具：xe-utils（树/日期/集合操作 everywhere）；样式：sass

## 目录结构

```
src/
  api/            # 后端接口封装（按业务模块拆分，与后端 src/api/admin 一一对应）
    http.ts       #   axios 实例与拦截器（核心，见下）
    login.ts user.ts role.ts permissions.ts route.ts dict.ts log.ts upload.ts demo.ts
  components/     # 全局组件（ECharts.vue、SystemSetting.vue）
  i18n/           # vue-i18n 实例，注册 vxe 英文语言包
  plugins/
    vxe/          # vxe 全局配置（config.ts）、格式化（format.ts）、渲染器（table/、form/）
    nprogress.ts  # 路由进度条
  router/
    config.ts     # 静态路由表（登录/注册、home、demoOne~Five、systemManage、403/404）
    index.ts      # 全局守卫：白名单 → 登录初始化 → 权限校验 → 页签/标题更新
  store/
    app.ts        # 主题/主色/组件尺寸/语言/侧栏折叠/页签缓存（localStorage 持久化）
    user.ts       # token、userInfo、菜单树、页签、角色切换
  utils/index.ts  # routeToMenuName / routeConfigToMenuName
  views/
    layout/       # UserLayout（Aside+Header+Top+Footer+PageView 页签）、LoginLayout、RouteLayout
    login/ home/ about/ error/
    demoOne~demoFive/   # 五种 CRUD 交互示例（行内编辑/独立页面/弹窗/抽屉/按键编辑）
    systemManage/       # 用户/角色/权限/路由/字典/日志管理
```

## 核心机制

### HTTP 层（src/api/http.ts）

- `requestAjax` 是唯一 axios 实例，baseURL 取 `VITE_APP_ADMIN_API_URL`
- 请求拦截：自动附加 `token` 请求头（来自 userStore）
- 响应拦截：HTTP 401 → 清除登录态并 reject；业务层 `data.code === 200` 视为成功返回整个 `{ code, data, msg, page, status }`，否则用 `VxeUI.modal.message` 弹错误并 reject
- 因此页面代码只需处理成功分支，失败提示已全局兜底

### 接口约定

- 所有接口 URL 以 `/adminapi/` 开头；开发时 vite 代理 `/adminapi/` → `VITE_APP_ADMIN_DEV_API_URL`（.env.development.local 中为 `http://localhost:24000`）并 rewrite 去掉前缀
- 函数命名：`getPubAdminXxx` / `postPubAdminXxx` / `deletePubAdminXxx`，与后端路由语义对应
- 分页接口路径形如 `/list/page/${pageSize}/${currentPage}`，分页参数走 path，查询条件走 query
- 排序参数：`orderBy=field|asc,field|desc`（grid proxyConfig 的 sorts 拼接）

### 路由与权限（src/router/）

- 路由表是静态的（config.ts），**菜单和按钮权限完全由后端返回的 `userInfo.routeList` 驱动**，不是动态添加路由
- 守卫流程（index.ts）：
  1. 白名单（PageError404/403、LoginView、RegisterView）直接放行
  2. 已登录 → `VxeUI.permission.checkVisible(route.name)` 校验，无权限跳 403
  3. 未登录 → `userStore.initServer()`（有 token 则拉 `/login/info`），失败跳登录页
- 按钮级权限：组件上用 `permission-code="xxx"`（如 `permission-code="demoOneActionDelete"`），权限码来自后端 routeList（菜单用 routeName，按钮用 code）
- 全局 `permissionMethod`（plugins/vxe/config.ts）基于 `userStore.routePermissionCodeList` 判断 visible

### 状态管理（src/store/）

- `user.ts`：token/refreshToken 存 localStorage；`userInfo.routeList` 经 `XEUtils.toArrayTree` 转菜单树；页签（userTabs）增删改；`changeUserRole` 切换当前角色后清页签并重新拉用户信息
- `app.ts`：主题（light/dark）、主色（CSS 变量 --vxe-ui-font-primary-*）、组件尺寸、语言、`collapseAside`、`isTabsCache`（UserLayout 中据此决定是否 keep-alive）、`pageKey`（配合 PageView 实现"只刷新当前页"）

### vxe 全局配置（src/plugins/vxe/）

- `config.ts`：table/grid 默认参数（虚拟滚动、行编辑 click 触发、远程排序）、grid proxyConfig 响应映射（`total: 'page.total'`、`result/list: 'data'`）、upload 上传方法（对接 `/upload/single`，文件地址 `${API_URL}/myResource/upload/${id}`）
- `format.ts`：格式化器 `FormatDateDefault`（yyyy-MM-dd）、`FormatDateTime`（yyyy-MM-dd HH:mm:ss）
- `table/index.tsx` 渲染器：`MyTableCellLink`
- `form/index.tsx` 渲染器：`ListSearchBtn`（查询/重置）、`DetailsBackBtn`（返回）、`EditSubmitBtn`（取消/重置/保存）

## 开发规范

### 代码风格（以 eslint 为准）

- 项目代码规范以 eslint 为准：2 空格缩进、**无分号**、单引号、无尾逗号、箭头函数参数总带括号、LF 换行
- 提交前跑 `pnpm lint:es` 检查，修复用 `pnpm esfix`

### 新增业务模块的标准做法

1. `src/api/xxx.ts`：定义 VO 接口 + 请求函数（命名见上），URL 前缀 `/adminapi/api/pub/admin/...`
2. `src/views/xxx/XxxList.vue`：页面模式为 `<PageView>` 包裹 `<vxe-grid>`，配置 `proxyConfig.ajax`（query/save 调 api 模块）、`toolbarConfig.buttons`（带 permissionCode）、`formConfig.items`（查询表单）、`columns`（editRender/slots）
3. `src/router/config.ts`：在对应布局 children 下注册路由（name 必须唯一，权限校验依赖它）
4. 权限码与后端 `admin_route` 集合的 code/routeName 对应，需同步后端种子数据（`vxe-admin-node/src/api/reset.ts`）
5. 操作列按钮用 `permission-code` 控制显隐；删除/保存前用 `VxeUI.modal.confirm` 确认

### 参考示例（views/demoOne~demoFive）

- demoOne：grid 行内编辑模式（editConfig mode: 'row' + keepSource + save 批量提交）
- demoTwo：列表/新增/编辑独立页面模式
- demoThree：弹窗（modal）编辑模式
- demoFour：抽屉（drawer）编辑模式
- demoFive：按键触发编辑 + 详情页模式

### 环境变量

- `.env`：`VITE_APP_SERVER_PORT`（10084）、`VITE_APP_BASE_PATH`、`VITE_APP_CDN_URL`、`VITE_APP_ADMIN_API_URL`
- `.env.development.local`：`VITE_APP_ADMIN_DEV_API_URL`（开发代理目标，不提交）
- 新增变量需 `VITE_` 前缀才能在客户端使用

## 与后端的对应关系

| 前端 | 后端（vxe-admin-node） |
| --- | --- |
| src/api/login.ts | src/api/admin/login.ts |
| src/api/user.ts | src/api/admin/user.ts |
| src/api/role.ts | src/api/admin/role.ts |
| src/api/permissions.ts | src/api/admin/permissions.ts |
| src/api/route.ts | src/api/admin/route.ts |
| src/api/dict.ts | src/api/admin/dict.ts |
| src/api/log.ts | src/api/admin/log.ts |
| src/api/upload.ts | src/api/admin/upload.ts |
| src/api/demo.ts | src/api/admin/demo.ts |

响应结构：`{ code: 200, data, msg, page?: { pageSize, currentPage, total }, status }`；登录信息接口返回 `roleList`（角色选项）与 `routeList`（菜单/权限码树）。