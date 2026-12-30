import io
import os
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
SAMPLES_DIR = BACKEND_DIR.parent / "samples"
sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(autouse=True)
def isolated_db(tmp_path, monkeypatch):
    db_file = tmp_path / "test_axis.db"
    uploads_dir = tmp_path / "uploads"
    uploads_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(database, "DB_PATH", db_file)
    monkeypatch.setattr("routes.conversations.UPLOADS_DIR", uploads_dir)
    monkeypatch.setattr("routes.documents.UPLOADS_DIR", uploads_dir)
    database.init_db()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def _upload(client: TestClient, conv_id: str, file_path: Path, slot: str = None):
    with open(file_path, "rb") as f:
        data = {"slot": slot} if slot else {}
        files = {"file": (file_path.name, f, "application/octet-stream")}
        return client.post(f"/api/conversations/{conv_id}/documents", data=data, files=files)


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["max_documents"] == 3


def test_conversation_lifecycle(client):
    c1 = client.post("/api/conversations", json={"title": "NDA Review"}).json()
    c2 = client.post("/api/conversations", json={}).json()
    assert c2["title"] == "New Chat"

    listed = client.get("/api/conversations").json()
    assert len(listed) == 2

    filtered = client.get("/api/conversations?search=NDA").json()
    assert len(filtered) == 1
    assert filtered[0]["id"] == c1["id"]

    renamed = client.patch(f"/api/conversations/{c2['id']}", json={"title": "Renamed Chat"}).json()
    assert renamed["title"] == "Renamed Chat"

    deleted = client.delete(f"/api/conversations/{c1['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/conversations/{c1['id']}").status_code == 404


def test_document_upload_validation_and_limits(client):
    conv = client.post("/api/conversations", json={}).json()
    cid = conv["id"]

    # Reject unsupported file
    bad = client.post(
        f"/api/conversations/{cid}/documents",
        files={"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert bad.status_code == 400

    # Reject empty file
    empty = client.post(
        f"/api/conversations/{cid}/documents",
        files={"file": ("empty.pdf", io.BytesIO(b""), "application/pdf")},
    )
    assert empty.status_code == 400

    # Upload 3 mixed PDF + DOCX documents
    r1 = _upload(client, cid, SAMPLES_DIR / "NDA_v1.pdf", "A")
    r2 = _upload(client, cid, SAMPLES_DIR / "NDA_v2.docx", "B")
    r3 = _upload(client, cid, SAMPLES_DIR / "NDA_v3.pdf", "C")
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r3.status_code == 201
    assert r1.json()["page_count"] == 2
    assert r2.json()["page_count_reliable"] is False

    # Reject 4th document when no slot specified
    r4 = _upload(client, cid, SAMPLES_DIR / "NDA_v1.docx")
    assert r4.status_code == 400

    # Replace slot B
    r_rep = _upload(client, cid, SAMPLES_DIR / "NDA_v2.pdf", "B")
    assert r_rep.status_code == 201
    assert r_rep.json()["original_filename"] == "NDA_v2.pdf"

    # Render PDF page image
    doc_id = r1.json()["id"]
    img_res = client.get(f"/api/conversations/{cid}/documents/{doc_id}/pages/1")
    assert img_res.status_code == 200
    assert img_res.headers["content-type"] == "image/png"

    # Delete document
    del_res = client.delete(f"/api/conversations/{cid}/documents/{doc_id}")
    assert del_res.status_code == 204


def test_identical_and_three_way_comparison(client):
    # Identical documents
    c_id = client.post("/api/conversations", json={}).json()["id"]
    _upload(client, c_id, SAMPLES_DIR / "NDA_v1.pdf", "A")
    _upload(client, c_id, SAMPLES_DIR / "NDA_v1.pdf", "B")
    comp_same = client.post(f"/api/conversations/{c_id}/compare", json={"mode": "A_B"}).json()
    assert comp_same["pairs"]["A->B"]["identical"] is True
    assert comp_same["pairs"]["A->B"]["stats"]["total"] == 0

    # Three-way NDA comparison
    c3 = client.post("/api/conversations", json={}).json()["id"]
    _upload(client, c3, SAMPLES_DIR / "NDA_v1.pdf", "A")
    _upload(client, c3, SAMPLES_DIR / "NDA_v2.pdf", "B")
    _upload(client, c3, SAMPLES_DIR / "NDA_v3.pdf", "C")

    comp = client.post(f"/api/conversations/{c3}/compare", json={"mode": "ALL_THREE"}).json()
    assert set(comp["pairs"].keys()) == {"A->B", "B->C", "A->C"}
    assert comp["pairs"]["A->B"]["stats"]["total"] > 0
    assert comp["pairs"]["B->C"]["stats"]["total"] > 0
    assert comp["pairs"]["A->C"]["stats"]["total"] > 0

    # Ensure additions, deletions, and modifications are detected across versions
    ab_types = {ch["type"] for ch in comp["pairs"]["A->B"]["changes"]}
    bc_types = {ch["type"] for ch in comp["pairs"]["B->C"]["changes"]}
    assert "modification" in ab_types
    assert "addition" in bc_types or "modification" in bc_types


def test_chat_deterministic_and_isolation(client):
    conv1 = client.post("/api/conversations", json={}).json()["id"]
    conv2 = client.post("/api/conversations", json={}).json()["id"]

    _upload(client, conv1, SAMPLES_DIR / "NDA_v1.pdf", "A")
    _upload(client, conv1, SAMPLES_DIR / "NDA_v2.pdf", "B")
    _upload(client, conv1, SAMPLES_DIR / "NDA_v3.pdf", "C")

    # Compare prompt updates title and comparison
    res1 = client.post(
        f"/api/conversations/{conv1}/chat",
        json={"prompt": "Compare all three versions and summarize changes."},
    ).json()
    assert res1["comparison_updated"] is True
    assert res1["conversation_title"] != "New Chat"
    assert "Local Deterministic Mode" in res1["assistant_message"]["content"]

    # Date & financial extraction
    res_dates = client.post(
        f"/api/conversations/{conv1}/chat",
        json={"prompt": "Extract all dates and financial amounts."},
    ).json()
    assert res_dates["comparison_updated"] is False
    assert "25,000" in res_dates["assistant_message"]["content"] or "50,000" in res_dates["assistant_message"]["content"]

    # Conversation 2 remains completely isolated
    c2_detail = client.get(f"/api/conversations/{conv2}").json()
    assert len(c2_detail["documents"]) == 0
    assert len(c2_detail["messages"]) == 0


def test_chat_with_mocked_external_ai(client, monkeypatch):
    monkeypatch.setattr("services.ai_service.settings.AI_API_KEY", "sk-test-key")
    conv = client.post("/api/conversations", json={}).json()
    cid = conv["id"]
    client.patch(f"/api/conversations/{cid}", json={"ai_consent_granted": True})
    _upload(client, cid, SAMPLES_DIR / "NDA_v1.pdf", "A")

    mock_resp = {"content": "Document A has a two (2) year term (Page 1, Section 2).", "mode": "ai", "model": "gpt-4o-mini"}
    with patch("services.chat_service.generate_ai_response", new=AsyncMock(return_value=mock_resp)):
        res = client.post(
            f"/api/conversations/{cid}/chat",
            json={"prompt": "What is the agreement duration?"},
        ).json()
        assert res["assistant_message"]["metadata"]["mode"] == "ai"
        assert "two (2) year" in res["assistant_message"]["content"]
