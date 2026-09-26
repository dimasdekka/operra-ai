"""Explicit demo provisioning into a NEW database, never an existing workspace."""
from pathlib import Path
import argparse

from app.config import require_demo_mode
from app.features.collect.repository import CollectRepository
from app.features.sales.repository import SalesRepository
from app.repositories.company import SQLiteCompanyRepository


def seed_demo_database(path: Path | str) -> Path:
    require_demo_mode()
    target = Path(path).resolve()
    # Exclusive creation refuses existing files, including empty files and symlinks.
    # No --force option: a typo must not overwrite a user's database.
    with target.open("xb"):
        pass
    repository = SQLiteCompanyRepository(target)
    repository.reset_and_seed()
    CollectRepository(target).initialize_collect(seed_demo=True)
    SalesRepository(target).initialize_sales(seed_demo=True)
    return target


def main() -> None:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, required=True, help="New demo database path; existing paths are refused")
    args = parser.parse_args()
    try:
        target = seed_demo_database(args.database)
    except (OSError, RuntimeError) as error:
        parser.exit(1, f"Demo setup refused: {error}\n")
    print(f"Demo database created: {target}. Set OPERRA_DATABASE_PATH to this path before starting the API.")


if __name__ == "__main__":
    main()
