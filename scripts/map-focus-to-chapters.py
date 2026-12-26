"""Resolve OCR/PDF snippets to exact text in the current chapter HTML."""

from __future__ import annotations

import argparse
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
import json
from pathlib import Path
import re

from bs4 import BeautifulSoup, NavigableString
from rapidfuzz import fuzz, process


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_RAW = ROOT / "tmp" / "pdfs" / "extracted-focus-marks.json"
DEFAULT_CHAPTERS = ROOT / "tmp" / "pdfs" / "chapters.json"
DEFAULT_OUTPUT = ROOT / "server" / "src" / "data" / "chapterFocusMarks.json"

PAGE_RANGES = {
    "practice": [
        (1, 8, 35), (2, 36, 60), (3, 61, 168), (4, 169, 238),
        (5, 239, 326), (6, 327, 415), (7, 416, 508), (8, 509, 564),
    ],
    "theory": [
        (1, 18, 37), (2, 38, 60), (3, 61, 81), (4, 82, 103),
        (5, 104, 129), (6, 130, 156), (7, 157, 183), (8, 184, 210),
        (9, 211, 235), (10, 236, 255), (11, 256, 287), (12, 288, 342),
    ],
}

COURSE_IDS = {"practice": 1, "theory": 2}
EXCLUDED_CLASSES = {"reading-chapter-header", "chapter-keypoints", "chapter-section-index"}


def normalize(value: str) -> tuple[str, list[int]]:
    chars = []
    positions = []
    substitutions = str.maketrans({"耍": "要", "厉": "后", "虫": "中", "丛": "人", "—": "一", "–": "一"})
    for index, char in enumerate(value.translate(substitutions).lower()):
        if "\u4e00" <= char <= "\u9fff" or char.isalnum():
            chars.append(char)
            positions.append(index)
    return "".join(chars), positions


def excluded_node(node: NavigableString) -> bool:
    parent = node.parent
    while parent is not None:
        if parent.name in {"script", "style", "button", "small"}:
            return True
        if EXCLUDED_CLASSES.intersection(parent.get("class") or []):
            return True
        parent = parent.parent
    return False


@dataclass
class TextNode:
    index: int
    text: str
    normalized: str
    positions: list[int]
    pdf_page: int | None = None
    is_heading: bool = False


def chapter_nodes(html: str) -> list[TextNode]:
    soup = BeautifulSoup(html or "", "html.parser")
    result = []
    for node in soup.find_all(string=True):
        if excluded_node(node) or not str(node).strip():
            continue
        normalized, positions = normalize(str(node))
        if len(normalized) < 2:
            continue
        parent = node.parent
        pdf_page = None
        is_heading = False
        while parent is not None:
            if parent.name in {"h1", "h2", "h3", "h4"}:
                is_heading = True
            if parent.get("data-pdf-page"):
                try:
                    pdf_page = int(parent.get("data-pdf-page"))
                except (TypeError, ValueError):
                    pass
                break
            parent = parent.parent
        result.append(TextNode(len(result), str(node), normalized, positions, pdf_page, is_heading))
    return result


def page_to_order(source: str, page: int) -> int | None:
    for order, start, end in PAGE_RANGES[source]:
        if start <= page <= end:
            return order
    return None


def order_range(source: str, order: int) -> tuple[int, int]:
    for candidate_order, start, end in PAGE_RANGES[source]:
        if candidate_order == order:
            return start, end
    return 1, 1


def resolve_snippet(query: str, nodes: list[TextNode]) -> dict | None:
    query_norm, _ = normalize(query)
    if len(query_norm) < 2:
        return None
    best = None
    for node in nodes:
        exact_at = node.normalized.find(query_norm)
        if exact_at >= 0:
            alignment = (100.0, exact_at, exact_at + len(query_norm))
        else:
            match = fuzz.partial_ratio_alignment(query_norm, node.normalized, score_cutoff=48)
            if match is None:
                continue
            alignment = (float(match.score), int(match.dest_start), int(match.dest_end))
        score, start_norm, end_norm = alignment
        coverage = min(1.0, max(0, end_norm - start_norm) / max(len(query_norm), 1))
        adjusted = score * (0.82 + 0.18 * coverage)
        if best is None or adjusted > best[0]:
            best = (adjusted, node, start_norm, end_norm, score)

    if best is None:
        return None
    _, node, start_norm, end_norm, score = best
    minimum = 80 if len(query_norm) < 6 else (48 if len(query_norm) >= 12 else 55)
    if score < minimum or start_norm >= len(node.positions):
        return None
    end_norm = min(max(end_norm, start_norm + 1), len(node.positions))
    start = node.positions[start_norm]
    end = node.positions[end_norm - 1] + 1
    while start > 0 and node.text[start - 1].isspace():
        start -= 1
    while end < len(node.text) and node.text[end].isspace():
        end += 1
    text = node.text[start:end]
    if len(text.strip()) < 2:
        return None
    return {
        "node": node,
        "start": start,
        "end": end,
        "text": text,
        "score": round(score, 1),
    }


def build_node_windows(nodes: list[TextNode]) -> list[tuple[int, int, str]]:
    windows = []
    for start in range(len(nodes)):
        combined = ""
        for end in range(start, min(len(nodes), start + 3)):
            combined += nodes[end].normalized
            if len(combined) >= 5:
                windows.append((start, end + 1, combined))
    return windows


def resolve_multinode_snippet(query: str, nodes: list[TextNode], windows: list[tuple[int, int, str]]) -> list[dict]:
    query_norm, _ = normalize(query)
    if len(query_norm) < 6 or not windows:
        return []
    choices = [window[2] for window in windows]
    matches = process.extract(query_norm, choices, scorer=fuzz.ratio, score_cutoff=42, limit=12)
    for _, score, index in matches:
        start, end, candidate = windows[index]
        length_ratio = len(candidate) / max(len(query_norm), 1)
        if score < 48 or not 0.35 <= length_ratio <= 2.2:
            continue
        return [
            {
                "node": node,
                "start": 0,
                "end": len(node.text),
                "text": node.text,
                "score": round(float(score), 1),
            }
            for node in nodes[start:end]
            if len(node.normalized) >= 2
        ]
    return []


def merge_highlights(items: list[dict]) -> list[dict]:
    by_node: dict[int, list[dict]] = defaultdict(list)
    for item in items:
        by_node[item["resolved"]["node"].index].append(item)
    result = []
    for node_items in by_node.values():
        node = node_items[0]["resolved"]["node"]
        ranges = sorted(
            ((item["resolved"]["start"], item["resolved"]["end"], item) for item in node_items),
            key=lambda value: (value[0], value[1]),
        )
        merged = []
        for start, end, item in ranges:
            if merged and start <= merged[-1][1] + 2:
                merged[-1][1] = max(merged[-1][1], end)
                merged[-1][2].append(item)
            else:
                merged.append([start, end, [item]])
        for start, end, source_items in merged:
            result.append({
                "text": node.text[start:end],
                "context": node.text.strip()[:80],
                "pages": sorted({int(item["raw"]["page"]) for item in source_items}),
            })
    return result


def map_marks(raw: dict, chapter_rows: list[dict]) -> dict:
    chapters_by_key = {(int(row["course_id"]), int(row["chapter_order"])): row for row in chapter_rows}
    nodes_by_id = {int(row["id"]): chapter_nodes(row.get("content") or "") for row in chapter_rows}
    windows_by_id = {chapter_id: build_node_windows(nodes) for chapter_id, nodes in nodes_by_id.items()}
    output = {str(row["id"]): {"highlights": [], "notes": []} for row in chapter_rows}
    stats = defaultdict(int)

    for source in ("practice", "theory"):
        highlights_by_page: dict[int, list[dict]] = defaultdict(list)
        mapped_highlights: dict[int, list[dict]] = defaultdict(list)
        for raw_mark in raw[source]["highlights"]:
            if source == "theory" and len(normalize(raw_mark.get("text", ""))[0]) < 6:
                stats[f"{source}_highlight_unmapped"] += 1
                continue
            order = page_to_order(source, int(raw_mark["page"]))
            chapter = chapters_by_key.get((COURSE_IDS[source], order)) if order else None
            if not chapter:
                stats[f"{source}_highlight_unmapped"] += 1
                continue
            chapter_id = int(chapter["id"])
            resolved = resolve_snippet(raw_mark.get("text", ""), nodes_by_id[chapter_id])
            if resolved and source == "theory":
                query_length = len(normalize(raw_mark.get("text", ""))[0])
                resolved_length = len(normalize(resolved.get("text", ""))[0])
                if resolved_length < 6 or resolved_length / max(query_length, 1) < 0.22:
                    resolved = None
            resolutions = [resolved] if resolved else []
            if not resolutions and source == "theory":
                resolutions = resolve_multinode_snippet(
                    raw_mark.get("text", ""),
                    nodes_by_id[chapter_id],
                    windows_by_id[chapter_id],
                )
            if not resolutions:
                stats[f"{source}_highlight_unmapped"] += 1
                continue
            for resolved_item in resolutions:
                entry = {"raw": raw_mark, "resolved": resolved_item, "chapter": chapter}
                mapped_highlights[chapter_id].append(entry)
                highlights_by_page[int(raw_mark["page"])].append(entry)
            stats[f"{source}_highlight_mapped"] += 1

        for chapter_id, entries in mapped_highlights.items():
            output[str(chapter_id)]["highlights"] = merge_highlights(entries)

        note_seen = set()
        for raw_note in raw[source]["notes"]:
            order = page_to_order(source, int(raw_note["page"]))
            chapter = chapters_by_key.get((COURSE_IDS[source], order)) if order else None
            if not chapter:
                stats[f"{source}_note_unmapped"] += 1
                continue
            nodes = nodes_by_id[int(chapter["id"])]
            resolved = resolve_snippet(raw_note.get("anchor", ""), nodes)
            if not resolved:
                page_entries = highlights_by_page.get(int(raw_note["page"]), [])
                if page_entries:
                    target_y = float(raw_note.get("y") or 0)
                    resolved = min(page_entries, key=lambda item: abs(float(item["raw"].get("y") or 0) - target_y))["resolved"]
            if not resolved:
                page_heading_nodes = [node for node in nodes if node.pdf_page is not None]
                heading_nodes = [node for node in nodes if node.is_heading]
                if page_heading_nodes:
                    target_page = int(raw_note["page"])
                    heading = min(
                        page_heading_nodes,
                        key=lambda node: (0 if node.pdf_page <= target_page else 1, abs(target_page - node.pdf_page)),
                    )
                elif heading_nodes:
                    start_page, end_page = order_range(source, order)
                    ratio = (int(raw_note["page"]) - start_page) / max(end_page - start_page, 1)
                    heading = heading_nodes[min(len(heading_nodes) - 1, max(0, round(ratio * (len(heading_nodes) - 1))))]
                else:
                    heading = None
                if heading:
                    resolved = {
                        "node": heading,
                        "start": 0,
                        "end": len(heading.text),
                        "text": heading.text,
                        "score": 100.0,
                    }
                elif nodes:
                    start_page, end_page = order_range(source, order)
                    ratio = min(1.0, max(0.0, (int(raw_note["page"]) - start_page) / max(end_page - start_page, 1)))
                    fallback_node = nodes[min(len(nodes) - 1, max(0, round(ratio * (len(nodes) - 1))))]
                    start = min(max(0, round(ratio * max(len(fallback_node.text) - 28, 0))), max(len(fallback_node.text) - 2, 0))
                    end = min(len(fallback_node.text), start + 28)
                    resolved = {
                        "node": fallback_node,
                        "start": start,
                        "end": end,
                        "text": fallback_node.text[start:end],
                        "score": 100.0,
                    }
            anchor_text = resolved["text"] if resolved else ""
            context = resolved["node"].text.strip()[:80] if resolved else ""
            label = re.sub(r"\s*\n\s*", " · ", raw_note.get("label", "")).strip()
            if not label:
                continue
            key = (int(chapter["id"]), label, anchor_text)
            if key in note_seen:
                continue
            note_seen.add(key)
            output[str(chapter["id"])]["notes"].append({
                "label": label,
                "anchorText": anchor_text,
                "context": context,
                "kind": "priority" if raw_note.get("type") == "priority" else "annotation",
                "page": int(raw_note["page"]),
            })
            stats[f"{source}_note_mapped" if resolved else f"{source}_note_chapter_only"] += 1

    output = {chapter_id: value for chapter_id, value in output.items() if value["highlights"] or value["notes"]}
    return {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "sources": raw.get("sources", {}),
        "chapters": output,
        "stats": dict(stats),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", type=Path, default=DEFAULT_RAW)
    parser.add_argument("--chapters", type=Path, default=DEFAULT_CHAPTERS)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    raw = json.loads(args.raw.read_text(encoding="utf-8"))
    chapters = json.loads(args.chapters.read_text(encoding="utf-8"))
    mapped = map_marks(raw, chapters)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(mapped, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"output": str(args.output), "chapters": len(mapped["chapters"]), **mapped["stats"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
