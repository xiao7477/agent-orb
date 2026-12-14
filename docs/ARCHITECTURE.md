# Architecture

## Configuration

角色方案由形状、材质、表情、场景和配件配置组成。src/core/catalog.ts 定义可选项、默认值和导入校验；JSON 导入与导出使用同一份配置结构。

## Shared contours and faces

src/engine/core/shapes.ts 是二维轮廓的来源。SVG 预览、Three.js 模型和配件锚点共用这些轮廓，减少不同渲染模式之间的位置差异。

表情编译器把三套表情风格转换成统一的笔画和动作数据。形状适配器会为窄轮廓调整表情尺寸。

## Rendering

components/OrbRenderer.tsx 创建 Three.js 场景并显示实时 3D 角色。components/OrbSvg.tsx 提供轻量 SVG 预览和不支持 WebGL 时的备用渲染。

纯色和线条样式走 SVG 路径；软胶、柔光、毛绒和立体色块使用各自的 Three.js 材质。

## Accessories and lifecycle

src/engine/three/accessories.ts 组合全局配件。每个配件工厂返回网格、几何体和材质；角色重建或卸载时统一释放资源。

src/components/AccessoryPanel.tsx 管理配件选择和参数编辑。角色保存、草稿恢复和方案导入导出由设计器统一处理。
