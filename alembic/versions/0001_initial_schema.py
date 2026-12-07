"""initial schema - users, tokens, projects, analyses and the audit log

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-07

The audit_log table keeps the column set and value formats of the original
hand-rolled SQLite table so existing HMAC chains keep verifying.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

LEGACY_AUDIT_TABLE = "audit_log_legacy"


def _is_sqlite() -> bool:
    return op.get_bind().dialect.name == "sqlite"


def _prepare_legacy_audit_table() -> None:
    """Carry an existing audit_log table into the new schema.

    The pre-Alembic app created ``audit_log`` by hand with a raw sqlite3
    connection. Two cases exist on an existing database:

    - the good shape (seq, chain_hash, ...): the rows are copied verbatim so
      the HMAC chain keeps verifying and no history is lost;
    - the legacy shape that stored readable ``request_text``: the spec says
      request text is never retained, so that table is dropped outright.
    """
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "audit_log" not in inspector.get_table_names():
        return

    columns = {col["name"] for col in inspector.get_columns("audit_log")}
    if "request_text" in columns:
        # Legacy schema stored readable request text (spec: never retained).
        op.drop_table("audit_log")
        return

    expected = {"seq", "id", "input_hash", "request_type", "payload_json", "prev_hash", "chain_hash", "created_at"}
    if not expected.issubset(columns):
        op.drop_table("audit_log")
        return

    op.rename_table("audit_log", LEGACY_AUDIT_TABLE)


def _copy_legacy_audit_rows() -> None:
    """Copy the renamed legacy rows into the freshly created table."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if LEGACY_AUDIT_TABLE not in inspector.get_table_names():
        return

    legacy = sa.table(
        LEGACY_AUDIT_TABLE,
        sa.column("seq", sa.Integer),
        sa.column("id", sa.String),
        sa.column("input_hash", sa.String),
        sa.column("request_type", sa.String),
        sa.column("payload_json", sa.Text),
        sa.column("prev_hash", sa.String),
        sa.column("chain_hash", sa.String),
        sa.column("created_at", sa.String),
    )
    target = sa.table(
        "audit_log",
        sa.column("seq", sa.Integer),
        sa.column("id", sa.String),
        sa.column("input_hash", sa.String),
        sa.column("request_type", sa.String),
        sa.column("payload_json", sa.Text),
        sa.column("prev_hash", sa.String),
        sa.column("chain_hash", sa.String),
        sa.column("created_at", sa.String),
    )

    rows = bind.execute(sa.select(legacy)).fetchall()
    if rows:
        bind.execute(
            target.insert(),
            [
                {
                    "seq": row.seq,
                    "id": row.id,
                    "input_hash": row.input_hash,
                    "request_type": row.request_type,
                    "payload_json": row.payload_json,
                    "prev_hash": row.prev_hash,
                    "chain_hash": row.chain_hash,
                    "created_at": row.created_at,
                }
                for row in rows
            ],
        )
    op.drop_table(LEGACY_AUDIT_TABLE)


def upgrade() -> None:
    _prepare_legacy_audit_table()

    # AUTOINCREMENT on SQLite: `seq` must never be reused, or a deleted tail
    # row would let a new entry re-use a chain position. The keyword is
    # SQLite-only, so it is passed conditionally.
    audit_kwargs = {"sqlite_autoincrement": True} if _is_sqlite() else {}

    op.create_table(
        "audit_log",
        sa.Column("seq", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("input_hash", sa.String(length=64), nullable=False),
        sa.Column("request_type", sa.String(length=16), nullable=False),
        sa.Column("payload_json", sa.Text(), nullable=False),
        sa.Column("prev_hash", sa.String(length=64), nullable=False),
        sa.Column("chain_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("seq"),
        sa.UniqueConstraint("id"),
        **audit_kwargs,
    )
    op.create_index("ix_audit_created_at", "audit_log", ["created_at"], unique=False)

    _copy_legacy_audit_rows()

    op.create_table(
        "users",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("email_verified", sa.Boolean(), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("provider_id", sa.String(length=255), nullable=True),
        sa.Column("display_name", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.Column("updated_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("user_id", sa.String(length=32), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.String(length=32), nullable=False),
        sa.Column("revoked_at", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"], unique=True)
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"], unique=False)

    op.create_table(
        "magic_links",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.String(length=32), nullable=False),
        sa.Column("used_at", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_magic_links_email", "magic_links", ["email"], unique=False)
    op.create_index("ix_magic_links_token_hash", "magic_links", ["token_hash"], unique=True)

    op.create_table(
        "oauth_states",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("state", sa.String(length=128), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("expires_at", sa.String(length=32), nullable=False),
        sa.Column("used_at", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_oauth_states_state", "oauth_states", ["state"], unique=True)

    op.create_table(
        "projects",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("user_id", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.Column("updated_at", sa.String(length=32), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_projects_user_id", "projects", ["user_id"], unique=False)
    op.create_index("ix_projects_user_created", "projects", ["user_id", "created_at"], unique=False)

    op.create_table(
        "analyses",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("project_id", sa.String(length=32), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("request_text", sa.Text(), nullable=False),
        sa.Column("request_type", sa.String(length=16), nullable=False),
        sa.Column("response_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(length=32), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "version", name="uq_analyses_project_version"),
    )
    op.create_index("ix_analyses_project_id", "analyses", ["project_id"], unique=False)
    op.create_index("ix_analyses_project_created", "analyses", ["project_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_analyses_project_created", table_name="analyses")
    op.drop_index("ix_analyses_project_id", table_name="analyses")
    op.drop_table("analyses")

    op.drop_index("ix_projects_user_created", table_name="projects")
    op.drop_index("ix_projects_user_id", table_name="projects")
    op.drop_table("projects")

    op.drop_index("ix_refresh_tokens_user_id", table_name="refresh_tokens")
    op.drop_index("ix_refresh_tokens_token_hash", table_name="refresh_tokens")
    op.drop_table("refresh_tokens")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")

    op.drop_index("ix_oauth_states_state", table_name="oauth_states")
    op.drop_table("oauth_states")

    op.drop_index("ix_magic_links_token_hash", table_name="magic_links")
    op.drop_index("ix_magic_links_email", table_name="magic_links")
    op.drop_table("magic_links")

    op.drop_index("ix_audit_created_at", table_name="audit_log")
    op.drop_table("audit_log")
