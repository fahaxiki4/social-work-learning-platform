# 社会工作学习平台

Vue 3、Vite、Quill、Express 和 MySQL 实现的学习网站。支持章节阅读、思维导图、全局重点、个人高亮和笔记、练习记录、案例分析与管理后台。

> 本仓库仅包含程序代码与示例数据，不包含教材原文、题库和真实账户。**如需教材内容，请通过 GitHub 联系作者 [@fahaxiki4](https://github.com/fahaxiki4) 或在仓库提交 Issue。**

## 在本地运行

1. 准备 Node.js 22、npm 和 MySQL 8。创建独立的空数据库，使用 utf8mb4。给本地数据库用户授予该库的建表和读写权限。
2. 在 client 目录执行 `npm ci` 和 `npm run build`。在 server 目录执行 `npm ci`。
3. 将 server/.env.example 复制为 server/.env，填写 DB_USER、DB_PASSWORD、DB_NAME。用 `node -p "require('node:crypto').randomBytes(32).toString('hex')"` 在本机生成 JWT_SECRET，填入配置并保密。使用远程数据库时还需修改主机和端口。
4. 在 server 目录执行一次 `node setup.js`。它会在空库创建七张表并打印两组随机登录信息。请私下保存，不要提交终端记录。已有数据的库会被拒绝初始化。
5. 在 server 目录执行 `npm start`，打开 http://localhost:3000 。也可在 client 目录执行 `npm run dev`，通过 http://localhost:5173 开发。

## 内容与配置

- 两门课共 21 章使用简短示例，包含示例侧注、每章一道练习和每门课一个案例。示例用于展示操作，有重复内容。原教材、题库、个人笔记、真实账户和数据库快照均未随源码分发。
- 默认阅读文字版。若有使用授权，可将 PDF 放在 server/books 或使用 BOOKS_DIR 指定绝对路径。文件名按 server/src/config/books.js 中的实务 cleanFilename 和概论 filename 配置，页码和导图见 chapterCatalog.js。
- 管理员可维护正文、题库、案例和账号。导图优先使用章节目录配置。全局重点默认读取 server/src/data/example.json，私有数据可放在同目录的 chapterFocusMarks.json。
- AI 功能可选。仅在 server/.env 中配置自己的 DEEPSEEK_API_KEY。案例答案和思路均缺失时，服务会把案例发给配置的模型服务并保存结果。批量生成脚本也会调用外部服务并写库，可能产生费用。
- scripts 和 server/src/scripts 包含可选的重点提取、正文重建、题目生成及回归工具。处理教材所需的源文件放在 private 下，具体路径见脚本。正文重建会覆盖内容，先在独立库验证。Python 工具依赖见各文件导入。浏览器回归工具需另装 Playwright 和 Chromium，使用 QA_USER 和 QA_PASSWORD，部分检查依赖完整教材和题库。
- 保留了后端注册接口和原有跨域行为。公开部署前应按实际需要配置注册权限、跨域来源和 HTTPS。勿提交本地配置、日志、教材或数据导出。

## 教材内容

本仓库不包含教材原文、题库、个人笔记或真实账户。如需教材内容、完整版数据或相关说明，请通过 GitHub 联系作者 [@fahaxiki4](https://github.com/fahaxiki4)，或在仓库提交 Issue。教材与真题版权归原作者及出版方所有，仅供学习交流使用。

## 许可

本项目采用 [MIT License](LICENSE)。使用或分发代码时，请保留版权声明和许可声明。

仓库仅包含程序代码与示例数据，不包含教材原文、真实题库、个人笔记或真实账户。章节目录、章节标题与页码范围仅用于定位本地自有教材，使用教材内容前请自行确认相应授权。
