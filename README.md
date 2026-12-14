# Agent Orb

Agent Orb 是一个可组合的 3D Agent 形象设计器，也提供可嵌入 React 项目的角色组件。

## 启动

    npm install
    npm run dev

然后在浏览器打开 http://127.0.0.1:5197/ 。

## 功能

- 14 种轮廓、6 种材质和 3 套表情风格。
- 贝雷帽、圆框眼镜、领结、烟斗、耳机、悬浮小手、教官魔杖和魔法书等配件。
- 实时 3D 预览、动作状态、鼠标跟随和视角调整。
- 本地保存角色方案，并导入或导出 JSON、PNG 和 SVG。
- 纯色与线条材质使用轻量 SVG 渲染。

角色草稿和收藏保存在浏览器本地。SVG 导出不包含毛发和 3D 材质效果。

## React 组件

组件入口位于 src/index.ts。运行下面的命令可构建 React 组件和类型声明：

    npm run build:react

目前未发布到 npm。package.json 保留 private 设置，防止意外发布软件包。

## 常用检查

    npm run build
    npm run verify

## 目录

- src/core：形状目录、角色配置、配件数据和导出逻辑。
- src/engine：共享的形状、表情、动作及 Three.js 渲染逻辑。
- src/components：设计器界面与可复用 React 组件。
- docs/ARCHITECTURE.md：代码结构说明。

## 许可证

本项目使用 MIT 许可证，详见 LICENSE。
