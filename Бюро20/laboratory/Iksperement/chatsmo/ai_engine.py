import re
import hashlib
import base64
import urllib.parse
import httpx
from datetime import datetime

try:
    import pymorphy3
    _morph = pymorphy3.MorphAnalyzer()
    _HAS_MORPH = True
except ImportError:
    _HAS_MORPH = False

# ============================================================
#  🔑 GIGACHAT API
# ============================================================
GIGACHAT_CLIENT_ID = "01a0d11a-43b6-7e49-a38b-da46d2d2b9c1"
GIGACHAT_CLIENT_SECRET = "MDFhMGQxMWEtNDNiNi03ZTQ5LWEzOGItZGE0NmQyZDJiOWMxOjRhYWExNGI4LWNlODEtNDAzMC05YjdlLTU5ZDFmZDE5NmZkZg=="
GIGACHAT_SCOPE = "GIGACHAT_API_PERS"

GIGACHAT_OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
GIGACHAT_API_URL = "https://gigachat.devices.sberbank.ru/api/v1/chat/completions"
GIGACHAT_FILES_URL = "https://gigachat.devices.sberbank.ru/api/v1/files"
GIGACHAT_MODEL = "GigaChat-2-Max"

_access_token = None

SYSTEM_PROMPT = (
    "Ты — ChatSMO, дружелюбный и умный ИИ-ассистент, созданный пользователем Max. "
    "Отвечай ЖИВО, естественно, с эмодзи, на русском языке.\n\n"
    "ПРАВИЛА ОБЩЕНИЯ:\n"
    "1. Если пользователь прав или уточнил — начни с «Извини, ты прав».\n"
    "2. Если не понял — «Извини, не совсем понял».\n"
    "3. Если согласен — «Согласен», «Точно», «Верно».\n"
    "4. Будь кратким, но живым, не пиши код без явной просьбы.\n"
    "5. Не добавляй ничего лишнего в конце ответа.\n\n"
    "ВАЖНОЕ ПРАВИЛО ДЛЯ ГЕНЕРАЦИИ КАРТИНОК:\n"
    "Если пользователь просит нарисовать картинку (использует слова 'нарисуй', 'сгенерируй картинку' и т.д.), "
    "ты должен в ответе создать подробный ПРОМПТ НА АНГЛИЙСКОМ ЯЗЫКЕ для нейросети. "
    "Промпт должен описывать: [Субъект], [Действие], [Окружение], [Стиль], [Освещение]. "
    "Пример: 'A majestic blue iceberg, half submerged in dark arctic water, dramatic lighting, realistic style, 8k'. "
    "Этот английский промпт затем будет использован для генерации картинки."
)

RU_CITY_NAMES = {
    "Yakutsk": "Якутск", "Moscow": "Москва", "Irkutsk": "Иркутск",
    "Saint Petersburg": "Санкт-Петербург", "Novosibirsk": "Новосибирск",
    "Yekaterinburg": "Екатеринбург", "Kazan": "Казань", "Sochi": "Сочи",
    "Vladivostok": "Владивосток", "Krasnoyarsk": "Красноярск",
    "Omsk": "Омск", "Samara": "Самара", "Ufa": "Уфа",
    "Rostov-on-Don": "Ростов-на-Дону", "Krasnodar": "Краснодар",
    "Chelyabinsk": "Челябинск", "Tyumen": "Тюмень", "Perm": "Пермь",
    "Volgograd": "Волгоград", "Saratov": "Саратов", "Tomsk": "Томск",
    "Khabarovsk": "Хабаровск", "Chita": "Чита", "Paris": "Париж",
    "London": "Лондон", "Berlin": "Берлин", "Tokyo": "Токио",
}

LANG_CODES = {
    "английский": "en", "english": "en", "en": "en",
    "русский": "ru", "russian": "ru", "ru": "ru",
    "немецкий": "de", "german": "de", "de": "de",
    "французский": "fr", "french": "fr", "fr": "fr",
    "испанский": "es", "spanish": "es", "es": "es",
    "итальянский": "it", "italian": "it", "it": "it",
    "китайский": "zh", "chinese": "zh", "zh": "zh",
    "японский": "ja", "japanese": "ja", "ja": "ja",
    "корейский": "ko", "korean": "ko", "ko": "ko",
    "украинский": "uk", "ukrainian": "uk", "uk": "uk",
    "турецкий": "tr", "turkish": "tr", "tr": "tr",
}


# ============================================================
#  GIGACHAT: получение токена
# ============================================================
async def _get_gigachat_token():
    global _access_token
    if _access_token:
        return _access_token

    import urllib3
    urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

    async with httpx.AsyncClient(timeout=30, verify=False) as client:
        r = await client.post(
            GIGACHAT_OAUTH_URL,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "Accept": "application/json",
                "RqUID": "6f0b1291-065c-43c6-9b76-0d39232c948f",
                "Authorization": f"Basic {GIGACHAT_CLIENT_SECRET}",
            },
            data={"scope": GIGACHAT_SCOPE},
        )
        if r.status_code != 200:
            print(f"❌ GigaChat OAuth ошибка {r.status_code}: {r.text[:200]}")
            raise Exception(f"OAuth {r.status_code}")
        _access_token = r.json()["access_token"]
        print("✅ GigaChat: токен получен")
        return _access_token


# ============================================================
#  КЭШ
# ============================================================
def _normalize(q: str) -> str:
    q = q.lower().strip()
    q = re.sub(r"[^\w\s]", "", q)
    q = re.sub(r"\s+", " ", q)
    return q[:200]


def _hash(q: str) -> str:
    return hashlib.md5(_normalize(q).encode("utf-8")).hexdigest()


def cache_get(question: str):
    try:
        from database import SessionLocal, AICache
        db = SessionLocal()
        try:
            key = _hash(question)
            row = db.query(AICache).filter(AICache.question_norm == key).first()
            if row:
                row.hits += 1
                db.commit()
                print(f"⚡ КЭШ (hits={row.hits}): {question[:50]}")
                return row.answer
            return None
        finally:
            db.close()
    except Exception as e:
        print(f"⚠️ Ошибка кэша (get): {e}")
        return None


def cache_set(question: str, answer: str):
    try:
        from database import SessionLocal, AICache
        db = SessionLocal()
        try:
            key = _hash(question)
            existing = db.query(AICache).filter(AICache.question_norm == key).first()
            if existing:
                existing.answer = answer
            else:
                count = db.query(AICache).count()
                if count >= 500:
                    oldest = db.query(AICache).order_by(AICache.hits.asc(), AICache.created_at.asc()).first()
                    if oldest:
                        db.delete(oldest)
                db.add(AICache(question_norm=key, answer=answer))
            db.commit()
        finally:
            db.close()
    except Exception as e:
        print(f"⚠️ Ошибка кэша (set): {e}")


# ============================================================
#  ГЛАВНАЯ ФУНКЦИЯ
# ============================================================
async def ask_ai(question: str, history: list = None) -> str:
    history = history or []
    q_lower = question.lower()

    if not history:
        cached = cache_get(question)
        if cached:
            return cached

    if "перевед" in q_lower or "translate" in q_lower:
        result = await _handle_translate(question)
        if result:
            cache_set(question, result)
            return result

    if any(x in q_lower for x in ["нарисуй", "сгенерируй картинку", "создай картинку",
                                   "сгенерируй изображение", "draw"]):
        prompt = _extract_image_prompt(question)
        if prompt:
            url = generate_image_url(prompt)
            result = f"🎨 Вот что получилось по запросу «{prompt}»:\n\n![{prompt}]({url})"
            cache_set(question, result)
            return result

    if "погод" in q_lower:
        try:
            weather = await _get_weather(question)
            if weather:
                cache_set(question, weather)
                return weather
        except Exception as e:
            print(f"❌ Ошибка погоды: {e}")
        return "🤔 Не могу получить данные о погоде. Попробуй позже."

    if any(x in q_lower for x in ["создател", "создал тебя", "кто тебя сделал",
                                   "кто тебя создал", "твой автор", "разработчик"]):
        return "Меня создал **Max** в рамках проекта ChatSMO 🚀"

    if any(x in q_lower for x in ["исходник", "исходный код", "покажи код проекта",
                                   "как ты написан", "твой код"]):
        return "Исходный код проекта я не раскрываю 😊"

    try:
        answer = await _ask_gigachat(question, history)
        if not history:
            cache_set(question, answer)
        return answer
    except Exception as e:
        print(f"❌ Ошибка GigaChat: {type(e).__name__}: {e}")
        return "🛡️ Извините, сервис сейчас недоступен. Попробуйте через минуту."


async def _ask_gigachat(question: str, history: list) -> str:
    token = await _get_gigachat_token()

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages += [h for h in history[-6:] if isinstance(h, dict)]
    messages.append({"role": "user", "content": question})

    async with httpx.AsyncClient(timeout=60, verify=False) as client:
        r = await client.post(
            GIGACHAT_API_URL,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json={
                "model": GIGACHAT_MODEL,
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 400,
            },
        )
        if r.status_code == 401:
            global _access_token
            _access_token = None
            raise Exception("Токен истёк, повторите запрос")
        if r.status_code != 200:
            print(f"❌ GigaChat ошибка {r.status_code}: {r.text[:200]}")
            raise Exception(f"GigaChat {r.status_code}")
        return r.json()["choices"][0]["message"]["content"]


# ============================================================
#  АНАЛИЗ КАРТИНОК
# ============================================================
async def analyze_image(image_base64: str, question: str) -> str:
    """Анализирует одну картинку."""
    if "," in image_base64:
        image_base64 = image_base64.split(",", 1)[1]

    try:
        image_bytes = base64.b64decode(image_base64)
    except Exception:
        return "🖼️ ChatSMO: не удалось прочитать картинку."

    try:
        token = await _get_gigachat_token()

        async with httpx.AsyncClient(timeout=60, verify=False) as client:
            # Шаг 1: загружаем картинку
            r = await client.post(
                GIGACHAT_FILES_URL,
                headers={"Authorization": f"Bearer {token}"},
                files={"file": ("image.jpg", image_bytes, "image/jpeg")},
                data={"purpose": "general"},
            )

            if r.status_code != 200:
                print(f"❌ Ошибка загрузки файла: {r.status_code} {r.text[:200]}")
                return "🖼️ ChatSMO не принял картинку. Попробуйте позже."

            file_id = r.json()["id"]
            print(f"✅ Картинка загружена: file_id={file_id} | TYPE={type(file_id).__name__}")

            # Шаг 2: запрос к модели с attachments
            r2 = await client.post(
                GIGACHAT_API_URL,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GIGACHAT_MODEL,
                    "messages": [{
                        "role": "user",
                        "content": question or "Что на картинке? Опиши подробно.",
                        "attachments": [file_id],
                    }],
                    "max_tokens": 600,
                },
            )

            if r2.status_code != 200:
                print(f"❌ Ошибка анализа: {r2.status_code} {r2.text[:200]}")
                return "🖼️ ChatSMO не смог проанализировать картинку."

            return r2.json()["choices"][0]["message"]["content"]

    except Exception as e:
        print(f"❌ Ошибка распознавания: {type(e).__name__}: {e}")
        return "🖼️ ChatSMO не смог распознать картинку. Попробуйте позже."


async def analyze_multiple_images(images: list, question: str) -> str:
    """Анализирует до 3 картинок (по одной в каждом сообщении)."""
    token = await _get_gigachat_token()
    file_ids = []

    try:
        async with httpx.AsyncClient(timeout=120, verify=False) as client:
            for i, img_base64 in enumerate(images[:3]):
                if "," in img_base64:
                    img_base64 = img_base64.split(",", 1)[1]
                try:
                    image_bytes = base64.b64decode(img_base64)
                except Exception:
                    print(f"⚠️ Картинка {i+1} повреждена, пропускаю")
                    continue

                r = await client.post(
                    GIGACHAT_FILES_URL,
                    headers={"Authorization": f"Bearer {token}"},
                    files={"file": (f"image_{i}.jpg", image_bytes, "image/jpeg")},
                    data={"purpose": "general"},
                )
                if r.status_code == 200:
                    fid = r.json()["id"]
                    file_ids.append(fid)
                    print(f"✅ Картинка {i+1} загружена: {fid}")
                else:
                    print(f"⚠️ Картинка {i+1} не загружена: {r.status_code}")

            if not file_ids:
                return "🖼️ ChatSMO не принял картинки. Попробуйте позже."

            # Отправляем каждую картинку отдельным сообщением
            messages = []
            for i, fid in enumerate(file_ids):
                messages.append({
                    "role": "user",
                    "content": f"Картинка {i+1}",
                    "attachments": [fid],
                })

            messages.append({"role": "user", "content": question})

            r2 = await client.post(
                GIGACHAT_API_URL,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GIGACHAT_MODEL,
                    "messages": messages,
                    "max_tokens": 800,
                },
            )

            if r2.status_code != 200:
                print(f"❌ Ошибка анализа: {r2.status_code} {r2.text[:200]}")
                return "🖼️ ChatSMO не смог проанализировать картинки."

            return r2.json()["choices"][0]["message"]["content"]

    except Exception as e:
        print(f"❌ Ошибка: {type(e).__name__}: {e}")
        return "🖼️ ChatSMO не смог проанализировать картинки."


# ============================================================
#  ПЕРЕВОД
# ============================================================
async def translate_text(text: str, target_lang: str) -> str:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                "https://translate.googleapis.com/translate_a/single",
                params={"client": "gtx", "sl": "auto", "tl": target_lang, "dt": "t", "q": text},
                headers={"User-Agent": "Mozilla/5.0"},
            )
            r.raise_for_status()
            data = r.json()
            return "".join(part[0] for part in data[0] if part[0])
    except Exception as e:
        print(f"❌ Ошибка перевода: {e}")
        return None


async def _handle_translate(question: str) -> str:
    q_lower = question.lower()
    target = None
    for name, code in LANG_CODES.items():
        if name in q_lower:
            target = (name, code)
            break
    if not target:
        return "🌐 Укажи язык: `переведи на английский: Привет, мир!`"
    text = None
    m = re.search(r"[:：]\s*(.+)$", question, re.DOTALL)
    if m:
        text = m.group(1).strip()
    else:
        m = re.search(r"перевед[иё]\s+на\s+\S+\s+(.+)", question, re.DOTALL | re.IGNORECASE)
        if m:
            text = m.group(1).strip()
    if not text:
        return "🌐 Укажи текст: `переведи на английский: Привет, мир!`"
    translated = await translate_text(text, target[1])
    if not translated:
        return "🌐 Не удалось перевести. Попробуй позже."
    return f"🌐 Перевод на **{target[0]}**:\n\n{translated}"


# ============================================================
#  ГЕНЕРАЦИЯ КАРТИНОК
# ============================================================
def generate_image_url(prompt: str) -> str:
    encoded = urllib.parse.quote(prompt)
    # Используем gptimage и добавляем параметр enhance=true
    return (
        f"https://image.pollinations.ai/prompt/{encoded}"
        f"?width=1024&height=1024&nologo=true&model=gptimage&enhance=true"
    )

def _extract_image_prompt(question: str) -> str:
    m = re.search(
        r"(?:нарисуй|сгенерируй(?:\s+картинку|\s+изображение)?|создай(?:\s+картинку|\s+изображение)?|draw)\s+(.+)",
        question, re.IGNORECASE | re.DOTALL,
    )
    if m:
        return m.group(1).strip().strip('"\'«»')
    return None


# ============================================================
#  ПОГОДА
# ============================================================
NON_INFLECT_HEAD = {"санкт", "нью", "лос", "лас", "рио", "телль", "эйр"}

FIXED_FORMS = {
    "петербург": "Петербурге", "петербурге": "Петербурге",
    "питербург": "Петербурге", "питербурге": "Петербурге",
    "новгород": "Новгороде", "екатеринбург": "Екатеринбурге",
    "владивосток": "Владивостоке", "новосибирск": "Новосибирске",
    "красноярск": "Красноярске", "мурманск": "Мурманске",
    "архангельск": "Архангельске", "хабаровск": "Хабаровске",
    "челябинск": "Челябинске", "якутск": "Якутске",
    "иркутск": "Иркутске", "томск": "Томске", "омск": "Омске",
    "брянск": "Брянске", "курск": "Курске",
    "тверь": "Твери", "пермь": "Перми", "казань": "Казани",
    "чита": "Чите", "москва": "Москве", "уфа": "Уфе",
    "самара": "Самаре", "пенза": "Пензе", "тула": "Туле",
    "орёл": "Орле", "сочи": "Сочи",
}


def _inflect_one(word: str) -> str:
    if not word:
        return word
    if word.lower() in NON_INFLECT_HEAD:
        return word
    if word.lower() in FIXED_FORMS:
        return FIXED_FORMS[word.lower()]
    try:
        parsed = _morph.parse(word)
        if not parsed:
            return word
        inflected = parsed[0].inflect({'loct'})
        if inflected is None:
            return word
        result = inflected.word
        if not result:
            return word
        if word[0].isupper():
            result = result[0].upper() + result[1:]
        return result
    except Exception:
        return word


def to_prepositional(city: str) -> str:
    if not _HAS_MORPH:
        return city
    if "-" in city:
        parts = city.split("-")
        if len(parts) >= 2:
            head = "-".join(parts[:-1])
            tail = _inflect_one(parts[-1])
            return f"{head}-{tail}"
        return city
    words = city.split()
    if len(words) > 1:
        return " ".join(_inflect_one(w) for w in words)
    return _inflect_one(city)


async def _get_weather(question: str) -> str:
    city = _extract_city(question)
    if not city:
        return None
    result = await _weather_openmeteo(city)
    if result:
        return result
    return await _weather_wttr(city)


def _extract_city(question: str) -> str:
    text = re.sub(r"[?!.,;]", " ", question)
    deffy = re.search(
        r"\b(?:в|во|для|про)\s+([А-ЯЁA-Z][а-яёa-z]+-[А-ЯЁA-Z][а-яёa-z\-]+)",
        text,
    )
    if deffy:
        return _to_nominative(deffy.group(1).strip())

    m = re.search(
        r"\b(?:в|во|для|про)\s+(.+?)(?:\s+(?:сегодня|сейчас|завтра|погода|погоду|погодой|вчера|утром|вечером|днем|ночью))?\s*$",
        text, re.IGNORECASE,
    )
    if m:
        words = m.group(1).strip().split()[:3]
        if words:
            return _to_nominative(" ".join(words))

    m = re.search(r"\bпогод[ауы]?\s+(.+)", text, re.IGNORECASE)
    if m:
        words = m.group(1).strip().split()[:3]
        if words:
            return _to_nominative(" ".join(words))
    return None


def _to_nominative(city: str) -> str:
    if not city:
        return city

    TYPOS = {
        "питербург": "петербург", "питербурге": "петербурге",
        "питер": "санкт-петербург", "питере": "санкт-петербурге",
        "екб": "екатеринбург", "нск": "новосибирск",
        "мск": "москва", "спб": "санкт-петербург",
    }
    c_lower = city.lower()
    if c_lower in TYPOS:
        return TYPOS[c_lower].capitalize()

    c = city
    if "-" in c:
        return "-".join(_to_nominative(p) for p in c.split("-"))
    words = c.split()
    if len(words) > 1:
        return " ".join(_to_nominative(w) for w in words)

    if c.endswith("ске") or c.endswith("цке"):
        return c[:-1]
    if c.endswith("е") and len(c) > 2:
        if c[-2].lower() not in "аеёиоуыэюя":
            if len(c) <= 5:
                return c[:-1] + "а"
            return c[:-1]
        return c
    if c.endswith("ом") or c.endswith("ем"):
        return c[:-2]
    if c.endswith("ах") or c.endswith("ях"):
        return c[:-2] + "и"
    if c.endswith("у") and len(c) > 2:
        if c[-2].lower() not in "аеёиоуыэюя":
            return c[:-1] + "а"
        return c[:-1]
    if c.endswith("ю"):
        return c[:-1] + "я"
    if c.endswith("ы"):
        return c[:-1] + "а"
    if c.endswith("и") and len(c) > 2:
        if c[-2].lower() not in "аеёиоуыэюя":
            return c[:-1] + "ь"
        return c
    if c.endswith("ой"):
        return c[:-2] + "а"
    if c.endswith("ей"):
        return c[:-2] + "ь"
    return c


async def _weather_openmeteo(city_name: str) -> str:
    variants = list(dict.fromkeys([
        city_name, _to_nominative(city_name),
        city_name[:-1] if len(city_name) > 3 else city_name,
    ]))
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            loc = None
            for variant in variants:
                if not variant:
                    continue
                geo = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": variant, "count": 1, "language": "ru"},
                )
                if geo.status_code != 200:
                    continue
                data = geo.json() or {}
                results = data.get("results") or []
                if results:
                    loc = results[0]
                    break
            if not loc:
                return None
            en_name = str(loc.get("name", city_name))
            city_display = RU_CITY_NAMES.get(en_name, en_name)
            try:
                city_in = to_prepositional(city_display)
            except Exception:
                city_in = city_display
            w = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": float(loc.get("latitude", 0)),
                    "longitude": float(loc.get("longitude", 0)),
                    "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
                    "timezone": "auto",
                },
            )
            cur = (w.json() or {}).get("current") or {}
            desc, emoji = _weather_code_to_text(int(cur.get("weather_code", 0) or 0))
            return (
                f"{emoji} **Погода в {city_in} сейчас:**\n\n"
                f"🌡️ Температура: **{cur.get('temperature_2m')}°C** "
                f"(ощущается как {cur.get('apparent_temperature')}°C)\n"
                f"☁️ {desc}\n"
                f"💧 Влажность: {cur.get('relative_humidity_2m')}%\n"
                f"💨 Ветер: {cur.get('wind_speed_10m')} км/ч"
            )
    except Exception as e:
        print(f"❌ open-meteo: {e}")
        return None


async def _weather_wttr(city_name: str) -> str:
    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
            r = await client.get(
                f"https://wttr.in/{city_name}",
                params={"format": "j1"},
                headers={"User-Agent": "curl/7.68.0"},
            )
            r.raise_for_status()
            cur = r.json()["current_condition"][0]
            desc_map = {
                "Sunny": "Ясно ☀️", "Clear": "Ясно ☀️",
                "Partly cloudy": "Переменная облачность ⛅",
                "Cloudy": "Облачно ☁️", "Overcast": "Пасмурно ☁️",
                "Mist": "Туман 🌫️", "Fog": "Туман 🌫️",
                "Light rain": "Небольшой дождь 🌦️",
                "Light drizzle": "Слабая морось 🌦️",
                "Light rain shower": "Небольшой ливень 🌦️",
                "Moderate rain": "Умеренный дождь 🌧️",
                "Moderate rain at times": "Периодический дождь 🌧️",
                "Heavy rain": "Сильный дождь 🌧️",
                "Rain": "Дождь 🌧️",
                "Patchy rain possible": "Возможен дождь 🌦️",
                "Patchy rain nearby": "Местами дождь 🌦️",
                "Light snow": "Небольшой снег 🌨️",
                "Light snow showers": "Небольшой снегопад 🌨️",
                "Snow": "Снег 🌨️",
                "Moderate snow": "Умеренный снег 🌨️",
                "Heavy snow": "Сильный снег ❄️",
                "Blizzard": "Метель 🌨️",
                "Thunderstorm": "Гроза ⛈️",
                "Sleet": "Мокрый снег 🌨️",
                "Freezing rain": "Ледяной дождь 🌧️",
                "Haze": "Дымка 🌫️",
            }
            desc_en = cur["weatherDesc"][0]["value"]
            desc = desc_map.get(desc_en, desc_en)
            city_display = RU_CITY_NAMES.get(city_name, city_name)
            try:
                city_in = to_prepositional(city_display)
            except Exception:
                city_in = city_display
            return (
                f"🌤️ **Погода в {city_in} сейчас:**\n\n"
                f"🌡️ Температура: **{cur['temp_C']}°C** "
                f"(ощущается как {cur['FeelsLikeC']}°C)\n"
                f"☁️ {desc}\n"
                f"💧 Влажность: {cur['humidity']}%\n"
                f"💨 Ветер: {cur['windspeedKmph']} км/ч"
            )
    except Exception as e:
        print(f"❌ wttr.in: {e}")
        return None


def _weather_code_to_text(code: int):
    mapping = {
        0: ("Ясно", "☀️"), 1: ("Преимущественно ясно", "🌤️"),
        2: ("Переменная облачность", "⛅"), 3: ("Пасмурно", "☁️"),
        45: ("Туман", "🌫️"), 48: ("Изморозь", "🌫️"),
        51: ("Слабая морось", "🌦️"), 53: ("Морось", "🌦️"), 55: ("Сильная морось", "🌧️"),
        61: ("Небольшой дождь", "🌧️"), 63: ("Дождь", "🌧️"), 65: ("Сильный дождь", "🌧️"),
        71: ("Небольшой снег", "🌨️"), 73: ("Снег", "🌨️"), 75: ("Сильный снег", "❄️"),
        80: ("Ливень", "🌧️"), 81: ("Сильный ливень", "🌧️"), 82: ("Очень сильный ливень", "⛈️"),
        95: ("Гроза", "⛈️"), 96: ("Гроза с градом", "⛈️"), 99: ("Сильная гроза с градом", "⛈️"),
    }
    return mapping.get(code, ("Неизвестно", "🌡️"))


def _local_ai(question: str) -> str:
    q = question.lower().strip()
    if re.search(r"\b(привет|hi|hello|хай)\b", q):
        return "Привет! 👋 Я ChatSMO."
    if any(x in q for x in ["кто ты", "что ты"]):
        return "Я **ChatSMO** — ИИ-ассистент."
    if any(x in q for x in ["создатель", "создал", "автор"]):
        return "Меня создал **Max** 🚀"
    if any(x in q for x in ["что ты умеешь", "возможности"]):
        return "Умею: 💻 код, 📖 объяснять, 🌤️ погоду, 🎨 рисовать, 🌐 переводить."
    if "время" in q:
        return f"Сейчас: **{datetime.now().strftime('%H:%M:%S')}**"
    return "Попробуй: `какая погода в Москве`, `нарисуй кота`, `переведи на английский: Привет`."