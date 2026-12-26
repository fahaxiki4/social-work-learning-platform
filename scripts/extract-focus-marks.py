"""Extract global study-focus marks from the two annotated source PDFs.

The output is deliberately independent from the chapter database. A separate
mapping step resolves the extracted snippets against the current copyable text.
"""

from __future__ import annotations

import argparse
from collections import defaultdict
from datetime import datetime, timezone
import json
import logging
from math import hypot
from pathlib import Path
import re
import sys

import fitz
import numpy as np
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = ROOT / "private"
THEORY_PDF = SOURCE_ROOT / "社会工作概论第二版（第1-11章重点）  .pdf"
PRACTICE_PDF = SOURCE_ROOT / "社会工作实务手册（第2版）全书重点(1).pdf"
OUTPUT = ROOT / "tmp" / "pdfs" / "extracted-focus-marks.json"
EASYOCR_MODEL_DIR = ROOT / "private" / "ocr_models" / "model"

logging.getLogger("pypdf").setLevel(logging.ERROR)


def clean_text(value: str | None) -> str:
    if not value:
        return ""
    value = value.replace("\r", "\n")
    value = re.sub(r"[\t ]+", " ", value)
    value = re.sub(r"\n{2,}", "\n", value)
    return value.strip()


def as_floats(value) -> list[float]:
    return [float(item) for item in value]


def annotation_page_data(pdf_path: Path) -> dict[int, list[dict]]:
    reader = PdfReader(str(pdf_path), strict=False)
    pages: dict[int, list[dict]] = defaultdict(list)
    for page_number, page in enumerate(reader.pages, start=1):
        for annotation_ref in page.get("/Annots") or []:
            annotation = annotation_ref.get_object()
            subtype = str(annotation.get("/Subtype") or "")
            if subtype not in {"/Underline", "/Line", "/FreeText", "/Ink", "/Square"}:
                continue
            item = {
                "subtype": subtype,
                "rect": as_floats(annotation.get("/Rect") or []),
                "contents": clean_text(str(annotation.get("/Contents") or "")),
                "color": as_floats(annotation.get("/C") or []),
            }
            if annotation.get("/QuadPoints"):
                item["quad_points"] = as_floats(annotation.get("/QuadPoints"))
            if annotation.get("/L"):
                item["line"] = as_floats(annotation.get("/L"))
            if annotation.get("/InkList"):
                item["ink_list"] = [as_floats(stroke) for stroke in annotation.get("/InkList")]
            pages[page_number].append(item)
    return pages


def rdp(points: list[tuple[float, float]], epsilon: float = 1.5) -> list[tuple[float, float]]:
    if len(points) < 3:
        return points
    x1, y1 = points[0]
    x2, y2 = points[-1]
    denominator = hypot(x2 - x1, y2 - y1)
    best_distance = -1.0
    best_index = 0
    for index, (x, y) in enumerate(points[1:-1], start=1):
        if denominator == 0:
            distance = hypot(x - x1, y - y1)
        else:
            distance = abs((y2-y1)*x - (x2-x1)*y + x2*y1 - y2*x1) / denominator
        if distance > best_distance:
            best_distance = distance
            best_index = index
    if best_distance > epsilon:
        return rdp(points[:best_index + 1], epsilon)[:-1] + rdp(points[best_index:], epsilon)
    return [points[0], points[-1]]


def orientation(a, b, c) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def crossing_count(points: list[tuple[float, float]]) -> int:
    result = 0
    for i in range(len(points) - 1):
        for j in range(i + 2, len(points) - 1):
            a, b = points[i], points[i + 1]
            c, d = points[j], points[j + 1]
            if orientation(a, b, c) * orientation(a, b, d) < 0 and orientation(c, d, a) * orientation(c, d, b) < 0:
                result += 1
    return result


def is_blue(color: list[float]) -> bool:
    return len(color) == 3 and color[2] > 0.6 and color[2] > color[0] + 0.35


def is_star(annotation: dict) -> bool:
    rect = annotation.get("rect") or []
    strokes = annotation.get("ink_list") or []
    if len(rect) != 4 or not strokes or not is_blue(annotation.get("color") or []):
        return False
    width, height = rect[2] - rect[0], rect[3] - rect[1]
    if not (18 <= width <= 75 and 18 <= height <= 75 and 0.5 <= width / max(height, 0.01) <= 1.8):
        return False
    points = [(stroke[i], stroke[i + 1]) for stroke in strokes for i in range(0, len(stroke), 2)]
    crossings = crossing_count(rdp(points))
    return 4 <= crossings <= 7


def annotation_center(annotation: dict) -> tuple[float, float]:
    rect = annotation.get("rect") or [0, 0, 0, 0]
    return ((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2)


def group_words_by_line(words: list[tuple]) -> list[dict]:
    grouped: dict[tuple[int, int], list[tuple]] = defaultdict(list)
    for word in words:
        grouped[(int(word[5]), int(word[6]))].append(word)
    lines = []
    for line_words in grouped.values():
        line_words.sort(key=lambda item: item[0])
        text = "".join(str(item[4]) for item in line_words).strip()
        if not text:
            continue
        lines.append({
            "text": text,
            "x0": min(item[0] for item in line_words),
            "x1": max(item[2] for item in line_words),
            "top": min(item[1] for item in line_words),
            "bottom": max(item[3] for item in line_words),
        })
    return lines


def nearest_line_text(lines: list[dict], page_height: float, annotation: dict, exclude: str = "") -> str:
    x, y_pdf = annotation_center(annotation)
    y = page_height - y_pdf
    comparable_exclude = re.sub(r"\s+", "", exclude)
    eligible = [
        line for line in lines
        if not comparable_exclude or comparable_exclude not in re.sub(r"\s+", "", line["text"])
    ]
    candidates = sorted(
        eligible,
        key=lambda line: (
            abs(((line["top"] + line["bottom"]) / 2) - y),
            0 if line["x0"] <= x <= line["x1"] else min(abs(x-line["x0"]), abs(x-line["x1"])),
        ),
    )
    return candidates[0]["text"] if candidates else ""


def quad_rects(annotation: dict, page_height: float) -> list[fitz.Rect]:
    values = annotation.get("quad_points") or []
    result = []
    for offset in range(0, len(values), 8):
        quad = values[offset:offset + 8]
        if len(quad) < 8:
            continue
        xs = quad[0::2]
        ys = quad[1::2]
        result.append(fitz.Rect(min(xs), page_height - max(ys), max(xs), page_height - min(ys)))
    return result


def words_in_rect(words: list[tuple], rect: fitz.Rect) -> str:
    selected = []
    padded = fitz.Rect(rect.x0 - 1.5, rect.y0 - 3, rect.x1 + 1.5, rect.y1 + 3)
    for word in words:
        word_rect = fitz.Rect(word[:4])
        intersection = word_rect & padded
        if intersection.is_empty:
            continue
        overlap = intersection.get_area() / max(word_rect.get_area(), 0.01)
        if overlap >= 0.18:
            selected.append(word)
    selected.sort(key=lambda item: (round(item[1] / 4), item[0]))
    return clean_text("".join(str(item[4]) for item in selected))


def dedupe_marks(marks: list[dict]) -> list[dict]:
    seen = set()
    result = []
    for mark in marks:
        key = (mark.get("page"), mark.get("type"), mark.get("text"), mark.get("label"), mark.get("anchor"))
        if key in seen:
            continue
        seen.add(key)
        result.append(mark)
    return result


def drawing_underline_rects(page: fitz.Page) -> list[fitz.Rect]:
    """Return flattened, hand-drawn underlines embedded in the page content."""
    result = []
    for drawing in page.get_drawings():
        rect = drawing.get("rect")
        color = drawing.get("color")
        items = drawing.get("items") or []
        if not rect or drawing.get("fill") is not None or not items:
            continue
        if not color or max(color) > 0.22:
            continue
        width, height = rect.width, rect.height
        if width < 14 or height > 15 or width / max(height, 0.6) < 3:
            continue
        if not all(item[0] == "l" for item in items):
            continue
        result.append(fitz.Rect(rect.x0, max(0, rect.y0 - 19), rect.x1, rect.y1 + 2))
    return result


def group_nearby_stars(stars: list[dict]) -> list[list[dict]]:
    groups: list[list[dict]] = []
    for star in sorted(stars, key=lambda item: (annotation_center(item)[1], annotation_center(item)[0])):
        sx, sy = annotation_center(star)
        for group in groups:
            gx = sum(annotation_center(item)[0] for item in group) / len(group)
            gy = sum(annotation_center(item)[1] for item in group) / len(group)
            if abs(sy - gy) <= 18 and abs(sx - gx) <= 70:
                group.append(star)
                break
        else:
            groups.append([star])
    return groups


def extract_practice(pdf_path: Path, pages_filter: set[int] | None = None) -> dict:
    annotations = annotation_page_data(pdf_path)
    document = fitz.open(pdf_path)
    highlights = []
    notes = []
    stars_by_page: dict[int, list[dict]] = defaultdict(list)

    for page_number, page_annotations in annotations.items():
        if pages_filter and page_number not in pages_filter:
            continue
        page = document[page_number - 1]
        words = page.get_text("words", sort=True)
        lines = group_words_by_line(words)
        page_highlights = []
        for rect in drawing_underline_rects(page):
            text = words_in_rect(words, rect)
            if len(text) >= 2:
                mark = {"page": page_number, "type": "highlight", "text": text, "y": page.rect.height - rect.y1}
                highlights.append(mark)
                page_highlights.append(mark)
        for annotation in page_annotations:
            subtype = annotation["subtype"]
            if subtype == "/Underline":
                for rect in quad_rects(annotation, page.rect.height):
                    text = words_in_rect(words, rect)
                    if len(text) >= 2:
                        mark = {"page": page_number, "type": "highlight", "text": text, "y": page.rect.height - rect.y1}
                        highlights.append(mark)
                        page_highlights.append(mark)
            elif subtype == "/FreeText" and annotation["contents"]:
                notes.append({
                    "page": page_number,
                    "type": "note",
                    "label": annotation["contents"],
                    "anchor": nearest_line_text(lines, page.rect.height, annotation, annotation["contents"]),
                    "y": annotation_center(annotation)[1],
                })
            elif subtype == "/Ink" and is_star(annotation):
                stars_by_page[page_number].append(annotation)

        for group in group_nearby_stars(stars_by_page[page_number]):
            annotation = {
                "rect": [
                    min(item["rect"][0] for item in group),
                    min(item["rect"][1] for item in group),
                    max(item["rect"][2] for item in group),
                    max(item["rect"][3] for item in group),
                ]
            }
            anchor = nearest_line_text(lines, page.rect.height, annotation)
            notes.append({
                "page": page_number,
                "type": "priority",
                "label": f"{'★' * min(len(group), 3)} 重点章节",
                "anchor": anchor,
                "y": annotation_center(annotation)[1],
            })
    document.close()
    return {"highlights": dedupe_marks(highlights), "notes": dedupe_marks(notes)}


def line_crop_box(annotation: dict, page_height: float, scale: float) -> list[int] | None:
    line = annotation.get("line") or []
    if len(line) != 4:
        return None
    x0, x1 = sorted([line[0], line[2]])
    y = (line[1] + line[3]) / 2
    if x1 - x0 < 10:
        return None
    return [
        max(0, int((x0 - 1.5) * scale)),
        int((x1 + 1.5) * scale),
        max(0, int((page_height - y - 18) * scale)),
        int((page_height - y + 1.5) * scale),
    ]


def group_line_annotations(annotations: list[dict]) -> list[dict]:
    groups: list[list[dict]] = []
    for annotation in sorted(annotations, key=lambda item: sum(item.get("line", [0, 0, 0, 0])[1::2]) / 2):
        line = annotation.get("line") or [0, 0, 0, 0]
        midpoint = (line[1] + line[3]) / 2
        for group in groups:
            group_line = group[0].get("line") or [0, 0, 0, 0]
            group_midpoint = (group_line[1] + group_line[3]) / 2
            if abs(midpoint - group_midpoint) <= 3.5:
                group.append(annotation)
                break
        else:
            groups.append([annotation])

    result = []
    for group in groups:
        lines = [item["line"] for item in group]
        y = sum((line[1] + line[3]) / 2 for line in lines) / len(lines)
        result.append({"line": [min(min(line[0], line[2]) for line in lines), y, max(max(line[0], line[2]) for line in lines), y]})
    return result


def recognize_boxes_in_batches(reader, image: np.ndarray, boxes: list[list[int]]) -> list[tuple[str, float]]:
    """Use EasyOCR's recognizer directly; line locations are already known."""
    import cv2
    from easyocr.easyocr import imgH
    from easyocr.recognition import get_text
    from easyocr.utils import get_image_list

    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    ignore_char = "".join(set(reader.character) - set(reader.lang_char))
    results: list[tuple[str, float]] = []
    for offset in range(0, len(boxes), 12):
        batch_boxes = boxes[offset:offset + 12]
        image_list, max_width = get_image_list(batch_boxes, [], gray, model_height=imgH)
        batch_result = get_text(
            reader.character,
            imgH,
            int(max_width),
            reader.recognizer,
            reader.converter,
            image_list,
            ignore_char,
            "greedy",
            5,
            min(12, len(batch_boxes)),
            0.1,
            0.5,
            0.003,
            0,
            reader.device,
        )
        results.extend((clean_text(item[1]), float(item[2])) for item in batch_result)
    return results


def extract_theory(pdf_path: Path, pages_filter: set[int] | None = None) -> dict:
    try:
        import easyocr
    except ImportError as error:
        raise SystemExit("EasyOCR is required; add marker_env site-packages to PYTHONPATH") from error

    annotations = annotation_page_data(pdf_path)
    reader = easyocr.Reader(
        ["ch_sim", "en"],
        gpu=False,
        model_storage_directory=str(EASYOCR_MODEL_DIR),
        download_enabled=False,
        verbose=False,
    )
    document = fitz.open(pdf_path)
    scale = 2.0
    highlights = []
    notes = []
    selected_pages = [page for page in sorted(annotations) if not pages_filter or page in pages_filter]

    for page_index, page_number in enumerate(selected_pages, start=1):
        page = document[page_number - 1]
        page_annotations = annotations[page_number]
        line_annotations = group_line_annotations([item for item in page_annotations if item["subtype"] == "/Line"])
        page_highlights = []
        if line_annotations:
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csRGB, alpha=False, annots=False)
            image = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
            annotation_boxes = [
                (annotation, line_crop_box(annotation, page.rect.height, scale))
                for annotation in line_annotations
            ]
            annotation_boxes = [
                (annotation, box) for annotation, box in annotation_boxes
                if box and box[1] > box[0] and box[3] > box[2]
            ]
            recognized = recognize_boxes_in_batches(reader, image, [box for _, box in annotation_boxes])
            for (annotation, _), (text, confidence) in zip(annotation_boxes, recognized):
                if len(text) < 2 or confidence < 0.02:
                    continue
                line = annotation.get("line") or [0, 0, 0, 0]
                mark = {
                    "page": page_number,
                    "type": "highlight",
                    "text": text,
                    "confidence": round(confidence, 3),
                    "y": round((line[1] + line[3]) / 2, 2),
                }
                highlights.append(mark)
                page_highlights.append(mark)

        def nearest_highlight(annotation: dict) -> str:
            target_y = annotation_center(annotation)[1]
            if not page_highlights:
                return ""
            return min(page_highlights, key=lambda mark: abs(mark["y"] - target_y))["text"]

        for annotation in page_annotations:
            if annotation["subtype"] == "/FreeText" and annotation["contents"]:
                notes.append({
                    "page": page_number,
                    "type": "note",
                    "label": annotation["contents"],
                    "anchor": nearest_highlight(annotation),
                    "y": annotation_center(annotation)[1],
                })
            elif annotation["subtype"] == "/Ink" and is_star(annotation):
                notes.append({
                    "page": page_number,
                    "type": "priority",
                    "label": "★ 重点章节",
                    "anchor": nearest_highlight(annotation),
                    "y": annotation_center(annotation)[1],
                })
        if page_index % 10 == 0 or page_index == len(selected_pages):
            print(f"theory OCR {page_index}/{len(selected_pages)} pages", flush=True)

    document.close()
    return {"highlights": dedupe_marks(highlights), "notes": dedupe_marks(notes)}


def parse_pages(value: str | None) -> set[int] | None:
    if not value:
        return None
    result = set()
    for part in value.split(","):
        if "-" in part:
            start, end = (int(item) for item in part.split("-", 1))
            result.update(range(start, end + 1))
        else:
            result.add(int(part))
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--theory-pages")
    parser.add_argument("--practice-pages")
    parser.add_argument("--practice-only", action="store_true")
    parser.add_argument("--theory-only", action="store_true")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()

    practice = {"highlights": [], "notes": []}
    if not args.theory_only:
        practice = extract_practice(PRACTICE_PDF, parse_pages(args.practice_pages))
    theory = {"highlights": [], "notes": []}
    if not args.practice_only:
        theory = extract_theory(THEORY_PDF, parse_pages(args.theory_pages))
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "sources": {"practice": PRACTICE_PDF.name, "theory": THEORY_PDF.name},
        "practice": practice,
        "theory": theory,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "practice_highlights": len(practice["highlights"]),
        "practice_notes": len(practice["notes"]),
        "theory_highlights": len(theory["highlights"]),
        "theory_notes": len(theory["notes"]),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
