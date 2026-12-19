from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_internal_health_returns_ok() -> None:
    response = client.get("/internal/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] in {"ok", "degraded"}
    assert payload["service"] == "moviemind-ml-engine"
    assert payload["version"] == "0.1.0"
    assert payload["activeModelTag"] is None
    assert "database" in payload
    assert payload["database"]["status"] in {"up", "not_configured", "down"}
    assert "libraries" in payload
    assert payload["libraries"]["sqlalchemy"] != "not_installed"
    assert payload["libraries"]["psycopg"] != "not_installed"
    assert payload["libraries"]["pandas"] != "not_installed"
    assert payload["libraries"]["numpy"] != "not_installed"
    assert payload["libraries"]["scikit_learn"] != "not_installed"
