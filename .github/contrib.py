# Junta o calendário de contribuições das duas contas em data/contrib.json.
# A página pública https://github.com/users/<conta>/contributions não precisa
# de login; o nível de cada dia (0 a 4) é o mesmo dos quadradinhos verdes.
import json, re, urllib.request

CONTAS = ["sudo-apt-wabbe", "wabbe-flatpak"]
dias, total = {}, 0
for conta in CONTAS:
    req = urllib.request.Request(f"https://github.com/users/{conta}/contributions", headers={"User-Agent": "portfolio-action"})
    html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
    for td in re.findall(r"<td[^>]*ContributionCalendar-day[^>]*>", html):
        d, n = re.search(r'data-date="([\d-]+)"', td), re.search(r'data-level="(\d)"', td)
        if d and n:
            dias[d[1]] = max(dias.get(d[1], 0), int(n[1]))
    m = re.search(r"([\d,]+)\s+contributions?\s+in the last year", html)
    if m:
        total += int(m[1].replace(",", ""))

with open("data/contrib.json", "w") as f:
    json.dump({"total": total, "days": [[k, dias[k]] for k in sorted(dias)]}, f, separators=(",", ":"))
print(total, "contribuições,", len(dias), "dias")
