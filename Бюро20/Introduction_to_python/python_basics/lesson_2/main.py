from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import smtplib
from dotenv import load_dotenv
import os


def create_message(email):
    msg = MIMEMultipart()
    msg['From'] = email
    msg['To'] = email
    msg['Subject'] = 'Test'

    modules_in_progress = ['Основы Python', 'GitHub', 'API']
    modules_completed = ['Командная строка', 'Введение в Python', 'Введение в JS', 'WEB-разработка']
    study_time = '3 месяца'

    if modules_completed:
        text = f"Привет Мама(Папа), я занимаюсь в школе третье место уже {study_time}. В процессе я выполнил модули: {modules_completed}! Сейчас я работаю над модулями {modules_in_progress}. Обучение мне нравится, я получил море знаний!"
    else:
        text = f"Привет Мама(Папа), я занимаюсь в школе третье место уже {study_time}. Сейчас я работаю над модулями {modules_in_progress}. Пока что я улучшаю свои навыки и узнаю много нового!"

    msg.attach(MIMEText(text, "plain"))
    return msg


def send_message(email, password):
    msg = create_message(email)
    with smtplib.SMTP_SSL("smtp.yandex.ru", 465) as server:
        server.login(email, password)
        server.send_message(msg)


def main():
    load_dotenv()
    email = os.getenv("EMAIL")
    password = os.getenv("PASSWORD")
    send_message(email, password)


if __name__ == "__main__":
    main()