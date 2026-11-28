import os
from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("ERROR: API key not found")
    raise SystemExit(1)

try:
    client = genai.Client(api_key=api_key)

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents="Say hello in one sentence."
    )

    print("SUCCESS!")
    print(response.text)

except errors.APIError as e:
    print("GEMINI API ERROR")
    print("Status:", e.code)
    print("Message:", e.message)

except Exception as e:
    print("OTHER ERROR:", repr(e))