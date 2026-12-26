"""Merge parallel PDF-focus extraction parts into the canonical raw dataset."""

import json
import importlib.util
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PARTS = ROOT / "tmp" / "pdfs"
OUTPUT = PARTS / "extracted-focus-marks.json"


def load(name):
    return json.loads((PARTS / name).read_text(encoding="utf-8"))


def dedupe(items):
    seen = set()
    result = []
    for item in items:
        key = (item.get("page"), item.get("type"), item.get("text"), item.get("label"), item.get("anchor"))
        if key in seen:
            continue
        seen.add(key)
        result.append(item)
    return result


practice_part = load("focus-practice.json")
theory_parts = [load(f"focus-theory-{index}.json") for index in range(1, 4)]

spec = importlib.util.spec_from_file_location("focus_extractor", ROOT / "scripts" / "extract-focus-marks.py")
extractor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extractor)
all_theory_annotations = extractor.annotation_page_data(extractor.THEORY_PDF)
supplemental_notes = []
for page, annotations in all_theory_annotations.items():
    for annotation in annotations:
        if annotation["subtype"] == "/FreeText" and annotation["contents"]:
            supplemental_notes.append({
                "page": page,
                "type": "note",
                "label": annotation["contents"],
                "anchor": "",
                "y": extractor.annotation_center(annotation)[1],
            })
        elif annotation["subtype"] == "/Ink" and extractor.is_star(annotation):
            supplemental_notes.append({
                "page": page,
                "type": "priority",
                "label": "★ 重点章节",
                "anchor": "",
                "y": extractor.annotation_center(annotation)[1],
            })

existing_notes = [item for part in theory_parts for item in part["theory"]["notes"]]
note_by_identity = {}
for item in supplemental_notes + existing_notes:
    key = (item.get("page"), item.get("type"), item.get("label"))
    if key not in note_by_identity or item.get("anchor"):
        note_by_identity[key] = item
payload = {
    "generated_at": practice_part.get("generated_at"),
    "sources": practice_part.get("sources", {}),
    "practice": practice_part["practice"],
    "theory": {
        "highlights": dedupe([item for part in theory_parts for item in part["theory"]["highlights"]]),
        "notes": list(note_by_identity.values()),
    },
}
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({
    "output": str(OUTPUT),
    "practice_highlights": len(payload["practice"]["highlights"]),
    "practice_notes": len(payload["practice"]["notes"]),
    "theory_highlights": len(payload["theory"]["highlights"]),
    "theory_notes": len(payload["theory"]["notes"]),
}, ensure_ascii=False, indent=2))
