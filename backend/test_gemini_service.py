from app.services.gemini_service import _call_model

try:
    result = _call_model(
        "Return JSON only.",
        'Return {"status": "working"}'
    )

    print("GEMINI SERVICE SUCCESS")
    print(result)

except Exception as e:
    print("GEMINI SERVICE FAILED")
    print(type(e).__name__)
    print(str(e))