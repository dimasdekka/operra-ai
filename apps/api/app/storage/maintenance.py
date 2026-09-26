"""Offline recovery helpers: copy consistent SQLite snapshots to NEW paths only.

Use `python -m app.storage.maintenance --source existing.db --destination backup.db`.
The same command restores a backup to a new database path; never over a live DB.
"""
import argparse
from contextlib import closing
from pathlib import Path
import sqlite3


def copy_database(source: Path | str, destination: Path | str) -> Path:
    source = Path(source).resolve(strict=True)
    destination = Path(destination).absolute()
    if not source.is_file():
        raise ValueError("Source must be an existing SQLite database file")
    if source == destination.resolve():
        raise ValueError("Source and destination must differ")
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = Path(str(destination) + suffix)
        if sidecar.exists() or sidecar.is_symlink():
            raise FileExistsError(f"Destination has an existing SQLite sidecar: {sidecar.name}")
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as original:
        if original.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
            raise ValueError("Source database failed integrity verification")
        # Exclusive creation also refuses symlinks and existing empty files.
        # On failure retain the new file for inspection, never erase a user's file.
        with destination.open("xb"):
            pass
        with closing(sqlite3.connect(destination)) as copied:
            original.backup(copied)
            if copied.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Copied database failed integrity verification")
    return destination


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--destination", required=True, type=Path)
    args = parser.parse_args()
    try:
        result = copy_database(args.source, args.destination)
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"Database copy refused or incomplete: {error}\n")
    print(f"Verified database copy: {result}. Original database was not replaced.")


if __name__ == "__main__":
    main()
