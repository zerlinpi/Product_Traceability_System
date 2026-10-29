/// <reference types="vite/client" />
interface ImportMetaEnv {
  // Auto generate by env-parse
  /**
   * 接口基础地址（Flask 同源提供 /api）
   */
  readonly VITE_APP_API_BASEURL: string
  /**
   * 应用配置面板（仅开发环境显示，用于调试布局与主题）
   */
  readonly VITE_APP_SETTING: boolean
  /**
   * localStorage/sessionStorage 前缀；与旧版界面保持一致，工位标识 pts_station_id_v2 可无缝沿用
   */
  readonly VITE_APP_STORAGE_PREFIX: string
  /**
   * 网站标题
   */
  readonly VITE_APP_TITLE: string
  /**
   * 开发服务器代理目标（本地 start.bat 默认监听 5080）
   */
  readonly VITE_DEV_API_TARGET: string
}
