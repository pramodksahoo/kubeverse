# GitHub Pages deployment | existing repository

Verified public repo on 2026-12-01: https://github.com/pramodksahoo/kubeverse, branch `master`, MIT LICENSE and .gitignore. Existing site https://pramodksahoo.github.io/ is a separate blog. Target project site (not yet verified live): https://pramodksahoo.github.io/kubeverse/. No new account, CNAME or paid hosting required. GitHub Pages free for public repository subject to limits and policies.

## Setup
```sh
git clone https://github.com/pramodksahoo/kubeverse.git
cd kubeverse
git status
git branch --show-current
```
Copy kit into root, preserve existing files. Codex scaffolds app and package scripts, choose supported Node LTS (template uses Node 24; verify at implementation), npm lockfile. Use `base: '/kubeverse/'` in Vite. React Router HashRouter routes e.g. `/kubeverse/#/world/kubernetes/mission/living-cluster`; static server sees only `/kubeverse/`. Use imported assets or `${import.meta.env.BASE_URL}assets/...`; no `/assets/...` root paths. Worker `new Worker(new URL('./worker.ts', import.meta.url), {type:'module'})`; WASM/Monaco assets project-relative. No custom 404 SPA routing needed. Verify Vite dev/preview and production at base. Do not overwrite blog files. GitHub Pages URL path does not guarantee isolation (same origin); namespace storage.

## Publish
1. In KubeVerse repo Settings → Pages → Build and deployment → Source → GitHub Actions. Requires repo owner/admin and available Pages.
2. After tests and app scripts are implemented, copy/adapt `templates/pages.yml` to `.github/workflows/pages.yml`; verify action versions and actual branch. Keep `master` unless owner deliberately changes branch. Workflow tests and builds, uploads `dist/`, deploys only on successful branch push or manual trigger on default branch. Pull requests only test; no deploy. Set permissions least privilege, concurrency, environment github-pages.
3. Review changes, commit and push only with owner approval. Actions run shows Pages deployment URL. Check browser console, asset paths, hash deep link, direct reload, worker/WASM, fallback and session. Confirm no changes to blog. If no deployment, inspect Actions and Pages setting rather than claiming live.
4. Optional blog link, with separate owner approval: `<a href="https://pramodksahoo.github.io/kubeverse/">Interactive Labs · KubeVerse</a>`. Add to blog navigation or relevant Kubernetes articles in blog's own repository; KubeVerse repo does not change it.

## Cost and limits
GitHub Pages serves static output, not Node/Go servers. Public standard CI runners and Pages generally free within terms/limits; no paid runner or external storage required. Pages published site limit 1 GB, soft bandwidth 100 GB/month, build/other limits apply; target <100 MiB build and lazy assets. No guarantees of unlimited usage. If traffic grows, optimize before considering alternatives. No custom domain needed. Reference links: https://vite.dev/guide/static-deploy ; https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site ; https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits .
