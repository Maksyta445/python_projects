original_text = input("Введите сообщение: ")
print("Раскраска: \u001b[48;5;21m", original_text, "\u001b[0m")
length_text = len(original_text)
print("Количество символов в строке:", length_text)
print("Второй символ строки:", original_text[1])
print("Последний символ строки:", original_text[-1])
print("Первые 3 символа строки:", original_text[:3])
print("Последние 3 символа строки:", original_text[3:])
color_start = int(input("С какого символа вы хотите покрасить текст: "))
color_end = int(input("До какого символа вы хотите покрасиь текст: "))
color_name = int(input("""В какой цвет вы хотите покрасить: 
1. Красный
2. Синий
"""))

if color_name == 1:
    colorized_text = "\u001b[31m" + original_text[color_start:color_end] + "\u001b[0m"
elif color_name == 2:
    colorized_text = "\u001b[34m" + original_text[color_start:color_end] + "\u001b[0m"
else:
    colorized_text = "\u001b[32m" + original_text[color_start:color_end] + "\u001b[0m"
print(original_text[:color_start] + colorized_text + original_text[color_end:])
old_char = input("Какой символ вы хотите заменить: ")
new_char = input("На какую букву вы хотите её заменить: ")
modified_text = original_text.replace(old_char, new_char)
print(modified_text)
even_chars = modified_text[1::2]
print("Срез по чётным символам:", even_chars)
odd_chars = modified_text[0::2]
print("Срез по не чётным символам:", odd_chars)
reversed_text = original_text[::-1]
print("Текс с изменённым порядком символов:", reversed_text)
middle_index = len(original_text)//2
swapped_text = original_text[middle_index:] + original_text[:middle_index]
print("Текст с заменой местами левой и правой части:", swapped_text)