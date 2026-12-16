import os

import uvicorn

from app.core.config import get_settings


def main() -> None:
    settings = get_settings()
    default_host = "0.0.0.0" if settings.is_production else "127.0.0.1"
    host = os.getenv("HOST", default_host)
    port = int(os.getenv("PORT", "8000"))

    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=not settings.is_production,
        proxy_headers=True,
        forwarded_allow_ips="*",
    )
