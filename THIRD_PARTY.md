# 第三方组件和服务

项目根目录的授权仅覆盖作者有权许可的部分。以下组件保留其各自的使用、修改与分发条件，重发本扩展时请一并保留这些文件。

## 本地 PDF 阅读组件

本仓库包含 Mozilla [PDF.js](https://github.com/mozilla/pdf.js) 的 [pdfjs-dist 6.5.438](https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz) 运行文件。上游模块和 Worker 的文件名以及文本层 CSS 的提取方式见 [BUNDLED.md](vendor/pdfjs/BUNDLED.md)。

| 组件 | 随附的完整声明 |
| --- | --- |
| PDF.js | [Apache License 2.0](vendor/pdfjs/LICENSE) |
| Adobe CMaps 与颜色配置 | [CMaps](vendor/pdfjs/cmaps/LICENSE) · [ICC](vendor/pdfjs/iccs/LICENSE) |
| PDF 标准字体 | [Foxit](vendor/pdfjs/standard_fonts/LICENSE_FOXIT) · [Liberation](vendor/pdfjs/standard_fonts/LICENSE_LIBERATION) |
| 解码和执行组件 | [JBIG2](vendor/pdfjs/wasm/LICENSE_JBIG2) · [OpenJPEG](vendor/pdfjs/wasm/LICENSE_OPENJPEG) · [QCMS](vendor/pdfjs/wasm/LICENSE_QCMS) · [QuickJS](vendor/pdfjs/wasm/LICENSE_QUICKJS) |
| PDF.js 对应的适配代码 | [JBIG2](vendor/pdfjs/wasm/LICENSE_PDFJS_JBIG2) · [OpenJPEG](vendor/pdfjs/wasm/LICENSE_PDFJS_OPENJPEG) · [QCMS](vendor/pdfjs/wasm/LICENSE_PDFJS_QCMS) · [QuickJS](vendor/pdfjs/wasm/LICENSE_PDFJS_QUICKJS) |

### Liberation Sans 字体源文件

随附的四种字体均标注为 1.07.4。其许可证为 GPL 第 2 版附字体例外，详见上表中的 Liberation 许可文件。相关说明也可查阅[字体项目](https://github.com/liberationfonts/liberation-1.7-fonts)。

仓库附带 [Liberation Fonts 1.07.4 上游源码包](vendor/liberation-source/fonts-liberation_1.07.4.orig.tar.gz)，内含可编辑的 SFD 字体源文件、构建脚本、作者名单和许可证。此归档来自 [Debian 源码镜像](https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz)。SHA-256 与 [Debian 的源包说明](https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4-11.dsc) 一致。

```text
ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406
```

## 在线服务

- [有道词典](https://dict.youdao.com/)和 [Google 翻译](https://translate.google.com/)提供在线查询功能。接口可能更改、限流或暂时不可用。
- [Free Dictionary API](https://dictionaryapi.dev/) 提供部分英文释义及例句。具体来源和许可依返回词条中的署名与链接而定，可能包含 [Wiktionary](https://en.wiktionary.org/) 的内容。
- 在线查询结果保留原有权利。复制、公开或再利用结果时，请遵守相关服务条款及词条的署名、共享等要求。项目与以上服务无官方隶属关系。
