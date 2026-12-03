import json
import os

from openai import OpenAI

from flight_tools_duffel import TOOLS, TOOL_FUNCS, SYSTEM

# provider -> (base_url, api-key env var, default model)
PROVIDERS = {
    "groq":   ("https://api.groq.com/openai/v1", "GROQ_API_KEY", "llama-3.3-70b-versatile"),
    "gemini": ("https://generativelanguage.googleapis.com/v1beta/openai/", "GEMINI_API_KEY",
               "gemini-flash-latest"),
    "ollama": ("http://localhost:11434/v1", None, "llama3.1"),
}

provider = os.environ.get("LLM_PROVIDER", "groq")
base_url, key_env, default_model = PROVIDERS[provider]
MODEL = os.environ.get("LLM_MODEL", default_model)
client = OpenAI(base_url=base_url, api_key=os.environ.get(key_env, "ollama") if key_env else "ollama")

# Convert our tool schemas to the OpenAI "function" format
OAI_TOOLS = [{"type": "function",
              "function": {"name": t["name"], "description": t["description"],
                           "parameters": t["input_schema"]}} for t in TOOLS]


def run_agent(user_query: str, max_steps: int = 10) -> str:
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": user_query}]

    for step in range(max_steps):
        resp = client.chat.completions.create(
            model=MODEL, messages=messages, tools=OAI_TOOLS,
            tool_choice="auto", max_tokens=2000,
        )
        msg = resp.choices[0].message

        # Reasoning text (if the model wrote any)
        if msg.content and msg.content.strip():
            print(f"\n[Agent Reasons] {msg.content.strip()}")

        # No tool call -> final answer
        if not msg.tool_calls:
            return msg.content or ""

        if msg.content and msg.content.strip():
            print(f"\n[Agent Reasons] {msg.content.strip()}")

        # Save the assistant turn (plain dict -> works across providers)
        tool_calls = []
        for tc in msg.tool_calls:
            item = {"id": tc.id, "type": "function",
                    "function": {"name": tc.function.name,
                                 "arguments": tc.function.arguments}}
            extra = (tc.model_extra or {}).get("extra_content")
            if extra:
                item["extra_content"] = extra
            tool_calls.append(item)
        messages.append({"role": "assistant", "content": msg.content or "",
                         "tool_calls": tool_calls})

        # Action + Observation
        for tc in msg.tool_calls:
            try:
                args = json.loads(tc.function.arguments or "{}")
                print(f"[Agent Action] {tc.function.name}({json.dumps(args)})")
                result = TOOL_FUNCS[tc.function.name](**args)
            except Exception as e:  # let the model see the error and recover
                result = {"error": str(e)}
            print(f"[Observation] {json.dumps(result)[:200]}.....")
            messages.append({"role": "tool", "tool_call_id": tc.id,
                             "content": json.dumps(result)})

    return "Stopped: max steps reached"


if __name__ == "__main__":
    print(f"Using provider={provider}, model={MODEL}")
    answer = run_agent("I want to book a flight from Austin to Zurich on 2026-12-15.")
    print("\n[Agent Final Answer]\n", answer)
