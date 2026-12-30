import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

# Set before the app is imported. load_dotenv() does not overwrite these,
# so tests never touch your real database or use your real keys.
os.environ.update(DATABASE_URL="", LLM_PROVIDER="gemini", GEMINI_API_KEY="test",
                  DUFFEL_TOKEN="test", FIREBASE_PROJECT_ID="test-project")

import db  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    """Every test gets its own empty SQLite file."""
    monkeypatch.setattr(db, "SQLITE_PATH", str(tmp_path / "test.db"))
    monkeypatch.setattr(db, "_ready", False)
