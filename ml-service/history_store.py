"""Keep recent predictions in process memory for the running API instance."""
import json
from datetime import datetime, timezone
from uuid import uuid4

_predictions: list[dict[str, str]] = []
MAX_PREDICTIONS = 1000


def create_prediction(guest_id: str, symptoms: list[str], disease: str) -> str:
    record = {
        "id": str(uuid4()),
        "guest_id": guest_id,
        "symptoms": json.dumps(symptoms),
        "disease": disease,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _predictions.insert(0, record)
    del _predictions[MAX_PREDICTIONS:]
    return record["id"]


def get_history(guest_id: str) -> list[dict[str, object]]:
    rows = [record for record in _predictions if record["guest_id"] == guest_id][:20]
    return [
        {
            "id": record["id"],
            "symptoms": json.loads(record["symptoms"]),
            "predicted_disease": record["disease"],
            "created_at": record["created_at"],
        }
        for record in rows
    ]
