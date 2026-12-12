"""
Backup and clean the old unstructured files inside ./Workj/ while keeping the 3 PDF documents safe.
Run once from the project root:
    python backup_and_clean.py
"""
from pathlib import Path
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
OLD_DIR = ROOT / "Workj"
ZIP_PATH = ROOT / "backup_old_workj.zip"

KEEP_PDFS = {
    "OneDoor_Workflow_Updated.pdf",
    "One Door – UI UX Blueprint and Colour System.pdf",
    "OneDoor_Context_for_Antigravity.pdf",
}


def main() -> int:
    if not OLD_DIR.exists():
        print(f"No {OLD_DIR} folder found. Nothing to clean.")
        return 0

    all_files = [p for p in OLD_DIR.rglob("*") if p.is_file()]
    old_files = [p for p in all_files if p.name not in KEEP_PDFS]

    if not old_files:
        print("Old unstructured files were already cleaned. Your 3 PDFs remain safe in Workj/.")
        return 0

    print(f"Creating backup zip at: {ZIP_PATH}")
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in all_files:
            arcname = file_path.relative_to(ROOT).as_posix()
            zf.write(file_path, arcname=arcname)

    # Verify zip integrity and contents before deleting anything
    if not ZIP_PATH.exists() or ZIP_PATH.stat().st_size == 0:
        print("ERROR: Backup zip was not created properly. Aborting deletion.", file=sys.stderr)
        return 1

    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            print(f"ERROR: Corrupted zip entry detected ({bad}). Aborting deletion.", file=sys.stderr)
            return 1
        archived_names = set(zf.namelist())
        for f in old_files:
            expected = f.relative_to(ROOT).as_posix()
            if expected not in archived_names:
                print(f"ERROR: Missing expected file in backup ({expected}). Aborting deletion.", file=sys.stderr)
                return 1

    print(f"Backup verified ({len(all_files)} files archived, CRC OK).")

    # Delete old unstructured files only after backup verification
    deleted_files = []
    for f in old_files:
        f.unlink()
        deleted_files.append(f.relative_to(ROOT).as_posix())

    # Remove empty subdirectories inside Workj/
    for d in sorted([p for p in OLD_DIR.rglob("*") if p.is_dir()], key=lambda x: len(x.parts), reverse=True):
        if not any(d.iterdir()):
            d.rmdir()

    print(f"Deleted {len(deleted_files)} old unstructured file(s):")
    for rel in deleted_files:
        print(f"  - {rel}")

    print("Kept safe inside Workj/:")
    for pdf in sorted(KEEP_PDFS):
        status = "PRESENT" if (OLD_DIR / pdf).exists() else "MISSING"
        print(f"  - Workj/{pdf} [{status}]")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
