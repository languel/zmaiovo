"""A one-container CPU pilot of the same full GGUF Omni and TTS."""
import asyncio
import hmac
import json
import os
import subprocess
import time
from pathlib import Path

import modal

omni = modal.App("zmaiovo-omni-pilot")
image = (
    modal.Image.from_dockerfile(Path(__file__).resolve().parent.parent / "hosted-omni" / "Dockerfile", add_python="3.12")
    .entrypoint([])  # Modal starts its Python runner; do not pass that command to llama-server.
    .pip_install("fastapi==0.125.0", "httpx==0.28.1")
)

ORIGIN = "https://languel.github.io"
MODEL = "liquid-omni"
LLAMA = "http://127.0.0.1:8080"
LIMIT = 8192
AUDIO_MAX = 2 * 1024 * 1024
CORS = {"Access-Control-Allow-Origin": ORIGIN, "Vary": "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
CHAT = "/v1/chat/completions"
TTS = "/v1/audio/speech"


def sanitize(path, body):
    if not isinstance(body, dict) or body.get("model") != MODEL:
        return None
    if path == CHAT:
        rows = body.get("messages")
        if not isinstance(rows, list) or not 1 <= len(rows) <= 7:
            return None
        allowed = []
        for row in rows:
            if not isinstance(row, dict) or row.get("role") not in ("system", "user", "assistant"):
                return None
            text = row.get("content")
            if not isinstance(text, str) or not text.strip() or len(text) > 1400:
                return None
            allowed.append({"role": row["role"], "content": text})
        if allowed[-1]["role"] != "user" or sum(len(row["content"]) for row in allowed) > 2400:
            return None
        return CHAT, {"model": MODEL, "messages": allowed, "max_tokens": 96, "temperature": .45, "stream": False}
    if path == TTS:
        text = body.get("input")
        if not isinstance(text, str) or not text.strip() or len(text) > 260:
            return None
        if body.get("voice") == "scribe-greek":
            # The SeloAI preset is server-owned; callers supply words, never TTS instructions.
            # The pinned llama.cpp version requires the explicit audio-generation token.
            clean = text.strip().replace("<", "‹").replace(">", "›")
            prompt = ("<|im_start|>system\nPerform TTS in Greek using a male thick heavily accented fairytale voice."
                      "<|im_end|>\n<|im_start|>user\n" + clean + "<|im_end|>\n<|im_start|>assistant\n<|audio_start|>")
            return "/tts", {"input": prompt, "voice": "male", "lang": "el", "raw_prompt": True,
                            "response_format": "wav", "stream": False, "n_predict": 144, "seed": 31}
        voice = "male" if body.get("voice") in ("male", "onyx", "echo", "fable", "alloy") else "female"
        return "/tts", {"input": text.strip(), "voice": voice, "lang": "en", "response_format": "wav", "stream": False, "n_predict": 144}
    return None


@omni.function(
    image=image, cpu=2.0, memory=8192, timeout=70, scaledown_window=30,
    min_containers=0, max_containers=1,
    secrets=[modal.Secret.from_dict({
        "PILOT_CODE": os.environ.get("ZMAIOVO_MODAL_TEST_CODE", ""),
        "PILOT_EXPIRES_AT": os.environ.get("ZMAIOVO_MODAL_EXPIRES_AT", "0"),
    })],
)
@modal.asgi_app(label="zmaiovo-omni")
def serve():
    import httpx
    from fastapi import FastAPI, Request
    from fastapi.responses import JSONResponse, Response

    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    lock = asyncio.Lock()
    process = None
    starts = []

    def response(status, error):
        return JSONResponse({"error": error}, status_code=status, headers=CORS)

    async def ready(client):
        nonlocal process
        if not process or process.poll() is not None:
            process = subprocess.Popen([
                "/app/llama-server", "--host", "127.0.0.1", "--port", "8080",
                "--model", "/models/model.gguf", "--mmproj", "/models/mmproj.gguf",
                "--alias", MODEL, "--no-mmproj-offload", "--n-gpu-layers", "0",
                "--threads", "2", "--threads-batch", "2", "--ctx-size", "2048",
                "--parallel", "1", "--reasoning", "off", "--no-reasoning-preserve",
            ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
               env={k: v for k, v in os.environ.items() if k not in ("PILOT_CODE", "PILOT_EXPIRES_AT")})
        for _ in range(50):
            try:
                if (await client.get(LLAMA + "/health", timeout=.8)).is_success:
                    return True
            except httpx.HTTPError:
                pass
            await asyncio.sleep(.22)
        return False

    @api.api_route("/{resource:path}", methods=["OPTIONS", "POST"])
    async def route(request: Request, resource: str):
        if request.headers.get("origin") != ORIGIN:
            return JSONResponse({"error": "Origin is not allowed."}, status_code=403)
        path = "/" + resource
        if path not in (CHAT, TTS):
            return response(404, "Not found.")
        if request.method == "OPTIONS":
            return Response(status_code=204, headers={**CORS, "Access-Control-Allow-Methods": "POST, OPTIONS",
                            "Access-Control-Allow-Headers": "authorization, content-type"})
        try:
            expires = int(os.environ.get("PILOT_EXPIRES_AT", "0"))
        except ValueError:
            expires = 0
        if expires <= time.time():
            return response(410, "The hosted Omni test window has closed. Switch back to Story Sim.")
        code = os.environ.get("PILOT_CODE", "")
        supplied = request.headers.get("authorization", "")
        if len(code) < 24 or len(supplied) > 160 or not hmac.compare_digest(supplied.encode(), ("Bearer " + code).encode()):
            return response(401, "A valid demo access code is required.")
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            return response(400, "Expected JSON.")
        payload = bytearray()
        async for part in request.stream():
            if len(payload) + len(part) > LIMIT:
                return response(413, "Request is too large.")
            payload += part
        try:
            result = sanitize(path, json.loads(payload))
        except (ValueError, TypeError):
            result = None
        if not result:
            return response(400, "Invalid or oversized Omni request.")
        if lock.locked():
            return response(429, "Omni is busy. Try again shortly.")
        async with lock:
            now = time.monotonic()
            starts[:] = [stamp for stamp in starts if now - stamp < 60]
            if len(starts) >= 6:
                return response(429, "Pilot is limited to six requests a minute while active.")
            starts.append(now)
            try:
                async with httpx.AsyncClient(timeout=25, trust_env=False) as client:
                    if not await ready(client):
                        return response(503, "Omni is warming up. Try again shortly.")
                    endpoint, body = result
                    upstream = await client.post(LLAMA + endpoint, json=body)
                    if not upstream.is_success:
                        return response(503, "Omni could not finish this request.")
                    if endpoint == "/tts":
                        if not upstream.headers.get("content-type", "").startswith("audio/wav") or len(upstream.content) > AUDIO_MAX:
                            return response(502, "Omni did not return usable speech.")
                        return Response(upstream.content, media_type="audio/wav", headers=CORS)
                    message = upstream.json()["choices"][0]["message"]["content"].strip()
                    if not message:
                        return response(502, "Omni did not return text.")
                    return JSONResponse({"choices": [{"message": {"role": "assistant", "content": message[:1300]}}]}, headers=CORS)
            except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, AttributeError):
                return response(503, "Hosted Omni is temporarily unavailable.")

    return api
