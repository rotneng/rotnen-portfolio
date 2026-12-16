import asyncio
import sys

from pydantic import EmailStr, TypeAdapter, ValidationError

from app.auth.service import create_initial_admin
from app.core.config import get_settings
from app.core.database import SessionLocal, engine

_email_adapter = TypeAdapter(EmailStr)


async def seed_initial_admin() -> None:
    settings = get_settings()
    email = settings.initial_admin_email
    password = settings.initial_admin_password

    if not email or not password:
        raise RuntimeError(
            "INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD must be set in the environment."
        )

    try:
        validated_email = str(_email_adapter.validate_python(email.strip().lower()))
    except ValidationError as exc:
        raise RuntimeError("INITIAL_ADMIN_EMAIL is not a valid email address.") from exc

    async with SessionLocal() as session:
        admin, created = await create_initial_admin(session, validated_email, password)

    await engine.dispose()

    if created:
        print(f"Created initial admin account: {admin.email} (id={admin.id})")
    else:
        print(f"Admin account already exists: {admin.email} (id={admin.id})")


def main() -> None:
    try:
        asyncio.run(seed_initial_admin())
    except (RuntimeError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc


if __name__ == "__main__":
    main()
