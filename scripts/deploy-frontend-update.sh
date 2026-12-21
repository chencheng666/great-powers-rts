#!/usr/bin/env bash
set -euo pipefail
# 只更新静态页面，不重启对战进程、不覆盖战绩、不删除旧版哈希资源。
archive="${1:?请提供发布包路径}"
expected="${2:?请提供发布包 SHA256}"
release="${3:?请提供发布编号}"
[[ "$release" =~ ^[0-9A-Za-z-]+$ ]]
printf '%s  %s\n' "$expected" "$archive" | sha256sum -c -
current=$(readlink -f /opt/great-powers/current)
[[ "$current" == /opt/great-powers/releases/* && -d "$current/dist" ]]
root="$current/dist"
stage=$(mktemp -d)
backup="/opt/great-powers/frontend-backups/$release"
[[ ! -e "$backup" ]]
pages=(index.html)
switched=false
finish() {
  result=$?
  if [[ "$result" != 0 && "$switched" == true ]]; then
    for page in "${pages[@]}"; do
      if [[ -f "$backup/$page" ]]; then
        install -m 644 "$backup/$page" "$root/$page.rollback"
        mv -Tf "$root/$page.rollback" "$root/$page"
      elif [[ -f "$backup/$page.was-absent" ]]; then
        rm -f "$root/$page"
      fi
    done
    printf '校验失败，已恢复上一版页面\n'
  fi
  rm -rf "$stage"
  exit "$result"
}
trap finish EXIT
tar -xzf "$archive" -C "$stage"
install -d "$backup"
# 可选同步官网和下载页，白名单内的每页均先备份，再统一校验。
for page in admin/admin.js assets/licenses/third-party-assets.txt official/third-party-assets.txt official/index.html official/site.js official/articles/v3-20261106/index.html downloads/index.html downloads/manifest.json utools/privacy/index.html release.json; do
  if [[ -f "$stage/$page" ]]; then pages+=("$page"); fi
done
for page in "${pages[@]}"; do
  if [[ -f "$root/$page" ]]; then
    install -d "$backup/$(dirname "$page")"
    install -m 644 "$root/$page" "$backup/$page"
  elif [[ "$page" == utools/privacy/index.html || "$page" == assets/licenses/third-party-assets.txt || "$page" == official/third-party-assets.txt ]]; then
    install -d "$backup/$(dirname "$page")"
    touch "$backup/$page.was-absent"
  else
    exit 1
  fi
done
for file in "$stage"/assets/*; do
  if [[ "$file" == "$stage/assets/licenses" && -d "$file" ]]; then continue; fi
  [[ -f "$file" ]]
  name=$(basename "$file")
  [[ "$name" =~ ^[0-9A-Za-z_.-]+\.(js|css|svg|png|webp|glb)$ || "$name" =~ ^mountain-sea-(calm|battle)-[0-9A-Za-z_-]+\.m4a$ || "$name" =~ ^battle-montage-vp8-[0-9A-Za-z_-]+\.webm$ || "$name" =~ ^THIRD-PARTY-ASSETS-[0-9A-Za-z_-]+\.txt$ ]]
  if [[ -e "$root/assets/$name" ]]; then cmp "$file" "$root/assets/$name"; else install -m 644 "$file" "$root/assets/$name"; fi
done
# 群码按日期新增文件，避免旧页面和缓存指向另一张二维码。
if [[ -d "$stage/official/assets/community" ]]; then
  install -d "$root/official/assets/community"
  for file in "$stage"/official/assets/community/*; do
    [[ -f "$file" ]]
    name=$(basename "$file")
    [[ "$name" =~ ^wechat-group-[0-9]{8}\.png$ ]]
    target="$root/official/assets/community/$name"
    if [[ -e "$target" ]]; then cmp "$file" "$target"; else install -m 644 "$file" "$target"; fi
  done
fi
# 新离线包只新增，同名历史包必须完全一致，不能覆盖玩家正在下载的文件。
if [[ -d "$stage/downloads/packages" ]]; then
  install -d "$root/downloads/packages"
  for file in "$stage"/downloads/packages/*; do
    [[ -f "$file" ]]
    name=$(basename "$file")
    [[ "$name" =~ ^[0-9A-Za-z_.-]+\.(zip|upxs)$ ]]
    if [[ -e "$root/downloads/packages/$name" ]]; then cmp "$file" "$root/downloads/packages/$name"; else install -m 644 "$file" "$root/downloads/packages/$name"; fi
  done
fi
for page in "${pages[@]}"; do
  install -d "$root/$(dirname "$page")"
  install -m 644 "$stage/$page" "$root/$page.next"
done
cd "$root"
sha256sum -c "$stage/frontend.sha256"
switched=true
for page in "${pages[@]}"; do
  mv -Tf "$root/$page.next" "$root/$page"
done
curl --fail --silent http://127.0.0.1:8088/api/health
for page in "${pages[@]}"; do
  curl --fail --silent "http://127.0.0.1:8088/$page" -o "$stage/published.html"
  cmp "$stage/$page" "$stage/published.html"
done
install -m 644 "$stage/frontend.sha256" "$backup/frontend.sha256"
printf '\n前端发布成功：%s；对战进程未重启\n' "$release"
