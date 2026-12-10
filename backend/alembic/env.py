from logging.config import fileConfig
from sqlalchemy import engine_from_config
from sqlalchemy import pool
from alembic import context
import sys
import os

# Proje kök dizinini Python path'ine ekle
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

# Modelleri import et
from app.core.database import Base
from app.models.user import User
from app.models.settings import UserSettings
from app.models.session import UserSession
from app.models.friendship import Friendship
from app.models.message import Message
from app.models.block import Block
from app.models.note import Note
from app.models.file import File
from app.models.room import Room
from app.models.push_token import PushToken

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Bağlantı adresini alembic.ini'deki sabit şifre yerine uygulamanın ayarlarından (.env) al
from app.core.config import settings as _app_settings
config.set_main_option(
    "sqlalchemy.url",
    _app_settings.DATABASE_URL.replace("+asyncpg", "").replace("%", "%%"),
)

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
target_metadata = Base.metadata  # BU SATIR ÇOK ÖNEMLİ!

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,  # BU SATIR OLMALI!
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, 
            target_metadata=target_metadata  # BU SATIR OLMALI!
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
