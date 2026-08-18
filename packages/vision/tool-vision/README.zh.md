# @deepseek-ai/dsh-tool-vision

[English](README.md) | 中文

为主模型无法读取图像像素的智能体添加 `analyze_image`。随附预设会通过已配置的 `openrouter` 路由，把所选持久化附件和智能体的问题发送给 `google/gemini-2.5-flash-lite`。

## 配置

在环境中设置 `OPENROUTER_API_KEY`，或在“模型”页面为 **OpenRouter Vision** 输入密钥。Cordis 插件接受 `provider`、`model` 和 `maxTokens`；部署可选择其他 OpenRouter 视觉模型，无需修改工具。

## 模型体验

### 视觉指引、附件引用和工具

#### 模型看到的内容

纯文本路由收到确定性的 `<attached_image>` 引用，而不是不受支持的像素内容。系统提示要求智能体在用户请求依赖附件时调用 `analyze_image`，并询问与任务相关的具体证据。只有图片而没有文本时，工具使用全面描述和 OCR 指令。工具结果包含视觉模型的文本分析。支持图像的主路由仍然收到原生图像块。

#### Token 影响

指引和工具 schema 增加固定的请求前缀。每个附件引用很小；分析结果随所需视觉细节增长，并保留在工具调用历史中直到压缩。

#### KV Cache 影响

配置和工具可见性不变时，指引和 schema 的前缀稳定。新的附件引用和分析结果是仅追加的会话内容。

## 已知限制和延期工作

- **每次调用一张图片** — 比较需要多次调用，并且每次调用由 OpenRouter 单独计费。
- **仅限光栅图像** — 视频、PDF 和文档分析不属于本包范围。
