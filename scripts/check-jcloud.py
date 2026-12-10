"""지정한 서비스 주소에서 HTML과 로컬 JS/CSS 자산의 응답을 확인한다."""
import sys
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen


class EntryAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("type") == "module" and attrs.get("src"):
            self.assets.append(("js", attrs["src"]))
        if tag == "link" and "stylesheet" in attrs.get("rel", "").split() and attrs.get("href"):
            self.assets.append(("css", attrs["href"]))


def check(url):
    with urlopen(url, timeout=10) as page:
        base = page.geturl()
        if page.headers.get_content_type() != "text/html":
            raise ValueError("HTML 대신 다른 형식이 반환되었습니다.")
        parser = EntryAssets()
        parser.feed(page.read().decode("utf-8"))
    kinds = set()
    for kind, path in parser.assets:
        asset = urljoin(base, path)
        if urlsplit(asset).netloc != urlsplit(base).netloc:
            continue
        with urlopen(asset, timeout=10) as response:
            mime = response.headers.get_content_type()
            valid = mime in ("application/javascript", "text/javascript") if kind == "js" else mime == "text/css"
            if not valid or not response.read(1):
                raise ValueError(f"자산 응답 오류: {asset} ({mime})")
        kinds.add(kind)
        print("OK", asset)
    if kinds != {"css", "js"}:
        raise ValueError("빌드된 로컬 JS 또는 CSS 주소를 찾을 수 없습니다.")
    print("OK", base)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("사용법: python3 scripts/check-jcloud.py 서비스주소/Term-Project/")
    try:
        check(sys.argv[1])
    except (OSError, ValueError) as error:
        sys.exit(str(error))
