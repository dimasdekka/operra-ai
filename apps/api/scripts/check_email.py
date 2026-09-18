"""Run from apps/api: python scripts/check_email.py COMPANY_ID. Sends no email."""
import argparse
import sys
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.features.email_studio.service import verify_connection


def main():
    parser = argparse.ArgumentParser(description="Check SMTP TLS/authentication without sending email")
    parser.add_argument("company_id")
    args = parser.parse_args()
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    try:
        verify_connection(args.company_id)
    except Exception:
        print("SMTP check failed. Verify server configuration, credentials and network access. No email sent.")
        return 1
    print("SMTP TLS and authentication succeeded. No email sent. Domain verification and delivery are not tested.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
