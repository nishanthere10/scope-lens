"""Projects and the analyses saved inside them.

Every query is scoped to the signed-in user. A project that belongs to
somebody else is reported as missing rather than forbidden, so the API
never confirms that an id it was given really exists.
"""

import json
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from api.auth import require_user
from api.db import get_db
from api.db_models import Analysis, Project, User, new_id, now_iso
from api.models import (
    AnalysisRecord,
    CreateAnalysisRequest,
    CreateProjectRequest,
    ProjectDetail,
    ProjectSummary,
    UpdateProjectRequest,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/projects", tags=["projects"])

MAX_NAME_LENGTH = 255


def get_owned_project(session: Session, project_id: str, user: User) -> Project:
    """Fetch a project the caller owns, or report it as missing."""
    project = session.execute(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    ).scalar_one_or_none()
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


def project_summary(session: Session, project: Project) -> ProjectSummary:
    count, latest = session.execute(
        select(func.count(Analysis.id), func.max(Analysis.version)).where(Analysis.project_id == project.id)
    ).one()
    return ProjectSummary(
        id=project.id,
        name=project.name,
        created_at=project.created_at,
        updated_at=project.updated_at,
        analysis_count=int(count or 0),
        latest_version=int(latest) if latest is not None else None,
    )


def analysis_record(analysis: Analysis) -> AnalysisRecord:
    try:
        response_json = json.loads(analysis.response_json)
    except (TypeError, ValueError):
        response_json = {}
    return AnalysisRecord(
        id=analysis.id,
        project_id=analysis.project_id,
        version=analysis.version,
        request_text=analysis.request_text,
        request_type=analysis.request_type,
        response_json=response_json if isinstance(response_json, dict) else {},
        created_at=analysis.created_at,
    )


def project_detail(session: Session, project: Project) -> ProjectDetail:
    analyses = session.execute(
        select(Analysis).where(Analysis.project_id == project.id).order_by(Analysis.version)
    ).scalars().all()
    summary = project_summary(session, project)
    return ProjectDetail(
        **summary.model_dump(),
        analyses=[analysis_record(analysis) for analysis in analyses],
    )


def _next_version(session: Session, project_id: str) -> int:
    current = session.execute(
        select(func.max(Analysis.version)).where(Analysis.project_id == project_id)
    ).scalar()
    return int(current or 0) + 1


def insert_analysis(
    session: Session,
    project_id: str,
    request_text: str,
    request_type: str,
    response_json: str,
) -> Analysis:
    """Append an analysis at the next version number.

    Two saves at the same moment can pick the same version; the unique
    constraint catches that and the insert is retried against the new
    head rather than silently overwriting anything.
    """
    for _attempt in range(3):
        version = _next_version(session, project_id)
        analysis = Analysis(
            id=new_id(),
            project_id=project_id,
            version=version,
            request_text=request_text,
            request_type=request_type,
            response_json=response_json,
            created_at=now_iso(),
        )
        session.add(analysis)
        try:
            session.flush()
            return analysis
        except IntegrityError:
            session.rollback()
            logger.info("Version %s was taken; retrying the insert", version)
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Could not save the analysis. Please try again.",
    )


def _duplicate_name(name: str) -> str:
    suffix = " (copy)"
    room = MAX_NAME_LENGTH - len(suffix)
    return f"{name[:room].rstrip()}{suffix}"


@router.get("", response_model=List[ProjectSummary])
def list_projects(
    q: Optional[str] = Query(default=None, max_length=200),
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> List[ProjectSummary]:
    """List the caller's projects, newest first, optionally filtered by name."""
    statement = select(Project).where(Project.user_id == user.id)
    term = (q or "").strip()
    if term:
        statement = statement.where(Project.name.ilike(f"%{term}%"))
    statement = statement.order_by(Project.updated_at.desc(), Project.created_at.desc())
    projects = session.execute(statement).scalars().all()
    return [project_summary(session, project) for project in projects]


@router.post("", response_model=ProjectSummary, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: CreateProjectRequest,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> ProjectSummary:
    project = Project(
        id=new_id(),
        user_id=user.id,
        name=payload.name.strip(),
        created_at=now_iso(),
        updated_at=now_iso(),
    )
    session.add(project)
    session.commit()
    return project_summary(session, project)


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(
    project_id: str,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> ProjectDetail:
    project = get_owned_project(session, project_id, user)
    return project_detail(session, project)


@router.patch("/{project_id}", response_model=ProjectSummary)
def update_project(
    project_id: str,
    payload: UpdateProjectRequest,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> ProjectSummary:
    project = get_owned_project(session, project_id, user)
    project.name = payload.name.strip()
    project.updated_at = now_iso()
    session.commit()
    return project_summary(session, project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: str,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    project = get_owned_project(session, project_id, user)
    session.delete(project)
    session.commit()


@router.get("/{project_id}/analyses", response_model=List[AnalysisRecord])
def list_analyses(
    project_id: str,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> List[AnalysisRecord]:
    project = get_owned_project(session, project_id, user)
    analyses = session.execute(
        select(Analysis).where(Analysis.project_id == project.id).order_by(Analysis.version)
    ).scalars().all()
    return [analysis_record(analysis) for analysis in analyses]


@router.post("/{project_id}/analyses", response_model=AnalysisRecord, status_code=status.HTTP_201_CREATED)
def create_analysis(
    project_id: str,
    payload: CreateAnalysisRequest,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> AnalysisRecord:
    """Save an analysis into a project as the next version."""
    project = get_owned_project(session, project_id, user)
    response_json = json.dumps(
        payload.response_json.model_dump(mode="json"),
        sort_keys=True,
        separators=(",", ":"),
    )
    analysis = insert_analysis(
        session,
        project.id,
        payload.request_text,
        payload.request_type.value,
        response_json,
    )
    project.updated_at = now_iso()
    session.commit()
    return analysis_record(analysis)


@router.post("/{project_id}/duplicate", response_model=ProjectDetail, status_code=status.HTTP_201_CREATED)
def duplicate_project(
    project_id: str,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> ProjectDetail:
    """Copy a project and every version inside it."""
    project = get_owned_project(session, project_id, user)
    source = session.execute(
        select(Analysis).where(Analysis.project_id == project.id).order_by(Analysis.version)
    ).scalars().all()

    copy = Project(
        id=new_id(),
        user_id=user.id,
        name=_duplicate_name(project.name),
        created_at=now_iso(),
        updated_at=now_iso(),
    )
    session.add(copy)
    session.flush()
    for analysis in source:
        session.add(
            Analysis(
                id=new_id(),
                project_id=copy.id,
                version=analysis.version,
                request_text=analysis.request_text,
                request_type=analysis.request_type,
                response_json=analysis.response_json,
                created_at=analysis.created_at,
            )
        )
    session.commit()
    return project_detail(session, copy)
