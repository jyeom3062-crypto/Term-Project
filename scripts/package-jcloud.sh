#!/usr/bin/env bash
set -euo pipefail
# 프로젝트 루트에서 빌드가 성공한 직후 실행한다.
[[ -s dist/index.html && -d dist/assets ]] || {
    echo 'dist/index.html 또는 dist/assets가 없습니다. 먼저 npm run build를 실행하세요.' >&2
    exit 1
}
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/Term-Project"
cp -R dist/. "$stage/Term-Project/"
archive="term-project-$(git rev-parse --short HEAD).tar.gz"
tar -czf "$stage/site.tar.gz" -C "$stage" Term-Project
mv "$stage/site.tar.gz" "$archive"
echo "$archive"
