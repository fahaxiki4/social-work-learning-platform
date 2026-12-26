from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream


ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "private" / "社会工作" / "社会工作实务手册（第2版）+(社会工作丛书·第二辑)_加水印.pdf"
OUTPUT = ROOT / "output" / "pdf" / "社会工作实务手册（第二版）-净版.pdf"


def remove_flattened_lines(page, reader):
    contents = page.get_contents()
    if contents is None:
        return 0

    stream = ContentStream(contents, reader)
    operations = stream.operations
    remove_indexes = set()
    stack = []
    removed = 0

    for index, (_, operator) in enumerate(operations):
        if operator == b"q":
            stack.append(index)
        elif operator == b"Q" and stack:
            start = stack.pop()
            group = operations[start:index + 1]
            names = [item[1] for item in group]

            # The intrusive marks in this book were flattened as isolated
            # q ... m ... l S Q vector groups. Legitimate tables and figures
            # use rectangles, images, or multi-segment paths and are retained.
            is_flattened_line = (
                names.count(b"m") == 1
                and names.count(b"l") == 1
                and names.count(b"S") == 1
                and not any(name in names for name in (b"BT", b"Do", b"re", b"c", b"v", b"y"))
            )
            if is_flattened_line:
                remove_indexes.update(range(start, index + 1))
                removed += 1

    if remove_indexes:
        stream.operations = [item for index, item in enumerate(operations) if index not in remove_indexes]
        page.replace_contents(stream)
    return removed


def main():
    if not SOURCE.exists():
        raise FileNotFoundError(f"未找到原书：{SOURCE}")

    reader = PdfReader(str(SOURCE))
    writer = PdfWriter(clone_from=reader)
    removed_lines = 0
    removed_annotations = 0

    for page in writer.pages:
        removed_lines += remove_flattened_lines(page, writer)
        annotations = page.get("/Annots", [])
        removed_annotations += len(annotations)
        if "/Annots" in page:
            del page["/Annots"]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("wb") as target:
        writer.write(target)

    verification = PdfReader(str(OUTPUT))
    remaining_annotations = sum(len(page.get("/Annots", [])) for page in verification.pages)
    print({
        "pages": len(verification.pages),
        "removed_flattened_lines": removed_lines,
        "removed_annotations": removed_annotations,
        "remaining_annotations": remaining_annotations,
        "output": str(OUTPUT),
    })


if __name__ == "__main__":
    main()
