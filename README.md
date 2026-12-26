# 轻译 · 划词翻译

**[下载最新版本](https://github.com/KaymasterTX/qingyi/releases/latest)** · 在 Assets 里选择 `qingyi-v1.1.2.zip`，解压后加载直接含 `manifest.json` 的文件夹。无需密钥。点击翻译后，所选文字会发送至在线服务。

在网页或 PDF 里选中文字，点「译」查看翻译、英文释义、搭配和例句。卡片可朗读原文和译文，也可以单独调整字号和宽度。

**版本 1.1.2**　·　Manifest V3　·　Chrome 125 或更高版本　·　无需构建或填写 API Key

## 安装与体验

1. 把发布包解压到一个可以长期保留的目录。若使用 GitHub 的 Source code，请进入解压后的项目根目录。
2. 打开 `chrome://extensions`，启用「开发者模式」，点击「加载已解压的扩展程序」。
3. 选择**直接包含 `manifest.json` 的项目根目录**。在扩展列表中固定轻译，刷新已打开的网页。
4. 在普通网页里选中 `research`，点击选区旁的「译」。卡片底部提供实际使用的词典或翻译来源。

更新文件后，在扩展管理页点「重新加载」，再刷新原来的页面。浏览器设置页和扩展商店等受限页面不能使用划词按钮。

| 想做什么 | 操作 |
| --- | --- |
| 开启或关闭划词 | 点扩展图标，在弹窗中切换「划词翻译」开关，或按 `Alt + Shift + T` |
| 打开当前在线 PDF | 按 `Alt + Shift + P`，也可以在扩展弹窗粘贴 PDF 直链 |
| 打开本地 PDF | 在弹窗中点「打开阅读器 / 选择本地 PDF」，选择文件 |
| 只听清了单词的后半段 | 在「朗读预热」里提高等待时长，再试一次 |
| 页面无法注入按钮 | 尝试复制文字，使用扩展里的手动翻译 |

PDF 阅读器由本地打包的 PDF.js 驱动。扫描件没有文字层时无法直接划词。本版本不提供 OCR。在线文档若要求额外登录或链接已经失效，需先在原网站取得访问权限。

## 使用前须知

页面划词按钮和 PDF 渲染均在本机运行。点击翻译会把所选文本发送给在线服务，英文单词还可能用于补查例句和词义。不要提交机密文本。公共网页接口的可用性可能变化，使用前请了解[权限和数据处理](PRIVACY.md)以及[第三方声明](THIRD_PARTY.md)。

## 离线检查

在项目根目录用 Node.js 24 运行以下命令。测试以模拟响应检查翻译、PDF 地址解析、设置、音频输出和后台消息。

```sh
node --test --test-isolation=none translator.test.cjs tests/background.test.cjs tests/settings.test.cjs tests/pdf-source.test.cjs tests/audio-output.test.cjs
```

如需制作运行包，使用 Python 3 执行 `python tests/package.py`。脚本按清单写入 `release/`，包括第三方许可和字体源文件。请保留随附的许可材料。

## 署名分享与商业授权

欢迎署名分享原版及非商业修改版。请注明 [KaymasterTX](https://github.com/KaymasterTX) 和[项目出处](https://github.com/KaymasterTX/qingyi)，保留许可及版权声明，并说明所做修改。**商业使用须事先取得明确书面授权。**

详见[使用许可](LICENSE)。以上条件只适用于作者有权授权的部分。第三方组件及上游贡献保留各自许可。参见[第三方说明](THIRD_PARTY.md)。
