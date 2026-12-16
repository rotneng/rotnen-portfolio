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
ALLOWED_DOCUMENT_CONTENT_TYPES = frozenset(
    {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
)
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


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


def _matches_document_signature(data: bytes, content_type: str) -> bool:
    if content_type == "application/pdf":
        return data.startswith(b"%PDF-")
    if content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return data.startswith(b"PK\x03\x04")
    return False


def _build_cloudinary_signature(params: dict[str, str], api_secret: str) -> str:
    serialized = "&".join(f"{key}={params[key]}" for key in sorted(params))
    return hashlib.sha1(f"{serialized}{api_secret}".encode()).hexdigest()


async def _upload_to_cloudinary(
    *,
    data: bytes,
    filename: str,
    content_type: str,
    folder: str,
    resource_type: str,
) -> str:
    settings = get_settings()
    if (
        not settings.cloudinary_cloud_name
        or not settings.cloudinary_api_key
        or not settings.cloudinary_api_secret
    ):
        raise ServiceError(
            status_code=503,
            detail="Cloudinary upload is not configured",
        )

    timestamp = str(int(time.time()))
    sign_params = {
        "folder": folder,
        "timestamp": timestamp,
    }
    signature = _build_cloudinary_signature(sign_params, settings.cloudinary_api_secret)

    upload_url = (
        f"https://api.cloudinary.com/v1_1/{settings.cloudinary_cloud_name}/{resource_type}/upload"
    )
    form_data = {
        "api_key": settings.cloudinary_api_key,
        "timestamp": timestamp,
        "folder": folder,
        "signature": signature,
    }
    files = {
        "file": (filename, data, content_type),
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(upload_url, data=form_data, files=files)
    except httpx.HTTPError as exc:
        raise ServiceError(
            status_code=502,
            detail="Failed to connect to Cloudinary",
        ) from exc

    if response.status_code >= 400:
        raise ServiceError(
            status_code=502,
            detail="Cloudinary rejected the file upload",
        )

    payload = response.json()
    secure_url = payload.get("secure_url")
    if not isinstance(secure_url, str) or not secure_url.startswith("https://"):
        raise ServiceError(
            status_code=502,
            detail="Cloudinary did not return a valid file URL",
        )

    return secure_url


async def upload_image(file: UploadFile, *, folder: str | None = None) -> str:
    settings = get_settings()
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

    return await _upload_to_cloudinary(
        data=data,
        filename=file.filename or "image",
        content_type=content_type,
        folder=folder or settings.cloudinary_upload_folder,
        resource_type="image",
    )


async def upload_cv_document(file: UploadFile) -> str:
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_DOCUMENT_CONTENT_TYPES:
        raise ServiceError(
            status_code=400,
            detail="Unsupported document format. Allowed formats: PDF, DOCX.",
        )

    data = await file.read()
    if not data:
        raise ServiceError(status_code=400, detail="Uploaded CV file is empty")
    if len(data) > MAX_DOCUMENT_SIZE_BYTES:
        raise ServiceError(status_code=413, detail="CV file exceeds the 10 MB size limit")
    if not _matches_document_signature(data, content_type):
        raise ServiceError(
            status_code=400,
            detail="Uploaded file contents do not match the declared document format",
        )

    return await _upload_to_cloudinary(
        data=data,
        filename=file.filename or "resume.pdf",
        content_type=content_type,
        folder="portfolio/cv",
        resource_type="raw",
    )


async def upload_project_image(file: UploadFile) -> str:
    return await upload_image(file)


async def upload_profile_image(file: UploadFile) -> str:
    return await upload_image(file, folder="portfolio/profile")


async def upload_skill_icon(file: UploadFile) -> str:
    return await upload_image(file, folder="portfolio/skills")
