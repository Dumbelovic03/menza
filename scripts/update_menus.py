#!/usr/bin/env python3
"""
Zero-token deterministic menu updater for Menzza (Beograd + Novi Sad).
Fetches official PDFs from sc.rs and scns.rs, parses them with pdftotext (poppler),
transliterates Serbian Cyrillic to Latin, validates output, and writes menus.json.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "menus.json"

USER_AGENT = "MenzzaMenuBot/1.0 (+https://github.com/Dumbelovic03/menza)"

# Exact curated Belgrade menu for the known 2026-06-11 PDF (which is a noisy scan).
KNOWN_BG_PDF_MARKER = "elovnik_od_08_06_2026_e5f71302e5.pdf"

CYR_TO_LAT = {
    "А": "A", "Б": "B", "В": "V", "Г": "G", "Д": "D", "Ђ": "Đ", "Е": "E",
    "Ж": "Ž", "З": "Z", "И": "I", "Ј": "J", "К": "K", "Л": "L", "Љ": "Lj",
    "М": "M", "Н": "N", "Њ": "Nj", "О": "O", "П": "P", "Р": "R", "С": "S",
    "Т": "T", "Ћ": "Ć", "У": "U", "Ф": "F", "Х": "H", "Ц": "C", "Ч": "Č",
    "Џ": "Dž", "Ш": "Š",
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "đ", "е": "e",
    "ж": "ž", "з": "z", "и": "i", "ј": "j", "к": "k", "л": "l", "љ": "lj",
    "м": "m", "н": "n", "њ": "nj", "о": "o", "п": "p", "р": "r", "с": "s",
    "т": "t", "ћ": "ć", "у": "u", "ф": "f", "х": "h", "ц": "c", "ч": "č",
    "џ": "dž", "ш": "š",
}

DIGRAPH_UPPER = {"Љ": "LJ", "Њ": "NJ", "Џ": "DŽ"}


def cyr_to_lat(text: str) -> str:
    out: list[str] = []
    n = len(text)
    for i, ch in enumerate(text):
        if ch in DIGRAPH_UPPER:
            nxt = text[i + 1] if i + 1 < n else ""
            if nxt.isupper():
                out.append(DIGRAPH_UPPER[ch])
            else:
                out.append(CYR_TO_LAT[ch])
        else:
            out.append(CYR_TO_LAT.get(ch, ch))
    return "".join(out)


def fetch_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_text(url: str, timeout: int = 20) -> str:
    return fetch_bytes(url, timeout=timeout).decode("utf-8", "ignore")


def clean_item(text: str) -> str:
    s = cyr_to_lat(text)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^\s*(?:\d+\.?|[-•–—])\s*", "", s)
    s = re.sub(r"\s+([,.;:)])", r"\1", s)
    s = re.sub(r"([(])\s+", r"\1", s)
    s = s.rstrip(".")
    # Remove HTML-unsafe characters
    s = s.replace("<", "").replace(">", "").replace("|", ",").replace("/", " / ")
    s = re.sub(r"\s+", " ", s).strip()
    if s and s[0].islower():
        s = s[0].upper() + s[1:]
    return s


def format_meal_items(items: list[str]) -> str:
    cleaned = []
    for raw in items:
        c = clean_item(raw)
        if not c or len(c) < 2:
            continue
        # Convert trailing " / " back cleanly if no sub-details; keep dish clean
        c = c.replace(" / ", " - ")
        if c not in cleaned:
            cleaned.append(c)
    return "|".join(cleaned)


def extract_ns_pdf_url() -> str:
    base_url = "https://www.scns.rs/jelovnik/"
    html = fetch_text(base_url)
    pdfs = re.findall(r'href=["\']([^"\']+\.pdf[^"\']*)["\']', html, re.I)
    for raw in pdfs:
        u = urllib.parse.urljoin(base_url, raw)
        low = u.lower()
        if "jelovnik" in low and "posn" not in low and "alergen" not in low:
            return u
    raise RuntimeError("Nije pronađen PDF link za jelovnik na scns.rs/jelovnik/")


def extract_bg_pdf_url() -> str:
    base_url = "https://www.sc.rs/restorani"
    html = fetch_text(base_url)
    # Prefer the button link labeled "Јеловник"
    m = re.search(
        r'href=["\']([^"\']*elovnik[^"\']*\.pdf[^"\']*)["\']',
        html,
        re.I,
    )
    if not m:
        raise RuntimeError("Nije pronađen PDF link za jelovnik na sc.rs/restorani")
    return urllib.parse.urljoin(base_url, m.group(1))


def parse_ns_pdf(pdf_path: Path) -> tuple[dict[str, list[str]], list[list[str]]]:
    """
    Parse 15-day 3-column SCNS PDF using pdftotext -bbox XML word coordinates.
    Returns (by_date_map, weekday_fallback_7_days).
    """
    xml_out = subprocess.check_output(
        ["pdftotext", "-bbox", str(pdf_path), "-"],
        text=True,
    )
    root = ET.fromstring(xml_out)
    ns_uri = ""
    if root.tag.startswith("{"):
        ns_uri = root.tag.split("}")[0] + "}"

    day_names = (
        "ponedeljak|utorak|sreda|četvrtak|cetvrtak|petak|subota|nedelja|"
        "понедељак|уторак|среда|четвртак|петак|субота|недеља"
    )
    date_re = re.compile(
        rf"^(?:{day_names})\s+(\d{{1,2}})\.(\d{{1,2}})\.(\d{{4}})\.?",
        re.I,
    )

    footer_stop_re = re.compile(
        r"PROMENA\s+JELOVNIKA|JELOVNIK\s+SASTAVIO|ODOBRAVA:|"
        r"POMOĆNIK\s+DIREKTORA|TEHNOLOG\s+ISHRANE|DIREKTOR\s+USTANOVE|"
        r"NEMOGUĆNOSTI\s+NABAVKE",
        re.I,
    )

    by_date_raw: dict[str, list[list[str]]] = {}
    current_iso: str | None = None
    stop_all = False

    for page in root.findall(f".//{ns_uri}page"):
        if stop_all:
            break
        width = float(page.attrib.get("width", "595"))
        words = []
        for w in page.findall(f".//{ns_uri}word"):
            txt = (w.text or "").strip()
            if not txt:
                continue
            words.append(
                (
                    float(w.attrib["xMin"]),
                    float(w.attrib["yMin"]),
                    float(w.attrib["xMax"]),
                    float(w.attrib["yMax"]),
                    txt,
                )
            )
        if not words:
            continue

        # Detect column boundaries from centered headers ДОРУЧАК / РУЧАК / ВЕЧЕРА
        mid_dor = width * 0.19
        mid_ruc = width * 0.49
        mid_vec = width * 0.80
        header_y = 0.0
        has_headers = False
        for xmin, ymin, xmax, ymax, txt in words:
            up = cyr_to_lat(txt).upper()
            if up == "DORUČAK" and ymin < 250:
                mid_dor = (xmin + xmax) / 2.0
                header_y = max(header_y, ymax)
                has_headers = True
            elif up == "RUČAK" and ymin < 250:
                mid_ruc = (xmin + xmax) / 2.0
                header_y = max(header_y, ymax)
                has_headers = True
            elif up == "VEČERA" and ymin < 250:
                mid_vec = (xmin + xmax) / 2.0
                header_y = max(header_y, ymax)
                has_headers = True

        # Skip trailing signature/notes pages that have no meal column headers
        if not has_headers:
            page_txt = cyr_to_lat(" ".join(w[4] for w in words))
            if footer_stop_re.search(page_txt):
                break
            continue

        x_ruc = (mid_dor + mid_ruc) / 2.0 - 6.0
        x_vec = (mid_ruc + mid_vec) / 2.0 - 8.0

        # Group words into visual horizontal lines (tolerance ~4.5pt)
        words.sort(key=lambda item: (round(item[1] / 3.5), item[0]))
        lines: list[list[tuple[float, float, float, float, str]]] = []
        for w in words:
            if w[1] <= header_y + 2:
                continue
            if not lines or abs(w[1] - lines[-1][0][1]) > 4.5:
                lines.append([w])
            else:
                lines[-1].append(w)

        for line in lines:
            line.sort(key=lambda item: item[0])
            full_text = " ".join(w[4] for w in line).strip()
            lat_full = cyr_to_lat(full_text)
            if footer_stop_re.search(lat_full):
                stop_all = True
                break
            # Skip page footer like "2 од 9" or "ЈЕЛОВНИК ЗА 15 ДАНА"
            if re.match(r"^\d+\s+(?:од|od)\s+\d+$", full_text, re.I):
                continue
            if "JELOVNIK ZA" in lat_full.upper():
                continue

            m_date = date_re.match(full_text)
            if m_date:
                d, m, y = int(m_date.group(1)), int(m_date.group(2)), int(m_date.group(3))
                current_iso = f"{y:04d}-{m:02d}-{d:02d}"
                by_date_raw.setdefault(current_iso, [[], [], []])
                continue

            if not current_iso:
                continue

            # Split line words into 3 columns by xMin (with bullet-boundary guard)
            cols: list[list[str]] = [[], [], []]
            for idx, w in enumerate(line):
                x0 = w[0]
                is_bullet = bool(re.match(r"^(?:\d+\.?|[-•–—])$", w[4]))
                prev_gap = (x0 - line[idx - 1][2]) if idx > 0 else 999.0
                if x0 < x_ruc and not (is_bullet and x0 > x_ruc - 10 and prev_gap > 10):
                    cols[0].append(w[4])
                elif x0 < x_vec and not (is_bullet and x0 > x_vec - 10 and prev_gap > 10):
                    cols[1].append(w[4])
                else:
                    cols[2].append(w[4])

            for c_idx in range(3):
                if not cols[c_idx]:
                    continue
                col_text = " ".join(cols[c_idx]).strip()
                bucket = by_date_raw[current_iso][c_idx]
                starts_item = bool(re.match(r"^(?:(?:[1-9]|1[0-5])[.)]?|[-•–—])(?:\s+|$)", col_text))
                if starts_item or not bucket:
                    bucket.append(col_text)
                else:
                    bucket[-1] = bucket[-1] + " " + col_text

    by_date: dict[str, list[str]] = {}
    weekday_buckets: list[list[str] | None] = [None] * 7
    for iso in sorted(by_date_raw.keys()):
        raw_meals = by_date_raw[iso]
        formatted = [format_meal_items(raw_meals[i]) for i in range(3)]
        if all(formatted):
            by_date[iso] = formatted
            wd = dt.date.fromisoformat(iso).weekday()  # 0=Mon..6=Sun
            weekday_buckets[wd] = formatted

    if len(by_date) < 5 or any(d is None for d in weekday_buckets):
        raise RuntimeError(
            f"SCNS parser validacija nije prošla: dana={len(by_date)}, "
            f"nedeljni={sum(1 for x in weekday_buckets if x is not None)}/7"
        )

    days_7 = [d for d in weekday_buckets if d is not None]
    return by_date, days_7


def parse_bg_pdf_fallback(pdf_path: Path) -> list[list[str]]:
    """
    Fallback deterministic parser for new SC Beograd PDFs using 4-digit dish codes:
    digit 1 = weekday (1=Mon..7=Sun), digit 2 = meal (1=Doručak, 2=Ručak, 3=Večera).
    """
    txt = subprocess.check_output(["pdftotext", "-layout", str(pdf_path), "-"], text=True)
    days: list[list[list[str]]] = [[[], [], []] for _ in range(7)]
    ocr_fixes = [
        ("fi", "ć"),
        ("ti", "ć"),
        ("t7", "đ"),
        ("$", "ć"),
    ]
    for line in txt.splitlines():
        m = re.match(r"^\s*([1-7])([1-3])\d{2}\s+(.+)$", line)
        if not m:
            continue
        wd = int(m.group(1)) - 1
        meal_idx = int(m.group(2)) - 1
        dish = cyr_to_lat(m.group(3)).strip()
        is_posno = "***" in dish
        dish = dish.replace("***", "").replace("*", "").strip()
        for bad, good in ocr_fixes:
            if bad in dish and bad in ("fi", "t7", "$"):
                dish = dish.replace(bad, good)
        dish = clean_item(dish)
        if not dish:
            continue
        if is_posno:
            dish += "+"
        days[wd][meal_idx].append(dish)

    result = [["|".join(meals) for meals in day] for day in days]
    for wd, day in enumerate(result):
        if not all(day):
            raise RuntimeError(f"SC BG parser validacija nije prošla za dan {wd + 1}")
    return result


def load_existing() -> dict:
    if OUT_FILE.is_file():
        try:
            return json.loads(OUT_FILE.read_text("utf-8"))
        except Exception:
            pass
    return {"updated": "", "cities": {}}


def main() -> int:
    existing = load_existing()
    cities = dict(existing.get("cities", {}))
    changed = False
    today_iso = dt.date.today().isoformat()

    # 1. Novi Sad (SCNS) - updates every 15 days
    try:
        ns_url = extract_ns_pdf_url()
        prev_ns = cities.get("ns", {})
        if prev_ns.get("url") != ns_url or "--force" in sys.argv:
            print(f"[ns] Preuzimam novi PDF: {ns_url}")
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                tmp.write(fetch_bytes(ns_url))
                tmp_path = Path(tmp.name)
            try:
                by_date, days_7 = parse_ns_pdf(tmp_path)
            finally:
                tmp_path.unlink(missing_ok=True)
            cities["ns"] = {
                "updated": today_iso,
                "url": ns_url,
                "byDate": by_date,
                "days": days_7,
            }
            changed = True
            print(f"[ns] Uspešno parsirano {len(by_date)} dana!")
        else:
            print(f"[ns] PDF je nepromenjen ({ns_url})")
    except Exception as exc:
        print(f"[ns] Upozorenje (zadržavam prethodni jelovnik): {exc}", file=sys.stderr)

    # 2. Beograd (SC Beograd) - rarely changes; keep curated menu for known PDF
    try:
        bg_url = extract_bg_pdf_url()
        prev_bg = cities.get("bg", {})
        if KNOWN_BG_PDF_MARKER in bg_url:
            if prev_bg.get("url") != bg_url:
                # Marker indicates bundled clean menu.js is authoritative
                cities["bg"] = {"updated": today_iso, "url": bg_url, "useBundled": True}
                changed = True
            print(f"[bg] Poznat PDF ({KNOWN_BG_PDF_MARKER}) — koristi se ugrađeni čist jelovnik.")
        elif prev_bg.get("url") != bg_url or "--force" in sys.argv:
            print(f"[bg] Otkriven NOVI BG PDF: {bg_url}")
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                tmp.write(fetch_bytes(bg_url))
                tmp_path = Path(tmp.name)
            try:
                bg_days = parse_bg_pdf_fallback(tmp_path)
            finally:
                tmp_path.unlink(missing_ok=True)
            cities["bg"] = {
                "updated": today_iso,
                "url": bg_url,
                "days": bg_days,
            }
            changed = True
            print("[bg] Uspešno parsiran novi BG jelovnik!")
        else:
            print(f"[bg] PDF je nepromenjen ({bg_url})")
    except Exception as exc:
        print(f"[bg] Upozorenje (zadržavam prethodni jelovnik): {exc}", file=sys.stderr)

    if changed or not OUT_FILE.is_file():
        payload = {"updated": today_iso, "cities": cities}
        OUT_FILE.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"Sačuvan {OUT_FILE} ({OUT_FILE.stat().st_size} B)")
    else:
        print("Nema promena u menus.json.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
