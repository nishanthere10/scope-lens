"""Version history: fetching one saved version and restoring it.

Restoring never rewrites history. It appends the old version's content
as a new head, so the sequence of what was decided when stays intact.
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.auth import require_user
from api.db import get_db
from api.db_models import Analysis, Project, User, now_iso
from api.models import AnalysisRecord
from api.projects import analysis_record, get_owned_project, insert_analysis

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/projects", tags=["versions"])


def _find_version(session: Session, project: Project, version: int) -> Analysis:
    analysis = session.execute(
        select(Analysis).where(Analysis.project_id == project.id, Analysis.version == version)
    ).scalar_one_or_none()
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return analysis


@router.get("/{project_id}/analyses/{version}", response_model=AnalysisRecord)
def get_analysis(
    project_id: str,
    version: int,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> AnalysisRecord:
    """Fetch one saved version of a project."""
    project = get_owned_project(session, project_id, user)
    return analysis_record(_find_version(session, project, version))


@router.post("/{project_id}/analyses/{version}/restore", response_model=AnalysisRecord, status_code=status.HTTP_201_CREATED)
def restore_analysis(
    project_id: str,
    version: int,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> AnalysisRecord:
    """Restore an old version by appending it as the new head.

    The old version is left exactly as it was: history is a record of what
    happened, not a thing to edit.
    """
    project = get_owned_project(session, project_id, user)
    source = _find_version(session, project, version)
    restored = insert_analysis(
        session,
        project.id,
        source.request_text,
        source.request_type,
        source.response_json,
    )
    project.updated_at = now_iso()
    session.commit()
    return analysis_record(restored)
