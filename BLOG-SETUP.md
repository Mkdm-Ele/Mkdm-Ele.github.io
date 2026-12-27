# GitHub Markdown 博客

## 现在可用的本地写作

在主页项目中运行 `npm run dev`。打开 [本地编辑器](http://127.0.0.1:5173/admin/) 或 [本地博客](http://127.0.0.1:5173/blog/)。只在可信的个人电脑使用开发服务，不要通过隧道或反向代理公开它。开发服务仅接受本机回环地址，不需要 GitHub 登录。本机其他用户也可能访问正在运行的开发服务。

本地原稿独立存放在 `$HOME/Mkdm-Ele-blog`。可用环境变量 `BLOG_CONTENT_DIR` 覆盖。原稿在 `posts/<id>.md`，文件头用 JSON 引号保存每个 YAML 标量，正文是 Markdown。图片在 `images/`。可直接编辑正文，改动元数据时也要更新 `updated_at`。不要改文件名或 id。Worker 自动维护的 `index.json` 只缓存元数据，不用手动改。

本地保存写到磁盘，不会自动提交或同步远程。在线编辑器保存直接提交到私有仓库。两种方式混用前先同步，避免把本地旧版本覆盖到线上。建议上线后日常直接使用在线编辑器。

## 首次上线

1. 登录 Mkdm-Ele，在 [GitHub 新建仓库](https://github.com/new)，名称为 `Mkdm-Ele-blog`，选择 **Private**，不要初始化 README。确认可见性后，在 PowerShell 推送已经初始化好的本地原稿库。

```powershell
git -C "$HOME/Mkdm-Ele-blog" remote -v
git -C "$HOME/Mkdm-Ele-blog" status
git -C "$HOME/Mkdm-Ele-blog" push -u origin main
```

首次提交只有 README 和忽略规则。如果已在本机写了文章，先检查并提交需要同步的 posts 和 images 文件。请勿提交令牌、原始数据库导出或其他无关文件。

2. 在 [GitHub 创建 fine-grained tokens](https://github.com/settings/personal-access-tokens/new)，各自只选一个仓库，设置到期提醒。仅在下表列出的服务中配置。不要把任何令牌放入源码、聊天或 VITE 变量。

| 名称 | 只选该仓库 | Repository permissions | 保存位置 |
| --- | --- | --- | --- |
| BLOG_READ_TOKEN | Mkdm-Ele-blog | Contents 只读 | 主页仓库 Actions secret |
| CONTENT_TOKEN | Mkdm-Ele-blog | Contents 读写 | Worker secret |
| DEPLOY_TOKEN | Mkdm-Ele.github.io | Actions 读写 | Worker secret |

3. 在主页项目根目录登录 Cloudflare 并创建 Worker。首次部署用于获得固定的 HTTPS 地址，密钥配置完成前还无法登录。若已有 workers.dev 子域名，可提前确定地址。

```powershell
$env:npm_config_cache = Join-Path $env:LOCALAPPDATA 'npm-cache'
npx.cmd wrangler@4 login
npx.cmd wrangler@4 deploy
```

4. 在 [GitHub OAuth Apps](https://github.com/settings/developers) 新建独立的 OAuth App。Homepage URL 使用 `https://mkdm-ele.github.io`。Authorization callback URL 使用 `https://<实际 Worker 域名>/api/callback`。这是 Worker 的回调地址，不是主页的 /admin/。Worker 只用 OAuth 校验身份，管理员固定为 wrangler.toml 中的 GitHub 数字 ID 174559796。它不向登录者请求仓库权限。会话为 8 小时的同源 HttpOnly Cookie。

5. 在项目目录执行下列命令，按提示逐一输入 OAuth App 的 Client ID、Client Secret 和上面两个 Worker 令牌。最后一条在本机生成独立的签名密钥，直接通过管道写入。更换签名密钥将使现有登录失效。

```powershell
npx.cmd wrangler@4 secret put CLIENT_ID
npx.cmd wrangler@4 secret put CLIENT_SECRET
npx.cmd wrangler@4 secret put CONTENT_TOKEN
npx.cmd wrangler@4 secret put DEPLOY_TOKEN
node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('hex'))" | npx.cmd wrangler@4 secret put SESSION_SECRET
```

6. 在 [主页 Actions Secrets](https://github.com/Mkdm-Ele/Mkdm-Ele.github.io/settings/secrets/actions) 添加 BLOG_READ_TOKEN。在 [Actions Variables](https://github.com/Mkdm-Ele/Mkdm-Ele.github.io/settings/variables/actions) 添加 VITE_WRITER_ORIGIN，值为上述 Worker 的 HTTPS 地址，不带路径。主页仓库 Pages 的发布源选择 GitHub Actions。确认新的主页代码及工作流已合并到 main，运行 [Deploy new homepage](https://github.com/Mkdm-Ele/Mkdm-Ele.github.io/actions/workflows/deploy-homepage.yml)。不要在缺少凭据时替换线上站点。

7. 首次部署后通过 [Writer’s desk](https://mkdm-ele.github.io/admin/) 进入 Worker。先保存草稿，用无痕窗口检查草稿没有出现在公开列表里。确认无误后再发布正式文章。发布、撤稿和删除公开文章会触发重建。保存到 GitHub 与站点部署成功是两个步骤，Actions 成功后才对访客生效。若触发失败请手动运行同一工作流。手动向私有仓库推送也需手动运行工作流。

## 发布和隐私

- 网站使用 `npm run build` 生成全新的 dist，公开列表为 `blog/posts.json`，正文为 `blog/posts/<slug>.json`，保留 `/blog/?post=slug`。读者不需要数据库、GitHub API 或 Worker。仅复制发布正文中引用的本地图片。撤稿无法收回别人已下载的副本。
- Worker 用 GitHub Git Data API 原子提交 Markdown 和缓存，拒绝公开原稿仓库，检查版本冲突。上传图片会先存在私有仓库，删除文章不会连带删除图片或 Git 历史。编辑管理员身份或站点域名时同时更新 wrangler.toml 与 OAuth 设置。
- 只给可信的维护者主页仓库的写入权限，保护 main 分支和 Actions 工作流。构建过程需要读取私有内容。不要将 .blog-source 或整个工作区上传为 Pages 产物。
- 仅在本地写作时也可使用 `npm run build` 和 `npm run preview` 检查公开页面。预览服务器不提供写作接口。

## 导入旧数据

Supabase 恢复后，从可信的管理员后台导出 blog_posts 全表为 JSON 数组，含草稿和完整正文。把 blog-images 桶按原目录下载到本机。备份请放在两个 Git 仓库之外。执行示例：

```powershell
npm.cmd run blog:import -- "D:\backup\blog_posts.json" "D:\backup\blog-images"
npm.cmd run build
```

脚本保留 id、slug、状态和时间，将旧公开图片地址改为站内路径。遇到重复记录、缺图或无法识别的旧地址会报错。检查本地编辑器和公开预览，确认无误后提交私有原稿仓库并重新部署。旧 SQL 和环境文件只用于恢复，无需为新网站配置 Supabase。
