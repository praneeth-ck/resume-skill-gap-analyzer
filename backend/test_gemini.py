
from google import genai
from google.genai import errors

GEMINI_API_KEY = "API_KEY_HERE"

client = genai.Client(api_key=GEMINI_API_KEY)

MODEL = "gemini-3.5-flash-lite"

try:
    print(f"Testing Gemini model: {MODEL}")

    response = client.models.generate_content(
        model=MODEL,
        contents="Reply with exactly: Gemini API is working!"
    )

    print("\nSUCCESS:", response.text)

    # Display token usage
    if response.usage_metadata:
        usage = response.usage_metadata

        print("\n--- TOKEN USAGE ---")
        print("Prompt tokens:", usage.prompt_token_count)
        print("Response tokens:", usage.candidates_token_count)
        print("Total tokens:", usage.total_token_count)

except errors.APIError as e:
    print("\n--- GEMINI API ERROR ---")
    print("HTTP Status:", e.code)
    print("Error:", e.message)

    if e.code == 429:
        print("\nQUOTA / RATE LIMIT EXCEEDED")
        print("Your API request exceeded an available quota or rate limit.")
        print("Check your Gemini API usage and billing limits.")

    elif e.code == 401 or e.code == 403:
        print("\nAUTHENTICATION / PERMISSION ERROR")
        print("Check your API key and API permissions.")

    elif e.code == 404:
        print("\nMODEL NOT FOUND")
        print("Check whether the model name is supported.")

    elif e.code == 503:
        print("\nGEMINI SERVICE UNAVAILABLE")
        print("Try again later.")

    else:
        print("\nOTHER GEMINI API ERROR")

except Exception as e:
    print("\nUNEXPECTED ERROR:", repr(e))
