"""Read a local EN/FR Google Search Console Performance workbook. No network or writes."""
import argparse
from datetime import date, datetime
from math import isfinite
from urllib.parse import urlsplit

from openpyxl import load_workbook


def rows(book, *names):
    sheet = next((book[n] for n in names if n in book.sheetnames), None)
    if sheet is None:
        raise ValueError(f"Missing sheet {names[0]}")
    values = iter(sheet.values)
    headers = next(values)
    if len(headers) < 5 or headers[1] not in ("Clicks", "Clics") or headers[2:5] != ("Impressions", "CTR", "Position"):
        raise ValueError(f"Expected standard Search Console columns in {sheet.title}")
    for row in values:
        key, clicks, impressions, _, position = row[:5]
        if key is None:
            continue
        if not all(isinstance(n, (float, int)) and isfinite(n) and n >= 0 for n in (clicks, impressions)):
            raise ValueError(f"Missing or invalid counts in {sheet.title}")
        yield key, int(clicks), int(impressions), position


def day(value):
    if isinstance(value, datetime):
        return value.date()
    return value if isinstance(value, date) else date.fromisoformat(value)


def candidates(book, limit):
    # Chart is the only aggregate. Page and query tables are independent, truncated samples.
    dates = list(rows(book, 'Chart', 'Graphique', 'Dates'))
    days = sorted(day(r[0]) for r in dates)
    if not days or len(set(days)) != len(days):
        raise ValueError("Empty or duplicated dates")
    clicks = sum(r[1] for r in dates)
    views = sum(r[2] for r in dates)
    ctr = f"{100 * clicks / views:.2f}%" if views else "n/a"
    print(f"{days[0]} to {days[-1]} ({len(days)} dates) · {views} impressions · {clicks} clicks · CTR {ctr}")
    if len(days) < 28 or (days[-1] - days[0]).days + 1 != len(days):
        print("Short or incomplete period. Use for topic discovery only.")
    pages = []
    for url, hits, impressions, pos in rows(book, 'Pages'):
        u = urlsplit(str(url))
        if u.hostname not in ('www.pawvago.com', 'pawvago.com') or u.query or u.fragment:
            continue
        if not u.path.startswith(('/airlines/', '/fr/compagnies-aeriennes/', '/guides/', '/fr/guides/')):
            continue
        if impressions > 0 and isinstance(pos, (int, float)) and 3.5 <= pos < 20.5:
            pages.append((u.path, hits, impressions, pos))
    print("Travel pages near positions 4–20, sorted by impressions then lower CTR. Check search intent manually.")
    for path, hits, impressions, pos in sorted(pages, key=lambda x: (-x[2], x[1] / x[2], x[0]))[:limit]:
        print(f"{path}  {impressions} impressions  {hits} clicks  CTR {100 * hits / impressions:.2f}%  position {pos:.2f}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook')
    parser.add_argument('--limit', type=int, default=10)
    args = parser.parse_args()
    if args.limit < 1:
        parser.error('limit must be positive')
    workbook = load_workbook(args.workbook, read_only=True, data_only=True, keep_links=False)
    try:
        candidates(workbook, args.limit)
    finally:
        workbook.close()
