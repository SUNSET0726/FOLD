# 折页本机文件服务

在折页目录双击「启动本机转换.cmd」，保留窗口。另一个终端在 pwa 目录运行 `node server.js --studio`，打开 http://127.0.0.1:5196/tools 。已经运行时无需重复启动。

- Node 仅监听 127.0.0.1:5197，允许本机预览 5193 至 5196。不要转发到公网。每份输入最多 40 MB，扫描 PDF 最多 25 页。服务使用临时目录，完成后尝试清理。浏览器会保留最近 30 条转换记录及新生成的文件，可在转换记录中移除。简易打印、旧记录没有副本。
- 本机已有依赖。换机器推荐 Python 3.12，在 backend 下执行 `python -m pip install -r requirements.txt --target packages`。可通过 FOLD_PYTHON 指定解释器，默认依次尝试本机 Codex Python 和 PATH 的 python。
- DOCX、XLSX、PPTX 转 PDF 需 LibreOffice（可设 FOLD_OFFICE 为 soffice 程序路径）或 Windows 桌面 Office。使用后者时请先关闭相应应用。仅处理可信文件。PDF 转 DOCX 适合文字层文件，纯扫描件请走扫描识字后校对。Markdown 只覆盖基本结构。
- Windows 环境启动服务后可用同一解释器运行 `python check.py md ocr docx xlsx pptx pdf` 生成测试样本，检查输出中每项 PASS。浏览器联测见 pwa/verify-integration.cjs，需 Playwright 和 Chrome。
- 未在公网部署。分发前需审查 pdf2docx、PyMuPDF、OCR 模型等依赖许可，勿打包本机 Office 或 packages。
