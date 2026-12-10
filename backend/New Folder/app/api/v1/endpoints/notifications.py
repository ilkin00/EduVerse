from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models.user import User
from app.schemas.notification import (
    NotificationResponse, NotificationUpdate, UnreadCountResponse,
    PushTokenRegister, PushTokenRemove,
)
from app.models.push_token import PushToken
from app.services.notification_service import NotificationService
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter()

@router.get("/", response_model=List[NotificationResponse])
def get_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Kullanıcının bildirimlerini getir"""
    notifications = NotificationService.get_user_notifications(
        db=db,
        user_id=current_user.id,
        skip=skip,
        limit=limit
    )
    return notifications

# NOT: /push-token route'ları, /{notification_id} route'larından ÖNCE tanımlı olmalı
@router.post("/push-token", status_code=status.HTTP_201_CREATED)
def register_push_token(
    payload: PushTokenRegister,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Expo push token kaydet (aynı token başka kullanıcıdaysa bu kullanıcıya taşınır)."""
    existing = db.query(PushToken).filter(PushToken.token == payload.token).first()
    if existing:
        existing.user_id = current_user.id
        existing.platform = payload.platform or existing.platform
        existing.device_name = payload.device_name or existing.device_name
    else:
        db.add(PushToken(
            user_id=current_user.id,
            token=payload.token,
            platform=payload.platform,
            device_name=payload.device_name,
        ))
    db.commit()
    return {"message": "Push token kaydedildi"}


@router.delete("/push-token", status_code=status.HTTP_200_OK)
def remove_push_token(
    payload: PushTokenRemove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Push token sil (çıkış yaparken çağrılmalı)."""
    deleted = db.query(PushToken).filter(
        PushToken.token == payload.token,
        PushToken.user_id == current_user.id
    ).delete()
    db.commit()
    return {"message": "Push token silindi" if deleted else "Token bulunamadı"}


@router.get("/unread/count", response_model=UnreadCountResponse)
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Okunmamış bildirim sayısını getir"""
    count = NotificationService.get_unread_count(db=db, user_id=current_user.id)
    return {"unread_count": count}

@router.put("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Bildirimi okundu olarak işaretle"""
    notification = NotificationService.mark_as_read(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id
    )
    
    if not notification:
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı")
    
    return notification

@router.put("/read-all")
def mark_all_as_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Tüm bildirimleri okundu işaretle"""
    count = NotificationService.mark_all_as_read(db=db, user_id=current_user.id)
    return {"message": f"{count} bildirim okundu olarak işaretlendi"}

@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Bildirimi sil"""
    deleted = NotificationService.delete_notification(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id
    )
    
    if not deleted:
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı")
    
    return None
