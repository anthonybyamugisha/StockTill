from config.settings.db_url import clean_database_url, database_url_scheme

URL = "postgresql://user:pass@host:5432/stocktill"


def test_plain_url_is_unchanged():
    assert clean_database_url(URL) == URL


def test_strips_whitespace_and_bom():
    assert clean_database_url(f"\ufeff  {URL}\n") == URL


def test_unwraps_surrounding_quotes():
    assert clean_database_url(f'"{URL}"') == URL
    assert clean_database_url(f"'{URL}'") == URL


def test_accepts_a_dotenv_line():
    assert clean_database_url(f"DATABASE_URL={URL}") == URL


def test_accepts_a_psql_command():
    assert clean_database_url(f'psql "{URL}"') == URL


def test_empty_values_become_empty_strings():
    assert clean_database_url(None) == ""
    assert clean_database_url("   ") == ""


def test_scheme_reports_empty_for_a_malformed_value():
    assert database_url_scheme("://host/db") == ""
    assert database_url_scheme("DATABASE_URL=postgres://host/db") == ""


def test_scheme_reports_postgres_variants():
    assert database_url_scheme(URL) == "postgresql"
    assert database_url_scheme("postgres://host/db") == "postgres"
