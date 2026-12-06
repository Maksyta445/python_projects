ALPHABET_RU = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"
ALPHABET_EN = "abcdefghijklmnopqrstuvwxyz"


lang = input("Выберете язык - RU/EN: ").upper()
message = input("Введите сообщение: ").lower()
chipher = []
result = ""
step = int(input("Введите шаг кодировки: "))

if lang == "RU":
    alphabet = ALPHABET_RU
else:
    alphabet = ALPHABET_EN
    
for symbol in message:
    shifted_index = alphabet.find(symbol) + step
    chipher.append(shifted_index)

for num in chipher:
    normal_index = num - step
    letter = alphabet[normal_index]
    result += letter
print("Шифр:", chipher)
print("Вы отправили:", result) 
