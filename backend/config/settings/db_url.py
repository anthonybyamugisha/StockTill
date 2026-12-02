"""Helpers for turning the deployment's DATABASE_URL into something usable.

Cloud dashboards make it easy to copy more than just the URL: a ``psql``
prefix, surrounding quotes, a ``DATABASE_URL=`` prefix, or a stray BOM. Those
values make ``urllib.parse.urlsplit`` report an empty scheme, which surfaces
from ``dj_database_url`` as the confusing ``Scheme '://' is unknown``.
"""

from urllib.parse import urlsplit

POSTGRES_SCHEMES = frozenset(
    {"postgres", "postgresql", "pgsql", "postgis", "timescale", "timescalegis"}
)


def _unwrap_quotes(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        return value[1:-1].strip()
    return value


def clean_database_url(raw: str | None) -> str:
    """Return the bare PostgreSQL URL, accepting common copy/paste wrappers."""
    if not raw:
        return ""

    value = raw.strip().lstrip("\ufeff").strip()
    value = _unwrap_quotes(value)

    # A whole line copied from a .env file: DATABASE_URL=postgres://...
    prefix, separator, remainder = value.partition("=")
    if separator and prefix.strip().upper() == "DATABASE_URL":
        value = _unwrap_quotes(remainder.strip())

    # Render and psql show connections as: psql "postgresql://..."
    if value.lower().startswith("psql "):
        value = _unwrap_quotes(value[5:].strip())

    return value


def database_url_scheme(url: str) -> str:
    """The URL scheme, or an empty string when the value is malformed."""
    return urlsplit(url).scheme.lower()
