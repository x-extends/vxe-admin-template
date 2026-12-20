import { VxeUI } from 'vxe-pc-ui'

// 创建一个超链接渲染器
VxeUI.renderer.add('MyTableCellLink', {
  // 默认显示模板
  renderTableDefault (renderOpts, renderParams) {
    return <vxe-link href="https://vxeui.com" status="primary" target="_blank">VxeUI 官网</vxe-link>
  }
})
