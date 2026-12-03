#!/usr/bin/env python3
"""Render Mermaid fenced blocks in tracked Markdown files to catch syntax errors."""

from pathlib import Path
import re
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[2]
SEARCH_ROOTS = (ROOT / ".github", ROOT / "documentacao")
MARKDOWN_FILES = [ROOT / "README.md"]
MARKDOWN_FILES.extend(
    path
    for search_root in SEARCH_ROOTS
    if search_root.exists()
    for path in search_root.rglob("*.md")
)
FENCE = re.compile(r"^\s*```mermaid\s*\n(.*?)^\s*```\s*$", re.MULTILINE | re.DOTALL | re.IGNORECASE)


def main() -> int:
    diagrams = [
        (path, index, match.group(1).strip())
        for path in sorted(set(MARKDOWN_FILES))
        for index, match in enumerate(FENCE.finditer(path.read_text(encoding="utf-8")), start=1)
    ]
    if not diagrams:
        print("No Mermaid code blocks found; nothing to validate.")
        return 0

    failed = False
    with tempfile.TemporaryDirectory(prefix="semear-mermaid-") as temp_dir:
        temp_path = Path(temp_dir)
        for index, (source, block_number, diagram) in enumerate(diagrams, start=1):
            input_path = temp_path / f"diagram-{index}.mmd"
            output_path = temp_path / f"diagram-{index}.svg"
            input_path.write_text(diagram + "\n", encoding="utf-8")
            result = subprocess.run(
                ["mmdc", "--input", str(input_path), "--output", str(output_path)],
                capture_output=True,
                text=True,
                check=False,
                timeout=120,
            )
            if result.returncode:
                failed = True
                print(f"Invalid Mermaid diagram in {source.relative_to(ROOT)} (block {block_number})")
                print((result.stderr or result.stdout).strip())
            else:
                print(f"Validated {source.relative_to(ROOT)} (block {block_number})")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
