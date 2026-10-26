import logging
from datetime import datetime, timedelta

from fastapi import FastAPI, Request, Depends, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from passlib.context import CryptContext
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from database import SessionLocal, User, Chat, Message, init_db
from ai_engine import (
    ask_ai, generate_image_url,
    analyze_image, analyze_multiple_images,
    translate_text
)

SECRET_KEY = "chatsmo-secret-key-change-me-a8Fj2kLp9Qw3Xz7Yv5Bn1Mc4Rt6Hy0U"
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 72

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(message)s",
    handlers=[
        logging.FileHandler("registrations.log", encoding="utf-8"),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger("ChatSMO")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI(title="ChatSMO")
templates = Jinja2Templates(directory="templates")

init_db()


# ============================================================
#  СХЕМЫ
# ============================================================
class RegisterData(BaseModel):
    username: str
    email: str
    password: str

class LoginData(BaseModel):
    username: str
    password: str

class ChatData(BaseModel):
    message: str
    image: str | None = None

class RenameData(BaseModel):
    title: str

class PasswordData(BaseModel):
    old_password: str
    new_password: str

class AvatarData(BaseModel):
    avatar: str | None = None

class ImageData(BaseModel):
    prompt: str


# ============================================================
#  УТИЛИТЫ
# ============================================================
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def hash_password(p): return pwd_context.hash(p)
def verify_password(p, h): return pwd_context.verify(p, h)


def create_token(user_id: int) -> str:
    payload = {"sub": str(user_id), "exp": datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(request: Request, db: Session = Depends(get_db)):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Не авторизован")
    token = auth.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(401, "Неверный токен")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(401, "Пользователь не найден")
    if user.is_banned:
        raise HTTPException(403, "Аккаунт заблокирован")
    return user


def require_admin(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Доступ только для администратора")
    return user


def convert_system_image(content: str) -> str:
    """Преобразует старый формат __SYSTEM_IMAGE__URL__PROMPT в markdown."""
    if not content or not content.startswith("__SYSTEM_IMAGE__"):
        return content
    try:
        parts = content.split("__")
        # ['', 'SYSTEM_IMAGE', 'URL', 'PROMPT']
        if len(parts) >= 4:
            url = parts[2]
            prompt = parts[3] if len(parts) > 3 else "картинка"
            return f"🎨 **Сгенерировано по запросу:** «{prompt}»\n\n![{prompt}]({url})"
    except Exception:
        pass
    return content


# ============================================================
#  СТРАНИЦЫ
# ============================================================
@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")


@app.get("/admin", response_class=HTMLResponse)
async def admin_page(request: Request):
    return templates.TemplateResponse(request=request, name="admin.html")


# ============================================================
#  АВТОРИЗАЦИЯ
# ============================================================
@app.post("/api/register")
async def register(data: RegisterData, db: Session = Depends(get_db)):
    if len(data.username) < 3:
        raise HTTPException(400, "Логин минимум 3 символа")
    if len(data.password) < 6:
        raise HTTPException(400, "Пароль минимум 6 символов")
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(400, "Такой логин уже занят")
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(400, "Такая почта уже зарегистрирована")

    is_first = db.query(User).count() == 0
    role = "admin" if is_first else "user"

    user = User(
        username=data.username, email=data.email,
        password_hash=hash_password(data.password), role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    print("\n" + "=" * 60)
    print(f"🆕 НОВАЯ РЕГИСТРАЦИЯ | id={user.id} | {user.username} | {user.email} | role={role}")
    print("=" * 60 + "\n")
    logger.info(f"🆕 Регистрация: {user.username} ({user.email}) role={role}")

    return {"ok": True, "token": create_token(user.id), "username": user.username, "role": role}


@app.post("/api/login")
async def login(data: LoginData, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        (User.username == data.username) | (User.email == data.username)
    ).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(400, "Неверный логин/email или пароль")
    if user.is_banned:
        raise HTTPException(403, "Аккаунт заблокирован")
    return {"ok": True, "token": create_token(user.id), "username": user.username, "role": user.role}


# ============================================================
#  ПРОФИЛЬ
# ============================================================
@app.get("/api/profile")
async def get_profile(user: User = Depends(get_current_user)):
    return {
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "avatar": user.avatar,
        "created_at": user.created_at.strftime("%d.%m.%Y"),
    }


@app.post("/api/profile/password")
async def change_password(data: PasswordData,
                          user: User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    if not verify_password(data.old_password, user.password_hash):
        raise HTTPException(400, "Неверный текущий пароль")
    if len(data.new_password) < 6:
        raise HTTPException(400, "Новый пароль минимум 6 символов")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"ok": True}


@app.post("/api/profile/avatar")
async def set_avatar(data: AvatarData,
                     user: User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    if data.avatar and len(data.avatar) > 2_000_000:
        raise HTTPException(400, "Аватар слишком большой (макс ~1.5 МБ)")
    user.avatar = data.avatar
    db.commit()
    return {"ok": True}


# ============================================================
#  ЧАТЫ
# ============================================================
@app.get("/api/chats")
async def list_chats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chats = db.query(Chat).filter(Chat.user_id == user.id).order_by(Chat.updated_at.desc()).all()
    return {
        "chats": [
            {
                "id": c.id,
                "title": c.title,
                "created_at": c.created_at.strftime("%d.%m.%Y %H:%M"),
                "updated_at": c.updated_at.strftime("%d.%m.%Y %H:%M"),
            }
            for c in chats
        ]
    }


@app.post("/api/chats")
async def create_chat(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = Chat(user_id=user.id, title="Новый чат")
    db.add(chat)
    db.commit()
    db.refresh(chat)
    return {"id": chat.id, "title": chat.title}


@app.put("/api/chats/{chat_id}")
async def rename_chat(chat_id: int, data: RenameData,
                      user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.user_id == user.id).first()
    if not chat:
        raise HTTPException(404, "Чат не найден")
    new_title = data.title.strip()[:60] or "Без названия"
    chat.title = new_title
    db.commit()
    return {"ok": True, "title": new_title}


@app.delete("/api/chats/{chat_id}")
async def delete_chat(chat_id: int,
                      user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.user_id == user.id).first()
    if not chat:
        raise HTTPException(404, "Чат не найден")
    db.query(Message).filter(Message.chat_id == chat_id).delete()
    db.delete(chat)
    db.commit()
    return {"ok": True}


@app.get("/api/chats/{chat_id}/messages")
async def chat_messages(chat_id: int,
                        user: User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.user_id == user.id).first()
    if not chat:
        raise HTTPException(404, "Чат не найден")
    msgs = db.query(Message).filter(Message.chat_id == chat_id).order_by(Message.id.asc()).all()
    return {
        "chat": {"id": chat.id, "title": chat.title},
        "messages": [
            {
                "role": m.role,
                "content": convert_system_image(m.content),  # ← преобразуем старый формат
                "image": m.image,
            }
            for m in msgs
        ],
    }


# ============================================================
#  ЭКСПОРТ ЧАТА
# ============================================================
@app.get("/api/chats/{chat_id}/export")
async def export_chat(chat_id: int, format: str = "txt",
                      user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.user_id == user.id).first()
    if not chat:
        raise HTTPException(404, "Чат не найден")
    msgs = db.query(Message).filter(Message.chat_id == chat_id).order_by(Message.id.asc()).all()

    safe_title = "".join(c for c in chat.title if c.isalnum() or c in " -_")[:40] or "chat"

    if format == "json":
        data = {
            "chat": {
                "id": chat.id,
                "title": chat.title,
                "created_at": chat.created_at.isoformat(),
                "updated_at": chat.updated_at.isoformat(),
                "user": user.username,
            },
            "messages": [
                {
                    "role": m.role,
                    "content": convert_system_image(m.content),
                    "image": bool(m.image),
                    "created_at": m.created_at.isoformat(),
                }
                for m in msgs
            ],
            "export_date": datetime.utcnow().isoformat(),
        }
        return JSONResponse(
            content=data,
            headers={"Content-Disposition": f'attachment; filename="ChatSMO_{safe_title}.json"'},
        )

    lines = []
    lines.append("=" * 60)
    lines.append("  ChatSMO — Экспорт чата")
    lines.append(f"  Название: {chat.title}")
    lines.append(f"  Пользователь: {user.username}")
    lines.append(f"  Создан: {chat.created_at.strftime('%d.%m.%Y %H:%M')}")
    lines.append(f"  Экспорт: {datetime.utcnow().strftime('%d.%m.%Y %H:%M')}")
    lines.append("=" * 60)
    lines.append("")
    for m in msgs:
        time = m.created_at.strftime("%H:%M")
        who = "👤 " + user.username if m.role == "user" else "🤖 ChatSMO"
        lines.append(f"[{time}] {who}:")
        if m.image:
            lines.append("  🖼 [картинка]")
        lines.append(convert_system_image(m.content))
        lines.append("")
        lines.append("-" * 40)
        lines.append("")

    text = "\n".join(lines)
    return PlainTextResponse(
        content=text,
        headers={"Content-Disposition": f'attachment; filename="ChatSMO_{safe_title}.txt"'},
    )


# ============================================================
#  ОТПРАВКА СООБЩЕНИЯ
# ============================================================
@app.post("/api/chats/{chat_id}/send")
async def send_message(chat_id: int, data: ChatData,
                       user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.user_id == user.id).first()
    if not chat:
        raise HTTPException(404, "Чат не найден")

    # ===== СЛУЖЕБНОЕ СООБЩЕНИЕ: сохранение сгенерированной картинки =====
    if data.message and data.message.startswith("__SYSTEM_IMAGE__"):
        # Преобразуем в markdown и сохраняем как сообщение ИИ
        md = convert_system_image(data.message)

        ai_msg = Message(chat_id=chat.id, user_id=user.id, role="ai", content=md)
        db.add(ai_msg)
        chat.updated_at = datetime.utcnow()
        db.commit()

        return {"reply": md, "title": chat.title}

    # ===== ОБЫЧНОЕ СООБЩЕНИЕ =====
    user_msg = Message(
        chat_id=chat.id, user_id=user.id, role="user",
        content=data.message or "[картинка]",
        image=data.image,
    )
    db.add(user_msg)
    db.commit()

    count = db.query(Message).filter(Message.chat_id == chat.id).count()
    if count == 1:
        base = (data.message or "Картинка")[:40]
        chat.title = base + ("..." if len(base) >= 40 else "")

    prev = db.query(Message).filter(Message.chat_id == chat.id).order_by(Message.id.desc()).limit(20).all()
    prev = list(reversed(prev))
    history = [
        {"role": "user" if m.role == "user" else "assistant", "content": convert_system_image(m.content)}
        for m in prev[:-1]
    ]

    # Обработка
    try:
        if data.image:
            images = data.image.split("|")[:3]

            if len(images) == 1:
                answer = await analyze_image(images[0], data.message or "Что на картинке?")
            else:
                answer = await analyze_multiple_images(images, data.message or "Что на этих картинках?")
        else:
            answer = await ask_ai(data.message, history)

        if "GigaChat" in answer:
            answer = answer.replace("GigaChat", "ChatSMO")
    except Exception as e:
        print(f"❌ Ошибка обработки: {type(e).__name__}: {e}")
        answer = "🛡️ Извините, сервер сейчас перегружен. Попробуйте через минуту."

    ai_msg = Message(chat_id=chat.id, user_id=user.id, role="ai", content=answer)
    db.add(ai_msg)
    chat.updated_at = datetime.utcnow()
    db.commit()

    return {"reply": answer, "title": chat.title}


# ============================================================
#  ГЕНЕРАЦИЯ КАРТИНКИ
# ============================================================
@app.post("/api/generate-image")
async def api_generate_image(data: ImageData, user: User = Depends(get_current_user)):
    prompt = data.prompt.strip()
    if not prompt:
        raise HTTPException(400, "Пустой промпт")
    url = generate_image_url(prompt)
    return {"ok": True, "url": url}


# ============================================================
#  АДМИН
# ============================================================
@app.get("/api/admin/users")
async def admin_users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.id.asc()).all()
    result = []
    for u in users:
        chat_count = db.query(Chat).filter(Chat.user_id == u.id).count()
        msg_count = db.query(Message).filter(Message.user_id == u.id).count()
        result.append({
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "role": u.role,
            "is_banned": u.is_banned,
            "created_at": u.created_at.strftime("%d.%m.%Y %H:%M"),
            "chats": chat_count,
            "messages": msg_count,
            "avatar": bool(u.avatar),
        })
    return {"users": result}


@app.post("/api/admin/users/{user_id}/ban")
async def admin_ban(user_id: int,
                    admin: User = Depends(require_admin),
                    db: Session = Depends(get_db)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Пользователь не найден")
    if u.id == admin.id:
        raise HTTPException(400, "Нельзя забанить себя")
    u.is_banned = 0 if u.is_banned else 1
    db.commit()
    return {"ok": True, "is_banned": u.is_banned}


@app.post("/api/admin/users/{user_id}/role")
async def admin_role(user_id: int,
                     admin: User = Depends(require_admin),
                     db: Session = Depends(get_db)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Пользователь не найден")
    if u.id == admin.id:
        raise HTTPException(400, "Нельзя менять свою роль")
    u.role = "user" if u.role == "admin" else "admin"
    db.commit()
    return {"ok": True, "role": u.role}


@app.delete("/api/admin/users/{user_id}")
async def admin_delete(user_id: int,
                       admin: User = Depends(require_admin),
                       db: Session = Depends(get_db)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Пользователь не найден")
    if u.id == admin.id:
        raise HTTPException(400, "Нельзя удалить себя")
    db.query(Message).filter(Message.user_id == u.id).delete()
    db.query(Chat).filter(Chat.user_id == u.id).delete()
    db.delete(u)
    db.commit()
    return {"ok": True}
# ============================================================
#  ПРИВЕТСТВИЕ
# ============================================================
@app.get("/api/welcome")
async def check_welcome(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Проверяет, нужно ли показать приветствие."""
    return {
        "show": user.welcomed == 0,
        "username": user.username,
    }


@app.post("/api/welcome/seen")
async def mark_welcome_seen(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Отмечает, что приветствие показано."""
    user.welcomed = 1
    db.commit()
    return {"ok": True}