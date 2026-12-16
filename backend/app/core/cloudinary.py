import hashlib
import time

import httpx
from fastapi import UploadFile

from app.core.config import get_settings
from app.core.exceptions import ServiceError

ALLOWED_IMAGE_CONTENT_TYPES = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/avif",
    }
)
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def _matches_image_signature(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if content_type == "image/avif":
        return len(data) >= 12 and data[4:8] == b"ftyp" and data[8:12] in {b"avif", b"avis"}
    return False


def _build_cloudinary_signature(params: dict[str, str], api_secret: str) -> str:
    serialized = "&".join(f"{key}={params[key]}" for key in sorted(params))
    return hashlib.sha1(f"{serialized}{api_secret}".encode()).hexdigest()


async def upload_image(file: UploadFile, *, folder: str | None = None) -> str:
    settings = get_settings()
    if (
        not settings.cloudinary_cloud_name
        or not settings.cloudinary_api_key
        or not settings.cloudinary_api_secret
    ):
        raise ServiceError(
            status_code=503,
            detail="Cloudinary image upload is not configured",
        )

    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise ServiceError(
            status_code=400,
            detail="Unsupported image format. Allowed formats: JPEG, PNG, WebP, AVIF.",
        )

    data = await file.read()
    if not data:
        raise ServiceError(status_code=400, detail="Uploaded image file is empty")
    if len(data) > MAX_IMAGE_SIZE_BYTES:
        raise ServiceError(status_code=413, detail="Image file exceeds the 5 MB size limit")
    if not _matches_image_signature(data, content_type):
        raise ServiceError(
            status_code=400,
            detail="Uploaded file contents do not match the declared image format",
        )

    target_folder = folder or settings.cloudinary_upload_folder
    timestamp = str(int(time.time()))
    sign_params = {
        "folder": target_folder,
        "timestamp": timestamp,
    }
    signature = _build_cloudinary_signature(sign_params, settings.cloudinary_api_secret)

    upload_url = (
        f"https://api.cloudinary.com/v1_1/{settings.cloudinary_cloud_name}/image/upload"
    )
    form_data = {
        "api_key": settings.cloudinary_api_key,
        "timestamp": timestamp,
        "folder": target_folder,
        "signature": signature,
    }
    files = {
        "file": (file.filename or "image", data, content_type),
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(upload_url, data=form_data, files=files)
    except httpx.HTTPError as exc:
        raise ServiceError(
            status_code=502,
            detail="Failed to connect to Cloudinary",
        ) from exc

    if response.status_code >= 400:
        raise ServiceError(
            status_code=502,
            detail="Cloudinary rejected the image upload",
        )

    payload = response.json()
    secure_url = payload.get("secure_url")
    if not isinstance(secure_url, str) or not secure_url.startswith("https://"):
        raise ServiceError(
            status_code=502,
            detail="Cloudinary did not return a valid image URL",
        )

    return secure_url


async def upload_project_image(file: UploadFile) -> str:
    return await upload_image(file)


async def upload_profile_image(file: UploadFile) -> str:
    return await upload_image(file, folder="portfolio/profile")
