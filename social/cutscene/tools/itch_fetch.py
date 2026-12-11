"""Download a free pack from a creator's itch.io page (the same steps the page's own Download button takes).

python3 itch_fetch.py CREATOR SLUG NAME_PART OUT.zip
e.g. python3 itch_fetch.py quaternius universal-base-characters "[Standard]" ubc.zip   (Quaternius packs are CC0)
"""
import json, re, subprocess, sys, urllib.parse, urllib.request, http.cookiejar

creator, slug, part, out = sys.argv[1:5]
base = f'https://{creator}.itch.io/{slug}'
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [('User-Agent', 'Mozilla/5.0'), ('X-Requested-With', 'XMLHttpRequest')]
page = op.open(base).read().decode()
csrf = re.search(r'csrf_token" value="([^"]+)"', page).group(1)
dl = json.loads(op.open(base + '/download_url', urllib.parse.urlencode({'csrf_token': csrf}).encode()).read())['url']
d = op.open(dl).read().decode()
up = None
for m in re.finditer(r'data-upload_id="(\d+)"', d):
    t = re.search(r'title="([^"]+)"', d[m.end():m.end() + 800])
    if t and part in t.group(1):
        up = m.group(1); break
if not up:
    sys.exit(f'no upload matching {part!r} on {base}')
csrf2 = re.search(r'csrf_token" value="([^"]+)"', d).group(1)
url = json.loads(op.open(f'{base}/file/{up}?source=game_download', urllib.parse.urlencode({'csrf_token': csrf2}).encode()).read())['url']
subprocess.run(['curl', '-fsSL', '--retry', '3', '-m', '1200', '-o', out, url], check=True)
print('fetched', out)
