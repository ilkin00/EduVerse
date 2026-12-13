from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, UniqueConstraint, JSON
from sqlalchemy.sql import func
from app.core.database import Base


class UserLab(Base):
    """Kullanıcının Lab Mağazası'ndan kurduğu laboratuvarlar."""
    __tablename__ = "user_labs"
    __table_args__ = (UniqueConstraint("user_id", "lab_slug", name="uq_user_lab"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    lab_slug = Column(String(50), nullable=False, index=True)
    installed_at = Column(DateTime(timezone=True), server_default=func.now())
    last_opened_at = Column(DateTime(timezone=True), nullable=True)


class LabExperiment(Base):
    """Kullanıcının kaydettiği deney (girdi + sonuç + notlar)."""
    __tablename__ = "lab_experiments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    lab_slug = Column(String(50), nullable=False, index=True)
    kind = Column(String(30), nullable=False)            # mix | titration | flame | other
    title = Column(String(200), nullable=False)
    payload = Column(JSON, nullable=False)               # istek gövdesi (reaktifler vb.)
    result = Column(JSON, nullable=True)                 # son hesaplanan sonuç (isteğe bağlı)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=True)


class LabSubmission(Base):
    """Programlama lab'ı: egzersiz gönderimleri (kod + sonuç özeti)."""
    __tablename__ = "lab_submissions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exercise_id = Column(String(60), nullable=False, index=True)
    language = Column(String(20), nullable=False)
    code = Column(Text, nullable=False)
    verdict = Column(String(20), nullable=False)          # accepted | wrong_answer | runtime_error | time_limit | output_limit
    passed = Column(Integer, nullable=False, default=0)
    total = Column(Integer, nullable=False, default=0)
    time_ms = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
