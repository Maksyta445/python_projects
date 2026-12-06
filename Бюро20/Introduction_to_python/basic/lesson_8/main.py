from string import printable
from random import choice


all_characters = list(printable.strip())
min_len, max_len = 6, 20
status = False
pass_len = 0
print("Добро пожаловать в генератор паролей!")
while pass_len < min_len or pass_len > max_len:
    pass_len = int(input("Какой будет длина пароля: "))
    if pass_len > max_len:
        print("Пароль слишком длинный, попробуйте ещё раз")
    elif pass_len < min_len:
        print("Пароль слишком короткий, попробуйте ещё раз")
print("Длина пароля подходит")

while not status:
    password = ""
    for num in range(pass_len):
        password += choice(all_characters)
    answer = input(f"Пароль: {password}\nНравится полученный пароль? (да/нет): ").lower().strip()
    if answer == "нет":
        print("Генерируем ещё один пароль...")
    elif answer == "да":
        print(f"Отлично! Ваш новый пароль: {password}")
        status = True
    else:
        print("Ошибка! Вы ввели непонятное для программы значение")
        break