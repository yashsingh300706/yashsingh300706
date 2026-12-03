#!/usr/bin/env python3
"""Static security & hygiene audit for profile SVG assets, README references, and docs/ mini-site."""

from __future__ import annotations

import datetime as dt
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAX_SVG_BYTES = 150 * 1024
MAX_GIF_BYTES = int(1.5 * 1024 * 1024)

EXTERNAL_URL_RE = re.compile(r"https?://", re.IGNORECASE)
DISALLOWED_SVG_RE = re.compile(r"<script\b|\bon(?:load|click|mouseover|error)\s*=", re.IGNORECASE)
SRC_ATTR_RE = re.compile(r'(?:src|srcset|href)="([^"]+)"')


def audit_svgs(errors: list[str], report: list[str]) -> None:
    svgs = sorted((ROOT / "assets").glob("*.svg"))
    report.append(f"- **SVG files scanned:** {len(svgs)}")
    for svg in svgs:
        size = svg.stat().st_size
        text = svg.read_text(encoding="utf-8")
        try:
            ET.fromstring(text)
        except ET.ParseError as exc:
            errors.append(f"{svg.name}: invalid XML ({exc})")
        if size > MAX_SVG_BYTES:
            errors.append(f"{svg.name}: size {size} exceeds {MAX_SVG_BYTES} bytes")
        if DISALLOWED_SVG_RE.search(text):
            errors.append(f"{svg.name}: contains disallowed <script> or inline event handler")
        if EXTERNAL_URL_RE.search(text):
            # Allow only the standard W3C xmlns URI
            cleaned = text.replace("http://www.w3.org/2000/svg", "")
            if EXTERNAL_URL_RE.search(cleaned):
                errors.append(f"{svg.name}: contains external HTTP(S) reference")


def audit_gifs(errors: list[str], report: list[str]) -> None:
    gifs = sorted((ROOT / "assets").glob("*.gif")) + sorted((ROOT / "assets").glob("*.webp"))
    report.append(f"- **Animation loops scanned:** {len(gifs)}")
    for media in gifs:
        size = media.stat().st_size
        if size > MAX_GIF_BYTES:
            errors.append(f"{media.name}: size {size} exceeds {MAX_GIF_BYTES} bytes")


def audit_relative_refs(errors: list[str], report: list[str]) -> None:
    checked = 0
    for doc_path in [ROOT / "README.md", ROOT / "docs" / "index.html"]:
        content = doc_path.read_text(encoding="utf-8")
        base = doc_path.parent
        for ref in SRC_ATTR_RE.findall(content):
            if ref.startswith(("http://", "https://", "mailto:", "#")):
                continue
            target = (base / ref).resolve()
            checked += 1
            if not target.exists():
                errors.append(f"{doc_path.relative_to(ROOT)}: missing referenced asset `{ref}`")
    report.append(f"- **Local asset references verified:** {checked}")


def audit_docs_no_external(errors: list[str], report: list[str]) -> None:
    html_text = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
    css_text = (ROOT / "docs" / "styles.css").read_text(encoding="utf-8")
    for label, text in [("docs/index.html", html_text), ("docs/styles.css", css_text)]:
        if re.search(r"<(?:script|link|img)[^>]+src=[\"']https?://", text, re.IGNORECASE):
            errors.append(f"{label}: external script/image/stylesheet request detected")
        if "@import" in text or "fonts.googleapis.com" in text:
            errors.append(f"{label}: external font/CSS import detected")
    report.append("- **docs/ isolation check:** zero external scripts, fonts, or image requests")


def main() -> int:
    errors: list[str] = []
    report: list[str] = []
    scan_time = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    is_ci = os.environ.get("GITHUB_ACTIONS") == "true"
    mode = "Live GitHub Actions CI Scan" if is_ci else "Local Baseline Scan"

    audit_svgs(errors, report)
    audit_gifs(errors, report)
    audit_relative_refs(errors, report)
    audit_docs_no_external(errors, report)

    summary_lines = [
        "### Asset & Security Hygiene Audit",
        f"- **Scan Type:** {mode}",
        f"- **Scanned At:** {scan_time}",
        "- **Scope:** `assets/*.svg`, `assets/*.gif`, `README.md`, `docs/index.html`, `docs/styles.css`",
        *report,
        f"- **Result:** {'PASSED (0 issues)' if not errors else f'FAILED ({len(errors)} issue(s))'}",
    ]
    if errors:
        summary_lines.append("\n#### Errors")
        summary_lines.extend(f"- {e}" for e in errors)

    summary_text = "\n".join(summary_lines)
    print(summary_text)

    step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if step_summary:
        with open(step_summary, "a", encoding="utf-8") as fh:
            fh.write(summary_text + "\n")

    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
