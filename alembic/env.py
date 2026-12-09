"""Alembic environment for ScopeLens.

The database URL is taken from ``api.config.database_url()`` rather than from
``alembic.ini``, so migrations and the running application can never disagree
about which database they are talking to.
"""

from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool

from alembic import context
from api.config import direct_database_url
from api.db_models import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# One metadata for autogenerate: the ORM models are the source of truth.
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Emit SQL to stdout without connecting (used for review/diffing)."""
    context.configure(
        url=direct_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against a live connection."""
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = direct_database_url()

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            # SQLite cannot ALTER most things in place; batch mode rewrites the
            # table instead, which keeps one migration set valid on both
            # SQLite and Postgres.
            render_as_batch=connection.dialect.name == "sqlite",
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
